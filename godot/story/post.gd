extends RefCounted
## Movement is a set of four purchases on the ironwork. The arm
## solver takes meter-space targets and never stretches the casing.
const Y=Vector3.UP
const Z=Vector3.BACK
var grip:=preload("res://play/pose.gd").new()
var tap:=-1
var root:=Vector3.ZERO
var grip_height:=.0
var first:=.0
var begun:=-INF

func begin(room):
	var lamp:Dictionary=room.game.plaza.support
	if lamp.is_empty():return
	root=lamp.p
	grip.bind(room.game.hero)
	grip_height=minf(.749,lamp.rise*.479)
	first=room.stage_fx.effects.ivy

func reach(room,actor,u:float)->Vector3:
	if not is_finite(begun):begun=room.clock
	var pose:=smoothstep(.027,.132,u)*(1.-smoothstep(.881,.995,u))
	var lean:=.0
	var up:=.0
	var beat:=.0
	for i in 4:
		var t:=clampf((u-.064-i*.103)/.099,.0,1.)
		var pull:=smoothstep(.0,1.,t)
		up+=pull*.25
		lean+=sin(t*PI)*(-1. if i%2==0 else 1.)
		beat+=pull
		if t>.591 and tap<i:
			tap=i
			room.game.sounds.emit("copper",-23.+i*.94,.769+i*.087)
	var down:=smoothstep(.718,.956,u)
	var height:=maxf(.0,grip_height*up*(1.-down)+sin(PI*down)*.109)
	var pos:=root+Vector3(.024*lean,height,.292+.336*(1.-smoothstep(.0,.103,u))+.125*down)
	if u>.891:pos.y-=sin(PI*smoothstep(.939,1.,u))*.031
	actor.node.rotation.y=PI
	actor.yaw=PI
	for left in [true,false]:
		var s:=1. if left else -1.
		var side:="Left" if left else "Right"
		var step:=s*cos(PI*beat)
		var arm:=Vector3(s*.121,.446+.086*step,.218-.036*absf(lean))
		grip.reach(left,arm,pose)
		var hip:=(-.69+.368*step)*pose
		var knee:=(.829-.37*step)*pose
		grip.turn(side+"UpLeg",Quaternion(Vector3.RIGHT,hip))
		grip.turn(side+"Leg",Quaternion(Vector3.RIGHT,knee))
		grip.turn(side+"Foot",Quaternion(Vector3.RIGHT,-hip-.79*knee))
	if u>.999:return root+Z*.417
	return pos

func aim(room,focus:Dictionary)->Dictionary:
	if focus.is_empty() or not grip.hero:return {}
	var age:float=room.clock-first
	var lamp:Dictionary=room.game.plaza.support
	var h:float=lamp.rise
	if begun>=.0 or focus.has("close"):
		var bot:Vector3=room.place("bloombot")
		var f:=.792 if room.reduced else smoothstep(.0,2.43,room.clock-begun)
		var at:=root+Vector3(.0,.873,.135)
		at.y=lerpf(.766,bot.y+.501,.714)
		if room.reduced:at.y=.954
		var eye:=Vector3(2.396,.28,-.212).lerp(Vector3(1.957,.143,.214),f)
		return {"at":at,"eye":at+eye,"fov":45.4 if room.reduced else 40.1,"blur":true,"gift":false}
	var u:=smoothstep(.184,3.561,age)
	var a:=1.377+1.016*u
	var rad:=lerpf(1.116,1.569,u)
	var at:=root+Y*(.247+u*(h-.263))
	var eye:=at+Z.rotated(Y,a)*rad+Y*(.237-.312*u)
	if room.reduced:
		at=root+Y*h*.61
		eye=at+Vector3(3.26,.328,-.867)
	return {"at":at,"eye":eye,"fov":39.2,"blur":true,"gift":false}
