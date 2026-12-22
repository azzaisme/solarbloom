extends SceneTree
## Record the manual route, in four shots. Travel and repeated harvests are
## advanced off camera by the same walking and input helpers as the test.
## No preview key, free inventory, debug water or time scaling during shots.
const Driver=preload("res://test/checks.gd")
const RATE=24
const HARVEST=8*RATE
const DELIVER=HARVEST+78
const POND=DELIVER+157
const LENGTH=POND+226
var game
var route:=Driver.new()
var frame:=0
var samples:=false
var started:=false
var origin:Vector3
var aim:Vector3
var initial_fov:float

func _initialize():
	samples="--frames" in OS.get_cmdline_user_args()
	call_deferred("begin")

func begin():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	route.game=game
	origin=game.cam.position
	aim=game.cam.focus
	initial_fov=game.cam.fov
	if samples:
		contact()
	else:
		started=true

func skip_to_scrap():
	game.sounds.enabled=false
	route.go(7.43,11.65)
	route.go(8.42,10.29)
	game.sounds.enabled=true
	route.expect(game.nearby().get("id")=="gather","Ready to gather on camera")

func skip_to_spring():
	game.sounds.enabled=false
	route.go(8.58,11.55)
	route.go(10.67,11.51)
	route.hold()
	route.go(11.78,11.52)
	route.gather("scrap",4)
	route.go(11.41,12.61)
	route.gather("seeds",2)
	route.go(11.36,14.82)
	route.hold()
	route.go(13.39,13.13)
	route.hold()
	route.go(14.56,10.73)
	route.hold()
	route.go(12.41,9.12)
	route.hold()
	route.go(10.47,8.79)
	route.go(9.86,8.15)
	game.sounds.enabled=true
	game.sounds.clocks.clear()
	game.sounds.last_step=game.hero.walk_distance
	route.expect(game.can_wake(),"Earned the fountain")
	print("Before delivery ",game.ready_count," tiles, ",game.harvest.bin)

func record():
	if frame==8: route.key(KEY_SPACE)
	if frame==50: route.key(KEY_SPACE,false)
	if frame==HARVEST: skip_to_scrap()
	if frame==HARVEST+8: route.key(KEY_E)
	if frame==HARVEST+32: route.key(KEY_E,false)
	if frame==DELIVER: skip_to_spring()
	if frame==DELIVER+15: route.pressed(KEY_E)
	if not route.failed.is_empty():
		quit(1)
		started=false
		return
	if frame>=67:
		game.hidden=true
		game.cam.shot=0
	if frame>=POND:
		var k:=smoothstep(0.,1.,(frame-POND)/191.)
		game.cam.place(Vector3(4.31,1.63,14.43).lerp(Vector3(2.219,.239,13.194),k),Vector3(2.56,-.28,12.).lerp(Vector3(1.738,.044,12.67),k),lerpf(52.,46.,k))
	elif frame>=DELIVER:
		var k:=smoothstep(0.,1.,(frame-DELIVER)/156.)
		game.cam.place(Vector3(11.96,1.81,9.77).lerp(Vector3(9.226,2.14,10.887),k),Vector3(8.43,.598,8.).lerp(Vector3(8,.721,8),k),lerpf(41.,45.,k))
	elif frame>=HARVEST:
		var k:=smoothstep(.0,1.,(frame-HARVEST)/77.)
		game.cam.place(Vector3(9.808,1.021,9.085).lerp(Vector3(9.87,.63,9.487),k),Vector3(8.45,.365,9.85),43.)
	elif frame>=67:
		var k:=smoothstep(.0,1.,(frame-67)/92.)
		var a:=smoothstep(.0,1.,(frame-67)/124.)
		game.cam.place(origin.lerp(Vector3(5.265,.851,13.602),k)+Vector3(.21,0,-.07)*a,aim.lerp(Vector3(4.946,.805,11.36),a),lerpf(initial_fov,53.,k))
	game.advance(1./RATE)
	frame+=1

func _process(_delta):
	if started:
		if frame<LENGTH: record()
		else:
			started=false
			game.leave(0 if game.pond.frog.visible else 1)
	return false

func contact():
	var dir:=ProjectSettings.globalize_path("user://review")
	DirAccess.make_dir_recursive_absolute(dir)
	var n:=0
	for age in [1.29,2.09,2.79,3.4,4.2,4.99,5.78,6.68,7.97,8.28,8.59,9.71,10.9,11.3,12.3,13.5,14.2,15.6,16.87,17.86,18.9,19.85,21.12,22.57,24.27,25.6]:
		while frame<roundi(age*RATE): record()
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_jpg(dir.path_join("restore-%02d.jpg"%n),.93)
		print("Snapshot ",n," ",age," ",game.t," shots ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
		n+=1
	print("Recorded ",frame," frames. ",route.passed," checks. Failures ",route.failed.size())
	game.leave(0 if game.pond.frog.visible else 1)
