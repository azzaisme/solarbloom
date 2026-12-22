extends RefCounted
const Pace:=preload("res://garden/pace.gd")
## Shares the work of opening the game between a few processor cores. Each job
## only reads or builds something and returns it. Nothing touches the scene.

# Past four they only get in one another's way. Without a screen, Godot's
# stand-in for the graphics card can only make one mesh at a time.
static func hands()->int:
	return 1 if DisplayServer.get_name()=="headless" else clampi(OS.get_processor_count()/2,1,4)

# Sets the crew to work on a dictionary of jobs. The main core can get on with
# something else, and collects what they made later.
static func begin(jobs:Dictionary)->Dictionary:
	var order:={"names":jobs.keys(),"made":[],"task":-1}
	if jobs.is_empty(): return order
	order.made.resize(jobs.size())
	order.task=WorkerThreadPool.add_group_task(func(i:int): order.made[i]=jobs[order.names[i]].call(),jobs.size(),hands(),true)
	if DisplayServer.get_name()=="headless": WorkerThreadPool.wait_for_group_task_completion(order.task)
	return order

# Gives back what each job made, by name. Beat is called while any are still
# busy, so the opening picture keeps moving.
static func finish(order:Dictionary,beat:=Callable())->Dictionary:
	var out:={}
	if order.get("task",-1)<0: return out
	if DisplayServer.get_name()!="headless":
		# A frame has to pass each time round, because the crew hand their
		# finished shapes to the graphics chip through this core.
		while not WorkerThreadPool.is_group_task_completed(order.task):
			if beat.is_valid(): await beat.call(float(WorkerThreadPool.get_group_processed_element_count(order.task))/order.names.size())
			await (Engine.get_main_loop() as SceneTree).process_frame
		WorkerThreadPool.wait_for_group_task_completion(order.task)
	for i in order.names.size(): out[order.names[i]]=order.made[i]
	return out

static func share(jobs:Dictionary,beat:=Callable())->Dictionary:
	return await finish(begin(jobs),beat)

# Draws a tiny 3D picture with every effect the garden uses, before any other
# work begins. A graphics driver that has never seen the game prepares its
# recipes for them here. An Intel driver was seen to crash when models were
# being read at the same moment, so nothing else may run until this is done.
static var peeped:=false
static func peep():
	if peeped or DisplayServer.get_name()=="headless": return
	peeped=true
	var view:=SubViewport.new()
	view.size=Vector2i(640,360)
	view.own_world_3d=true
	Pace.smooth(view,.77)
	view.positional_shadow_atlas_size=1024
	view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	var air:=Environment.new()
	air.background_mode=Environment.BG_SKY
	air.sky=Sky.new()
	air.sky.sky_material=ProceduralSkyMaterial.new()
	air.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	air.fog_enabled=true
	air.glow_enabled=true
	air.ssao_enabled=true
	air.ssil_enabled=true
	air.adjustment_enabled=true
	var eye:=Camera3D.new()
	eye.environment=air
	eye.position.z=3.
	view.add_child(eye)
	var sun:=DirectionalLight3D.new()
	sun.shadow_enabled=true
	sun.rotation.x=-1.
	view.add_child(sun)
	var lamp:=OmniLight3D.new()
	lamp.shadow_enabled=true
	lamp.omni_shadow_mode=OmniLight3D.SHADOW_DUAL_PARABOLOID
	lamp.position=Vector3(1.,1.,1.)
	view.add_child(lamp)
	var block:=MeshInstance3D.new()
	block.mesh=BoxMesh.new()
	view.add_child(block)
	(Engine.get_main_loop() as SceneTree).root.add_child(view)
	for i in 3: await RenderingServer.frame_post_draw
	view.queue_free()

# Every shader is made ready early, and stays ready if the garden is opened
# again. The sharpened picture needs to know how things move, and for that
# Godot makes a second version of each one, which only the main core can do.
static var paints:=[]
static var pots:=[]
static func inks(beat:=Callable(),until:=Callable()):
	if DisplayServer.get_name()=="headless" or (pots.is_empty() and not paints.is_empty()): return
	if paints.is_empty():
		for folder in ["garden/","plants/","water/","world/","play/","coast/","wildlife/","story/"]:
			for file in ResourceLoader.list_directory("res://"+folder):
				if file.ends_with(".gdshader"): pots.append("res://"+folder+file)
	var since:=Time.get_ticks_msec()
	while not pots.is_empty():
		if until.is_valid() and until.call(): return
		var m:=ShaderMaterial.new()
		m.shader=load(pots.pop_front())
		paints.append(m)
		if beat.is_valid() and Time.get_ticks_msec()-since>90:
			await beat.call(float(paints.size())/(paints.size()+pots.size()))
			since=Time.get_ticks_msec()

# Reads models and sounds from disk, several at a time, before anything needs
# them. Whoever keeps the list keeps them ready.
static var reading:={}
static func fetch():
	if DisplayServer.get_name()=="headless" or not reading.is_empty(): return
	var jobs:={}
	for place in [["",".glb"],["island/",".glb"],["park/",".glb"],["visitors/",".glb"],["intro/",".ogg"],["sound/",".ogg"],["island/",".ogg"]]:
		for file in ResourceLoader.list_directory("res://art/"+place[0]):
			var path:String="res://art/"+place[0]+file
			if file.ends_with(place[1]): jobs[path]=func()->Resource: return load(path)
	reading=begin(jobs)
