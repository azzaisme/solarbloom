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
	var opened:=false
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
		if not opened:
			for bin in game.gridview.motion.values():
				if bin.name!="Lid" or bin.joint.rotation.x>-.65:continue
				var at:Vector3=bin.joint.get_parent().position
				opened=true
				expect(bin.used>0 and bin.bar.visible and bin.stock.visible,"A loaded crate opens for the courier")
				expect(bin.bar.scale.x>0. and bin.bar.scale.x<1.,"The crate's gauge reflects the load")
				game.cam.place(at+Vector3(-1.12,1.57,2.34),at+Vector3.UP*.663,37.)
				await photo("collecting")
				break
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
	expect(opened,"Ready before the parcel lands")
	pour(1.81)
	for bin in game.gridview.motion.values():
		if bin.name=="Lid":expect(absf(bin.joint.rotation.x)<.02,"Close each lid after the delivery")
	reopen("pressing")
	var press:Dictionary={}
	for machine in game.gridview.motion.values():
		if machine.name=="Press":press=machine
	expect(not press.is_empty() and press.beacon.visible,"The powered press is working")
	if not press.is_empty():
		var then:float=press.spin
		var start_height:float=press.joint.position.y
		pour(.316)
		expect(not is_equal_approx(then,press.spin) and not is_equal_approx(start_height,press.joint.position.y),"The wheel drives a press stroke")
		game.field.active=false
		game.cam.place(Vector3(10.51,1.96,15.054),Vector3(8.,.872,12.),41.)
		await photo("press")
		game.set_option("motion",true)
		then=press.spin
		pour(.19)
		expect(is_equal_approx(then,press.spin),"Reduced motion parks the flywheel")
		game.set_option("motion",false)
	reopen("capacitors")
	var gauges:=0
	var dock:Dictionary={}
	for id in game.gridview.motion:
		var device:Dictionary=game.gridview.motion[id]
		if device.name!="Cells":continue
		gauges+=1
		var row:Dictionary=game.gridview.power[id]
		var wanted:int={"charger":2,"battery":3,"gridBattery":5}[row.type]
		expect(device.lit==wanted,row.type+" lights "+str(device.lit))
		for j in 5:expect(device.joint.get_child(j).visible==(j<wanted),"The illuminated band matches the stored energy")
		if row.type=="charger":dock=device
	expect(gauges==3,"All three gauges")
	expect(not dock.is_empty() and dock.dock.visible and dock.stream.visible,"Energy travels from the live pad")
	if not dock.is_empty():
		for spark in dock.stream.get_children():
			expect(spark.scale.x<.055,"A spark is smaller than the charging contact")
	var pad:=Vector3(7.5,.0,11.5)
	pad.y=game.surface(pad.x,pad.z)
	game.cam.place(pad+Vector3(-2.28,2.156,4.074),pad+Vector3(.628,.513,.0),45.)
	game.field.active=false
	await photo("charging")
	game.cam.place(pad+Vector3(-1.585,.978,1.42),pad+Vector3(-.226,.47,.372),39.)
	await photo("spark")
	if not dock.is_empty():
		game.set_option("motion",true)
		pour(.051)
		expect(not dock.stream.visible and dock.dock.visible,"With reduced motion the illuminated dock stays still")
	finish("Courier")
