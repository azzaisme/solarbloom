extends "res://test/camera.gd"

func begin():
	await arrive("counter")
	key(KEY_E)
	expect(game.ledger.book.get("id")=="keeper","Talk to Tally")
	choose("Trade with Tally")
	expect(game.ledger.book.get("id")=="trade","At the counter")
	await photo("exchange")
	choose("Scrap")
	await photo("goods")
	choose("Clay")
	expect(game.info.pack.get("clay")==1,"One piece of clay")
	expect(game.harvest.pieces.size()==1,"Hand over the material")
	expect(game.info.pack.get("scrap")==8,"Cost three scrap")
	game.go_back()
	game.go_back()
	game.go_back()
	reopen("tide-gift")
	studio=game.studio
	album=studio.album
	folder_id="user://tests/photographs-"+str(Time.get_ticks_usec())
	album.home=folder_id
	studio.receive(0)
	key(KEY_E)
	await photo("visit")
	choose("Show me your sketches")
	expect(studio.active and studio.mode=="study","Tide’s notebook")
	if not studio.active: finish("Keepers");return
	var drawings=studio.drawings
	var first:=str(studio.id)
	expect(studio.study_note({})!="" and drawings.subject=="frog","A little field note")
	var records:={}
	for i in drawings.NOTES.size():
		var name_tag:String=drawings.subject
		expect(not records.has(name_tag),"Each animal once per set")
		records[name_tag]=true
		if draw:
			await done()
			expect(studio.result and studio.photo,"An actual page, "+name_tag)
			if studio.photo: await photo(name_tag)
		else:
			var plate:SubViewport=drawings.frame(game)
			expect(plate.get_node("Paper").is_current(),"Ready to draw "+name_tag)
			plate.free()
		if i==0 and draw:
			key(KEY_ENTER)
			expect(studio.saved and album.pages.size()==1,"Keep a study")
			expect(album.pages[0].id.begins_with(first),"Saved that drawing")
		if i==drawings.NOTES.size()-1: break
		if draw and i>=2 and not "all" in args: break
		studio.album_pick("study")
	key(KEY_ESCAPE)
	expect(not studio.active and game.ledger.book.get("id")=="keeper","Return to Tide")
	if draw:
		studio.receive(0)
		choose("Our pictures")
		key(KEY_ENTER)
		expect(studio.mode=="single" and studio.current().id.begins_with(first),"Filed on disk")
		expect(studio.study_note(studio.current())!="","Tide’s notes survive")
		key(KEY_ESCAPE)
		key(KEY_ESCAPE)
	choose_word("Give Tide 1 ")
	expect(not game.ledger.content(),"Give a present")
	expect(game.live.gift.get("model")!=null,"Hold the present")
	expect(game.field.speech.size()>0,"Tide has something to say")
	pour(.387)
	if draw and args.has("hand"):
		var at:Vector3=game.hero.position.lerp(game.towns.actors.tide.model.position,.5)
		game.cam.place(at+Vector3(1.634,.691,.417),at+Vector3.UP*.48,37.)
		await photo("hand")
	pour(.876)
	await photo("thanks")
	expect(game.live.gift.is_empty(),"The Keeper has taken it")
	key(KEY_E)
	expect(game.ledger.book.rows.all(func(row):return not row.name.begins_with("Give Tide 1 ")),"Once a day")
	await photo("gifted")
	clear_files(folder_id)
	finish("Keepers")
