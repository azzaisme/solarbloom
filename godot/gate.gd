extends Node
## The first thing that runs. It puts the title screen up at once, then fetches
## the island behind it.
const Crew:=preload("res://garden/crew.gd")
const ISLAND:="res://island.tscn"
var leaving:=false

func _ready():
	if DisplayServer.get_name()=="headless":
		get_tree().change_scene_to_file.call_deferred(ISLAND)
		return
	get_tree().auto_accept_quit=false
	# A run that was told what to open has no use for a menu.
	var cover
	if Array(OS.get_cmdline_user_args()).any(func(word:String)->bool: return word in ["--start","--test","--park","--tour","--island-test"]):
		cover=preload("res://ui/arrival.gd").new()
		add_child(cover)
	else:
		var porch:=preload("res://ui/porch.gd").new()
		get_tree().root.add_child.call_deferred(porch)
		cover=porch.boat
		await porch.ready
	cover.label="Finding the island"
	await RenderingServer.frame_post_draw
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("Opening ... first picture at ",Time.get_ticks_msec()," ms")
	get_tree().root.disable_3d=not Crew.fresh
	await Crew.peep()
	if leaving: return
	# One core reads the scripts, two mix the paints and a few read the models.
	# The island puts itself together as soon as its scripts are here.
	ResourceLoader.load_threaded_request(ISLAND)
	Crew.mix()
	Crew.fetch()
	while ResourceLoader.load_threaded_get_status(ISLAND)==ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		cover.stage=Crew.bar(.25*Crew.read())
		if cover.is_visible_in_tree(): cover.queue_redraw()
		await get_tree().process_frame
	if leaving: return
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("READY scripts done at ",Time.get_ticks_msec()," ms")
	# Another core puts the island's parts together and reads its map, which take
	# a second or more between them. Nothing is in the scene until it is done.
	var parts:PackedScene=ResourceLoader.load_threaded_get(ISLAND)
	var builder:=Thread.new()
	builder.start(func()->Node:
		var island:=parts.instantiate()
		island.land.load_plan(island.k)
		return island)
	while builder.is_alive(): await get_tree().process_frame
	if leaving: return
	get_tree().change_scene_to_node(builder.wait_to_finish())

func _notification(what:int):
	if what==NOTIFICATION_WM_CLOSE_REQUEST: leave()

func leave():
	if leaving: return
	leaving=true
	Crew.halt()
