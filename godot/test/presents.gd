extends "res://test/arrange.gd"
func begin():
	await arrive("parcels")
	var post=game.parcel
	expect(post.waiting.size()==8,"Four rooms, three Keepers, one fountain")
	pour(.93)
	expect(post.slip!=null and post.waiting.is_empty(),"Bundled delivery")
	pour(2.1)
	expect(not post.slip,"Stowed in Bloombot’s pack")
	key(KEY_Q)
	await photo("gifts")
	choose("Gifts from the island")
	await photo("senders")
	expect(game.ledger.book.rows.size()==8,"Keep the plans")
	reopen("unwrapped")
	pour(1.6)
	expect(not post.slip and post.waiting.is_empty(),"Already collected")
	for id in ["tally","moss","tock"]:
		reopen("gift-"+id)
		game.field.memo=""
		game.field.speech.clear()
		pour(1.31)
		var actor=game.towns.actors[id].model
		expect(post.slip and post.sender.to_lower()==id,id+" sent their own piece")
		expect(actor.position.distance_to(post.sent)<.831,"Leaves the Keeper’s hand")
		if post.slip:
			var focus:Vector3=game.hero.position.lerp(actor.position,.5)+Vector3.UP*.627
			var v:Vector3=(actor.position-game.hero.position).cross(Vector3.UP).normalized()
			game.cam.place(focus+v*2.97+Vector3.UP*.682,focus,43.)
			await photo(id)
			pour(.42)
			game.cam.place(focus+v*2.44+Vector3.UP*.422,focus,42.)
			await photo(id+"-unroll")
		pour(1.34)
		expect(not post.slip and post.unpacked,"Stowed "+id)
	reopen("gift-tock")
	game.set_option("motion",true)
	game.field.memo=""
	pour(1.43)
	expect(not post.slip and post.waiting.is_empty() and "Clock" in game.field.memo,"Motion off keeps the note")
	finish("presents")
