extends "res://test/story.gd"
## The last offering, the two parts of the crossing and the borrowed
## morning all need their own checks. In particular, the memory needs
## to end in the exact same night and place as when the player opened it.
var road
var saw:={}
var opened:=false
var brimming:=false

func remember(tag:String):
	if saw.has(tag):return
	saw[tag]=true
	await snap(tag)

func story_tick():
	var gifts=room.stage_fx.finale
	var hero=room.players.bloombot
	var at:float=room.clock
	if room.gift_id=="heartSeed":
		if room.relic.lid.rotation.x< -1.551:
			expect(absf(hero.node.global_position.y-.389)<.032,"Feet on the rim")
			expect(hero.node.global_position.distance_to(gifts.RIM)<.04,"Above the bowl")
			opened=true
			await remember("tin")
	if room.gift_id=="starLens" and gifts.shaft.visible and gifts.flare.visible:
		expect(gifts.shaft.global_position.y>gifts.POOL.y,"The light meets the water")
		await remember("lens")
	var effects:Dictionary=room.stage_fx.effects
	if effects.has("bloom-light") and at-effects["bloom-light"]>2.31:
		if not saw.has("return"):
			expect(gifts.tipped,"Seed reached the water")
			expect(gifts.flowers>70,"At least seventy flowers, got "+str(gifts.flowers))
			expect(gifts.growth.visible,"Flowering")
			await remember("return")
	if effects.has("bird-heart"):
		var u:float=at-effects["bird-heart"]
		if u>3.38 and u<3.7:
			expect(room.stage_fx.animals.size()>=36,"Both flocks")
			await remember("heart")
	if effects.has("causeway"):
		var age:float=at-effects.causeway
		if age>1.05 and age<2.:
			expect(road.panels[2].position.y<road.SEA,"Flooded deck")
			await remember("gap")
		if age>3.72 and age<4.431:
			expect(road.panels[0].position.y>road.panels[-1].position.y+.61,"Moving from west to east")
			expect(road.spray.visible_instance_count>0,"Runoff")
			await remember("emerging")
		if age>6.61 and age<7.722:
			brimming=true
			check_deck(true)
			await remember("arcade")
	var shot:Dictionary=room.lens.focus
	if shot.get("look") is Dictionary and shot.look.get("x",0)>134 and at-room.lens.change>7.61:
		expect(game.cam.position.distance_to(road.shed.window)<6.,"The maker's window")
		await remember("window")
	if room.page.visible:
		if not saw.has("letter"):
			expect(not gifts.bird.visible,"Wait to show the bird until the letter closes")
			await remember("letter")
	if gifts.perched and not room.page.visible and not saw.has("visitor"):
		var film:Vector2=game.cam.unproject_position(gifts.bird.global_position)/game.cam.get_viewport().get_visible_rect().size
		expect(film.y>.0 and film.y<.894 and film.x>.06 and film.x<.94,"Keep the bird above the prompts "+str(film))
		await remember("visitor")

func check_deck(up:bool):
	for tile in road.panels:
		if up:expect(absf(tile.position.y-road.top)<.004,"Deck level")
		else:expect(tile.position.y<road.SEA,"Submerged")
	for arm in road.hinges:
		var tip:Vector3=arm[0].to_global(Vector3.RIGHT*arm[1]*road.ramp)
		var pier:Node3D=road.panels[0 if arm[1]>0 else -1]
		expect(absf(tip.y-pier.position.y)<.002 and absf(tip.x-pier.position.x+arm[1])<.003,"Hinge reaches the slab")

func begin():
	await arrive("great-bloom")
	road=game.causeway
	room=game.dialogue
	var dark:float=game.sun.day
	var p:Vector3=game.hero.body.global_position
	var eye:Transform3D=game.cam.transform
	room.check=-1.
	room.offer()
	expect(room.active and room.id=="great-bloom","Begin the Great Bloom")
	if not room.active:finish("Ending");return
	expect(room.players.size()==11 and not room.replay and game.sun.day>dark,"All ten keepers at sunrise")
	expect(road.playing and road.built and road.panels.size()==5,"Ready on the island")
	check_deck(false)
	for i in 548:
		if not room.active:break
		room.tick(.122)
		if not room.active:break
		await story_tick()
		if room.view.kind=="line" and i%6==0:key(KEY_E)
	if room.active:
		expect(false,"Scene resolves")
		key(KEY_ESCAPE)
	expect(opened and brimming and not road.playing,"The two hinges")
	for id in ["tin","lens","return","heart","gap","emerging","arcade","window","letter","visitor"]:
		expect(saw.has(id),id)
	check_deck(true)
	expect(road.spray.visible_instance_count==0 and not road.foam.visible,"Tide settles")
	expect(absf(game.sun.day-dark)<.0001 and game.cam.transform.is_equal_approx(eye),"Return to the right hour")
	expect(game.hero.body.global_position.distance_to(p)<.001,"Stand back beside the fountain")
	var before:=JSON.parse_string(game.link.call_sim({"op":"save"}).text) as Dictionary
	room.replay_scene("great-bloom")
	expect(room.active and room.replay and road.playing,"Open from the journal")
	check_deck(false)
	for_a_while(2.11)
	key(KEY_ESCAPE)
	check_deck(true)
	var after:=JSON.parse_string(game.link.call_sim({"op":"save"}).text) as Dictionary
	# Serialisation stamps the instant the player saved.
	before.erase("savedAt")
	after.erase("savedAt")
	expect(before==after,"The memory leaves no trace in the save")
	reopen("flooded-road")
	expect(not road.standing and road.visible,"Closed road on an earlier garden")
	check_deck(false)
	reopen("raised-road")
	expect(road.standing and road.visible and not road.playing,"Road stays raised on reload")
	check_deck(true)
	reopen("great-bloom")
	room.check=-1.
	room.offer()
	for_a_while(.91)
	key(KEY_ESCAPE)
	expect(not room.active,"Skip")
	check_deck(true)
	finish("Ending")
