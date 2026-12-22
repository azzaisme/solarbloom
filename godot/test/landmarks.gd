extends "res://test/arrange.gd"
var here
var pivot:Vector3

func frame(id:String,v:Vector3,y:float,angle:=41.):
	if not draw or not args.has(id): return
	game.cam.place(pivot+v,pivot+Vector3.UP*y,angle)
	game.field.active=false
	await photo(id)

func advance(seconds:float):
	while seconds>.001:
		var dt:=minf(.15,seconds)
		game.world_frame(dt)
		seconds-=dt

func begin():
	await arrive("broken-junction")
	here=game.landmarks
	for site in here.sites.values():
		if site.area.landmark.kind=="elder": continue
		expect(site.has("vines"),site.area.name+" can grow climbers")
		if site.has("vines"):
			print(site.area.name," contacts ",site.vines.get_meta("contacts")," leaves ",site.vines.get_meta("leaves"))
			expect(not site.vines.visible and site.vines.get_meta("contacts")>60,"Dormant climbers "+site.area.id)
	expect(here.sites.terraces.vines.get_aabb().end.y>2.41,"Runner follows the arch over the core")
	expect(here.sites.observatory.dish!=null,"Original parabolic dish has a bearing")
	expect(not here.sites.cistern.pool.visible,"Cistern empty")
	expect(here.hands.size()==8,"Eight separate clock hands")
	expect(here.door.size()==2 and here.door[0] and here.door[1],"Hinges")
	expect(here.shards.visible and here.pieces.visible and not here.unbroken.visible,"Clock glass before Tock")
	expect(here.dial_minutes==260.,"Stopped at 4:20")
	expect(here.elder.get_meta("leaves")>1500,"Individual leaves")
	for m in here.vanes:
		expect(m.global_basis.y.normalized().dot(game.sun.direction.normalized())>.998,"Solar alignment")
	if not draw or args.has("glass"):
		pivot=here.sites.clockPlaza.body.position
		await frame("glass",Vector3(.413,3.092,3.127),2.96)
	if not draw or args.has("fixed") or args.has("tick"):
		reopen("repair-clock")
		expect(here.dial_minutes==260.,"Glass repaired, hands still stopped")
		expect(not here.shards.visible and here.unbroken.visible,"Delivery to Tock")
		pivot=here.sites.clockPlaza.body.position
		await frame("fixed",Vector3(.413,3.092,3.127),2.96)
		key(KEY_E)
		expect(here.sites.clockPlaza.awake,"Winding up")
		advance(1.303)
		expect(here.dial_minutes>260. and here.dial_minutes<980.,"Catching up")
		advance(1.532)
		expect(is_equal_approx(fposmod(here.dial_minutes,720.),fposmod(game.info.hour*60.+game.info.minute,720.)),"Right time")
		if not draw:
			var sounds:Array=game.sounds.clocks
			var before:=sounds.size()
			here.last_minute=-1
			here.toll(game.t,720,1.)
			here.toll(game.t,720,1.)
			here.toll(game.t,840,1.)
			here.toll(game.t,899,1.)
			here.toll(game.t,900,.63)
			expect(sounds.size()==before,"No chimes on load, pause, skipped time or while winding")
			here.toll(game.t,1439,1.)
			here.toll(game.t,0,1.)
			here.toll(game.t,0,1.)
			expect(sounds.size()==before+3,"Tock's answering bells ring once at midnight")
			sounds.resize(before)
		await frame("tick",Vector3(4.212,3.744,9.71),3.037)
	if not draw or args.has("lock") or args.has("swing") or args.has("open-lock"):
		reopen("repair-sealock")
		pivot=here.sites.saltwind.body.position
		var view:=Vector3(-1.073,1.513,3.389)
		expect(here.door[0].rotation.y==0.,"Closed lock")
		await frame("lock",view,1.07)
		key(KEY_E)
		advance(1.1)
		expect(here.door[0].rotation.y<-.452 and here.door[0].rotation.y>-.871,"Lock swings")
		await frame("swing",view,1.07)
		advance(1.377)
		expect(absf(here.door[1].rotation.y-deg_to_rad(80.))<.001,"Open lock")
		await frame("open-lock",view,1.07)
	if not draw or args.has("oak") or args.has("tree") or args.has("elder") or args.has("close"):
		reopen("repair-elder")
		var view:=Vector3(-3.929,2.276,-9.834)
		pivot=here.sites.elderGrove.body.position
		expect(here.charge==7,"Buds remember seven charges")
		expect(here.foliage.get_shader_parameter("growth_stop")<.0,"Dormant tree")
		print("Grove ",here.elder.get_meta("stems")," stems, ",here.elder.get_meta("leaves")," leaves, ",here.elder.get_meta("petals")," petals, ",here.elder.get_meta("finish")," seconds")
		await frame("oak",view,2.586)
		await frame("close",Vector3(-1.831,1.266,-2.718),.945)
		key(KEY_E)
		expect(here.sites.elderGrove.awake,"Wake the grove")
		advance(3.882)
		await frame("tree",view,2.586)
		advance(6.619)
		await frame("elder",view,2.586)
		expect(here.foliage.get_shader_parameter("growth_stop")>5.,"Sequence runs to the crown")
	if not draw:
		reopen("lit-beacons")
		for site in here.sites.values():
			if site.area.landmark.kind=="elder": continue
			expect(site.vines.visible and site.lamp.emission_energy_multiplier>.55,"Awake "+site.area.name)
		var reservoir:Dictionary=here.sites.cistern
		expect(reservoir.pool.visible and reservoir.drops[3][0].visible,"Spout runs after repair")
		var left:float=here.sites.observatory.dish.rotation.y
		var wheel:float=here.sites.spireHeights.sunwheel.rotation.y
		advance(1.2)
		expect(not is_equal_approx(left,here.sites.observatory.dish.rotation.y),"Listening for a signal")
		expect(not is_equal_approx(wheel,here.sites.spireHeights.sunwheel.rotation.y),"Spire armillary")
		reopen("broken-junction")
		expect(not reservoir.pool.visible and not reservoir.drops[3][0].visible,"No water after switching to a dry save")
		expect(here.sites.observatory.dish.rotation.y==.0,"Parked dish")
		expect(here.dial_minutes==260. and here.shards.visible,"Clock state restored")
		expect(here.door[0].rotation.y==0.,"Lock state restored")
	finish("Landmark")
