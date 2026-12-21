extends "res://test/arrange.gd"

func by_hand(r:Dictionary,powered:bool):
	var id:String=("after-" if powered else "before-")+r.look
	if not draw or not args.has(id): return
	var middle:Vector3=game.land.midpoint(r.x,r.z)+Vector3.UP*.461
	game.field.active=false
	game.cam.place(middle+Vector3(.794,.566,1.854),middle,36.)
	await photo(id)

func by_tower(r:Dictionary,powered:bool):
	var id:String=("lit-" if powered else "dark-")+r.landmark.kind
	if not draw or not args.has(id): return
	var obj:Node3D=game.towns.landmarks[r.id]
	var height:float={"mast":5.7,"hall":2.7,"sealock":5.5,"elder":5.4,"clock":7.3,"crystal":3.31,"observatory":6.8,"greenhouse":4.6,"spire":7.3,"cistern":3.66}.get(r.landmark.kind,5.)
	var aim:=obj.position+Vector3.UP*height*.439
	game.field.active=false
	game.cam.place(aim+Vector3(.534,.418,1.546)*height,aim,42.)
	await photo(id)

func begin():
	await arrive("broken-junction")
	var atlas:Dictionary=game.land.data
	var shop=game.works
	expect(shop.pieces.size()==9,"All nine mechanisms")
	for part in shop.pieces.values():
		expect(not part.running and part.age==0.,"Silent at first")
		expect(part.lamp.emission_energy_multiplier==.0,"No false positive")
	if not draw:
		expect(game.action.id=="works:mastRow","Face the junction")
		key(KEY_E)
		expect(game.ledger.book.id=="mechanism","Live reading")
		choose_word("Trace the power")
		expect(not game.ledger.content(),"Line view")
		for style in ["junction","fountain","winch","valve","feed","motor"]:
			reopen("installed-"+style)
			pour(1.74)
			var row:Dictionary
			for piece in shop.pieces.values():
				if piece.def.look==style: row=piece
			expect(row.running and row.clock>.16,"Start "+style+" with a real build")
			if row.has("pool"): expect(row.pool.visible and row.drops[1][0].visible,"Water flows")
	for def in atlas.works: await by_hand(def,false)
	for r in atlas.regions: await by_tower(r,false)
	reopen("lit-beacons")
	for piece in shop.pieces.values():
		expect(piece.running and piece.age==1.,"Survives reload")
		expect(piece.lamp.emission_energy_multiplier>.8,"Shows running")
		var start:float=piece.clock
		shop.pose(piece,game.t+.251)
		expect(piece.clock>start,"Tick even on a saved island")
	for def in atlas.works: await by_hand(def,true)
	for r in atlas.regions: await by_tower(r,true)
	if not draw:
		reopen("broken-junction")
		for part in shop.pieces.values(): expect(not part.running,"Switch saves")
	finish("Districts")
