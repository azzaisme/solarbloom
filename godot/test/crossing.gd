extends SceneTree
## Capture with --fixed-fps 24 --write-movie /tmp/crossing.avi
## An optional pair of scene numbers after -- trims to a range of beats.
var game
var movie
var start_at:=.0
var until:=.0
var frame:=0
var running:=false
func _initialize():
	call_deferred("begin")
func begin():
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	movie=game.voyage
	var args:=OS.get_cmdline_user_args()
	start_at=movie.starts[int(args[0])] if args.size()>0 else .0
	until=movie.starts[int(args[1])] if args.size()>1 else movie.starts[13]
	movie.begin(false,start_at)
	running=true

func _process(_dt):
	if not running: return false
	var clock:=start_at+frame/24.
	if frame%48==0: print("Frame ",frame,"  ",clock,"  ",movie.TITLES[movie.phase])
	if clock>=until:
		running=false
		movie.finish()
		print("The boat is moored. ",frame," frames.")
		game.leave()
	else:
		movie.seek(clock,1./24.)
		frame+=1
	return false
