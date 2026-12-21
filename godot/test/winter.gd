extends "res://test/arrange.gd"

func begin():
	await arrive("first-drifts")
	var field=game.climate.snow
	var pack=field.pack
	var light:float=field.level
	var start:Vector3=game.hero.position
	var view:=Vector3(7.912,1.637,14.22)
	var aim:=Vector3(6.119,.99,8.88)
	game.field.active=false
	game.cam.place(view,aim,55.)
	await photo("early")
	reopen("deep-winter")
	game.field.active=false
	game.cam.place(view,aim,55.)
	await photo("late")
	print("Blizzard ",light," → ",field.level,". ",field.covered," tiles. ",pack.hint())
	expect(field.active and field.level>light and field.covered>100,"Banks lay on the ground")
	expect(not field.available(2,12),"Pond is open")
	expect(not field.available(7,7),"Fountain is clear")
	expect(field.at(start)>.06,"Fresh drift")
	expect(pack.hint()=="Roll snow","Find a drift")
	var forward:=pack.ahead() as Vector3
	key(KEY_B)
	expect(pack.radius>0 and field.hole(forward)>.741,"Snowball leaves a hollow")
	pour(.331)
	key(KEY_B)
	expect(pack.throws.size()==1 and pack.radius==.0,"Release a small one")
	pour(.485)
	game.cam.place(Vector3(5.18,1.105,11.87),Vector3(6.612,.58,9.76),52.)
	await photo("catch")
	pour(.891)
	expect(pack.throws.is_empty() and pack.flakes.visible_instance_count>25,"Break up on impact")
	game.cam.yaw=PI
	game.keys.steer=Vector2.UP
	pour(1.12)
	game.keys.steer=Vector2.ZERO
	pour(.1)
	var p:Vector3=game.hero.position
	expect(field.strikes.size()>=7,"Two alternating soles")
	game.cam.place(start+Vector3(.633,.877,-.719),p.lerp(start,.531),43.)
	await photo("tracks")
	game.cam.yaw=.0
	game.keys.steer=Vector2.UP
	pour(.17)
	game.keys.steer=Vector2.ZERO
	pour(.26)
	# A backward glance to see where the snow goes.
	print("Looking back ",game.hero.position," ",pack.hint()," snow ",field.at(pack.ahead()))
	key(KEY_B)
	pour(.38)
	expect(pack.radius>.06,"Another ball")
	game.keys.steer=Vector2.UP
	for i in 17:
		if pack.progress()>=1.: break
		pour(.076)
	game.keys.steer=Vector2.ZERO
	pour(.51)
	var q:Vector3=pack.ball.position
	print("Rolled ",pack.rolled," radius ",pack.radius," at ",q)
	expect(pack.radius>=pack.ENOUGH and pack.hint()=="Build a snowbot","Growing ball")
	expect(field.hole(q)>.8 and field.at(q)<.01,"Trail through the snow")
	game.cam.place(q+Vector3(-1.257,.639,-1.149),q+Vector3(.0,.106,.213),47.)
	await photo("ball")
	key(KEY_B)
	pour(1.41)
	expect(pack.walkers.size()==1 and pack.radius==0.,"Build a snowbot")
	if pack.walkers.size()==1:
		var bot=pack.walkers[0]
		game.cam.place(q+Vector3(.631,.347,.497),q+Vector3(.0,.137,.0),49.)
		await photo("face")
		print("Friend at ",bot.node.position," from ",game.hero.position)
		var saved:Dictionary=game.link.call_sim({"op":"save"})
		saved.snowfield=field.state()
		var dir:="user://tests/ice-"+str(Time.get_ticks_usec())
		game.archive.folder=dir
		expect(game.archive.write(1,saved),"Write frozen ground")
		var record=game.archive.reopen(1,game.link)
		expect(not record.has("error") and record.has("snowfield"),"Restore frozen ground")
		DirAccess.remove_absolute(ProjectSettings.globalize_path(game.archive.path(1)))
		DirAccess.remove_absolute(ProjectSettings.globalize_path(dir))
		game.enter(0,record)
		pour(.32)
		game.field.active=false
		expect(pack.walkers.size()==1 and field.hole(q)>.5,"Snowbot and hollow survived")
		key(KEY_B)
		pour(.377)
		expect(pack.walkers[0].hello>.0,"A wave")
		game.cam.place(q+Vector3(-1.57,.532,.617),q+Vector3(.0,.167,.168),43.)
		await photo("hello")
	var r:Vector3=game.land.midpoint(7,11)
	field.pulse(r,false)
	pour(.21)
	game.cam.place(r+Vector3(1.92,1.14,-1.022),r+Vector3(.0,.14,.18),46.)
	await photo("flurry")
	pour(.29)
	expect(field.hole(r)>.97,"Warm pulse displaces snow")
	var then:float=field.time
	field.time+=193.
	field.rebuild()
	expect(field.hole(r)<.01,"Fresh snow fills the trail")
	field.time=then
	reopen("thaw")
	expect(not field.visible and pack.walkers.is_empty() and field.level==.0,"No snow in spring")
	game.title()
	game.snow_day()
	pour(.4)
	expect(game.visiting and game.save_slot==0 and pack.hint()=="Roll snow" and field.level>.747,"Snow day from the title")
	await photo("welcome")
	finish("Winter")
