extends Node3D
## A constellation down in the grass. Only the last few plates on the
## abdomen glow. Every instance keeps its timing when it leaves view.
const Meadow=preload("res://plants/meadow.gd")
const Y=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
const O=Vector3.ZERO
var game
var k
var worms:=MultiMesh.new()
var lights:=MultiMesh.new()
var bodies:ShaderMaterial
var haloes:ShaderMaterial
var fit:=SurfaceTool.new()
var target:=O
var healthy:=false
var power:=.0
var borrowed:={}
var nest:MeshInstance3D

func shell(p:Vector3,size:Vector3,c:String,glow:=.0,tilt:=.0):
	var mesh:=SphereMesh.new()
	mesh.radial_segments=10
	mesh.rings=5
	var a:=mesh.get_mesh_arrays()
	for index in a[Mesh.ARRAY_INDEX]:
		var normal:Vector3=a[Mesh.ARRAY_NORMAL][index]
		var pos:Vector3=a[Mesh.ARRAY_VERTEX][index]
		fit.set_color(Color(c))
		fit.set_normal((normal/size).normalized().rotated(X,tilt))
		fit.set_uv(Vector2(glow,.0))
		fit.add_vertex(p+(size*pos).rotated(X,tilt))

func animal()->Mesh:
	fit.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in 8:
		var r:=.015-.000841*j
		var c:String=["50382b","5c463a","564538","503422","594227","9e9d41","c9cc59","584820"][j]
		var pos:=Z*(.029-.01*j)
		shell(pos,Vector3(r,.01,.014),c,1. if j in [5,6] else .0)
		for s in [-1.,1.]:
			if j<4:shell(pos+X*.007*s-Y*.004,Vector3(.004,.009,.005),"463326",.0,-.49)
			shell(pos+X*r*.397*s+Y*.0024,Vector3(.0032,.0035,.005),"f9b65c")
	shell(Z*.039,Vector3(.012,.011,.018),"392920")
	for s in [-1.,1.]:
		shell(Z*.044+X*s*.004+Y*.003,Vector3.ONE*.005,"181613")
		shell(Z*.045+X*s*.005+Y*.00465,Vector3.ONE*.0012,"efdbb6")
		shell(Z*.051+X*s*.003+Y*.003,Vector3(.002,.002,.011),"4e3923",.0,-.376)
	fit.index()
	return fit.commit()

func setup(owner,patch:Dictionary):
	game=owner
	k=game.k
	var size:=roundi(patch.w*patch.d*2.4)
	var at:=Vector3(patch.x+patch.w*.5,.0,patch.z+patch.d*.5)
	at.y=game.land.foot(at.x,at.z)
	position=at
	target=at+Y*.087
	var moss:=Meadow.new(1270)
	var quad:=QuadMesh.new()
	quad.size=Vector2(.574,.574)
	bodies=k.shader("wildlife/lamplight")
	haloes=k.shader("wildlife/lanterns")
	for buf in [worms,lights]:
		buf.transform_format=MultiMesh.TRANSFORM_3D
		buf.use_custom_data=true
		buf.mesh=animal() if buf==worms else quad
		buf.instance_count=size
		var actor:=MultiMeshInstance3D.new()
		add_child(actor)
		actor.multimesh=buf
		actor.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		actor.material_override=bodies if buf==worms else haloes
		actor.extra_cull_margin=.23
	for i in size:
		var base:=Vector3(moss.rand(-.479,.479)*patch.w,.0,moss.rand(-.479,.479)*patch.d)
		if i==0:base=O
		elif base.length()<.334:base=base.normalized()*.451
		base.y=game.land.foot(at.x+base.x,at.z+base.z)-at.y
		var twist:=moss.rand(.0,TAU) if i else .913
		var along:=Z.rotated(Y,twist)
		var height:=.072+moss.rand(-.019,.053) if i else .096
		var side:=X.rotated(Y,twist)
		moss.grass(base+side*.137,-70.,.113 if i else .059,10)
		moss.grass(base-side*.131,-70.,.114 if i else .061,8)
		# Seat the belly at the crest of the curved leaf, along its vein.
		var v:=along*.241+Y*height
		var arch:=side.cross(v).normalized()
		if arch.y<.0:arch=-arch
		var from:=base-along*.115
		var p:=from+v*.5+arch*(.191*v.length()+.006)
		if i==0:target=at+p
		moss.blade(from,v,.049,Color("92c345"),-61.,1.,1,.191,.0,12)
		for j in 7:
			var radial:Vector3=Meadow.radial(j*2.38+twist)
			var offset:=radial*moss.rand(.035,.112)
			moss.blade(base+offset,radial*moss.rand(.094,.191)+Y*moss.rand(.019,.077),moss.rand(.018,.042),Color(moss.pick(Meadow.TONES)),-61.,1.,1,.139,.33,4)
		for j in (24 if i else 55):
			var radial:Vector3=Meadow.radial(j*2.38+twist)
			var offset:=radial*moss.rand(.025,.39)
			moss.grass(base+offset,-67.,moss.rand(.042,.106 if i else .066),3)
		var data:=Color(moss.rand(.0,6.),moss.rand(1.56,2.195),.0,1.)
		for buf in [worms,lights]:
			var basis:=Basis(Y,twist)*Basis(X,-atan2(height,.241))
			var xf:=Transform3D(basis,p)
			buf.set_instance_transform(i,xf)
			buf.set_instance_custom_data(i,data)
	nest=moss.bake_later(self,"Cradles",Meadow.growth(-69.))
	nest.visibility_range_end=19.
	hide()

func enter():
	borrowed={"day":game.sun.day,"dawn":game.sun.dawn,"level":power}
	game.sun.day=.108
	game.sun.dawn=.041
	game.sun.update(game.t,.0)
	power=.81
	tick(.0)

func leave():
	if borrowed.is_empty():return
	game.sun.day=borrowed.day
	game.sun.dawn=borrowed.dawn
	game.sun.update(game.t,.0)
	power=borrowed.level
	borrowed={}
	tick(.0)

func tick(dt:float):
	var staged:=not borrowed.is_empty()
	visible=staged or (healthy and game.cam.position.distance_squared_to(position)<608.)
	if not visible:return
	var dusk:float=1.-smoothstep(.113,.476,game.sun.day)
	power=move_toward(power,dusk,.4*dt)
	lights.visible_instance_count=lights.instance_count if power>.01 else 0
	for mat in [bodies,haloes]:
		mat.set_shader_parameter("brightness",power)
		mat.set_shader_parameter("reduce",game.option("motion",false))
		mat.set_shader_parameter("steps",game.hero.body.global_position)
