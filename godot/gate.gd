extends Node
## The first thing that runs. It puts the opening picture up at once, then
## fetches the island behind it.
const Crew:=preload("res://garden/crew.gd")
const ISLAND:="res://island.tscn"

func _ready():
	if DisplayServer.get_name()=="headless":
		get_tree().change_scene_to_file.call_deferred(ISLAND)
		return
	var cover:=preload("res://ui/arrival.gd").new()
	cover.label="Finding the island"
	add_child(cover)
	await RenderingServer.frame_post_draw
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("Opening ... first picture at ",Time.get_ticks_msec()," ms")
	await Crew.peep()
	# One core reads the scripts and a few read the models. Meanwhile this one
	# readies shaders, which no other core can do. The island does the rest.
	ResourceLoader.load_threaded_request(ISLAND)
	Crew.fetch()
	var move:=func(part:float):
		cover.stage=.05*part
		cover.queue_redraw()
		await get_tree().process_frame
	await Crew.inks(move,func()->bool: return ResourceLoader.load_threaded_get_status(ISLAND)!=ResourceLoader.THREAD_LOAD_IN_PROGRESS)
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("READY ",Crew.paints.size()," shaders done at ",Time.get_ticks_msec()," ms, models read ",WorkerThreadPool.get_group_processed_element_count(Crew.reading.task)," of ",Crew.reading.names.size())
	while ResourceLoader.load_threaded_get_status(ISLAND)==ResourceLoader.THREAD_LOAD_IN_PROGRESS: await get_tree().process_frame
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("READY scripts done at ",Time.get_ticks_msec()," ms")
	get_tree().change_scene_to_packed(ResourceLoader.load_threaded_get(ISLAND))
