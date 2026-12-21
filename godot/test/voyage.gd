extends SceneTree
## Run headless for continuity checks. With a folder, renders frames by beat.
const FRAMES={
	"city":[0,4.],"old":[1,12.],"desk":[2,17.],"paint":[3,3.],"mist":[4,.755],"lantern":[4,3.5],
	"cliffs":[5,1.504],"flight":[5,3.83],"peek":[5,5.647],"off":[5,7.317],"alongside":[6,2.75],
	"bump":[7,.255],"sleep":[7,.931],"blink":[7,2.05],"open":[8,1.47],"look":[8,3.6],
	"heave":[9,.74],"slip":[9,1.327],"rail":[9,2.42],"tip":[9,2.84],"plank":[9,3.41],
	"landing":[9,3.905],"step":[9,3.94],"post":[9,4.196],"walk":[9,4.83],"tilt":[10,.66],"stoop":[10,1.232],"paper":[10,2.084],"note":[11,8.85],"turn":[12,.97],"end":[12,3.53]}
var game
var movie
var args=OS.get_cmdline_user_args()
var failed:=0
var checks:=0
func _initialize():
	call_deferred("run")

func check(ok:bool,reason:String):
	checks+=1
	if ok: return
	failed+=1
	if failed<7: push_error(reason)

func run():
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	movie=game.voyage
	movie.scrubbing=true
	movie.begin()
	if DisplayServer.get_name()=="headless":
		validate()
	else:
		DirAccess.make_dir_recursive_absolute(args[0])
		for label in FRAMES:
			if args.size()>1 and not label in args: continue
			var item=FRAMES[label]
			var at:float=movie.starts[item[0]]+item[1]
			movie.seek(at-.143,.02,true)
			for i in 5: movie.seek(at-.128+i*.032,.032)
			for j in 2: await RenderingServer.frame_post_draw
			check(root.get_texture().get_image().save_jpg(args[0]+"/"+label+".jpg",.974)==OK,"Write "+label)
			print("Still ",label,"  ",movie.phase," ",snapped(movie.elapsed,.01))
	print(checks," voyage checks passed. ",failed," failed.")
	game.leave(0 if failed==0 else 1)

func validate():
	for frame in 1380:
		movie.seek(movie.starts[4]+frame/30.,1./30.)
		var pos:Vector3=game.hero.position
		check(pos.is_finite() and game.cam.position.is_finite(),"Actor and camera finite")
		check(pos.y>=game.land.SEA,"Feet never below the sea")
		check(game.hero.body.global_transform.basis.determinant()>0.8,"Body retains its proportions")
		if movie.phase==9 or movie.phase==10:
			var eye:=Vector2(game.cam.position.x,game.cam.position.z)
			var head:=Vector2(pos.x,pos.z)
			var post:=Vector2(7.42,46.)
			var gap:=Geometry2D.get_closest_point_to_segment(post,eye,head).distance_to(post)
			check(gap>.229,"Clear the mooring post, "+str(gap)+"m at "+str(movie.clock))
		if movie.phase==9 and movie.elapsed>5.13: check(pos.distance_to(game.coast.ASHORE)<.001,"On the planks")
	check(game.voyage.video.paper.visible,"V07 on paper")
	movie.seek(movie.starts[12]+3.599)
	var before:Vector3=game.cam.position
	movie.advance(.05)
	check(game.cam.position.distance_to(before)<.023,"Match cut to play")
	for i in 11:
		movie.begin(false,movie.starts[i]+.36)
		movie.press(true)
		movie.advance(.9)
		check(movie.phase==11 and movie.active and movie.video.paper.visible,"Hold takes the player to the page")
		movie.press(false)
		check(movie.phase==11,"Releasing a hold keeps the page open")
		movie.press(true)
		movie.press(false)
		movie.advance(3.61)
		check(movie.at_controls and not movie.active and not movie.note.visible and not movie.video.visible,"Hand over after "+str(i))
		check(game.hero.position.distance_to(game.coast.ARRIVAL)<.001,"Ashore after "+str(i))
	movie.begin()
	movie.press(true)
	movie.advance(.161)
	movie.press(false)
	check(movie.phase==1,"Tap skips one line")
	movie.finish()
