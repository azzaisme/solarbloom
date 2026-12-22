extends SceneTree
## Detail study using the same pergola, flower clock and camera as play.
func _initialize():
	call_deferred("run")

func run():
	var out:=OS.get_cmdline_user_args()
	var dir:=ProjectSettings.globalize_path("user://review") if out.is_empty() else out[0]
	if DirAccess.make_dir_recursive_absolute(dir)!=OK:
		quit(1)
		return
	var game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_process_input(false)
	game.hidden=true
	game.watch()
	var arbor=game.props.trellis
	var hero:int=arbor.study_flower()
	if hero<0:
		printerr("No raceme available for macro study")
		quit(1)
		return
	var p:Vector3=arbor.racemes[hero][1]
	var target:Vector3=arbor.flower_center(hero)
	game.cam.shot=0
	game.cam.place(target+Vector3(-.17,.006,.597),target,42.)
	game.cam.close_focus(true)
	var first:float=arbor.petal_at(hero-1)
	var last:float=arbor.petal_at(hero)
	print("Focus ",hero," at ",p," ",first," to ",last,"  ",arbor.count," ",arbor.racemes.size())
	for sec in [first-1.26,first-.606,first-.294,first+.28,last-.287,last+.07,last+1.41]:
		while game.t<sec: game.advance(minf(1./24.,sec-game.t))
		game.cam.close_focus(true)
		await RenderingServer.frame_post_draw
		var label:="blossom-%05d.jpg"%[roundi(sec*100.)]
		if root.get_texture().get_image().save_jpg(dir.path_join(label),.982)!=OK:
			quit(1)
			return
		print("Saved ",label)
	game.leave()
