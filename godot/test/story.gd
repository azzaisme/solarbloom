extends "res://test/arrange.gd"
var room
var photos:={}
var scenes:=0

func for_a_while(dt:float):
	while dt>.0 and room.active:
		room.tick(minf(.095,dt))
		dt-=.095

func snap(label:String):
	if photos.has(label): return
	if not draw or not args.has(label): return
	photos[label]=true
	await photo(label)

func begin():
	await arrive("sleeping-tide")
	room=game.dialogue
	var origin:Transform3D=game.hero.body.global_transform
	var start:=float(game.t)
	game._process(.14)
	expect(room.active and room.id=="tide-asleep","Listen before the pulse")
	for_a_while(2.6)
	expect(room.view.kind=="line" and room.view.speaker=="tide","Tide is asleep")
	await snap("asleep")
	key(KEY_ESCAPE)
	expect(not room.active and game.t==start,"Pause the clock")
	expect(origin.is_equal_approx(game.hero.body.global_transform),"Same sleeping beach")
	game.request({"op":"pulse","x":10,"z":19})
	pour(.84)
	key(KEY_E)
	pour(.364)
	game._process(.093)
	expect(room.id=="meet-tide","Meeting Tide")
	for_a_while(3.953)
	if not room.active: finish("Story");return
	expect(not room.view.get("text","").contains("{gift}"),"Actual gift")
	await snap("tide")
	for j in 18:
		if room.view.kind=="reply": break
		key(KEY_E)
		for_a_while(.295)
	expect(room.view.kind=="reply","Reply with a gesture")
	for_a_while(.557)
	key(KEY_DOWN)
	expect(room.view.get("focus")==1,"Change reply")
	key(KEY_UP)
	await snap("sea")
	key(KEY_ENTER)
	for_a_while(1.26)
	await snap("sit")
	for j in 33:
		if not room.active: break
		for_a_while(.531)
		if room.active: key(KEY_E)
	expect(not room.active and game.studio.pending!=INF,"Take a picture together")
	pour(.451)
	game._process(.06)
	expect(game.studio.lesson,"First photo")
	key(KEY_ESCAPE)
	expect(not game.frozen(),"Leave the viewfinder")
	reopen("memories")
	var state:Dictionary=JSON.parse_string(game.link.call_sim({"op":"save"}).text).story
	var names:Array=state.played
	key(KEY_J)
	choose("Island memories")
	expect(game.ledger.book.get("id")=="remember","Journal")
	game.go_back()
	game.go_back()
	var hero:Transform3D=game.hero.body.global_transform
	var eye:Transform3D=game.cam.transform
	for which in names:
		if which.begins_with("intro-"): continue
		if draw and not "every" in args and not which in ["friends-tide","patch-fern","meet-tally","meet-pylon","great-bloom"]: continue
		room.replay_scene(which)
		expect(room.active and room.replay,"Play "+which)
		if not room.active: continue
		scenes+=1
		var hits:=0
		for j in 123:
			if not room.active: break
			for_a_while(.319)
			if not room.active: break
			if draw:
				if room.view.kind=="line" and j>2: await snap(which)
				if room.view.kind=="reply": await snap(which+"-reply")
				if room.gift and room.gift.visible and room.presenting!="" and hits>=1: await snap(which+"-gift")
				if room.gift and room.presenting!="": hits+=1
				for cue in room.stage_fx.effects:
					if room.clock-room.stage_fx.effects[cue]>3.56: await snap(cue)
			if j%2 and (room.view.kind!="act" or j>68): key(KEY_E)
		if room.active:
			printerr("Unfinished ",which," ",room.view)
			key(KEY_ESCAPE)
			expect(false,"Reached the end "+which)
		expect(game.hero.body.global_transform.is_equal_approx(hero),"Restore position "+which)
		expect(game.cam.transform.is_equal_approx(eye),"Restore view "+which)
		expect(not room.screen.overflow,"Text fits "+which)
	if not draw: expect(scenes==51,"All 51 conversations and celebrations")
	var after:Dictionary=JSON.parse_string(game.link.call_sim({"op":"save"}).text).story
	expect(state==after,"Replay doesn’t change our history")
	print("Replayed ",scenes," scenes.")
	finish("Story")
