extends "res://test/arrange.gd"

func portrait(id:String,spot:Vector3,target:Vector3):
	game.cam.place(spot,target,35.)
	await photo(id)

func begin():
	await arrive("buddy")
	var unit:Dictionary={}
	for ship in game.fleet.ships.values():
		if ship.state.get("old",false): unit=ship
	expect(not unit.is_empty(),"Old drone")
	if unit.is_empty():finish("Buddy");return
	expect(unit.visor!=null and unit.last_face==6,"Sleeping screen")
	game.field.active=false
	await portrait("asleep",Vector3(7.954,1.562,7.137),Vector3(5.987,.839,5.611))
	key(KEY_E)
	pour(.37)
	expect(unit.state.state!="asleep","Waking")
	await portrait("stir",Vector3(7.954,1.562,7.137),Vector3(5.987,.839,5.611))
	pour(1.2)
	expect(unit.root.position.distance_to(game.hero.position)>.36,"Does not intersect Bloombot")
	await portrait("hi",Vector3(6.317,1.49,7.31),Vector3(6.431,.855,5.357))
	game.cam.yaw=.0
	game.keys.steer=Vector2.DOWN
	pour(.83)
	game.keys.steer=Vector2.ZERO
	pour(.416)
	await portrait("hello",game.hero.position+Vector3(-.165,1.542,2.651),game.hero.position+Vector3(.061,.827,0))
	for role in game.fleet.KIT.keys():
		game.fleet.dress(unit,role)
		expect(unit.equipment.size()==game.fleet.KIT[role].size(),"Equipment "+role)
		var here:Vector3=game.hero.position+Vector3(0,1.39,1.4)
		unit.root.position=here
		unit.root.rotation.y=.61
		unit.suit.rotation.x=.06
		unit.eyes.uv1_offset=Vector3.ZERO
		if role=="courier": unit.equipment["courier-parcel"].show()
		await portrait(role,here+Vector3(-.058,.391,1.57),here)
	finish("Old drone")
