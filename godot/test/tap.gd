extends SceneTree
## Match the PlayCanvas transfer shot. One Space press in a fresh garden.
const Driver=preload("res://test/checks.gd")
const RATE=24
const STEPS=180
var game
var driver:=Driver.new()

func _initialize():
	call_deferred("record")

func record():
	var args:=OS.get_cmdline_user_args()
	if args.is_empty() or DirAccess.make_dir_recursive_absolute(args[0])!=OK:
		printerr("Supply an output directory after --")
		quit(1)
		return
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	game.sounds.enabled=false
	game.hero.body.rotation.y=-PI*.5
	game.cam.from(3)
	game.hidden=true
	driver.game=game
	for i in STEPS:
		if i==16:
			driver.pressed(KEY_SPACE)
			print("Tile ",game.held_target," onset ",game.t)
			driver.expect(game.held_target==11*16+4,"Matching willow target")
		game.advance(1./RATE)
		if args.size()>1 and i not in [0,17,22,32,39,50,65,82,99,114,146,179]: continue
		await RenderingServer.frame_post_draw
		var picture:=root.get_texture().get_image()
		if picture.save_jpg(args[0].path_join("tap-%03d.jpg"%i),.976)!=OK:
			quit(1)
			return
		if i%20==0: print("Frame ",i,"  ",picture.get_size(),"  ",game.ready_count," plots  ",game.cam.position)
	driver.expect(game.ready_count==1 and not game.demo and not game.awake,"Only one restored plot")
	print("Recorded ",game.t," s. Failures ",driver.failed.size())
	game.leave(0 if driver.failed.is_empty() else 1)
