extends "res://test/recovery.gd"
## One uncut take from delivery. The route, resources, first pressure and
## wildlife all come from playing. The only camera instruction is a T press.
const LAST_FRAME=386

func begin():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	route.game=game
	game.sounds.enabled=false
	route.hold()
	skip_to_scrap()
	game.sounds.enabled=false
	route.gather("scrap",2)
	skip_to_spring()
	if not route.failed.is_empty():
		quit(1)
		return
	if samples: contact()
	else: started=true

func record():
	if frame==11: route.pressed(KEY_E)
	if frame==28: route.pressed(KEY_T)
	if frame==78: route.expect(game.tour.showing and game.tour.well_at==game.pond.began,"Camera on pump")
	if frame%48==0: print("Frame ",frame,"  water age ",game.t-game.pond.began,"  camera ",game.cam.shot)
	game.advance(1./RATE)
	frame+=1

func _process(_delta):
	if started:
		if frame<LAST_FRAME: record()
		else: finish()
	return false

func finish():
	started=false
	route.expect(game.pond.on_pad and game.pond.landed,"Frog reached pad")
	route.expect(not game.tour.showing and not game.demo,"Player in control")
	print("Frames ",frame," Checks ",route.passed," Failures ",route.failed.size())
	game.leave(0 if route.failed.is_empty() else 1)

func contact():
	var dir:String=OS.get_cmdline_user_args()[-1]
	if DirAccess.make_dir_recursive_absolute(dir)!=OK:
		quit(1)
		return
	for i in [8,24,31,58,82,97,106,115,124,136,146,158,178,207,240,264,281,291,297,302,306,312,322,348,365,386]:
		while frame<i: record()
		await RenderingServer.frame_post_draw
		if root.get_texture().get_image().save_jpg(dir.path_join("spring-%03d.jpg"%i),.964)!=OK:
			quit(1)
			return
	finish()
