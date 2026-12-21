extends "res://test/arrange.gd"
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const POND=Vector3(2.78,-.043,11.855)

func snap(label:String,at:Vector3,offset:Vector3,fov:=38.):
	if not draw or args.size()>1 and not args.has(label): return
	game.field.active=false
	game.cam.place(at+offset,at,fov)
	game.coast.update_reflections(game.sun.dawn,game.sun.day,game.sun.direction)
	await photo(label)

func pass_time(dt:float):
	while dt>.0001:
		var step:=minf(dt,.127)
		game.world_frame(step)
		dt-=step

func portrait(label:String,animal:Node3D,d:float,offset:=.0,v:=.379,angle:=.791):
	var p:Vector3=animal.global_position+Y*offset
	var eye:Vector3=Vector3(.0,v,1.).rotated(Y,animal.global_rotation.y+angle)*d
	await snap(label,p,eye,35.)

func at_dive()->float:
	return fposmod(game.t-game.pond.began-3.12-3.44,22.5)-9.5

func begin():
	await arrive("clover")
	game.hidden=true
	var water=game.pond
	pass_time(3.)
	expect(water.frog.visible and water.school[0][0].visible,"Frog and fish at the pond")
	expect(game.visitors.birds[1].model.visible,"A kingfisher found the water")
	await portrait("frog",water.frog,.291,.045)
	for i in 3:
		var fish:Node3D=water.school[i][0]
		await snap("carp"+str(i),fish.position+Y*.049,Vector3(.183,.49,.206).rotated(Y,fish.rotation.y+.271))
	var bird:Node3D=game.visitors.birds[1].model
	var wait:=fposmod(-.842-at_dive(),22.5)
	pass_time(wait)
	for i in 2:
		var bug=game.visitors.insects[i]
		print(bug.name," ",bug.model.position," ",bug.model.visible)
		if bug.model.visible: await portrait(bug.name,bug.model,.254,.025,.743)
	await portrait("poised",bird,.429,.086)
	pass_time(1.931)
	await portrait("hover",bird,.479,.079,.293,1.148)
	pour(.674)
	await portrait("strike",bird,.614,.017,.283,1.379)
	var last:float=water.stir_at
	pour(.233)
	expect(water.stir_at>last,"Diving bird scatters the fish")
	await snap("entry",POND,Vector3(.57,.224,-.38))
	pour(.214)
	expect(game.visitors.drops.any(func(d): return d[0].visible),"Water flies off the wings")
	await snap("exit",POND+Vector3(-.237,.131,-.171),Vector3(.653,.198,-.37))
	pour(.588)
	await portrait("climb-out",bird,.659,.042)
	for d in game.visitors.drops: expect(not d[0].visible,"Spray falls back into the pond")
	pour(1.51)
	expect(bird.position.distance_to(Vector3(4.5,1.175,12.5))<.006,"Back on top of the lamp")
	await portrait("lamp",bird,.438,.073)
	reopen("warm-evening")
	game.hidden=true
	pass_time(1.72)
	var found:={}
	for row in game.habitat.animals.values():
		if row.id=="moth" and not found.has("moth"):
			await portrait("moon",row.body,.221,.0,.871)
			await snap("lamp-light",row.home+Y*row.data.lift,Vector3(.713,.345,1.034))
			found.moth=true
		if row.id=="glow" and not found.has("glow") and row.glow.scale.x>.146:
			await portrait("lantern",row.body,.134,.0,.451,.819)
			found.glow=true
	expect(found.has("moth"),"A moth circle")
	expect(found.has("glow"),"The meadow answers")
	finish("Nature")
