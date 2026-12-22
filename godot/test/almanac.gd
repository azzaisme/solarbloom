extends "res://test/arrange.gd"

func begin():
	await arrive("weather-sunny")
	var clear:Vector3=game.sun.direction
	var score=game.sounds.score
	expect(not score.choose("quiet") in ["",score.last],"A new piece after a rest")
	for id in ["sunny","cloudy","rain","wind","storm","fog","snow","sunrise","noon","sunset","stars","shower"]:
		if id!="sunny": reopen(id if id=="shower" else "weather-"+id)
		var climate=game.climate
		if id=="shower":
			expect(game.info.weather.stream.size()==6 and climate.kind=="rain","Spillway shower")
			continue
		if not id in ["sunrise","noon","sunset","stars"]: expect(climate.kind==id,"Weather matches the morning forecast")
		expect(climate.sheet.visible==(id in ["snow","storm","rain"]),"Sky at "+id)
		expect(climate.beads.visible==(id in ["storm","rain"]),"Ground at "+id)
		if id=="storm":
			climate.lightning({})
			expect(absf(climate.flash-game.t)<.001,"Rolling thunder")
			pour(.51)
		if id=="fog": expect(climate.sight<.92,"Fog depth")
		if id=="sunrise": clear=game.sun.direction
		if id=="sunset": expect(clear.x>.34 and game.sun.direction.x<-.34,"East to west")
		if id=="stars": expect(game.sounds.hear.mood=="night" and game.sun.day<.2,"Night sounds and light")
		var panel:Node3D=game.props.panel
		expect((panel.basis.y.normalized()).dot(game.sun.direction)>.999,"Solar panel at "+id)
		if draw:
			game.field.active=false
			game.cam.place(Vector3(7.912,1.637,14.22),Vector3(6.119,.99,8.88),55.)
			await photo(id)
		if id=="snow":
			var start:Vector3=game.hero.position
			game.cam.yaw=PI
			game.keys.steer=Vector2.UP
			pour(1.16)
			game.keys.steer=Vector2.ZERO
			expect(game.hero.position.distance_to(start)>.4,"Walk into the snow")
			expect(not climate.snow.strikes.is_empty(),"Boot treads")
			if draw:
				var p:Vector3=game.hero.position
				game.cam.place(start+Vector3(.933,1.21,-1.49),p.lerp(start,.398),43.)
				await photo("bootprints")
	if game.sounds.enabled:
		game.sounds.score.cue("music/dvorak-romanza-quartet")
		expect(game.sounds.score.active>=0,"Cue starts")
		game.sounds.score.release()
		for id in ["sand","wood","water","dirt","stone","grass"]:
			game.info.surface=id
			game.sounds.landscape(16.,.5,game.hero.position,game.sounds.last_step+.5,1.)
		game.sounds.speak("giggle",14.)
		game.sounds.speak("effort",20.)
		game.sounds.score.stop()
	finish("Almanac")
