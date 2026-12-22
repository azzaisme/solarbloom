extends SceneTree
## One continuous take made with normal play inputs. No debug inventory,
## automatic restoration, altered light, altered clock or camera overrides.
const Driver=preload("res://test/checks.gd")
const RATE=24
const LENGTH=350
var game
var driver:=Driver.new()
var frame:=0
var started:=false

func _initialize():
	call_deferred("begin")

func begin():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	driver.game=game
	var args:=OS.get_cmdline_user_args()
	if not args.is_empty(): samples(args[0])
	else: started=true

func step():
	if frame==6: driver.key(KEY_SPACE)
	if frame==48: driver.key(KEY_SPACE,false)
	if frame==74: driver.pressed(KEY_T)
	if frame==82:
		driver.expect(game.tour.subject==game.props.trellis,"Live view is following the current repair")
		driver.expect(not game.awake and not game.demo,"Local pulse only")
	if frame%48==0: print("Frame ",frame," Time ",game.t," Guide ",game.tour.showing)
	game.advance(1./RATE)
	frame+=1

func finish():
	started=false
	driver.expect(not game.demo and not game.awake and game.ready_count==8,"Eight free plots, dry pond")
	driver.expect(game.harvest.bin.scrap==0 and game.harvest.bin.seeds==0,"Preview supplied nothing")
	print("Player route. ",game.ready_count," plots. Water ",game.awake,". Preview ",game.demo,". Failures ",driver.failed.size())
	game.leave(0 if driver.failed.is_empty() else 1)

func _process(_delta):
	if started:
		if frame<LENGTH: step()
		else: finish()
	return false

func samples(dir:String):
	if DirAccess.make_dir_recursive_absolute(dir)!=OK:
		quit(1)
		return
	for i in [44,73,77,94,109,129,151,168,182,196,208,226,249,267,291,336,350]:
		while frame<i: step()
		await RenderingServer.frame_post_draw
		if root.get_texture().get_image().save_jpg(dir.path_join("detail-%03d.jpg"%i),.963)!=OK:
			quit(1)
			return
	finish()
