extends "res://test/arrange.gd"
func find_instrument(kind:String)->Dictionary:
	for row in game.gridview.motion.values():
		if row.name==kind:return row
	return {}

func look_at_machine(label:String,part:Node3D,height:float,offset:Vector3):
	if not draw:return
	var p:Vector3=part.get_parent().global_position
	game.field.active=false
	game.cam.place(p+offset,p+Vector3.UP*height,39.)
	await photo(label)

func begin():
	await arrive("pumps")
	game.cam.pitch=1.178
	game.cam.yaw=.0
	game.cam.arm=6.4
	pour(2.25)
	expect(game.pond.water.visible and game.pond.water.position.y>-.12,"Pond feeds both pumps before fountain")
	var grid=game.gridview
	var pump:=find_instrument("Plunger")
	expect(not pump.is_empty() and pump.dial.rotation.z<-.82,"The needle rises when water moves")
	if not pump.is_empty():
		await look_at_machine("piston",pump.joint,.49,Vector3(.976,1.118,1.928))
		game.field.active=true
	var forward:=false
	var backward:=false
	for bead in grid.moving_drops:
		if bead[1].z>bead[2].z: backward=true
		if bead[1].z<bead[2].z: forward=true
	expect(forward and backward,"Two streams converge")
	expect(grid.moving_drops.size()==13,"Each flowing section gets a marker")
	expect(not grid.pipe_water.get(Vector2i(12,4),true),"Unfed branch")
	expect(game.action.get("name","").to_lower().contains("pump"),"Aim at pump")
	key(KEY_Q)
	choose("Power")
	choose("Solar Panel")
	game.plan.cursor=Vector2(5.5,11.5)
	key(KEY_V)
	pour(.49)
	expect(grid.current=="water","Water overlay")
	expect(grid.about(game.plan.point())[0].contains("12 / 12"),"Only this line")
	game.set_option("numbers",true)
	expect(not ("stored" in " ".join(grid.about(game.plan.point()))),"No storage on the first line")
	await photo("flow")
	key(KEY_O)
	pour(.13)
	expect(grid.current=="power","Grid overlay")
	expect(grid.about(game.plan.point())[0].contains("3.0 W"),"Only this grid")
	await photo("watt")
	key(KEY_ESCAPE)
	pour(.16)
	await photo("bank")
	key(KEY_E)
	expect(game.ledger.book.get("name","")=="Pump","Inspect pump")
	await photo("inspect")
	choose("Follow the water")
	pour(.55)
	expect(grid.current=="water" and not game.building,"Trace outside build")
	await photo("follow")
	key(KEY_ESCAPE)
	expect(grid.current=="" and not game.frozen(),"Put away the meter")
	reopen("reading-tanks")
	var tank:=find_instrument("Waterline")
	expect(not tank.is_empty(),"Water reservoir")
	if not tank.is_empty():
		expect(not tank.joint.visible and is_zero_approx(tank.fill),"A new tank starts dry")
		await look_at_machine("empty",tank.joint,.389,Vector3(1.718,2.817,3.145))
		game.field.active=true
	grid.view("water")
	pour(.69)
	expect("stored" in " ".join(grid.about(Vector2(5.5,11.5))),"Combined water in the tanks on this line")
	await photo("tanks")
	pour(1.289)
	if not tank.is_empty():
		expect(tank.joint.visible and tank.fill>.0,"The first trickle arrives through the pipe")
		expect(tank.dial.rotation.z<2.3,"The pointer moves off empty")
	reopen("pond-in-a-pot")
	tank=find_instrument("Waterline")
	if not tank.is_empty():
		expect(tank.fill>.71 and tank.fill<.76,"Reload already 73% full")
		expect(tank.joint.position.y>.5 and tank.raft.is_visible_in_tree(),"The lily pads float")
		await look_at_machine("filled",tank.joint,.389,Vector3(1.718,2.817,3.145))
	reopen("dawn")
	pump=find_instrument("Plunger")
	if not pump.is_empty():
		var before:float=pump.joint.position.y
		pour(.71)
		expect(is_equal_approx(before,pump.joint.position.y) and pump.dial.rotation.z>2.,"No pump stroke until sunrise")
	for name_tag in ["still-unplugged","still-running","still-filled"]:
		reopen(name_tag)
		pour(1.775)
		var still:=find_instrument("Waterline")
		expect(not still.is_empty(),"A desalination plant on the beach")
		if still.is_empty():continue
		var on:bool=name_tag=="still-running"
		expect(still.jet.visible==on and still.bubbles.visible==on,name_tag+" outlet follows fresh water production")
		if on:
			expect(absf(.913-still.jet.scale.y-still.joint.position.y)<.001,"Return water reaches the surface")
			await look_at_machine("distilling",still.joint,.79,Vector3(1.718,2.141,3.842))
		if name_tag=="still-filled":expect(still.fill>=.999,"Stop when full")
	finish("Water and grid")
