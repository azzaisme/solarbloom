extends SceneTree
## A single, local held pulse. The gardener walks to the far end of the
## trellis first. Camera move only, with the same input and timing as play.
const Driver=preload("res://test/checks.gd")
const RATE=24
const LENGTH=360
var game
var frame:=0
var driver:=Driver.new()
var started:=false

func _initialize():
	call_deferred("begin")

func begin():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	driver.game=game
	game.sounds.enabled=false
	driver.go(6.604,11.42)
	driver.go(6.627,8.14)
	driver.go(4.399,8.137)
	driver.tick(.31)
	if not driver.failed.is_empty():
		quit(1)
		return
	game.sounds.last_step=game.hero.walk_distance
	game.sounds.enabled=true
	game.cam.shot=8
	game.hidden=true
	shot(0.)
	game.sync(0.)
	if "--frames" in OS.get_cmdline_user_args(): sheets()
	else: started=true

func shot(t:float):
	var rise:=smoothstep(2.37,6.881,t)
	var across:=smoothstep(2.54,11.34,t)
	var retreat:=smoothstep(10.,14.65,t)
	var shift:=sin(PI*across)
	var p:=Vector3(2.299,.627,8.12)+Vector3(1.116*across-.951*retreat,.198*rise,.31*shift-.157*retreat)
	var aim:=Vector3(4.412,.552,8.044).lerp(Vector3(4.22,1.318,7.426),rise)
	aim=aim.lerp(Vector3(4.582,.828,8.021),retreat)
	game.cam.place(p,aim,52.+rise*1.8+retreat*2.)

func step():
	if frame%48==0: print("Frame ",frame)
	if frame==6: driver.key(KEY_SPACE)
	if frame==47: driver.key(KEY_SPACE,false)
	if frame==259: driver.pressed(KEY_N)
	shot(frame/24.)
	game.advance(1./24.)
	frame+=1

func _process(_delta):
	if started:
		if frame<LENGTH: step()
		else:
			print("Single pulse. ",game.ready_count," plots. Water ",game.awake,". Preview ",game.demo)
			started=false
			game.leave(0 if game.props.clock<game.t and not game.awake else 1)
	return false

func sheets():
	var dir:=ProjectSettings.globalize_path("user://review")
	DirAccess.make_dir_recursive_absolute(dir)
	for i in [5,43,63,79,93,118,139,163,184,205,239,267,303,348]:
		while frame<i: step()
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_jpg(dir.path_join("canopy-%03d.jpg"%i),.97)
		print(frame," ",game.t-game.props.clock," ",game.ready_count)
	game.leave(0 if game.props.clock<game.t and not game.awake else 1)
