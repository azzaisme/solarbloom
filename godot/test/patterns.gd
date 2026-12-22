extends SceneTree
## The real factory in a small studio. Camera, light and room stay fixed.
const Factory=preload("res://world/fabricate.gd")
const Kit=preload("res://garden/kit.gd")
var k:=Kit.new()
var f:=Factory.new()
var items:={}
var state:=0

func _initialize():
	call_deferred("study")

func study():
	var stage:=Node3D.new()
	root.add_child(stage)
	f.setup(self)
	for row in [["patternrug",Vector2(2,2),Vector3(.0,.0,.6)],["armchair",Vector2.ONE,Vector3(-.17,.032,.09)],
			["floorlamp",Vector2.ONE,Vector3(.518,.028,-.131)],["pottedtree",Vector2.ONE,Vector3(-.996,.0,-.537)],
			["clock",Vector2.ONE,Vector3(1.339,.0,-.356)],["pot",Vector2.ONE,Vector3(-1.51,.0,.238)]]:
		var part:=f.build(stage,row[0],row[2],row[1])
		f.mementos.foot(part,row[0])
		items[row[0]]=part
	items.armchair.rotation.y=-.3
	items.clock.rotation.y=-.25
	f.mementos.timepiece([items.clock.get_node("Time/Hour"),items.clock.get_node("Time/Minute"),items.clock.get_node("Pendulum")],{"hour":10,"minute":9},4.45)
	for i in 16:
		k.box(stage,Vector3(0,-.081,i*.3-1.3),Vector3(9.,.161,.298),Color("976147").lightened(.067*sin(i*98.)))
	k.box(stage,Vector3(.0,1.13,-1.231),Vector3(10.,4.1,.147),"d4b689")
	k.box(stage,Vector3(.0,.121,-1.093),Vector3(10.,.237,.172),"43594b")
	for h in [.0,.21,.259]:
		k.box(stage,Vector3(.0,h,-.994),Vector3(10.,.039,.068),"836343")
	var light:=DirectionalLight3D.new()
	stage.add_child(light)
	light.light_color=Color("ffe7bf")
	light.light_energy=.678
	light.shadow_enabled=true
	light.directional_shadow_max_distance=9.
	light.look_at(Vector3(.79,-.68,-.54))
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("fbebd1")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("efecff")
	env.ambient_light_energy=.398
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure=.796
	var cam:=Camera3D.new()
	cam.environment=env
	stage.add_child(cam)
	cam.position=Vector3(-.13,1.984,4.31)
	cam.look_at(Vector3(0,.641,.112))
	cam.fov=31.7
	RenderingServer.global_shader_parameter_set("garden_time",4.2)
	if DisplayServer.get_name()!="headless" and not OS.get_cmdline_user_args().is_empty():
		var path:=OS.get_cmdline_user_args()[0]
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		state=root.get_texture().get_image().save_jpg(path,.98)
	f.dispose()
	quit(state)
