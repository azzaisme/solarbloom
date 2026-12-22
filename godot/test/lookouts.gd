extends "res://test/arrange.gd"

func memory()->Array:
	var data:Dictionary=JSON.parse_string(game.link.call_sim({"op":"save"}).text)
	return data.salvage.get("seen",[])

func advance(dt:float):
	while dt>.0001:
		var sec:=minf(.16,dt)
		game.world_frame(sec)
		dt-=sec

func begin():
	await arrive("telescope-oldMarket")
	var view=game.vista
	var cam=game.cam
	var count:=0
	for id in view.points:
		if draw and not args.has(id):continue
		reopen("telescope-"+id)
		var before:Transform3D=cam.transform
		var old_zoom:float=cam.arm
		var old_fov:float=cam.fov
		var p:Vector3=game.hero.position
		expect(game.action.get("id","")=="look:l-"+id,"Look out over "+id)
		key(KEY_E)
		expect(view.active and view.region==id,"View for "+id)
		if not view.active:continue
		expect("lookout:l-"+id in memory(),"Remember the visit")
		game.dialogue.offer()
		expect(not game.dialogue.active,"Finish looking first")
		advance(2.77)
		print(id,"  ",view.seen.keys())
		expect(game.hero.position.distance_to(p)<.04,"Remain beside the telescope")
		expect(view.seen.has(id),"See our own landmark at "+id)
		expect(cam.position.distance_to(p)>4. and not game.field.visible and game.hidden,"Camera away")
		await photo(id)
		if id=="oldMarket":
			var lens:Transform3D=cam.transform
			var fov:float=cam.fov
			key(KEY_E)
			expect(game.studio.active and not view.active,"Keep a panorama")
			expect(cam.transform.is_equal_approx(lens) and cam.fov==fov,"Photo Mode inherits the exact frame")
			await photo("photo")
			key(KEY_ESCAPE)
		elif id=="saltwind":
			advance(3.23)
		else:key(KEY_ESCAPE)
		expect(not view.active and not game.studio.active and not game.hidden,"Return to play")
		expect(cam.transform.is_equal_approx(before) and cam.fov==old_fov and cam.arm==old_zoom,"Prior camera intact")
		var book:=memory()
		for observed in view.seen:
			expect("beacon:"+observed in book,"Landmark "+observed)
		count+=1
	if not draw or args.has("park"):
		reopen("gate-mastRow")
		view.offer("park")
		expect(view.ready_for_view() and view.active,"Outward sweep")
		advance(2.53)
		await photo("park")
		key(KEY_ESCAPE)
		expect(not view.active,"Skip a sweep")
		var barrier:Dictionary=game.crossings.gates["g-mastRow"]
		game.control("use",true)
		advance(game.action.hold+.163)
		game.control("use",false)
		expect(barrier.open and not view.queued.is_empty(),"After pruning")
		advance(barrier.duration+.239)
		expect(view.ready_for_view() and view.active,"A new district")
		advance(1.696)
		await photo("pruned")
		key(KEY_ESCAPE)
		view.offer("mastRow","g-mastRow")
		expect(view.queued.is_empty(),"Only once")
		# Reduced motion keeps the deliberate view available as a still.
		game.set_option("motion",true)
		view.offer("park")
		expect(view.queued.is_empty(),"No automatic sweep with gentle camera")
		reopen("telescope-oldMarket")
		key(KEY_E)
		var frame:Transform3D=cam.transform
		advance(2.3)
		expect(view.still and view.active and cam.transform.is_equal_approx(frame),"Panorama holds still")
		var cancel:=InputEventJoypadButton.new()
		cancel.button_index=JOY_BUTTON_B
		cancel.pressed=true
		game._input(cancel)
		expect(not view.active,"B to return")
		game.set_option("motion",false)
		game.set_option("vistas",false)
		view.offer("park")
		expect(view.queued.is_empty(),"Switch off automatic panoramas")
	if not draw:expect(count==10,"Ten working lookout points")
	finish("Lookout")
