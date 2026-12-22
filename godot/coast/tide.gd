extends Node3D
const Light:=preload("res://garden/light.gd")
## The jetty and the boat remain here through control, saving and replay.
const Kit=preload("res://garden/kit.gd")
const Land=preload("res://world/land.gd")
const SEA=Land.SEA
const DECK=Land.DECK
const MOOR=Vector3(6.12,SEA,47.)
const ARRIVAL=Vector3(8.5,DECK,45.5)
const ASHORE=Vector3(8.5,DECK,46.5)
const LAMP=Vector3(-.815,1.57,-.465)
const UP=Vector3.UP
const REFLECT=4
var boat:Node3D
var pier:Node3D
var lamp:Node3D
var flame:StandardMaterial3D
var lantern:=OmniLight3D.new()
var water:ShaderMaterial
var surface:MeshInstance3D
var camera:Camera3D
var mirror:SubViewport
var reflected_camera:Camera3D
var lite:=false
var rings:=PackedVector3Array()
var next_ring:=0
var time:=0.
var docked:=true
var bow:=Vector3.FORWARD
var keel:=MOOR
var glow:=0.
var foam_line:MeshInstance3D
var was_active:=false
var clouds:=0.
var daylight:=1.

func reflect(node:Node):
	if node is GeometryInstance3D:
		node.set_layer_mask_value(REFLECT,true)
	for item in node.find_children("*","GeometryInstance3D",true,false):
		item.set_layer_mask_value(REFLECT,true)

func setup(k:Kit,view:Camera3D,low:bool):
	camera=view
	lite=low
	for j in 8: rings.append(Vector3(0.,0.,-90.))
	water=k.shader("coast/sea",{"ripples":rings})
	water.render_priority=-108
	var plane:=PlaneMesh.new()
	# sea.gdshader concentrates these samples around the lens. The far
	# corners are deliberately beyond the island camera's 259 m far plane.
	plane.size=Vector2(2,2)
	plane.subdivide_width=191
	plane.subdivide_depth=191
	surface=k.mesh(self,plane,Vector3(8,SEA,8),water,false)
	surface.custom_aabb=AABB(Vector3(-432.,-.18,-432.),Vector3(864.,.36,864.))
	pier=k.model(self,"intro/jetty",Vector3(8.5,DECK-.85,47.),.5,-PI*.5)
	boat=k.model(self,"intro/boat",MOOR,.5,-PI*.5)
	lamp=k.group(boat,"Keeper light",LAMP)
	flame=k.bright("ffd478",4.)
	k.ball(lamp,Vector3.ZERO,Vector3(.244,.218,.244),flame,false)
	k.put(lamp,lantern,Vector3(0.,-.06,-.14))
	lantern.light_color=Color("ffac48")
	lantern.omni_range=2.68
	lantern.omni_attenuation=1.33
	var halo:=QuadMesh.new()
	halo.size=Vector2.ONE*1.98
	var mat:=k.shader("coast/lantern")
	mat.render_priority=20
	k.mesh(lamp,halo,Vector3.ZERO,mat,false)
	reflect(boat)
	tender(k)
	reflect(pier)
	if DisplayServer.get_name()!="headless":
		mirror=SubViewport.new()
		mirror.name="Bay reflections"
		mirror.size=Vector2i(576,324)
		mirror.render_target_update_mode=SubViewport.UPDATE_DISABLED
		mirror.gui_disable_input=true
		add_child(mirror)
		reflected_camera=Camera3D.new()
		reflected_camera.cull_mask=1<<(REFLECT-1)
		reflected_camera.near=.037
		reflected_camera.far=110.
		mirror.add_child(reflected_camera)
		reflected_camera.current=true
		water.set_shader_parameter("mirror",mirror.get_texture())
	sail(0.,1.,0.)

func ripple(p:Vector3,when:float):
	rings[next_ring]=Vector3(p.x,p.z,when)
	next_ring=(next_ring+1)%rings.size()
	water.set_shader_parameter("ripples",rings)

static func course(f:float)->Vector3:
	return Vector3(.6,SEA,66.).bezier_interpolate(Vector3(2.3,SEA,59.33),Vector3(6.04,SEA,52.4),MOOR,f)

func sail(clock:float,arrival:float,lit:float,kick:=.0):
	time=clock
	glow=lit
	docked=arrival>=.99999
	var progress:=clampf(arrival,.0,1.)
	keel=course(progress)
	bow=(course(minf(progress+.01,1.))-course(maxf(.0,progress-.01))).normalized()
	bow=bow.slerp(Vector3.FORWARD,smoothstep(.94,1.,progress))
	var idle:=lerpf(.041,.015,smoothstep(.926,1.,progress))
	keel.y+=idle*sin(clock*1.64+.8)+.006*cos(clock*3.)-kick*.05
	boat.position=keel-UP*.16-Vector3.RIGHT*.089*kick
	boat.rotation=Vector3(.023*sin(clock*1.89)+kick*.096,atan2(bow.z,-bow.x),.018*sin(clock*1.46))
	lamp.visible=lit>.001
	lantern.light_energy=Light.LAMP*lit*(.775+.17*sin(clock*13.)+.074*sin(clock*7.3))
	flame.emission_energy_multiplier=Light.GLASS*lit*2.8
	water.set_shader_parameter("beam",Vector3(lamp.global_position.x,lit,lamp.global_position.z))
	water.set_shader_parameter("wake",Vector4(keel.x,keel.z,bow.x,bow.z))
	water.set_shader_parameter("speed",1.-smoothstep(.907,1.,progress))
	water.set_shader_parameter("time",clock)

# Draws the reflection once behind the loading screen, so its materials are
# ready before anyone walks down to the water.
func rehearse():
	if mirror: mirror.render_target_update_mode=SubViewport.UPDATE_ONCE

func update_reflections(dawn:float,day:float,sun:Vector3):
	daylight=day
	water.set_shader_parameter("daylight",day)
	water.set_shader_parameter("dawn",dawn)
	water.set_shader_parameter("to_sun",sun)
	if not mirror: return
	var p:=camera.global_position
	# The sea is never in sight from inside the park, however low the lens goes.
	var in_park:=absf(p.x-8.)<9. and absf(p.z-8.)<9.
	var near_water:bool=p.y>SEA and (p.y<SEA+5.2 or p.z>34.) and not in_park and camera.cull_mask!=0 and not lite
	if near_water!=was_active:
		mirror.render_target_update_mode=SubViewport.UPDATE_ALWAYS if near_water else SubViewport.UPDATE_DISABLED
		water.set_shader_parameter("reflected",near_water)
		was_active=near_water
	if not near_water: return
	var aspect:=get_viewport().get_visible_rect().size.aspect()
	var size:=Vector2i(roundi(316*aspect),316)
	if mirror.size!=size: mirror.size=size
	var f:Vector3=-camera.global_basis.z
	f.y=-f.y
	p.y=2.*SEA-p.y
	reflected_camera.global_position=p
	reflected_camera.look_at(p+f)
	reflected_camera.fov=camera.fov
	reflected_camera.environment=camera.environment

func tender(k:Kit):
	# The original jetty has an unbroken top rope along its west side. Hang
	# that one span lower, beneath the landing, keeping the knots at the posts.
	var timber:MeshInstance3D=pier.find_children("*","MeshInstance3D",true,false)[0]
	var data:=timber.mesh.surface_get_arrays(0)
	var points:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
	for i in points.size():
		var p:=points[i]
		if p.z<1.69 or p.y<1.82 or p.x<=-1.786 or p.x>=2.018: continue
		p.y=lerpf(p.y,1.04+p.y*.066,smoothstep(-1.786,-.449,p.x)*(1.-smoothstep(.73,2.018,p.x)))
		points[i]=p
	data[Mesh.ARRAY_VERTEX]=points
	var fresh:=ArrayMesh.new()
	fresh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
	fresh.surface_set_material(0,timber.mesh.surface_get_material(0))
	timber.mesh=fresh
	# A pontoon fixed to the posts, two rubber fenders between hull and dock.
	var stop:=k.group(self,"Little berth",Vector3(7.013,DECK-.003,47.117))
	for j in [-1.,1.]:
		var end:=Vector3(0.,-.114,j*.546)
		k.box(stop,end,Vector3(1.03,.136,.14),"673c27")
		k.box(stop,end+Vector3(.16,-.127,0.),Vector3(.813,.121,.113),"32474b")
		k.rod(stop,end+UP*.037-Vector3.RIGHT*.441,end-UP*.217-Vector3.RIGHT*.441,.128,"382d30")
		for height in [-.084,.0]:
			k.rod(stop,end+UP*height-Vector3.RIGHT*.441,end+UP*(height+.019)-Vector3.RIGHT*.441,.132,"b67f47")
	for i in 8:
		var center:=Vector3(0.,-.035,.161*(i-3.5))
		k.box(stop,center,Vector3(.956,.066,.154),["ae6237","965133","ad683e","ac5935","ab6341"][i%5])
		for side in [-1.,1.]:
			var cap:=center+Vector3(.344*side,.034,.01*cos(i))
			k.ball(stop,cap,Vector3(.023,.004,.023),"644127")
			k.box(stop,center+Vector3(.092*side,.0334,.027*sin(2*i+side)),Vector3(.31+.11*sin(float(i)),.001,.004),"8b4d34",false)
	for j in [-1.,1.]:
		k.box(stop,Vector3(.016*j+.005,-.046,j*.633),Vector3(.911,.104,.037),"e5ab65")
	k.instance_fittings(stop)
	reflect(stop)
