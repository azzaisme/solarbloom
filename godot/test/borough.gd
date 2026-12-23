extends "res://test/arrange.gd"
## Line up the same roads at different points in a repair.
func view(tag:String,x:float,z:float,h:float,v:Vector3,angle:=43.):
	if not draw or not args.has(tag):return
	var p:=Vector3(x,game.land.foot(x,z)+h,z)
	game.field.active=false
	RenderingServer.global_shader_parameter_set("clear_view",false)
	game.cam.place(p+v,p,angle)
	game.towns.update(game.t,game.cam.position)
	game.bloom.update(game.t,p)
	await photo(tag)

func begin():
	await arrive("quiet-market")
	var street=game.towns.shops
	var facades=game.towns.homes
	expect(facades.occupied.size()==2379 and facades.homes.size()==223,"Every footprint accounted for")
	print("House styles ",facades.library.size())
	var shop:Dictionary=street.stalls[Vector2i(30,12)]
	var trades:={}
	var reachable:=0
	for row in street.stalls.values():
		expect(not row.open,"Shutters in the abandoned market")
		if row.doors.size()>0:reachable+=1
		trades[row.model.mesh]=true
	expect(not street.links.is_empty(),"Pairs within reach of the same wire")
	for line in street.links:expect(not line.on,"No festoons on a dead lane")
	print(street.stalls.size()," stalls, ",reachable," with an apron, ",trades.size()," trades")
	expect(street.stalls.size()==38 and trades.size()==5,"Five sets of wares")
	expect(shop.doors.size()==2 and not shop.doors.has(Vector2i(31,13)),"A corner is not an apron")
	var trees:Dictionary=game.towns.kerbs.rows
	var tree:Dictionary=trees[Vector2i(27,16)]
	expect(not tree.green.visible,"Dormant fruit trees")
	await view("brown",27.5,16.5,.434,Vector3(-1.093,.365,.952))
	await view("abandoned",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	await view("quiet",39.5,14.5,.724,Vector3(-3.553,1.078,2.26),49.)
	reopen("market-ramp")
	expect(not shop.open,"Independent restoration above the lane")
	game.request({"op":"pulse","x":30,"z":13})
	pour(1.651)
	await view("open",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	pour(2.7)
	expect(shop.open and shop.since>.0,"Repair the lane to bring its counter back")
	expect(not street.stalls[Vector2i(23,10)].open,"Another stand still closed")
	if not shop.open:print("Front ",game.live.beds.get(Vector2i(30,13),{})," ",game.memo)
	await view("first",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	reopen("green-hall")
	var awake:=0
	for row in street.stalls.values():
		if row.open:awake+=1
	print("Trading ",awake)
	for line in street.links:expect(line.on,"Light between open stalls")
	expect(awake==38 and awake==reachable and shop.since<.0,"Reload without repeating the opening")
	expect(tree.green.visible,"Orchard blooms")
	await view("blossom",27.5,16.5,.434,Vector3(-1.093,.365,.952))
	await view("flowers",23.5,3.5,.769,Vector3(.768,.406,1.539))
	await view("bread",26.5,3.5,.743,Vector3(.646,.402,1.549))
	await view("fish",42.5,1.5,.741,Vector3(.677,.403,1.541))
	await view("empty",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	await view("market",32.601,14.372,1.05,Vector3(-6.75,4.853,5.321),50.)
	await view("alley",39.5,14.5,.724,Vector3(-3.553,1.078,2.26),49.)
	await view("front",18.123,14.204,1.31,Vector3(3.615,.514,-2.657),53.)
	var row_house:Dictionary=facades.homes[Vector2i(38,13)]
	expect(row_house.open and row_house.garden.visible,"Shop houses flower with the lane")
	await view("sunny",33.,1.5,1.18,Vector3(-1.257,.913,4.37),49.)
	await view("outside",17.5,14.2,1.21,Vector3(4.341,.911,1.531),46.)
	if draw and (args.has("dusk") or args.has("night") or args.has("moon")):
		reopen("night-hall")
		await view("dusk",39.5,14.5,.724,Vector3(-3.553,1.078,2.26),49.)
		await view("moon",17.5,14.2,1.21,Vector3(4.341,.911,1.531),46.)
		await view("night",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	if not draw:
		reopen("quiet-market")
		expect(not row_house.open and not row_house.garden.visible,"Dark windows on returning to the dry market")
		expect(not shop.open and not tree.green.visible,"Fruit removed from old counters")
		for line in street.links:expect(not line.on,"The light didn't travel to a different garden")
	if draw and not args.has("snow"):
		finish("Neighbourhood")
		return
	reopen("earned-great-bloom")
	await view("hall",32.601,14.372,1.05,Vector3(-6.75,4.853,5.321),50.)
	await view("street",39.5,14.5,.724,Vector3(-3.553,1.078,2.26),49.)
	await view("stall",30.5,12.5,.762,Vector3(-.938,.487,2.013))
	await view("cottage",33.,1.5,1.18,Vector3(-1.257,.913,4.37),49.)
	await view("archive",17.5,14.2,1.21,Vector3(4.341,.911,1.531),46.)
	await view("spire",-50.01,-65.61,2.396,Vector3(-4.536,4.954,8.961),53.)
	await view("atlas",-24.13,-35.388,1.367,Vector3(4.11,.556,4.071),52.)
	await view("glass",-48.901,-9.109,1.022,Vector3(-3.1,.973,4.518),51.)
	await view("dome",60.752,-65.146,1.376,Vector3(-2.911,1.517,4.283),47.)
	finish("Neighbourhood")
