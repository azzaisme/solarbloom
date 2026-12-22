extends "res://test/story.gd"

func photograph(tag:String,at:Vector3,v:Vector3,angle:float):
	if not draw or not args.has(tag):return
	game.field.active=false
	game.cam.place(at+v,at,angle)
	await photo(tag)

func begin():
	await arrive("gate-glasshouse")
	var traveller=game.crossings.friend
	var bridge:Dictionary=game.crossings.gates["g-glasshouse"]
	room=game.dialogue
	room.check=-1.
	room.offer()
	expect(room.active and room.id=="broken-bridge","Meet the hedgehog on the bank")
	if room.id!="broken-bridge":
		print(room.id)
		finish("Hedgehog")
		return
	expect(traveller.animal.visible and traveller.watching,"Watch")
	for_a_while(.63)
	await snap("bank")
	for_a_while(1.65)
	expect(traveller.animal.position.x>2. and traveller.animal.position.x<2.24,"Sniff the remaining board")
	await snap("sniff")
	for_a_while(1.62)
	expect(traveller.animal.position.x>2.46,"Turn back")
	await snap("again")
	for_a_while(3.)
	expect(not traveller.watching and not traveller.animal.visible,"Resume at the gap")
	expect(not bridge.open and bridge.wreck.visible,"Needs work")
	var p:Vector3=bridge.node.global_position
	key(KEY_E)
	pour(1.9)
	expect(traveller.active and not traveller.trilled and traveller.animal.position.x>2.,"Wait for the boards")
	await photograph("wait",p+Vector3(1.723,.226,.0),Vector3(-.959,.68,2.368),41.)
	pour(2.61)
	expect(absf(traveller.animal.position.x)<1. and bridge.open and not bridge.wreck.visible,"First one across")
	expect(traveller.trilled and game.hero.smile_until>game.t,"Happy trill")
	var close:Vector3=traveller.animal.global_position+Vector3.UP*.117
	await photograph("deck",close,Vector3(-.79,.257,.657),33.)
	await photograph("walk",close,Vector3(-1.91,.706,.566),34.)
	pour(3.05)
	expect(traveller.animal.position.x< -2.,"Reaches the other bank")
	await photograph("glance",traveller.animal.global_position+Vector3.UP*.116,Vector3(.378,.259,.663),41.)
	pour(1.671)
	await photograph("cover",traveller.animal.global_position+Vector3.UP*.116,Vector3(1.901,2.14,2.667),57.)
	pour(1.521)
	var entry:Vector3=bridge.node.global_position+traveller.DEN
	await photograph("den",entry+Vector3(.34,.192,.601),Vector3(.995,.449,1.223),43.)
	pour(1.183)
	expect(not traveller.active and not traveller.animal.visible,"Finds cover")
	room.replay_scene("broken-bridge")
	for_a_while(1.645)
	expect(bridge.wreck.visible and traveller.watching,"Replay the gap on the same bridge")
	key(KEY_ESCAPE)
	expect(bridge.open and not bridge.wreck.visible and not traveller.animal.visible,"Replay leaves bridge intact")
	reopen("open-glasshouse")
	expect(not traveller.active and not traveller.animal.visible,"No duplicate crossing on load")
	finish("Hedgehog")
