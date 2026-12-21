extends SceneTree
## Captures the park directly from its viewport. Pass an existing output path
## after --, or find the images under user://review.
var game
var folder:String

func _initialize():
	var args:=OS.get_cmdline_user_args()
	folder=ProjectSettings.globalize_path("user://review") if args.is_empty() else args[0]
	if DirAccess.make_dir_recursive_absolute(folder)!=OK:
		printerr("Cannot create ",folder)
		quit(1)
		return
	call_deferred("capture")

func photo(label:String):
	game.sync(0.)
	await RenderingServer.frame_post_draw
	var picture:=root.get_texture().get_image()
	var out:=folder.path_join(label+".png")
	var err:=picture.save_png(out)
	if err!=OK:
		printerr("Capture error ",err," at ",out)
		quit(1)
		return
	print(label,"  ",picture.get_size(),"  ",game.ready_count," patches  ",game.cam.position,"  ",game.cam.fov," degrees")
	if label in ["dry-0","wet-0","wet-8"]:
		print("Draw calls ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," primitives ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," GPU bytes ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED))

func capture():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	game.advance(1./60.)
	await photo("play-dry")
	game.hidden=true
	for i in [0,3,4,8,9,11]:
		game.cam.from(i)
		await photo("dry-"+str(i))
	game.cam.from(0)
	game.watch()
	for j in 480: game.advance(1./24.)
	if game.ready_count!=216 or game.props.trellis.ready_at()>game.t:
		printerr("Invalid reference state")
		quit(1)
		return
	for i in [0,3,4,5,9,11,8,10,6,2]:
		game.cam.from(i)
		await photo("wet-"+str(i))
	game.cam.place(Vector3(3.58,.891,6.09),Vector3(3.5,.82,4.619),54)
	await photo("workshop")
	game.cam.from(-1)
	game.cam.follow(game.hero.position,0.,true)
	game.hidden=false
	await photo("play-wet")
	game.hidden=true
	game.sun.target=0.
	for j in 78: game.advance(1./24.)
	for i in [3,8,11]:
		game.cam.from(i)
		await photo("dusk-"+str(i))
	print("Complete ",folder)
	game.leave()
