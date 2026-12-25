extends "res://test/arrange.gd"
## The title screen that stands while the island is built. Its menu has to work
## with no island there, and pass on what was chosen once there is one.
const Porch:=preload("res://ui/porch.gd")
const Crew:=preload("res://garden/crew.gd")
var porch
var before:=PackedByteArray()

func press(code:int):
	var e:=InputEventKey.new()
	e.keycode=code
	e.physical_keycode=code
	e.pressed=true
	porch._input(e)

func choose(text:String):
	for i in porch.ledger.book.get("rows",[]).size():
		if str(porch.ledger.book.rows[i].name).begins_with(text):
			porch.ledger.activate(i)
			return
	expect(false,"No button "+text)

func page()->String: return porch.ledger.book.get("id","")

func stand():
	porch=Porch.new()
	root.add_child(porch)

func begin():
	# Options are written to the player's file, so it is put back afterwards.
	if FileAccess.file_exists("user://options.cfg"): before=FileAccess.get_file_as_bytes("user://options.cfg")
	stand()
	expect(Porch.up==porch and page()=="title","The title is up at once")
	expect(porch.picture.texture!=null and porch.picture.is_visible_in_tree() and not porch.boat.visible,"The bay is behind it")
	choose("Options")
	expect(page()=="settings","Options open")
	press(KEY_ESCAPE)
	expect(page()=="title","And close")
	choose("Options")
	choose("Sound")
	var was:float=porch.option("music",.8)
	choose("Music")
	var kept:=ConfigFile.new()
	kept.load("user://options.cfg")
	expect(kept.get_value("Play","music")==porch.option("music",.8) and porch.option("music",.8)!=was,"A choice is saved")
	press(KEY_ESCAPE)
	choose("Controls")
	choose("Keyboard")
	choose(porch.shelf.Actions.NAMES.pulse)
	press(KEY_K)
	expect(porch.keys.map.pulse==KEY_K,"A key can be changed")
	press(KEY_ESCAPE)
	press(KEY_ESCAPE)

	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true

	# Partway through the options, the porch asks the island to wait.
	expect(page()=="settings","Still in the options")
	var gone:=[false]
	var wait:=func():
		await porch.settled()
		gone[0]=true
	wait.call()
	for i in 3: await process_frame
	expect(not gone[0] and root.disable_3d,"The island waits for the page to be finished")
	press(KEY_ESCAPE)
	for i in 3: await process_frame
	expect(gone[0] and page()=="title" and not root.disable_3d,"And comes in at the title")
	game.config=porch.config
	game.keys.bind(game)
	expect(game.keys.map.pulse==KEY_K,"The new key goes with the player")
	porch.ledger.move_select(1)
	var sel:int=porch.ledger.sel
	game.ledger.positions=porch.ledger.positions
	porch.ledger.close()
	game.title()
	porch.hand_over(game)
	expect(game.on_title and game.ledger.content() and game.ledger.sel==sel and Porch.up==null,"The same row is chosen on the island's own title")
	expect(not porch.ledger.visible,"Only one menu is left")
	porch.queue_free()

	stand()
	press(KEY_ESCAPE)
	expect(page()=="title","There is nothing behind the title")
	choose("A snow day")
	expect(porch.wish==["snow_day",[]] and porch.boat.is_visible_in_tree() and not porch.picture.visible,"An early choice brings up the boat")
	press(KEY_DOWN)
	expect(not porch.ledger.content(),"The menu is put away")
	await porch.settled()
	game.title()
	porch.hand_over(game)
	expect(game.playing and game.visiting and not game.on_title,"The island opens what was chosen")

	if before.is_empty(): DirAccess.remove_absolute("user://options.cfg")
	else: FileAccess.open("user://options.cfg",FileAccess.WRITE).store_buffer(before)
	finish("Title")
