extends "res://test/arrange.gd"
func begin():
	await arrive("pumps")
	game.cam.pitch=1.178
	game.cam.yaw=.0
	game.cam.arm=6.4
	pour(2.25)
	expect(game.pond.water.visible and game.pond.water.position.y>-.12,"Pond feeds both pumps before fountain")
	var grid=game.gridview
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
	grid.view("water")
	pour(.69)
	expect("stored" in " ".join(grid.about(Vector2(5.5,11.5))),"Combined water in the tanks on this line")
	await photo("tanks")
	finish("Water and grid")
