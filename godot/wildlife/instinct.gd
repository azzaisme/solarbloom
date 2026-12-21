extends RefCounted
## Secondary motion for the island's skinned visitors. The exported rig owns
## weight shifts, blinks and footfalls. When a player gets close, a held gaze,
## the turn of one ear or a fanned tail can interrupt a much longer idle.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const FISH=["rainbow-minnow","golden-carp","koi"]
const BIRDS=["pigeon","songbird","owl","kingfisher","magpie","heron","duck"]
const INSECTS=["butterfly","swallowtail","bumblebee"]
# Normalized push-off and first contact, measured at the toes over one
# complete follow clip. The vertical travel is already in those clips.
const CONTACTS={"frog":Vector2(.22,.716),"squirrel":Vector2(.108,.87),
	"rabbit":Vector2(.098,.843),"songbird":Vector2(.278,.756)}
var rig:Skeleton3D
var id:String
var joint:Dictionary={}
var bases:Dictionary={}
var rotations:Dictionary={}
var offsets:Dictionary={}
var scales:Dictionary={}
var curious:=.0
var look:=.0
var elevation:=.0
var bend:=.0
var surge:=.0
var idle:=true

func _init(model:Node3D,tag:String):
	id=tag
	rig=model.find_child("*Skeleton*",true,false)
	if not rig: return
	for i in rig.get_bone_count():
		var name_tag:String=rig.get_bone_name(i)
		joint[name_tag]=i
		bases[i]=rig.get_bone_global_rest(i).basis.orthonormalized().get_rotation_quaternion()
	if tag=="frog":
		joint["head"]=joint["GothGirlHead003_016"]
		joint["voice"]=joint["GothGirlHeadRibbite001_017"]

# Restore our own contribution before sampling even a partial clip. Joints
# without keys should neither drift nor inherit the last clip's expression.
func rewind():
	for i in rotations: rig.set_bone_pose_rotation(i,rotations[i])
	for i in offsets: rig.set_bone_pose_position(i,offsets[i])
	for i in scales: rig.set_bone_pose_scale(i,scales[i])
	rotations.clear()
	offsets.clear()
	scales.clear()

func turn(name_tag:String,pitch:float,yaw:=.0,roll:=.0):
	if not joint.has(name_tag): return
	var i:int=joint[name_tag]
	var local:Quaternion=bases[i]
	var delta:=Quaternion.from_euler(Vector3(pitch,yaw,roll))
	if not rotations.has(i): rotations[i]=rig.get_bone_pose_rotation(i)
	var q:Quaternion=rig.get_bone_pose_rotation(i)*local.inverse()*delta*local
	rig.set_bone_pose_rotation(i,q.normalized())

func shift(name_tag:String,delta:Vector3):
	if not joint.has(name_tag): return
	var i:int=joint[name_tag]
	var parent:=rig.get_bone_parent(i)
	var local:=Quaternion.IDENTITY
	if parent>=0: local=bases[parent]
	offsets[i]=rig.get_bone_pose_position(i)
	rig.set_bone_pose_position(i,offsets[i]+local.inverse()*delta)

func swell(name_tag:String,d:Vector3):
	if not joint.has(name_tag): return
	var i:int=joint[name_tag]
	scales[i]=rig.get_bone_pose_scale(i)
	rig.set_bone_pose_scale(i,scales[i]*d)

static func beat(c:float,start:float,hold:float,stop:float,finish:float)->float:
	return smoothstep(start,hold,c)*(1.-smoothstep(stop,finish,c))

func focus(model:Node3D,target:Vector3):
	curious=.0
	look=.0
	elevation=.0
	if not target.is_finite() or not idle: return
	var v:=target-model.global_position
	var dist:=Vector2(v.x,v.z).length()
	if dist<.04: return
	var angle:=wrapf(atan2(v.x,v.z)-model.global_rotation.y,-PI,PI)
	var limit:=1.89 if id=="owl" else .529
	curious=(1.-smoothstep(.89,3.15,dist))*(1.-smoothstep(1.356,3.083 if id=="owl" else 2.228,absf(angle)))
	look=clampf(angle,-limit,limit)*curious
	elevation=-clampf(atan2(v.y-.15,dist),-.191,.241)*curious

func sample(model:Node3D,t:float,clip:String,target:=Vector3.INF,steer:=.0,effort:=.0):
	if not rig: return
	bend=clampf(steer,-1.,1.)
	surge=clampf(effort,.0,1.)
	idle=clip=="idle" or clip=="sit"
	if id in FISH:
		fins(t)
		return
	if id in INSECTS:
		drink(t)
		return
	focus(model,target)
	if id in BIRDS: bird(t,clip)
	else: mammal(t,clip)

func fins(t:float):
	# A steering wave propagates down the back into the caudal fin. The
	# near fin brakes for the turn and the outer one fans out to steer.
	var rate:=8.6 if id=="rainbow-minnow" else 5.31 if id=="koi" else 6.479
	var sweep:=.059+surge*(.212 if id=="koi" else .162)
	for i in 5:
		var tag:String=["midbody","tail1","tail2","tail3","caudal"][i]
		var yaw:=sweep*(.35+.167*i)*sin(t*rate-.697*i)-bend*(.239-.027*i)
		turn(tag,.024*cos(t*2.3+.51*i),yaw)
	for sign_x in [-1.,1.]:
		var row:=.29*sin(t*rate*.526+sign_x*.456)+.285*surge
		turn("finL" if sign_x<.0 else "finR",.167*cos(t*rate*.5),sign_x*row+.32*bend,sign_x*(row+.079))
	if id=="golden-carp":
		turn("spine",.133*beat(fposmod(t,6.8),4.8,5.78,5.99,6.674),.0,-.049*bend)

func drink(t:float):
	var bee:=id=="bumblebee"
	var sip:=beat(fposmod(t,1.18 if bee else 1.794),.0,.243,.482,.861) if idle else .0
	turn("head",sip*(.42 if bee else .302),.115*sin(t*4.4))
	for suffix in ["L","R"]:
		var sign_x:float=-1. if suffix=="L" else 1.
		var reach:=.263*sin(t*7.9+sign_x*1.493)
		turn("antenna"+suffix,.24*sip+reach,.035,sign_x*(.144+reach))
		turn("leg"+suffix+"2",-.314*sip,sign_x*.13*sin(t*5.2+sign_x))
		if idle:
			var fan:=.082 if bee else (.597 if id=="butterfly" else .373)
			var fold:=fan*(.57+.423*cos(t*(2.36 if bee else 3.17)))
			turn("wingFore"+suffix,.0,.0,sign_x*fold)
			turn("wingHind"+suffix,.0,.0,sign_x*fold*.885)
		elif id=="swallowtail":
			turn("tipHind"+suffix,.11*sin(t*17.),.0,sign_x*.207*cos(17.*t))
	if bee:
		turn("abdomen",.233*sip+.081*sin(7.7*t),.214*sin(9.64*t)*(1.-sip))
		shift("head",-UP*.004*sip)

func bird(t:float,clip:String):
	var cycle:=fposmod(t,5.62)
	var flight:=clip=="fly" or (clip=="follow" and id in ["magpie","heron","owl"])
	var scan:=(beat(cycle,.4,.586,1.426,1.61)-.8*beat(cycle,2.21,2.38,3.61,3.81))*(1.-curious)
	var attend:=1. if idle else .0
	var y:=look+scan*.269*attend
	var x:=elevation
	var z:=.0
	match id:
		"owl":
			# A still chest. Lock on, overshoot a little, settle.
			y=look+attend*(1.-curious)*(scan*.811+.057*beat(cycle,.49,.58,.64,.86))
			z=.223*beat(cycle,1.19,1.45,2.04,2.36)*attend-.129*look
			shift("head",Vector3(.013*z,.004*sin(t*2.7),.005*curious))
		"magpie":
			var inspect:=beat(cycle,2.96,3.163,3.994,4.301)*attend
			z=-.364*inspect+.057*scan
			x+=.293*inspect
			turn("tail",.169*sin(6.371*t)*inspect,-.384*y,-.133*inspect)
		"songbird":
			var song:=beat(cycle,.947,1.113,2.066,2.375)*attend
			x-=song*(.227+.059*sin(t*21.))
			z=.168*scan*attend
			turn("tail",.237*sin(t*12.)*song+.081*attend,0.,.063*scan)
			swell("spine",Vector3.ONE+Vector3(.026,.021,.024)*song)
		"kingfisher":
			x+=.241*beat(cycle,2.21,2.53,4.28,4.43)*attend
			shift("head",UP*(.005*sin(10.39*t)*attend))
			turn("tail",.134*cos(t*5.24)*attend,-.127*y)
		"pigeon":
			# The head hangs back and then shoots forward on each stride.
			var phase:=fposmod(t*.986,.18)/.18
			var bob:=smoothstep(.61,.97,phase)-phase
			if not idle: shift("neck",Z*bob*.043)
			var peck:=beat(cycle,1.371,1.707,1.81,2.046)+beat(cycle,2.157,2.43,2.479,2.78)
			turn("neck",.251*peck*attend,.34*y)
			x+=.136*peck*attend
		"heron":
			var stalk:=beat(cycle,.28,2.196,2.37,3.133)*attend
			var strike:=beat(cycle,2.069,2.197,2.27,2.76)*attend
			turn("neck",.318*stalk+.369*strike,.341*y)
			turn("nape",-.425*stalk+.413*strike,.261*y)
			x+=.197*stalk-.217*strike
			y*=.419
		"duck":
			var dabble:=beat(fposmod(t,8.43),4.23,4.813,5.384,6.068)
			var shake:=beat(fposmod(t,8.43),6.1,6.2,6.68,6.989)
			turn("neck",.347*dabble,.271*y)
			x+=.571*dabble
			z=.051*sin(t*4.2)+.278*shake*sin(t*32.)
			turn("tail",.139*dabble,.267*shake*sin(t*17.7))
	if flight:
		y+=.139*bend
		z-=.28*bend
		x-=.071*surge
	turn("head",x,y,z)

func mammal(t:float,clip:String):
	var held:=1. if idle else .0
	var cycle:=fposmod(t,6.77)
	var curious_tilt:=beat(cycle,.571,.893,2.23,2.813)*held
	var flick:=beat(cycle,1.56,1.641,1.69,1.866)-.581*beat(cycle,1.85,1.935,1.97,2.23)
	var forage:=beat(cycle,3.136,3.803,5.049,5.837)*held*(1.-curious)
	var roll:=.0
	var yaw:=look
	var pitch:=elevation
	match id:
		"fawn":
			pitch+=forage*(.51+.052*sin(t*8.1))
			turn("earL",.046,.212*curious,.24*flick-.196*look)
			turn("earR",.0,-.092*curious,.231*look-.127*flick)
			turn("tail",.187*flick,.216*curious_tilt*sin(t*9.39))
		"fox":
			roll=.288*curious_tilt
			turn("earL",-.124*curious_tilt,.136*flick,.118*curious_tilt)
			turn("earR",.08*flick,-.094*look,-.267*curious_tilt)
			turn("tail",.067,.202*sin(2.39*t)*held-.094*look)
			turn("brush",.161*sin(t*3.74),.209*sin(2.39*t-.797)*held)
		"badger":
			pitch+=.228*forage
			yaw+=.164*forage*sin(t*6.83)
			shift("head",-.012*forage*UP+.006*Z*forage)
		"otter":
			var shake:=beat(cycle,1.663,1.84,2.232,2.513)*held
			yaw+=.246*sin(28.13*t)*shake
			roll=.196*cos(24.16*t)*shake
			pitch-=.167*curious_tilt
			turn("tail",.069*shake,.273*shake*sin(14.85*t))
		"rabbit":
			turn("earL",-.061*held,.232*look,.233*flick-.188*look)
			turn("earR",.227*curious_tilt,.162*look,-.083*flick-.066*held)
			shift("nose",.0026*UP*sin(t*24.6)*held)
			roll=-.152*curious_tilt
		"hedgehog":
			shift("nose",Z*(.0027*sin(22.85*t)*held))
			pitch+=forage*(.095+.072*sin(t*7.82))
			yaw+=.173*sin(t*3.09)*forage
			roll=.09*curious_tilt
		"squirrel":
			var nibble:=forage*sin(17.436*t)
			pitch+=.116*forage+.067*nibble
			turn("legFL",-.062*nibble,.031*forage)
			turn("legFR",-.062*nibble,-.031*forage)
			turn("fan",.139*flick,.217*sin(t*3.217)*held)
			turn("tip",.227*flick,.269*sin(t*3.217-.81)*held)
		"sleeping-cat":
			# Dreams continue even with a robot hovering nearby.
			pitch=.021*sin(2.31*t)
			yaw=.01*sin(1.73*t)
			turn("earR",.129*flick,.0,.237*flick)
			turn("earL",.0,.0,-.094*flick)
			turn("tip",.163*curious_tilt,.109*curious_tilt*sin(t*11.3))
			swell("ribcage",Vector3.ONE+Vector3(.009,.033,.009)*(.5+.5*sin(2.31*t)))
		"frog":
			var note:=held*beat(cycle,3.2,3.61,3.849,4.107)
			swell("voice",Vector3.ONE+Vector3(.24,.33,.21)*note)
			shift("voice",Z*.006*note)
			yaw*=.296
			pitch=pitch*.086-.065*note
	turn("head",pitch,yaw,roll)
