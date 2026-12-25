extends "res://test/arrange.gd"
## Takes the picture of the bay that the title screen opens on. Run it again,
## with a screen, whenever the bay changes. Args: the folder to write it in.
func begin():
	# Straight from opening, as a player sees it. No garden has been started.
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	game.pace.fixed=0
	game.quality(false)
	root.borderless=true
	root.size=Vector2i(3440,1440)
	game.title()
	game.ledger.close()
	game.same_moment()
	for i in 90:
		game.title_scene(0.)
		await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0].path_join("morning.png"))
	print("READY picture ",root.size)
	quit(0)
