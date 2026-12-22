extends "res://test/landmarks.gd"
var canopy
var site:Dictionary

func photograph(id:String,index:int,distance:float=1.3,wander:=.47,up:=.143):
	if not draw or not args.has(id):return
	var row:Dictionary=canopy.windows[index]
	var point:Vector3=canopy.body.to_global(row.mid)
	var eye:Vector3=point+row.base.z*distance+row.base.x*wander+Vector3.UP*up
	RenderingServer.global_shader_parameter_set("clear_view",false)
	game.cam.place(eye,point,42.)
	game.field.active=false
	await photo(id)

func begin():
	await arrive("repair-greenhouse")
	here=game.landmarks
	canopy=here.house
	site=here.sites.glasshouse
	expect(not site.awake and canopy.windows.size()==22,"Twenty-two closed openings")
	var geometry=canopy.shell.mesh.generate_triangle_mesh()
	expect(geometry!=null,"Imported walls")
	for window in canopy.windows:
		expect(window.open==.0 and window.pivot.basis.is_equal_approx(window.base),"Flush against the jamb")
		for offset in [-.115,.0,.115]:
			var p:Vector3=window.through+window.base.x*offset+Vector3.UP*offset*1.5
			var n:Vector3=window.base.z
			var a:Vector3=canopy.shell.to_local(canopy.body.to_global(p+n*.271))
			var b:Vector3=canopy.shell.to_local(canopy.body.to_global(p-n*.873))
			expect(geometry.intersect_segment(a,b).is_empty() and geometry.intersect_segment(b,a).is_empty(),"Clear flight through "+str(p))
	expect(canopy.bees.size()==6 and not canopy.bees[0].model.visible,"Quiet before Fern opens the sashes")
	await photograph("shut",7)
	await photograph("folded",1)
	key(KEY_E)
	expect(site.awake,"Fern has settled")
	advance(1.416)
	expect(canopy.windows[0].open>.95 and canopy.windows[21].open<.07,"Panes open in sequence")
	await photograph("half",7)
	advance(1.76)
	for window in canopy.windows:
		expect(window.open==1. and window.pivot.basis.x.dot(window.base.z)>.91,"Swings away from the wall")
	await photograph("ajar",7)
	advance(.292)
	await photograph("takeoff",0,.912,.087,.095)
	advance(.596)
	await photograph("garden",6,1.116,.132,.179)
	expect(canopy.bees.all(func(bee):return bee.model.visible),"Six bees forage nearby in the daylight")
	advance(2.212)
	await photograph("doors",1)
	await photograph("room",7,.796,.147,.04)
	await photograph("wing",6,2.728,1.294,.887)
	await photograph("west",4,1.31,-.398,.153)
	advance(1.434)
	await photograph("return",7,.719,.074,.02)
	advance(.965)
	await photograph("rest",7,.651,-.016,.039)
	var a:Dictionary=canopy.windows[0]
	var b:Dictionary=canopy.windows[1]
	expect(canopy.run(a,b,.113).is_equal_approx(a.through),"Leave through an open pane")
	expect(canopy.run(a,b,.744).is_equal_approx(b.through),"Easy return flight down the next gap")
	expect(canopy.run(a,b,1.).is_equal_approx(canopy.run(b,canopy.windows[2],.0)),"Rest before setting off")
	var last:Vector3=canopy.run(a,b,.0)
	for i in range(1,401):
		var p:Vector3=canopy.run(a,b,i/400.)
		expect(p.distance_to(last)<.052,"Unbroken flight")
		last=p
	await photograph("inside",7,-.287,.0,.0)
	reopen("repair-greenhouse")
	expect(canopy.level==.0 and not canopy.bees[0].model.visible,"Dormant after load")
	reopen("green-greenhouse")
	expect(canopy.level==1.,"Already open after load")
	finish("Glasshouse")
