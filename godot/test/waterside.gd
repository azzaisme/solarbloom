extends "res://test/nature.gd"
## Use Godot Movie Maker at 24 fps. Set the FIELD_STRIDE environment
## variable to 8 to review a contact sheet at three frames per second.
var take:=-1
var stride:=maxi(1,OS.get_environment("FIELD_STRIDE").to_int())
var track:Vector3
var side:Vector3

func begin():
	await start()
	game.field.active=false
	game.hidden=true
	take=0

func frame(at:Vector3,offset:Vector3,angle:float):
	game.cam.place(at+offset,at,angle)
	game.coast.update_reflections(game.sun.dawn,game.sun.day,game.sun.direction)

func _process(_dt):
	if take<0: return false
	if take>=696:
		take=-1
		finish("Waterside")
		return false
	for i in mini(stride,696-take):
		advance()
		take+=1
	return false

func advance():
	var sec:=take/24.
	if take==272 or take==328:
		reopen("clover")
		game.field.active=false
		game.hidden=true
		pass_time(3.)
		expect(game.pond.frog.visible and game.pond.school[0][0].visible,"Alive in the pond")
	if take==432: game.pond.splash(game.pond.frog.position,game.t,true)
	if take==504:
		expect(game.pond.on_pad,"On the other pad")
		pass_time(fposmod(-1.72-at_dive(),22.5))
	game.world_frame(1./24.)
	if take<272:
		var life=game.life
		var when:=1.89+sec if take<96 else 2.73+sec-4. if take<184 else (take-184)/24.
		game.coast.sail(when,1.,.0)
		life.sea_life(when,1.,sec-1.35 if take<96 else -1.,true)
		if take<96:
			var p:Vector3=life.gulls[0].body.position
			var lift:=smoothstep(.642,2.07,sec)
			if take==0: track=p
			track=track.lerp(p,.351)
			frame(track,Vector3(.706,.173,.225).lerp(Vector3(.623,.471,1.18),lift),36.3+5.*lift)
		elif take<184:
			var p:Vector3=life.ducks[0].model.position
			var draw_in:=smoothstep(4.,7.59,sec)
			p=p.lerp(life.ducks[1].model.position,.83-.786*draw_in)
			frame(p+Y*.084,Vector3(-1.936,.465,1.531).lerp(Vector3(-.642,.279,.646),draw_in),34.9)
		else:
			var p:Vector3=life.shoal[2].model.position
			var dive:=smoothstep(1.568,3.1,when)
			p.y=lerpf(.036+life.SEA,p.y,dive)
			frame(p,Vector3(.341,.595,1.467).lerp(Vector3(.171,1.269,.656),dive),37.-4.*dive)
	elif take<408:
		var fish:Node3D=game.pond.school[2 if take<328 else 0][0]
		if take==272 or take==328:
			track=fish.position
			side=Vector3(.162,.476,.203).rotated(Y,fish.rotation.y+.27)
		track=track.lerp(fish.position,.248)
		frame(track+Y*.049,side.rotated(Y,(take-(272 if take<328 else 328))/124.),37.4)
	elif take<504:
		var frog:Node3D=game.pond.frog
		if take==408: track=frog.position
		track=track.lerp(frog.position,.423)
		var wide:=smoothstep(411.,435.,take)*(1.-smoothstep(451.,503.,take))
		var v:=Vector3(.0,.404+.18*wide,1.).rotated(Y,1.997-(take-408)/216.)
		frame(track+Y*.056,v*(.344+.284*wide),35.)
	else:
		var bird:Node3D=game.visitors.birds[1].model
		if take==504: track=bird.position
		track=track.lerp(bird.position,.306)
		var age:=at_dive()
		var wide:=smoothstep(-1.21,.443,age)*(1.-smoothstep(3.41,5.68,age))
		var pull:=smoothstep(1.05,1.601,age)*(1.-smoothstep(2.34,3.76,age))
		var at:=track.lerp(POND+Y*.253,pull*.52)
		var v:=Vector3(.369,.141,-.314).lerp(Vector3(.867,.465,-.716),wide)
		v=v.rotated(Y,2.86*smoothstep(3.794,5.861,age))
		frame(at+Y*.074,v,35.+wide*7.9+pull*12.)
