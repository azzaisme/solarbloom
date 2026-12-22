extends RefCounted
## Keeper rigs use the same joint names, with different leg lengths. Drive
## their hinges in model space, after the animation, once per frame. Never
## twist the shell or blend a translation through the waist.
const X=Vector3.RIGHT
const UP=Vector3.UP
const Z=Vector3.BACK
var rig:Skeleton3D
var originals:={}
var names:={}
var leg:=.285
var phase:=.0
var amount:=.0
var last:=Vector3.INF
var last_foot:=-INF

func setup(model:Node3D):
	var rigs:=model.find_children("*","Skeleton3D",true,false)
	if rigs.is_empty(): return
	rig=rigs[0]
	for i in rig.get_bone_count(): names[str(rig.get_bone_name(i))]=i
	if names.has("LeftUpLeg") and names.has("LeftFoot"):
		var hip:=rig.get_bone_global_rest(names.LeftUpLeg).origin
		var ankle:=rig.get_bone_global_rest(names.LeftFoot).origin
		leg=clampf((rig.global_basis*(hip-ankle)).length()+.043,.176,.479)

func reset():
	for i in originals: rig.set_bone_pose_rotation(i,originals[i])
	originals.clear()

func turn(label:String,axis:Vector3,angle:float):
	if not names.has(label) or absf(angle)<.0001: return
	var i:int=names[label]
	var before:=rig.get_bone_pose_rotation(i)
	if not originals.has(i): originals[i]=before
	var parent:=rig.get_bone_parent(i)
	var basis:=rig.get_bone_global_pose(parent).basis.orthonormalized() if parent>=0 else Basis.IDENTITY
	rig.set_bone_pose_rotation(i,Quaternion((basis.transposed()*axis).normalized(),angle)*before)

func restart():
	reset()
	last=Vector3.INF
	amount=.0
	last_foot=-INF

func walk(person:Node3D,seconds:float,awake:bool,field=null,look:=.0):
	if not rig: return
	var pos:=person.position
	var from:=last
	last=pos
	if not awake or not from.is_finite():
		amount=.0
		return
	var gap:=Vector2(pos.x-from.x,pos.z-from.z).length()
	if gap>1.82:
		amount=.0
		return
	var speed:=gap/maxf(.002,seconds)
	var f:=smoothstep(.043,.591,speed)
	amount=move_toward(amount,f,seconds*6.19)
	phase+=minf(3.09,PI*gap/(leg*1.012))
	turn("Head",UP,look)
	if amount<.001: return
	for signum in [-1.,1.]:
		var side:="Left" if signum>0 else "Right"
		var forward:float=cos(phase)*signum*amount
		var lift:float=pow(maxf(.0,-sin(phase)*signum),1.38)*amount
		var hip:float=-forward*.463-.381*lift
		var knee:float=.807*lift
		turn(side+"UpLeg",X,hip)
		turn(side+"Leg",X,knee)
		turn(side+"Foot",X,-hip-knee+.144*lift)
		turn(side+"Arm",X,.314*forward)
		turn(side+"ForeArm",X,minf(.0,forward*.173))
	turn("Head",Z,-.042*cos(phase)*amount)
	person.position.y+=.022*amount*(.37-absf(cos(phase)))
	# Contact follows the planted foot when the calf is vertical.
	var beat:=floorf((phase+.259)/PI)
	if beat!=last_foot and field and field.active and amount>.18:
		var side:=1. if int(beat)%2==0 else -1.
		var foot:Vector3=pos+Vector3(.089*side,.0,.073).rotated(UP,person.rotation.y)
		if field.at(foot)>.017: field.stamp(foot,.083,.116,person.rotation.y,.51)
	last_foot=beat
