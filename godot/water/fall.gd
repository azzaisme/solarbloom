extends Node3D
## Parameter u follows a parcel of water from the flat reach over the lip.
## Acceleration stretches the filaments towards the foot. A short history
## carries the last water over the ledge after its upstream cell runs dry.
const Kit=preload("res://garden/kit.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const HEAD=[Vector2i(-3,15),Vector2i(-3,21),Vector2i(63,47)]
const TAIL=[Vector2i(-3,16),Vector2i(-3,22),Vector2i(64,47)]
const LIPS=[Vector3(-2.,.064,16.),Vector3(-2.,-2.417,22.),Vector3(64.,-1.19,47.5)]
const LENGTH=[.977,.769,.731]
var sheet:ShaderMaterial
var froth:ShaderMaterial
var drops:ShaderMaterial
var landing:Node3D
var discharge:float
var head:=.0
var height:=.0
var reach:=.0
var width:=1.
var idx:=0
var clock:=.0
var compact:=false

func patch(k:Kit,parent:Node3D,w:int,h:int,m:ShaderMaterial,vertical:=true):
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in h+1:
		var t:=j/float(h)
		for i in w+1:
			var f:=i/float(w)
			st.set_uv(Vector2(f,t))
			st.set_normal(Z if vertical else Y)
			var d:=X*(f-.5)*width
			var p:=d+Z*t-Y*(t*t)
			if not vertical: p=d*1.535+Z*(t-.496)*1.69
			st.add_vertex(p)
			if i>0 and j>0:
				var n:=j*(w+1)+i
				for a in [n-w-2,n-w-1,n,n-w-2,n,n-1]: st.add_index(a)
	var obj:=k.mesh(parent,st.commit(),O,m,false)
	obj.extra_cull_margin=2.75
	obj.visibility_range_end=59.

func spray(k:Kit):
	# Each fleck follows its own ballistic path with a tiny camera-facing
	# ellipse at its centre. Its major axis tracks the projected velocity.
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=23486+idx*293
	for i in (138 if compact else 357):
		var rand:=Color(rng.randf(),rng.randf(),rng.randf(),rng.randf())
		var lane:=Vector2(rng.randf(),rng.randf())
		for pt in [Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN]:
			st.set_uv(pt)
			st.set_uv2(lane)
			st.set_color(rand)
			st.set_normal(Y)
			st.add_vertex(Y*.077)
		for j in [0,1,2,0,2,3]: st.add_index(4*i+j)
	var obj:=k.mesh(landing,st.commit(),O,drops,false)
	obj.extra_cull_margin=2.
	obj.visibility_range_end=29.

func setup(k:Kit,id:int,small:bool):
	compact=small
	idx=id
	name=["Headwaters","Mill race","Rain garden"][idx]
	position=LIPS[idx]
	if idx==2: rotation.y=PI*.5
	width=[2.047,1.443,1.029][idx]
	if idx==1: position.x+=.284
	reach=LENGTH[idx]
	landing=k.group(self,"Whitewater")
	sheet=k.shader("water/cataract",{"width":width,"seed":.79+idx*31.73})
	froth=k.shader("water/boil",{"width":width})
	drops=k.shader("water/spray",{"width":width})
	sheet.render_priority=-90
	froth.render_priority=-89
	drops.render_priority=-88
	patch(k,self,57 if small else 90,46 if small else 77,sheet)
	patch(k,landing,9,7,froth,false)
	spray(k)
	visible=false

func clear():
	visible=false
	landing.visible=false
	clock=.0
	discharge=.0
	head=.0

func advance(water,_t:float,dt:float,day:float,sun:Vector3)->Vector3:
	var lip:Vector2i=HEAD[idx]
	var pool:Vector2i=TAIL[idx]
	var flow:Vector3=water.current[lip]
	# The solver represents the two cells at the spring as one. At the
	# second lip, either lane can supply water to the wheel.
	if idx==1:
		var other:Vector3=water.current[Vector2i(-2,21)]
		flow=flow.lerp(other,.5)
	var target:=smoothstep(.008,.734,flow.y)*smoothstep(.004,.38,flow.x)
	var top:float=water.height(lip)
	if idx==1: top=(top+water.height(Vector2i(-2,21)))*.5
	position.y=top
	height=maxf(.3,top-water.height(pool))
	var duration:=sqrt(2.*height/9.81)
	clock=clampf(clock+dt*(1. if target>.001 else -1.),.0,duration*1.18)
	head=lerpf(head,target,1.-exp(-dt*8.4))
	discharge=lerpf(discharge,head*smoothstep(.781*duration,duration*1.137,clock),1.-exp(-dt*12.))
	var active:=maxf(head,discharge)
	visible=active>.002
	reach=LENGTH[idx]*(.72+.28*active)
	landing.position=Z*reach-Y*(height-.017)
	landing.visible=discharge>.008
	if visible:
		sheet.set_shader_parameter("volume",head)
		sheet.set_shader_parameter("advance",clampf(clock/duration,.0,1.1))
		sheet.set_shader_parameter("fall",height)
		sheet.set_shader_parameter("run",reach)
		sheet.set_shader_parameter("day",day)
		sheet.set_shader_parameter("sun_dir",sun)
		for mat in [drops,froth]:
			mat.set_shader_parameter("day",day)
			mat.set_shader_parameter("power",discharge)
	var a:Vector3=position+basis*landing.position
	return Vector3(a.x,a.z,discharge)
