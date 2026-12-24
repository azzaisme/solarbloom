extends "res://test/nature.gd"
const DOOR=Vector3(-59.,10.8,-58.)
func outside(pre:=""):
	game.hidden=true
	game.field.active=false
	var at:=DOOR+Y*3.71-Z*.315
	await snap(pre+"glass",at,Vector3(7.44,1.651,3.521),66.3)
	await snap(pre+"car",DOOR+Y*.868,Vector3(3.719,.42,1.896),35.8)
	await snap(pre+"sky",DOOR+Vector3(-1.989,7.893,.0),Vector3(3.94,3.213,-3.39),43.8)
	await snap(pre+"plants",DOOR+Vector3(.416,2.193,-1.412),Vector3(1.492,.533,.674),39.7)

func screen(id:String):
	if not draw or not id in args: return
	game.field.quiet=true
	await photo(id)
	game.field.quiet=false

func begin():
	await arrive("quiet-square")
	var tower=game.spires
	var lift=tower.car
	expect(game.hero.position.distance_to(DOOR+Vector3(1.5,.0,.5))<.118,"In the square")
	expect(game.action.get("id")=="lift:glass" and game.action.has("refused"),"Sleeping")
	expect(not tower.glass.flowers.visible and tower.towers.size()==4,"Four bare buildings")
	for building in tower.towers.values():
		var hung:Array=tower.draped.filter(func(pair)->bool: return pair[0]==building)
		expect(not hung.is_empty(),"Climbing plants wait on "+building.id)
		expect(hung.all(func(pair)->bool: return not pair[1].visible),"And stay hidden on "+building.id)
	await outside()
	reopen("balconies")
	expect(tower.glass.flowers.visible and lift.lights.emission_energy_multiplier<.01,"After giving the clay")
	await outside("waiting-")
	reopen("lift")
	expect(tower.active and lift.gate>.97,"Doors open at ground level")
	await outside("open-")
	game.hidden=false
	game.cam.yaw=1.114
	game.cam.pitch=.192
	game.cam.follow(game.hero.position,.0,true)
	await screen("landing")
	key(KEY_E)
	expect(game.flight.active and tower.active_shot,"Ride in the car")
	pass_time(2.761)
	var p:Vector3=game.hero.position
	expect(lift.u>.33 and lift.u<.67 and lift.gate<.001,"Midway with doors closed")
	expect(p.distance_to(lift.cab.global_position)<.02,"Feet on the cabin floor")
	expect(not game.flight.boots[0][0].visible,"No hover jets")
	await screen("ride")
	await snap("climb",p+Y*.417,Vector3(2.041,.218,1.041))
	pass_time(4.)
	expect(not game.flight.active and game.layer==tower.ID,"Arrived upstairs")
	expect(absf(game.hero.position.y-19.2)<.006 and game.hero.position.x< -59.,"Standing on the terrace")
	expect(game.pose.x< -59. and game.pose.z< -56. and game.focus_cell.x< -59.,"Translated markers")
	var portrait_data:Dictionary=game.link.call_sim({"op":"camera"})
	expect(portrait_data.pose is Array and game.link.projection.on_roof,"Portrait list leaves the active layer unchanged")
	await screen("roof")
	var q:=Vector2i(game.focus_cell.x,game.focus_cell.z)
	game.request({"op":"pulse","x":q.x,"z":q.y})
	pass_time(2.91)
	expect(tower.tiles[q].green,"Mended the right cell")
	expect(game.bloom.meadows.has(q) and game.bloom.meadows[q].position.y>19.19,"Grass on a high roof")
	await snap("first",game.hero.position+Vector3(-.691,.293,.0),Vector3(1.953,1.464,1.17),37.3)
	var state:Dictionary=game.link.call_sim({"op":"save"})
	var reloaded:Dictionary=game.link.call_sim({"op":"load","save":state.text})
	game.enter(0,reloaded)
	pass_time(.35)
	expect(game.layer==tower.ID and tower.tiles[q].green and lift.u==1.,"Reload upstairs")
	reopen("roof-garden")
	pass_time(.612)
	expect(game.action.get("id","")=="lift:down","Step back to lift")
	expect(tower.tiles.values().all(func(tile):return tile.green),"Every planter saved")
	await outside("growing-")
	game.hidden=false
	key(KEY_Q)
	choose("Power")
	choose("Solar Panel")
	expect(game.building,"Building on a roof")
	game.plan.cursor=Vector2(-61.5,-58.5)
	game.plan.check(true)
	expect(game.plan.success,"Can preview a rooftop machine")
	var mark:Dictionary=game.plan.sheet.points[0]
	expect(mark.x< -59. and mark.z< -56.,"Ghost is drawn where the panel will stand")
	await screen("planning")
	if game.plan.success:
		key(KEY_E)
		pass_time(.632)
		var panel:=false
		for node in game.gridview.constructed.values():
			if node.position.y>=19.19 and node.position.x< -60.: panel=true
		expect(panel,"Panel installed above the square")
	if game.building: game.plan.end(true)
	pass_time(.621)
	key(KEY_E)
	pass_time(6.1)
	expect(game.layer=="g" and not game.flight.active,"Back at street level")
	expect(game.hero.position.x>=-58. and absf(game.hero.position.y-DOOR.y)<.024,"Clear of the shaft")
	key(KEY_M)
	var map=game.chart
	expect(map.visible and map.stops.size()>1,"Travel from the chart")
	map.focus_at(Vector2(-61,-58))
	await screen("travel")
	map.choose("walk")
	pass_time(1.)
	expect(game.layer==tower.ID and not map.visible,"Direct to the garden")
	reopen("late-lift")
	pass_time(.571)
	await outside("night-")
	key(KEY_E)
	pass_time(11.4)
	expect(game.layer==tower.ID,"Walk to the door from behind the tower")
	finish("Glass Tower")
