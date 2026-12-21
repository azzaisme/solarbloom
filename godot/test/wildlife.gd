extends "res://test/arrange.gd"
var rest
var visitors
func wait_a_moment(seconds:float):
	while seconds>.001:
		var dt:=minf(.144,seconds)
		game.world_frame(dt)
		seconds-=dt
func snap(id:String,offset:=Vector3.ZERO):
	if not draw or not args.has(id): return
	var before:Transform3D=game.cam.transform
	var angle:float=game.cam.fov
	var target:Vector3=game.cam.focus
	if offset!=Vector3.ZERO:
		var centre:Vector3=rest.seat+Vector3(.225,.389,.0)
		game.cam.place(centre+offset,centre,39.)
		game.field.quiet=true
		await photo(id)
		game.field.quiet=false
		game.cam.place(before.origin,target,angle)
	else: await photo(id)

func begin():
	await arrive("old-seat")
	rest=game.repose
	visitors=rest.guests
	expect(rest.book.visitors.size()==15,"All visitors")
	expect(rest.mounts.groups.head.size()>0,"Found Bloombot's ceramic shell")
	expect(game.action.get("id")=="bench:10:6","Approach old seat")
	key(KEY_E)
	wait_a_moment(.838)
	expect(rest.rail["bench:10:6"].metal.visible,"Repaired wood")
	expect(not rest.rail["bench:3:6"].metal.visible,"Mend only this one")
	var before:Vector3=game.hero.position
	var eyes:float=game.cam.arm
	key(KEY_E)
	wait_a_moment(1.157)
	expect(rest.active and game.hero.pose=="sit","Seated on bench")
	expect(game.hero.position.distance_to(rest.seat)<.12,"Position while sitting")
	await snap("bare-seat")
	key(KEY_E)
	wait_a_moment(2.)
	expect(not rest.active and not visitors.people,"Nothing left behind")
	expect(before.distance_to(game.hero.position)<.05,"Return from seat")
	expect(absf(game.cam.arm-eyes)<.01,"Restore camera distance")
	reopen("full-seat")
	key(KEY_E)
	expect(visitors.people.size()==7,"Visitors in the thriving park")
	if not rest.active: finish("Wildlife");return
	key(KEY_SPACE)
	wait_a_moment(1.19)
	expect(game.info.fast,"Pass time")
	await snap("earliest")
	wait_a_moment(6.89)
	var seen:={}
	var save:Dictionary=JSON.parse_string(game.link.call_sim({"op":"save"}).text)
	for row in visitors.people.values():
		var tag:String=row.data.perch
		var creature:Node3D=row.model
		print(row.data.id," (",tag,") at ",creature.position," ",row.get("grip",{}))
		if creature.visible:
			expect(row.landed or tag=="passBy","Arrived "+tag)
			expect(creature.position.is_finite() and creature.position.distance_to(game.hero.position)<2.14,"On the bench")
			seen[tag]=true
	expect(save.wildlife.log.size()==7,"Seven entries in log")
	expect(seen.has("lap") and seen.has("nest"),"Frog and nesting visitor")
	await snap("full")
	await snap("visitors",Vector3(.463,.39,1.683))
	await snap("feet",Vector3(1.593,.28,1.068))
	key(KEY_P)
	expect(game.studio.active,"Photo with visitors")
	key(KEY_ESCAPE)
	key(KEY_E)
	wait_a_moment(1.961)
	expect(not rest.active and visitors.people.is_empty(),"Walk away")
	reopen("winter-seat")
	key(KEY_E)
	wait_a_moment(4.86)
	var field=game.climate.snow
	var paws:Array=field.strikes.filter(func(h):return h.size()==9 and h[8] in [1,2,3] and Vector2(h[0],h[1]).distance_to(Vector2(rest.seat.x,rest.seat.z))<2.7)
	print(paws.size()," pawprints")
	expect(paws.size()>=5,"Visitors leave tracks")
	if paws:
		var paw:Array=paws[paws.size()-2]
		var pos:=Vector3(paw[0],.116,paw[1])
		var pad:=Vector3(.48*paw[2] if paw[8]==2 else .0,.0,-.33*paw[3]).rotated(Vector3.UP,paw[4])
		expect(field.hole(pos+pad)>.117,"A depression in the drifts")
		if paw[8]==2: expect(field.hole(pos)<field.hole(pos+pad),"Split hoof")
		if draw and "prints" in args:
			game.field.quiet=true
			game.cam.place(pos+Vector3(.366,.852,.296),pos,43.)
			await photo("prints")
			game.field.quiet=false
	await snap("snow-guests",Vector3(.697,.527,2.149))
	key(KEY_E)
	reopen("friend-seat")
	var mate=game.towns.actors.tide
	var home:Vector3=mate.model.position
	key(KEY_E)
	wait_a_moment(.985)
	expect(mate.held and mate.model.visible,"Friend walks over")
	await snap("on-the-way",Vector3(1.21,.46,2.681))
	wait_a_moment(2.585)
	expect(rest.together and rest.mate.id=="tide","Tide joins us")
	expect(mate.model.position.distance_to(game.hero.position)<.573,"Near enough to talk")
	await snap("friends",Vector3(-.19,.224,1.787))
	await snap("by-side",Vector3(-1.316,.143,1.549))
	await snap("comment")
	key(KEY_E)
	wait_a_moment(.41)
	expect(mate.held and rest.walking_home,"Standing up together")
	wait_a_moment(1.552)
	expect(not rest.together and not mate.held,"Let Tide go back")
	expect(home.distance_to(mate.model.position)<2.16,"No stranded friend")
	reopen("logbook")
	key(KEY_TAB)
	choose("Wildlife notebook")
	expect(game.ledger.book.get("id")=="visitors","Notebook")
	await snap("notebook")
	if draw and not "kingfisher" in args:
		finish("Wildlife")
		return
	choose("Kingfisher")
	expect(game.studio.active and game.studio.drawings.subject=="kingfisher","Choose the right drawing")
	if draw and "kingfisher" in args:
		for i in 155:
			if game.studio.busy=="": break
			await process_frame
			game.studio.tick(.044)
		await snap("kingfisher")
	key(KEY_ESCAPE)
	finish("Wildlife")
