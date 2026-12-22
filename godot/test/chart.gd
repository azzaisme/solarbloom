extends "res://test/jetty.gd"
func start() -> void:
	if args.size() and DisplayServer.get_name()!="headless":
		draw=true
		folder=args[0]
		DirAccess.make_dir_recursive_absolute(folder)
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	game.new_game(0)
	game.voyage.skip()
	game.voyage.skip()
	pour(.4)

func key(code:int):
	var e:=InputEventKey.new()
	e.keycode=code
	e.pressed=true
	game._input(e)
	e.pressed=false
	game._input(e)

func begin():
	await start()
	await photo("compass")
	key(KEY_M)
	var chart=game.chart
	expect(chart.visible and game.modal,"Open map")
	if not chart.visible: printerr(game.link.problem);game.leave(1);return
	expect(chart.places.size()==11,"Park and all districts")
	expect(chart.area().id=="saltwind","Saltwind")
	print("District ",chart.area())
	await photo("island")
	key(KEY_HOME)
	await photo("near")
	key(KEY_TAB)
	expect(game.ledger.content() and game.ledger.book.id=="district","Area book")
	await photo("district")
	game.go_back()
	key(KEY_M)
	chart.focus_at(Vector2(8.5,34.5))
	key(KEY_ENTER)
	expect(not game.frozen() and game.info.has("pin"),"A route")
	expect(game.guide.count>=3,"Route mesh")
	pour(.5)
	await photo("route")
	key(KEY_H)
	expect(not game.info.has("pin") and not game.guide.visible,"Put away guide")
	key(KEY_TAB)
	expect(game.ledger.content(),"Book")
	for i in game.ledger.book.rows.size():
		if game.ledger.book.rows[i].name=="Map": game.ledger.activate(i);break
	expect(game.chart.visible,"Map through field book")
	key(KEY_ESCAPE)
	expect(not game.frozen(),"Back from chart")
	print(passed," chart checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)
