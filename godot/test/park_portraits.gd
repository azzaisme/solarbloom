extends "res://test/arrange.gd"
## Capture the same two lenses on the island using tools/check.mjs fixtures.
const LENSES=[
	["court",Vector3(4.15,1.48,12.56),Vector3(7.36,.76,8.29),47.],
	["bank",Vector3(1.14,1.46,14.96),Vector3(3.79,.46,10.71),52.]
]

func begin():
	await start()
	game.quality(false)
	var output=OS.get_environment("PARK_STILLS")
	DirAccess.make_dir_recursive_absolute(output)
	for state in ["bare","partial","gold","night"]:
		var fixture="warm-evening" if state=="night" else "weather-sunset"
		var path=OS.get_environment("GARDEN_CASES").path_join(fixture+".json")
		var save=JSON.parse_string(FileAccess.get_file_as_string(path))
		if state in ["bare","partial"]:
			save.salvage.tier=0
			save.tiles={}
			if state=="partial":
				var early=JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("GARDEN_CASES").path_join("earned-tier-1.json")))
				save.tiles=early.tiles
			save.time=720.
		save.bot={"roofId":"g","x":5.45,"z":10.74,"facing":2.36}
		var reply=game.link.call_sim({"op":"load","save":JSON.stringify(save)})
		assert(not reply.has("error"))
		game.enter(0,reply)
		game.hidden=true
		game.field.active=false
		game.field.hide()
		game.intent.hide()
		pour(1.8)
		print(state," ",game.info.hour," daylight ",game.sun.day," green ",game.live.restored.size()," ",game.hero.position)
		for lens in LENSES:
			game.cam.place(lens[1],lens[2],lens[3])
			game.stage(game.t)
			for j in 2:await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_jpg(output.path_join(state+"-"+lens[0]+".jpg"),.944)
			print(lens[0]," ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
	quit()
