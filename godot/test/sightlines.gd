extends "res://test/arrange.gd"
func begin():
	await arrive("green-greenhouse")
	pour(.36)
	await photo("greenhouse")
	var cam:Camera3D=game.cam
	var up:=Vector3.UP
	expect(cam.position.distance_to(game.hero.position)>2.,"Return to an open view at the glasshouse")
	expect(game.hero.position.distance_to(game.landmarks.sites.glasshouse.body.position)<2.,"Right by Fern's door")
	for site in game.landmarks.sites.values():
		var root3:Node3D=site.body
		var name_tag:String=site.area.landmark.kind
		var center:Vector3=root3.position
		game.field.active=false
		var aim:=center+up*minf(2.28,site.base.scale.y*game.landmarks.ABOVE[name_tag]*.43)
		game.cam.place(aim+Vector3(2.18,1.684,4.56),aim,45.)
		await photo(name_tag+"-study")
		for d in [Vector3.LEFT,Vector3.RIGHT,Vector3.BACK,Vector3.FORWARD]:
			var point:Vector3=center+d*1.5
			point.y=game.surface(point.x,point.z)
			cam.yaw=atan2(-d.x,-d.z)
			cam.pitch=.414
			cam.follow(point,.0,true)
			expect(not cam.inside_wall(cam.position),name_tag+" at collision limit "+str(d))
			cam.doorstep(point)
			cam.follow(point,.0,true)
			var start:Vector3=point+up*.435
			var clear:=true
			for j in 24:
				if cam.inside_wall(start.lerp(cam.position,(j+1)/24.)):clear=false
			expect(clear,name_tag+" clear after entry from "+str(d))
			expect(cam.is_position_in_frustum(start),name_tag+" keeps Bloombot in view")
	finish("Sightline")
