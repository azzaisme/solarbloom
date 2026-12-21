extends SceneTree
var game
var args=OS.get_cmdline_user_args()
var folder:String=args[0] if args.size()>0 else "/tmp/sb-stills"
func _initialize():
	call_deferred("shot")
func shot():
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	var coast=game.coast
	var cam=game.cam
	var out=[
		["bay",Vector3(1.15,-2.54,70.52),Vector3(2.5,-2.445,57.12),40.,0.],
		["arrive",Vector3(11.67,-1.71,43.44),Vector3(6.65,-3.28,47.66),36.,.93],
		["wake",Vector3(5.493,-3.152,45.283),Vector3(6.13,-3.226,46.90),25.,1.],
		["climb",Vector3(5.14,-2.77,44.43),Vector3(6.75,-3.,46.99),32.,1.],
		["jetty",Vector3(6.61,-1.72,49.11),Vector3(8.5,-3.13,45.5),46.,1.],
		["steps",Vector3(8.81,.38,20.7),Vector3(9.,.4,13.3),45.,1.],
		["island",Vector3(8.,219.,8.05),Vector3(8.,0.,8.),54.,1.]]
	DirAccess.make_dir_recursive_absolute(folder)
	for item in out:
		var what:String=item[0]
		if args.size()>1 and not args.has(what): continue
		game.sun.dawn=1. if what!="island" else .0
		game.sun.distance_fog=1.
		coast.sail(5.,item[4],1. if item[4]<1. else 0.)
		var seated:bool=what in ["bay","arrive","climb","wake"]
		game.hero.position=coast.keel+Vector3(0.,.129,-.076) if seated else coast.ARRIVAL
		game.hero.body.rotation.y=PI-.27 if what=="climb" else PI+.51 if seated else PI
		game.hero.play("sit" if seated else "idle",1.)
		game.hero.update(2.,.7,1.,0.)
		cam.far=511.
		cam.place(item[1],item[2],item[3])
		cam.close_focus(what=="wake")
		game.stage(5.)
		for i in 2: await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_jpg(folder+"/"+what+".jpg",.966)
		print(what," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
	game.leave()
