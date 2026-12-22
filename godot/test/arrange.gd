extends "res://test/workshop.gd"
## Use saves prepared by tools/check.mjs to visit later chapters. These are
## development files, never loaded by a game or included in packaged builds.
func arrive(id:String):
	if args.size() and DisplayServer.get_name()!="headless":
		draw=true
		folder=args[0]
		DirAccess.make_dir_recursive_absolute(folder)
	var fixtures:=OS.get_environment("GARDEN_CASES")
	if fixtures=="": fixtures="/tmp/sb-cases"
	var path:=fixtures.path_join(id+".json")
	if not FileAccess.file_exists(path):
		printerr("Generate fixtures first with node tools/check.mjs ",fixtures)
		quit(1)
		return
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	if not game.link.instance: expect(game.link.boot(),"Simulation ready")
	var reply=game.link.call_sim({"op":"load","save":FileAccess.get_file_as_string(path)})
	expect(not reply.has("error"),"Load "+id+" "+str(reply.get("error","")))
	if reply.has("error"):
		printerr(reply)
		quit(1)
		await process_frame
	game.enter(0,reply)
	pour(.51)
	expect(game.playing and not game.voyage.active,"Open "+id)

func choose_word(text:String):
	for i in game.ledger.book.get("rows",[]).size():
		if str(game.ledger.book.rows[i].name).begins_with(text):
			game.ledger.activate(i)
			return
	expect(false,"No button "+text)

func finish(subject:String):
	print(passed," ",subject," checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)

func reopen(id:String):
	var fixtures:=OS.get_environment("GARDEN_CASES")
	if fixtures=="": fixtures="/tmp/sb-cases"
	var path:=fixtures.path_join(id+".json")
	var reply=game.link.call_sim({"op":"load","save":FileAccess.get_file_as_string(path)})
	expect(not reply.has("error"),"Reopen "+id+" "+str(reply.get("error","")))
	game.enter(0,reply)
	pour(.32)
