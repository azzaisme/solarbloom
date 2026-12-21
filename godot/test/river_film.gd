extends "res://test/arrange.gd"
## A cut from the Cistern's story to the west side of the same watershed.
## Each setup uses a save from the simulation scenarios and normal pulses.
const MILL=Vector3(-2.531,-3.029,22.691)
const LOGS=Vector3(-2.52,-3.489,26.62)
const FALL=Vector3(-2.,-1.339,16.6)
var take:=-1

func begin():
	await arrive("water-wakes")
	game.dialogue.check=-1.
	game.dialogue.offer()
	expect(game.dialogue.active,"Basin memory")
	take=0

func resume_shot(id:String,settle:=2.56):
	reopen(id)
	game.field.active=false
	game.hidden=true
	pour(settle)

func _process(_dt):
	if take<0: return false
	if take==552:
		take=-1
		finish("River")
		return false
	var sec:=take/24.
	if take<187:
		game.dialogue.tick(1./24.)
	else:
		if take==187:
			key(KEY_ESCAPE)
			expect(game.river.wet(Vector2i(64,47)),"Pool stays filled")
			resume_shot("wheel-broken")
		if take==213: game.request({"op":"pulse","x":-4,"z":22})
		if take==325:
			expect(game.river.mill and game.river.wheel.spin>.21,"Wheel turns")
			resume_shot("jammed")
		if take==342: game.request({"op":"pulse","x":-4,"z":26})
		if take==450:
			expect(not game.river.wheel.logs[4].visible,"Driftwood floats away")
			resume_shot("mill-garden",4.71)
		game.world_frame(1./24.)
		if take<325:
			var rack:=smoothstep(8.02,13.47,sec)
			var v:=Vector3(-3.149,1.076,2.157).lerp(Vector3(-2.127,.598,.584),rack)
			var at:=MILL.lerp(MILL+Vector3(-.111,.042,.0),rack)
			game.cam.place(at+v,at,44.1-3.*rack)
		elif take<450:
			var follow:=smoothstep(15.387,18.752,sec)
			var at:=LOGS+Vector3(.336,-.02,1.3)*follow
			var v:=Vector3(1.672,1.247,2.187)+Vector3(.141,.536,-.027)*follow
			game.cam.place(at+v,at,44.)
		else:
			var lift:=smoothstep(18.018,23.468,sec)
			var at:=FALL.lerp(Vector3(-2.125,-2.226,19.425),lift)
			var v:=Vector3(-1.227,1.337,4.973).lerp(Vector3(-2.657,4.683,6.193),lift)
			game.cam.place(at+v,at,43.73)
	take+=1
	return false
