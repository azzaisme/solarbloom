extends "res://test/story.gd"
## Keep all the actual placements, paths, fauna and plants from campaign.ts.
## Test the handover through native input and load again after the credits.
func island():
	expect(game.landmarks.sites.size()==10,"All districts in the atlas")
	for id in game.landmarks.sites:
		expect(game.landmarks.sites[id].awake,"Woken "+id)
	expect(game.river.live and game.river.wet(Vector2i(-3,22)),"The mill has water")
	expect(game.live.restored.size()>2500,"The living island")

func begin():
	await arrive("earned-last-offering")
	room=game.dialogue
	island()
	var cells:int=game.live.restored.size()
	print(cells," restored, ",game.bloom.trees.size()," trees, ",game.bloom.meadows.size()," meadows nearby")
	expect(game.info.tier==4,"One last handover")
	expect(str(game.action.get("id","")).begins_with("fountain:"),"Save restores position at the fountain")
	key(KEY_E)
	choose_word("Hand over")
	pour(.33)
	expect(game.info.tier==5,"Real materials handed over")
	for i in 140:
		room.check=-1.
		room.offer()
		if room.active:break
		pour(.1)
	expect(room.active and room.id=="great-bloom","Together after the walk")
	if room.active:
		expect(room.players.size()==11,"Nobody missing")
		for_a_while(1.3)
		await snap("arrived")
		key(KEY_ESCAPE)
	expect(game.causeway.panels[-1].position.y>game.causeway.SEA,"Road above the water")
	reopen("earned-homecoming")
	pour(.56)
	island()
	expect(game.live.restored.size()>=cells,"No loss going home")
	expect(game.causeway.panels[-1].position.y>game.causeway.SEA,"Road after reopening")
	expect(not room.active,"Scene plays once")
	await snap("home")
	reopen("maintained-last-offering")
	island()
	expect(not game.info.cozy,"The route with upkeep stays in the default mode")
	expect(game.info.tier==4,"Last offering ready on the second route")
	key(KEY_E)
	choose_word("Hand over")
	pour(.32)
	room.check=-1.
	room.offer()
	expect(room.active and room.id=="great-bloom","The default route can finish too")
	if room.active:key(KEY_ESCAPE)
	finish("Earned campaign")
