extends Node
## The first thing that runs. It puts the opening picture up at once, then
## fetches the island behind it.
const Crew:=preload("res://garden/crew.gd")
const ISLAND:="res://island.tscn"
var leaving:=false

func _ready():
	if DisplayServer.get_name()=="headless":
		get_tree().change_scene_to_file.call_deferred(ISLAND)
		return
	get_tree().auto_accept_quit=false
	var cover:=preload("res://ui/arrival.gd").new()
	cover.label="Finding the island"
	add_child(cover)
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
		cover.queue_redraw()
		await get_tree().process_frame
	if leaving: return
	if OS.has_environment("GARDEN_BOOT_PROFILE"): print("READY scripts done at ",Time.get_ticks_msec()," ms")
	get_tree().change_scene_to_packed(ResourceLoader.load_threaded_get(ISLAND))

func _notification(what:int):
	if what!=NOTIFICATION_WM_CLOSE_REQUEST or leaving: return
	leaving=true
	Crew.halt()
