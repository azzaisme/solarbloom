extends "res://test/arrange.gd"

func frame(name_tag:String,eye:Vector3,target:Vector3,degrees:=38.):
	if not draw or not args.has(name_tag): return
	game.field.active=false
	game.cam.place(eye,target,degrees)
	await photo(name_tag)

func pass_time(seconds:float):
	while seconds>.0001:
		var dt:=minf(seconds,.121)
		game.world_frame(dt)
		seconds-=dt

func begin():
	await arrive("clover")
	var h=game.habitat
	var perch:Dictionary=h.animals.get("perch:fountain",{})
	expect(not perch.is_empty(),"A sparrow visits the fountain rim")
	if perch:
		var p:Vector3=perch.body.position
		expect(absf(p.y-.388)<.001,"Perch on the coping")
		await frame("perch",p+Vector3(.622,.226,-.37),p+Vector3(.0,.104,.0))
	reopen("frosty-morning")
	var snow=game.climate.snow
	expect(snow.active,"Depth field ready")
	var seen:={}
	var start:={}
	for row in h.animals.values():
		expect(not row.id in ["butterfly","glow"],"No insects in the morning snow")
		if row.id=="rabbit" and row.data.stops:
			seen[row.data.key]=row
			start[row.data.key]=row.at
	expect(not seen.is_empty(),"Rabbit paths in the park")
	var max_travel:=.0

	for j in 31:
		pass_time(.137)
		for key_id in seen:
			var row:Dictionary=seen[key_id]
			expect(h.animals.has(key_id) and h.animals[key_id].body==row.body,"Cross planning intervals without resetting")
			var journey:float=start[key_id].distance_to(row.at)
			if journey>max_travel:
				max_travel=journey

	print("Tracks ",snow.strikes.size(),"   distance ",max_travel)
	expect(max_travel>.3,"Hopping")
	expect(snow.strikes.any(func(hit): return hit.size()>8 and hit[8]==4),"Rabbit paw prints")
	var footprints:=[]
	for mark in snow.strikes:
		if mark.size()>8 and mark[8]==4:
			var centre:=Vector3(mark[0],.136,mark[1])
			footprints.append(centre)
			for side in [-1.,1.]:
				var rear:=Vector3(side*.51*mark[2],.0,.31*mark[3]).rotated(Vector3.UP,mark[4])
				expect(snow.hole(centre+rear)>.109,"Left and right hind feet")
	if footprints:
		var centre:Vector3=footprints[0]
		for at in footprints:
			if at.x>9.99 and at.z>10. and at.z<13.: centre=at
		await frame("paws",centre+Vector3(.25,.756,.484),centre,44.)
	for row in seen.values():
		var p:Vector3=row.body.position
		print("Snow ",row.data.key," ",row.home," ",p," ",row.body.rotation.y)
		var angle:float=row.body.rotation.y
		var look:=p+Vector3.UP*.135
		await frame("bunny"+str(seen.keys().find(row.data.key)),look+Vector3(.787,.427,.669).rotated(Vector3.UP,angle),look,40.)
	reopen("warm-evening")
	pass_time(.88)
	var glow:=0
	var moths:=0
	for row in h.animals.values():
		if row.id=="glow": glow+=1
		if row.id=="moth": moths+=1
	print("Meadow ",glow," fireflies  ",moths," moths")
	expect(glow>0 and h.night,"Fireflies in bloom")
	expect(not game.climate.snow.active,"Melt")
	expect(not game.visitors.insects.any(func(r):return r.model.visible),"Daytime insects resting")
	await frame("firefly-bank",Vector3(11.23,.63,11.7),Vector3(7.79,.41,8.61),51.)
	await frame("fireflies",Vector3(5.826,.744,13.419),Vector3(7.68,.427,8.633),49.)
	finish("Wild habitats")
