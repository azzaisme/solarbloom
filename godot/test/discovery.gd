extends "res://test/arrange.gd"
var ground

func inspect(id:String,p:Vector3,delta:Vector3,aim:=.164,fov:=43.):
	if not draw or not id in args: return
	var before:Transform3D=game.cam.transform
	var angle:float=game.cam.fov
	var focus:Vector3=game.cam.focus
	game.cam.place(p+delta,p+Vector3.UP*aim,fov)
	game.field.quiet=true
	await photo(id)
	game.field.quiet=false
	game.cam.place(before.origin,focus,angle)

func begin():
	await arrive("survey")
	ground=game.forage
	for id in ground.defs.items:
		var token:Node3D=game.harvest.item(id)
		expect(token.get_child_count()>=2,"A model for "+id)
		token.queue_free()
	expect(ground.containers.size()==27,"Boxes, stashes and vaults")
	expect(ground.things.is_empty(),"No free hints")
	expect(ground.star_chart==-1 and ground.nearest_star=="","Lens hasn’t been found")
	key(KEY_R)
	expect(ground.last==game.t,"Echo")
	var at:float=game.t
	var p:Vector3=game.hero.position
	pour(.373)
	key(KEY_R)
	expect(ground.last==at,"Cooldown")
	expect(game.hero.listening_until>game.t,"The eyes change")
	expect(ground.things.size()>0 and game.vfx.rings.size()>1,"Survey found something")
	await inspect("echo",p,Vector3(1.615,3.912,4.63),.28,55.)
	pour(.824)
	var id:String=game.action.get("id","").trim_prefix("dig:")
	expect(ground.things.has(id),"An echo in front")
	reopen("mounds")
	expect(ground.things.has(id),"A mound remains")
	if ground.things.has(id):
		var mound=ground.things[id]
		await inspect("turned",mound.base,Vector3(-.956,.675,.316),.104,39.)
		key(KEY_M)
		expect(game.chart.finds.size()>0,"I remember digging spots")
		game.chart.scale_by(2.)
		game.chart.focus_at(Vector2(mound.base.x,mound.base.z))
		if draw: await photo("map-mounds")
		game.chart.fold()
		hold("use",float(game.action.get("hold",.0))+.127)
		expect(not ground.things.has(id),"Removed")
		expect(game.harvest.pieces.size()>0,"Supply flies to backpack")
	for item in ["glowplant","dewcap","driftglass","salvage"]:
		reopen("find-"+item)
		id=game.action.get("id","").trim_prefix("night:")
		expect(ground.things.has(id),"Visible "+item)
		if not ground.things.has(id): continue
		var place=ground.things[id]
		expect(place.type==item,"Matched "+item)
		var spot:Vector3=place.base
		await inspect(item,spot,Vector3(.682,.518,1.027),.174,37.)
		await inspect(item+"-wide",spot,Vector3(1.04,.965,2.049),.287,49.)
		key(KEY_E)
		expect(not ground.things.has(id),"Picked "+item)
		pour(.51)
		expect(game.harvest.pieces.size()>0,"Loose parts "+item)
		await inspect(item+"-fall",spot,Vector3(.615,.697,1.627),.263,46.)
		pour(2.)
		expect(ground.breaths.is_empty() and game.harvest.pieces.is_empty(),"Collected "+item)
	for type in ["box","stash","vault"]:
		reopen("survey-"+type)
		var key:String=game.action.get("id","").trim_prefix(type+":")
		expect(ground.containers.has(key),"Match "+type+" at "+str(game.pose))
		if not ground.containers.has(key): continue
		var row:Dictionary=ground.containers[key]
		if type=="box":
			key(KEY_M)
			expect(game.chart.finds.size()==20,"Vega marks the boxes")
			expect(ground.star_chart==0,"No stars collected")
			await photo("map-boxes")
			game.chart.fold()
		var origin:Vector3=row.node.position
		expect(row.node.visible,"Found "+type)
		await inspect(type,origin,Vector3(.887,.765,1.217),.24)
		if type=="vault":
			game.control("use",true)
			pour(float(game.action.hold)*.45)
			expect(row.node.wheel.rotation.y<-.713,"Turn the wheel")
			game.control("use",false)
			pour(.084)
			expect(not row.opened and row.node.lid.rotation.x==0.,"Releasing leaves it locked")
		hold("use",float(game.action.get("hold",.0))+.06)
		expect(row.opened and row.start>-INF,"Dig or open")
		if type=="box":expect(ground.star_chart>0,"An opened box lights its star")
		else:expect(ground.star_chart==0,"A different type of find is separate from the star map")
		pour(.31)
		await inspect(type+"-open",origin,Vector3(1.077,.832,1.569),.347)
		pour(1.01)
		if type=="vault":
			expect(row.node.visible and row.node.lid.rotation.x< -1.8,"Hatch remains open")
			await inspect("vault-after",origin,Vector3(.747,1.136,1.185),.329,41.)
		else: expect(not row.node.visible,"Gone "+type)
		if row.mound:expect(not row.mound.visible,"No floating dirt")
	finish("Discovery")
