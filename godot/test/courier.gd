extends "res://test/arrange.gd"
func begin():
	await arrive("courier")
	var unit:Dictionary={}
	for ship in game.fleet.ships.values():
		if not ship.state.get("old",false):
			unit=ship
			break
	expect(not unit.is_empty(),"Courier")
	if unit.is_empty(): finish("Courier"); return
	var watch=game.gridview.watch
	key(KEY_E)
	choose("Watch the flights")
	expect(watch.hub==unit.state.home and watch.visible,"Watch this hub")
	var went_out:=false
	var pivot:=Vector3(8.,.63,12.37)
	var loaded:=false
	var handed_over:=false
	for j in 107:
		pour(.119)
		if unit.state.get("leg")=="pickup" and not went_out:
			went_out=true
			var pin=watch.pins.get(unit.state.id)
			expect(pin!=null and pin.landing.visible and is_equal_approx(pin.place.x,6.5),"Collect from Crate 1")
			game.cam.place(pivot+Vector3(-1.4,4.59,-5.632),pivot,42.)
			await photo("lift")
		var carrying:bool=unit.state.get("cargo",[]).size()>0
		if carrying and not loaded:
			print("Cargo ",unit.state.cargo)
			expect(unit.role=="courier" and unit.equipment["courier-parcel"].visible,"Show parcel")
			loaded=true
			pour(.238)
			var pin=watch.pins.get(unit.state.id)
			expect(pin!=null and pin.root.visible and is_equal_approx(pin.place.x,9.5),"Follow the basket to Crate 2")
			expect(watch.details.size()>1 and "aboard" in watch.details[1],"Name the load")
			game.cam.place(pivot+Vector3(-1.4,4.59,-5.632),pivot,42.)
			await photo("route")
			game.set_option("motion",true)
			pour(.05)
			if pin:expect(pin.mat.get_shader_parameter("seconds")==.0,"Stationary markers with reduced motion")
			game.set_option("motion",false)
			key(KEY_ESCAPE)
			pour(.04)
			expect(not watch.visible and watch.pins.is_empty() and game.gridview.current=="","Back to the garden")
			game.field.active=false
			var pose:Vector3=unit.root.position
			game.cam.place(pose+Vector3(.96,.827,1.855),pose-Vector3(0,.108,0),33.)
			await photo("courier")
		elif loaded and not carrying:
			handed_over=true
			expect(not unit.equipment["courier-parcel"].visible,"Drop parcel")
			var drop:Vector3=unit.root.position
			game.cam.place(drop+Vector3(1.85,.786,.85),drop-Vector3.UP*.16,33.)
			await photo("delivery")
			break
	expect(went_out and loaded and handed_over,"Show both loading and unloading")
	finish("Courier")
