extends SceneTree
## Reproducible play capture. Uses the title's guest visit, in-game controls
## and a following camera. Run at 24 fps with --write-movie.
var game
var pack
var frame:=-1
var first:Vector3
var mark:Vector3

func _initialize():
	call_deferred("begin")

func begin():
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	game.snow_day()
	game.field.active=false
	pack=game.climate.snow.pack
	game.hidden=true
	game.world_frame(.05)
	first=game.hero.position
	frame=0

func _process(_dt):
	if frame<0: return false
	if frame==264:
		frame=-1
		var ok:bool=pack.walkers.size()==1 and pack.walkers[0].hello>4.
		print("Snow day finished ",ok)
		game.leave(0 if ok else 1)
		return false
	if frame%24==0: print("Snow ",frame," ",game.hero.position," ",pack.hint())
	if frame in [15,30,131,178,225]: game.control("snow",true)
	if frame==57:
		game.cam.yaw=PI
		game.keys.steer=Vector2.UP
	if frame==82:
		game.keys.steer=Vector2.ZERO
	if frame==115:
		game.cam.yaw=.0
		game.keys.steer=Vector2.UP
	if frame==120: game.keys.steer=Vector2.ZERO
	if frame==144:
		game.keys.steer=Vector2.UP*.584
	if frame==168:
		game.keys.steer=Vector2.ZERO
		mark=pack.ball.position
	game.world_frame(1./24.)
	var p:Vector3=game.hero.position
	var t:=frame/24.
	if frame<63:
		game.cam.place(first+Vector3(-2.71+.16*t,1.03,.832-.14*t),first+Vector3(.0,.456,-.931),45.)
	elif frame<115:
		var focus:=p.lerp(first,.3)
		game.cam.place(first+Vector3(.791-.105*(t-3.),.731,-1.081),focus+Vector3(.0,.219,.0),44.)
	elif frame<169:
		game.cam.place(p+Vector3(-1.482-.08*sin(t),.732,-1.53),p+Vector3(.0,.277,-.286),41.)
	elif frame<222:
		game.cam.place(mark+Vector3(-1.512,.481,.24-.264*sin(t)),mark+Vector3(.0,.13,.211),45.)
	else:
		game.cam.place(mark+Vector3(1.574-.124*(t-9.),.481,.544),mark+Vector3(.0,.185,.211),44.)
	frame+=1
	return false
