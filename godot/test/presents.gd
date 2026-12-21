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
	reopen("ticktock")
	var watches:=0
	for clock in game.gridview.motion.values():
		if clock.name!="Time":continue
		watches+=1
		var bob:float=clock.hands[2].rotation.z
		pour(.487)
		expect(not is_equal_approx(bob,clock.hands[2].rotation.z),"Pendulum swings")
		var minutes:float=game.info.minute
		expect(absf(wrapf(clock.hands[0].rotation.z+TAU*(game.info.hour+minutes/60.)/12.,-PI,PI))<.0001,"The hour in the current garden")
		expect(absf(wrapf(clock.hands[1].rotation.z+TAU*minutes/60.,-PI,PI))<.0001,"Read island minutes")
		var centre:Vector3=clock.joint.global_position+Vector3.UP*.649
		game.cam.place(centre+Vector3(-.288,.371,2.544),centre-Vector3.RIGHT*.378,44.)
		await photo("winds")
	expect(watches==1,"Tock’s gift on the floor")
	for id in ["tally","moss","tock"]:
		reopen("gift-"+id)
		game.field.memo=""
		game.field.speech.clear()
		pour(.961)
		var actor=game.towns.actors[id].model
		expect(post.slip and post.sender.to_lower()==id,id+" sent their own piece")
		expect(actor.position.distance_to(post.sent)<.831,"Leaves the Keeper’s hand")
		if post.slip:
			var focus:Vector3=game.hero.position.lerp(actor.position,.5)+Vector3.UP*.627
			var v:Vector3=(actor.position-game.hero.position).cross(Vector3.UP).normalized()
			if id=="moss": v=v.rotated(Vector3.UP,-.48)+Vector3.UP*.271
			game.cam.place(focus+v*2.97+Vector3.UP*.682,focus,43.)
			game.parcel.tick()
			await photo(id)
			pour(.542)
			game.cam.place(focus+v*2.44+Vector3.UP*.422,focus,42.)
			game.parcel.tick()
			await photo(id+"-unroll")
		pour(1.562)
		expect(not post.slip and post.unpacked,"Stowed "+id)
	reopen("gift-tock")
	game.set_option("motion",true)
	game.field.memo=""
	pour(1.43)
	expect(not post.slip and post.waiting.is_empty() and "clock" in game.field.memo.to_lower(),"Motion off keeps the note")
	finish("presents")
