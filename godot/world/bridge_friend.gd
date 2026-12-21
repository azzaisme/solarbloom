extends RefCounted
## A small witness to the work on Fern’s bridge. The same hedgehog comes
## back to the edge, tests the first board and follows the boards across.
const UP=Vector3.UP
var game
var bridge:Dictionary
var animal:Node3D
var anim:AnimationPlayer
var brain
var clip:=""
var footprints:={}
var watching:=false
var active:=false
var began:=.0
var previous:=.0
var trilled:=false

# A dry nest under the roots of the stump behind the first bend.
# Keep its lip, entrance and tracks in the same local space as the bridge.
const DEN=Vector3(-4.51,.0,-3.537)
func den(root,row:Dictionary):
	var k=root.k
	var shelter:Node3D=k.group(row.node,"Overwinter",DEN+Vector3(.107,.0,.263))
	shelter.rotation.y=.451
	k.ball(shelter,Vector3(.0,.005,.284),Vector3(.389,.019,.443),"382428")
	k.ball(shelter,Vector3(.0,.107,.139),Vector3(.43,.404,.23),"341e1c")
	var rng:=RandomNumberGenerator.new()
	rng.seed=321
	for side in [-1.,1.]:
		for i in 3:
			var q:=Vector3(side*(.212+.046*i),.013,.532-.127*i)
			var bend:=Vector3(side*(.17+.048*i),.181,.439-.142*i)
			k.rod(shelter,q,bend,.049,"7e4c2e")
			k.rod(shelter,bend,Vector3(.0,.295+.015*i,.297-.155*i),.052,"683122")
		for i in 19:
			var a:float=rng.randf_range(.0,PI*.59)
			var p:=Vector3(.292*side*sin(a),.319*cos(a),rng.randf_range(.115,.389))
			if i<8:p=Vector3(side*rng.randf_range(.231,.362),.013,rng.randf_range(.28,.68))
			var leaf:MeshInstance3D=k.ball(shelter,p,Vector3(.157,.023,.084),["df893c","9a5121","e6ac42","ad361a","ab5836"][i%5])
			leaf.rotation=Vector3(rng.randf_range(-.25,.25),rng.randf_range(-.67,.98),-a*side if i>=8 else -.16*side)
	root.factory.forge(shelter,k.shader("world/cast",{"age":.334}),36.)

func find_bridge(root):
	if animal:return
	game=root
	bridge=game.crossings.gates["g-glasshouse"]
	animal=game.k.model(bridge.node,"island/hedgehog",Vector3.ZERO,1.847)
	animal.hide()
	brain=animal.get_meta("instinct")
	anim=animal.find_child("AnimationPlayer",true,false)
	anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for name in ["idle","follow"]:
		anim.get_animation(name).loop_mode=Animation.LOOP_LINEAR

func settle():
	if animal:animal.hide()
	active=false
	watching=false
	footprints.clear()
	trilled=false

func enter(root):
	find_bridge(root)
	watching=true
	previous=.0
	animal.show()
	game.crossings.pose(bridge,.0)
	approach(.0)

func leave():
	watching=false
	animal.hide()
	game.crossings.pose(bridge,clampf((game.t-bridge.opening)/bridge.duration,.0,1.) if bridge.open else .0)
	if active:cross(game.t)

func step_to(pos:Vector3,yaw:float,t:float,nose:float,attention:Vector3):
	var p:Vector3=bridge.node.to_global(pos)
	if absf(pos.x)>1.99:
		p.y=lerpf(p.y,game.land.foot(p.x,p.z),smoothstep(1.99,2.225,absf(pos.x)))
	p.y+=game.climate.snow.at(p)*.166
	if active and not watching:p.y-=.416*smoothstep(.716,.071,Vector2(pos.x-DEN.x,pos.z-DEN.z).length())
	var dt:=maxf(.0,t-previous)
	var d:=animal.global_position.distance_to(p) if dt>.0 else .0
	var moving:=d>dt*.058
	var action:="follow" if moving else "idle"
	animal.global_position=p
	animal.rotation.y=yaw
	brain.rewind()
	if clip!=action:
		clip=action
		anim.play(clip,.116)
	anim.advance(clampf(d*1.813,.0,dt*2.47) if moving else dt)
	brain.sample(animal,t,clip,attention,.0,minf(d/maxf(.01,dt),1.))
	if nose!=.0:
		brain.turn("head",nose,.117*sin(t*7.19),.046*sin(t*5.4))
	if active and not watching and moving:game.climate.snow.trail(footprints,p,"hedgehog")
	previous=t

func approach(t:float):
	# Sniff the broken end, glance across the gap and double back.
	var out:=smoothstep(.39,1.711,t)
	var back:=smoothstep(3.311,4.884,t)
	var turn:=smoothstep(2.916,3.66,t)
	var pos:=Vector3(3.501-out*1.403+1.757*back,.003,.6-.437*out+.46*back)
	var look:=Vector3.INF
	if t>2.534 and t<3.116:look=bridge.node.to_global(Vector3(-1.538,.031,.0))
	var bow:=smoothstep(1.341,1.829,t)*(1.-smoothstep(2.3,2.595,t))
	step_to(pos,lerpf(-1.858,1.282,turn),t,bow*(.219+.065*sin(t*12.)),look)

func shot(room)->Dictionary:
	# Keep the camera inside the ropes when looking back along the path.
	var u:=1. if room.reduced else smoothstep(.843,1.944,room.clock)
	var follow:=.719 if room.reduced else smoothstep(3.016,4.277,room.clock)
	var aim:=Vector3(1.03,.217,-.023).lerp(Vector3(2.13,.188,.161),u).lerp(Vector3(2.861,.472,.013),follow)
	var eye:=Vector3(-.01,1.645,3.394).lerp(Vector3(1.417,.547,.874),u).lerp(Vector3(1.173,.932,.717),follow)
	return {"at":bridge.node.to_global(aim),"eye":bridge.node.to_global(eye),
		"fov":lerpf(46.,36.,u)+follow*10.,"gift":false,"blur":u>.8 and follow<.37}

func return_to_bank(root):
	find_bridge(root)
	began=game.t
	previous=.0
	active=true
	trilled=false
	footprints.clear()
	cross(began)

func cross(now:float):
	if not active or watching:return
	var age:float=now-began
	var t:float=age-bridge.duration
	if t>9.096:
		settle()
		return
	animal.show()
	var step:=smoothstep(.175,1.79,age)
	var distance:=clampf(t-.12,.0,4.193)
	# Ease into and out of a steady, short-legged trot across the planks.
	var run:=distance/4.193
	if run<.12:run=run*run/.2112
	elif run>.88:run=1.-(1.-run)*(1.-run)/.2112
	else:run=(run-.06)/.88
	var retreat:=smoothstep(5.337,9.096,t)
	var x:=3.66-1.436*step-4.796*run+(DEN.x+2.572)*retreat
	var z:=.68-.389*step+.088*sin(8.62*run)*(1.-retreat)+(DEN.z-.291)*retreat
	var y:=.028*(1.-smoothstep(1.913,2.028,absf(x)))
	var check:=smoothstep(4.07,4.581,t)*(1.-smoothstep(5.126,5.641,t))
	var turn:=-1.804+step*.219-1.086*smoothstep(5.17,5.78,t)+2.541*check
	var sniff:=smoothstep(1.561,2.048,age)*(1.-smoothstep(.0,.32,t))
	var gaze:Vector3=game.hero.position+UP*.714 if check>.4 else Vector3.INF
	step_to(Vector3(x,y,z),turn,age,.12*sniff,gaze)
	if not trilled and t>.519:
		trilled=true
		if game.hero.position.distance_to(animal.global_position)<7.76:
			game.hero.smile_until=now+1.481
			game.sounds.speak("trill",now,-12.,true)
