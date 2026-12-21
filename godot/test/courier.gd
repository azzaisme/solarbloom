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
	game.field.active=false
	var loaded:=false
	var handed_over:=false
	for j in 107:
		pour(.119)
		var carrying:bool=unit.state.get("cargo",[]).size()>0
		if carrying and not loaded:
			print("Cargo ",unit.state.cargo)
			expect(unit.role=="courier" and unit.equipment["courier-parcel"].visible,"Show parcel")
			loaded=true
			pour(.238)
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
	expect(loaded and handed_over,"Show both loading and unloading")
	finish("Courier")
