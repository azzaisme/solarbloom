extends "res://test/arrange.gd"

func all_of(kind:String)->Array:
	var result:=[]
	for item in game.gridview.motion.values():
		if item.name==kind:result.append(item)
	return result

func close_view(label:String,item:Dictionary,target:float,offset:Vector3):
	if not draw:return
	var p:Vector3=item.joint.get_parent().global_position
	game.field.active=false
	game.cam.place(p+offset,p+Vector3.UP*target,39.)
	await photo(label)

func begin():
	await arrive("empty-hopper")
	var hopper:Dictionary=all_of("Hopper")[0]
	expect(not hopper.lamp.visible and not hopper.fuel.visible and hopper.fill==.0,"Empty hopper")
	await close_view("empty",hopper,.449,Vector3(1.371,1.696,1.689))
	game.field.active=true
	key(KEY_E)
	choose("Feed Greens")
	key(KEY_ESCAPE)
	pour(.54)
	expect(hopper.fuel.visible and is_equal_approx(hopper.fill,.425),"Hand feed 17 greens")
	expect(is_zero_approx(hopper.spin) and not hopper.lamp.visible,"Reserve until the grid needs it")
	reopen("hopper-idle")
	hopper=all_of("Hopper")[0]
	expect(is_equal_approx(hopper.fill,.425) and not hopper.lamp.visible,"Read the stored fuel before first charge")
	reopen("feeding")
	pour(1.1)
	hopper=all_of("Hopper")[0]
	expect(hopper.lamp.visible and hopper.fill<.425 and hopper.spin>.0,"Burn fuel under load")
	expect(not is_zero_approx(hopper.wheel.rotation.x) and hopper.dial.rotation.z>.0,"Flywheel and gauge")
	await close_view("running",hopper,.5,Vector3(1.41,1.856,1.702))
	game.set_option("motion",true)
	var angle:float=hopper.spin
	pour(.27)
	expect(hopper.spin==angle,"Hold auger steady")
	game.set_option("motion",false)
	reopen("green-backup")
	pour(1.46)
	hopper=all_of("Hopper")[0]
	expect(not hopper.lamp.visible and is_equal_approx(hopper.fill,.425),"Solar takes the load")
	expect(game.gridview.tracks.size()==2,"Both solar panels track")
	for panel in game.gridview.tracks.values():
		expect(panel.global_basis.y.dot(game.sun.direction)>.999,"Panels face the sun")
	var panel:Node3D=game.gridview.tracks.values()[0]
	game.cam.place(panel.global_position+Vector3(1.294,1.269,1.81),panel.global_position-Vector3.UP*.153,38.)
	await photo("daylight")
	reopen("mill-wind")
	pour(1.3)
	var mill:Dictionary=all_of("Rotor")[0]
	expect(mill.speed>1. and mill.spin>.01 and mill.joint.scale.x==1.,"Sails out in the wind")
	var ring:Dictionary=all_of("Relay")[0]
	expect(ring.rings.visible and not ring.joint.visible,"Live coil without bloom")
	expect(not game.gridview.pulses.is_empty(),"The wind lights the wire")
	await close_view("wind",mill,1.586,Vector3(-2.544,2.57,4.611))
	var speed:float=mill.speed
	var spin:float=mill.spin
	game.factory.electrical.drive(mill,.0,.2,false)
	expect(mill.speed<speed and mill.speed>.0 and mill.spin!=spin,"Coast as the wind eases")
	var slow:float=mill.spin
	game.factory.electrical.drive(mill,.0,.2,true)
	expect(mill.spin==slow,"Stationary rotor with gentle motion")
	reopen("mill-sunny")
	pour(1.065)
	var poles:=all_of("Relay")
	var from:Dictionary=poles[0]
	var to:Dictionary=poles[1]
	expect(not from.rings.visible and not to.rings.visible,"No electrical light on a still day")
	expect(game.gridview.pulses.is_empty(),"No sparks on an empty grid")
	expect(to.joint.get_parent().get_node("Golden").visible,"Lucky Cat's gift")
	expect(is_zero_approx(all_of("Rotor")[0].speed),"Still air")
	var near:=Vector3(1.535,1.873,1.941)
	await close_view("quiet",to,1.,near)
	game.request({"op":"pulse","x":7,"z":12})
	for i in 22:
		pour(.1)
		if to.shine>.63:break
	expect(from.arrival<to.arrival and to.shine>.0,"Bloom travels to the second pole")
	expect(to.joint.visible and to.petals[0].rotation.x>.74,"Open when it arrives")
	await close_view("bloom",to,1.,near)
	pour(1.97)
	expect(not to.joint.visible and is_equal_approx(to.petals[0].rotation.x,.294),"Close after the pulse")
	reopen("adjacent-mills")
	var pair:=all_of("Rotor")
	expect(pair.size()==2 and pair[0].joint.scale.x<.48 and pair[1].joint.scale.x<.48,"Room for both rotors")
	await close_view("paired",pair[0],1.661,Vector3(2.641,2.621,5.416))
	reopen("mill-wind")
	expect(all_of("Rotor")[0].joint.scale.x==1.,"Full span with room")
	finish("Wind, light and clippings")
