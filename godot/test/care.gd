extends "res://test/arrange.gd"

func frame(tag:String,p:Vector3):
	if not draw or not args.has(tag):return
	game.field.active=false
	game.intent.hide()
	game.cam.place(p+Vector3(-1.135,.752,-.085),p+Vector3(.0,.432,.48),46.)
	await photo(tag)
	if args.has(tag+"-macro"):
		var near:Vector3=game.bloom.heads.bodies[Vector2i(floori(p.x),floori(p.z))].node.position if tag=="seeds" else p
		game.cam.place(near+Vector3(-.676,.446,-.194),near+Vector3(.0,.312,.053),35.)
		await photo(tag+"-macro")

func begin():
	await arrive("seed-clock")
	var heads=game.bloom.heads
	var key:=Vector2i(int(game.action.x),int(game.action.z))
	var soil:Vector3=game.land.midpoint(key.x,key.y)
	expect(heads.bodies.has(key),"Ready to gather")
	if not heads.bodies.has(key):
		finish("Seeds")
		return
	expect(game.action.name=="Greens and seeds","Name the harvest")
	await frame("seeds",soil)
	hold("use",float(game.action.hold)+.051)
	pour(.36)
	expect(heads.motion.size()==14 and not heads.ripe.has(key),"The seed head breaks into individual parachutes")
	expect(game.info.pack.get("seeds",0)==2,"Put two seeds away")
	await frame("flying",soil)
	pour(.79)
	await frame("down",soil)
	pour(3.5)
	expect(heads.motion.is_empty() and not heads.bodies.has(key),"Drift clear")
	expect(heads.spent.has(key),"Wait for regeneration")
	if heads.spent.has(key):
		expect(heads.refill(heads.spent[key]+.18),"Mature at the end of the regrowth period")
		heads.ring(key)
		expect(heads.bodies.has(key),"New stem")
	finish("Seeds")
