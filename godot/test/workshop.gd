extends "res://test/chart.gd"
func choose(s:String):
	for i in game.ledger.book.get("rows",[]).size():
		var row:Dictionary=game.ledger.book.rows[i]
		if row.name==s:
			game.ledger.activate(i)
			return
	expect(false,"No row "+s)
func begin():
	await start()
	hold("use",.76)
	hold("use",.76)
	game.cam.yaw=.0
	game.keys.steer=Vector2.UP
	pour(1.9)
	game.keys.steer=Vector2.RIGHT
	pour(.4)
	game.keys.steer=Vector2.ZERO
	pour(.14)
	game.request({"op":"pulse","x":10,"z":41})
	pour(2.84)
	expect(game.live.restored.has(Vector2i(10,41)),"Pulse the sand")
	expect(game.info.pack.scrap==6,"Two handfuls")
	key(KEY_Q)
	expect(game.ledger.content(),"Catalogue")
	await photo("build")
	choose("Power")
	await photo("power")
	choose("Solar Panel")
	expect(game.building and game.plan.tool.get("id","")=="solar","Pick a panel")
	if not game.building: game.leave(1);return
	game.cam.yaw=2.391
	game.plan.cursor=Vector2(9.5,42.5)
	pour(.85)
	expect(not game.plan.success,"Cannot build on the boardwalk")
	key(KEY_E)
	expect(game.info.pack.scrap==6,"An invalid placement spends nothing")
	game.field.memo=""
	await photo("slope")
	game.plan.cursor=Vector2(10.5,41.5)
	pour(.53)
	expect(game.plan.success,"Restored tile works")
	await photo("ghost")
	key(KEY_E)
	expect(game.info.pack.scrap==3 and not game.building,"Panel costs 3 scrap")
	pour(.76)
	var part
	var code:=""
	for m in game.live.known.machines:
		if m.type=="solar" and m.x==10 and m.z==41:
			part=game.gridview.constructed.get(m.id)
			code=m.id
	expect(part!=null,"Physical model")
	if not part:
		printerr(game.plan.sheet," ",game.memo)
		game.leave(1)
		return
	var tracker=game.gridview.tracks.get(code)
	var light=game.sun.direction
	for v in [Vector3(0,.45,.9),Vector3(.21,.91,-.52),Vector3(-.77,.98,.157)]:
		game.sun.direction=v.normalized()
		game.gridview.tick(game.t,.05)
		expect(is_equal_approx(tracker.global_basis.y.normalized().dot(game.sun.direction),1.),"Follow the sun")
	game.sun.direction=light
	pour(1.47)
	game.field.memo=""
	await photo("panel")
	game.cam.place(Vector3(12.88,-1.02,42.294),Vector3(10.436,-2.,41.207),35.)
	await photo("close")
	key(KEY_Q)
	choose("Pick up")
	game.plan.cursor=Vector2(10.5,41.5)
	game.plan.check(true)
	expect(game.plan.success,"Dismantle")
	key(KEY_E)
	pour(.09)
	expect(not game.gridview.constructed.has(code),"No ghost panel")
	key(KEY_ESCAPE)
	expect(not game.frozen() and not game.building,"Free to move")
	print(passed," workshop gameplay checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)
