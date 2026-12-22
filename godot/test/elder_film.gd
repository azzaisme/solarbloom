extends "res://test/arrange.gd"
## --write-movie at 24 fps. The keeper has received the seed trays, the
## root collar is storing seven pulses. Use the same repair action as play.
var take:=-1
var origin:Vector3

func begin():
	await arrive("repair-elder")
	game.field.active=false
	game.hidden=true
	origin=game.landmarks.sites.elderGrove.body.position
	take=0

func _process(_dt):
	if take<0: return false
	if take==276:
		take=-1
		expect(game.landmarks.sites.elderGrove.awake,"The Elder woke")
		expect(game.landmarks.charge==7,"Seven seeds")
		finish("Grove")
		return false
	if take==28: key(KEY_E)
	game.world_frame(1./24.)
	var sec:=take/24.
	var crane:=smoothstep(1.361,6.726,sec)
	var track:=smoothstep(.0,13.62,sec)
	var v:=Vector3(-1.917,.986,-3.941).lerp(Vector3(-4.59,2.671,-9.694),crane)
	v=v.rotated(Vector3.UP,-track*.589)
	var focus:=.853+.215*smoothstep(.0,3.17,sec)+1.633*crane
	game.cam.place(origin+v,origin+Vector3.UP*focus,44.-4.*crane)
	take+=1
	return false
