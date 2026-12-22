extends Node3D
const Light:=preload("res://garden/light.gd")
## Visitors follow the plants, not a list of waypoints in empty space.
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
const Planting=preload("res://garden/planting.gd")
const Props=preload("res://garden/structures.gd")
const Seed=preload("res://plants/sprout.gd")
const Pulse=preload("res://play/pulse.gd")
const Pond=preload("res://water/pond.gd")
const UP=Vector3.UP
var plants:Planting
var terrain:Ground
var tools:Kit
var props:Props
var insects:=[]
var birds:=[]
var fallen:=[]
var drops:=[]
var burst_at:=-INF
var burst_point:=Vector3.ZERO
var dive_at:=-INF
var lamps:=[]
var dust:=[]
var spots:=[]
var timer:=.0
var daylight:=1.
var fauna:=[]
var controlled:=false
var frost:=false
var rng:=RandomNumberGenerator.new()

func visitor(id:String,size:float)->Dictionary:
	var creature:=tools.model(self,"visitors/"+id,Vector3.ZERO,size)
	var anim:AnimationPlayer=creature.find_child("AnimationPlayer",true,false)
	anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for clip in ["idle","fly","follow","sit"]:
		if anim.has_animation(clip): anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
	creature.hide()
	var motion=creature.get_meta("instinct")
	var packets:=[]
	if id=="bumblebee":
		for side in [-1.,1.]:
			var shin:=BoneAttachment3D.new()
			motion.rig.add_child(shin)
			shin.bone_name="legL0" if side<.0 else "legR0"
			var ball:=tools.ball(shin,Vector3(.014*side,-.011,.002),Vector3(.011,.015,.013),"f49624",false)
			var seed:=tools.ball(shin,Vector3(.017*side,-.009,.004),Vector3(.008,.01,.009),"ffd960",false)
			packets.append([ball,ball.scale,seed,seed.scale])
	return {"instinct":motion,"packets":packets,"pollen":.0,"model":creature,"anim":anim,"name":id,"angle":rng.randf_range(0.,TAU),"since":INF,"from":Vector3.ZERO,"to":Vector3.ZERO,"land":INF,"next":INF,"action":""}

func setup(k:Kit,g:Ground,planting:Planting,world:Props,fx:Pulse):
	tools=k
	plants=planting
	props=world
	terrain=g
	rng.seed=777
	for i in 7:
		insects.append(visitor("bumblebee" if i%3==1 else "butterfly",.85 if i%3==1 else 1.26))
	birds.append(visitor("songbird",1.24))
	birds.append(visitor("kingfisher",1.23))
	for i in 16:
		var n:=k.ball(self,Vector3.ZERO,Vector3(.009,.018,.009),k.bright("c4edfa",.34),false)
		n.hide()
		var a:=i*2.399963
		drops.append([n,Vector3(cos(a)*.539-.27,.636+.226*(i%7),sin(a)*.5-.237)])
	for i in 55:
		var n:=fx.dot(fx.aurora,.12)
		var p:=Vector3(rng.randf_range(.8,15.2),rng.randf_range(.11,1.2),rng.randf_range(.79,15.2))
		dust.append([n,p,rng.randf_range(0.,TAU),g.index(p)])
	for i in 11:
		var bulbs:=[]
		var hardware:=k.bright("ffcd6b",0.)
		var point:=Vector3(2.+i*.4,1.274,9.041)
		var latch:=k.group(self,"Solar seed",point)
		latch.hide()
		var len:=.035+.108*sin(i*PI/5.)**2
		k.rod(latch,Vector3(0,.035,-.043),-UP*len,.008,"855431",false)
		k.rod(latch,-UP*len,-UP*(len+.028),.037,"95632f",false)
		k.ball(latch,-UP*(len+.054),Vector3(.045,.067,.045),hardware,false)
		bulbs.append(latch)
		bulbs.append(hardware)
		bulbs.append(fx.dot(fx.shaft,.67))
		bulbs[2].position=point-UP*(len+.055)+Vector3.BACK*.03
		if i%4==1:
			var light:=OmniLight3D.new()
			k.put(latch,light,-UP*(len+.091))
			light.light_color=Color("ffae48")
			light.omni_range=1.57
			light.light_energy=.0
			bulbs.append(light)
		lamps.append(bulbs)
	# These are full curved meshes in flight, with individually seeded spin.
	# Each starts on a measured branch or a raceme, after it has flowered.
	var petal:=Seed.new(184)
	petal.blade(Vector3.ZERO,Vector3(.039,.002,0.),.014,Color("ffffff"),Seed.STILL,.3,2,-.135,0.,4)
	var shape:=petal.bake(self,"Sample",Seed.growth(0.),false)
	var leaf:=shape.mesh
	shape.free()
	for i in g.trees:
		var info=g.trees[i]
		if not plants.crowns.has(i) or plants.crowns[i].size()==0: continue
		var snapshot:Array=plants.crowns[i]
		for j in (7 if info.species=="cherry" else 2):
			var v:Vector3=snapshot[rng.randi()%snapshot.size()]
			var c:="ff92b9" if info.species=="cherry" else "b6c64b"
			particle(leaf,v,c,i)
	var flowers:=world.trellis.racemes.size()
	for j in mini(43,flowers):
		var anchor:=floori(j*flowers/float(mini(43,flowers)))
		var bud=world.trellis.racemes[anchor]
		particle(leaf,bud[1],bud[4].lightened(.19),-1-anchor)

func particle(mesh:Mesh,p:Vector3,c,index:int):
	var m:=tools.paint(c).duplicate()
	m.cull_mode=BaseMaterial3D.CULL_DISABLED
	var n:=tools.mesh(self,mesh,p,m,false)
	n.hide()
	fallen.append([n,p,index,rng.randf_range(0.,TAU),rng.randf_range(7.,13.),rng.randf_range(0.,4.6)])

func play(v:Dictionary,name_tag:String,speed:float,dt:float,clock:float,face:=Vector3.INF,turn:=.0,effort:=.0):
	v.instinct.rewind()
	if v.action!=name_tag:
		v.anim.play(name_tag,.12)
		v.action=name_tag
	v.anim.advance(speed*dt)
	v.instinct.sample(v.model,clock,name_tag,face,turn,effort)

func choose(v:Dictionary,t:float,p:Vector3)->Vector3:
	var best_distance:=INF
	var found:=p
	# Nearby open flowers carry their own timestamps from the stalk builder.
	# Selection happens only on takeoff. Insects do not chase unopened buds.
	for flower in plants.flowers:
		if t<flower[1]: continue
		var dest:Vector3=flower[0]
		var d:=dest.distance_to(p)
		if d<.43 or d>6.3: continue
		var score:=absf(d-1.76)+rng.randf_range(.0,1.66)
		if score>=best_distance: continue
		var across:=(p+dest)*.5
		if across.distance_to(Vector3(8,.2,8))<1.34 or (across.x<4.986 and across.z<5.014 and across.x>1.89 and across.z>1.95): continue
		found=dest
		best_distance=score
	return found

func forage(v:Dictionary,t:float,dt:float,index:int):
	var n:Node3D=v.model
	if v.since==INF:
		if plants.flowers.size()<1+index*4 or daylight<.18: return
		var bloom=plants.flowers[(index*7)%plants.flowers.size()]
		if t<bloom[1]+1.65+index*.76: return
		v.since=t
		v.from=bloom[0]+UP*2.37+Seed.radial(v.angle)
		v.to=bloom[0]
		v.land=t+3.5
		v.next=t+5.117
		n.show()
	elif t>=v.next:
		var dest:=choose(v,t,v.to)
		v.from=v.to
		v.to=dest
		v.since=t
		v.land=t+1.23+.83*dest.distance_to(v.from)
		v.next=v.land+1.27+rng.randf_range(.0,1.48)
		v.angle+=2.4
	var phase:=clampf(inverse_lerp(v.since,v.land,t),0.,1.)
	var flight:=smoothstep(.0,1.,phase)
	var stretch:=sin(PI*phase)
	var heading:Vector3=(v.to-v.from).normalized()
	var across:=heading.cross(UP)
	var busy:bool=v.name=="bumblebee"
	var pos:Vector3=v.from.lerp(v.to,flight)
	# Once the feet touch, keep them on that flower. The head and feelers
	# can move independently of the planted hind legs.
	pos+=UP*(.009+stretch*(.44+.136*sin(t*4.6+index))+.016*absf(sin(t*3.2))*stretch)
	pos+=across*stretch*.242*sin(t*2.6+v.angle)
	if pos.z>6.7 and pos.z<9.28 and pos.x<6.27: pos.y=minf(pos.y,.947)
	if busy:
		v.pollen=move_toward(v.pollen,1. if t>=v.land else .63,dt*(1.17 if t>=v.land else .069))
		for p in v.packets:
			p[0].scale=p[1]*maxf(.01,v.pollen)
			p[2].scale=p[3]*maxf(.01,v.pollen*v.pollen)
	var old:=n.position
	n.position=pos
	var d:=pos-old
	if d.length()>.00016 and phase<.989: n.rotation.y=lerp_angle(n.rotation.y,atan2(d.x,d.z),1.-exp(-7.*dt))
	n.rotation.z=sin(t*4.5+index)*.199*stretch
	n.rotation.x=stretch*.104*sin(t*5.14+index) if not busy else .076+.202*stretch
	play(v,"follow" if t<v.land else "idle",1.056 if busy else 1.18,dt,t+v.angle)

# Three short paths share the same water contact. Only the entry moves
# the school, the exit leaves a second ripple and an arc of spray.
func plunge(perch:Vector3,hit:Vector3,q:float)->Vector3:
	var hover:=hit+Vector3(.47,1.397,.147)
	var under:=hit-Vector3(.076,.073,.038)
	var back:=hit+Vector3(-.493,.742,-.634)
	if q<.71:
		return perch.bezier_interpolate(perch+UP*.261,hover+UP*.075,hover,q/.71)
	if q<1.357: return hover+UP*(.028*sin((q-.71)*9.71))
	if q<1.93:
		var u:=(q-1.357)/.573
		return hover.bezier_interpolate(hover+Vector3(-.226,.049,-.029),hit+Vector3(.14,.573,.0),under,u)
	if q<2.529:
		return under.bezier_interpolate(under+Vector3(-.175,-.026,-.086),back-UP*.471,back,(q-1.93)/.599)
	var f:=clampf((q-2.529)/1.536,.0,1.)
	return back.bezier_interpolate(back+Vector3(.145,.88,-.664),perch+Vector3(-.331,.461,-.183),perch,f)

func flight(v:Dictionary,age:float,dt:float,index:int,water:Pond,t:float):
	var n:Node3D=v.model
	if age<.0:
		n.hide()
		return
	var start:=Vector3(.37,3.21,5.93) if index==0 else Vector3(-.93,2.83,10.56)
	var perch:=Vector3(5.298,.502,9.351) if index==0 else Vector3(4.5,1.175,12.5)
	var beat:=fposmod(maxf(age-3.44,0.),22.5)
	var old:=n.position
	var flying:=false
	var closed:=false
	var bank:=.0
	var pitch:=.0
	var pace:=1.
	var focus:=water.audience
	var goal:=perch
	var turn_goal:=(-1.8 if index else 1.84)+sin(beat*.81)*.29
	var lean:=.0
	if age<3.44:
		var u:=smoothstep(.0,3.44,age)
		goal=start.bezier_interpolate(start+UP*.411+Vector3.BACK*5.,perch+UP*.29+Vector3.BACK*1.36,perch,u)
		flying=true
		pace=1.26-.34*sin(u*PI)
	elif index==1 and water.level>.519:
		var hit:=Vector3(2.78,Pond.SURFACE-(1.-water.level)*.404,11.855)
		var q:=beat-9.5
		if q> -2.83 and q<.0:
			focus=hit
			var ready:=smoothstep(-1.7,-.31,q)
			pitch=.432*ready
			turn_goal=lerp_angle(turn_goal,atan2(hit.x-perch.x,hit.z-perch.z),ready)
		elif q>=.0 and q<4.065:
			flying=true
			goal=plunge(perch,hit,q)
			closed=q>1.512 and q<2.147
			if q>1.856 and q<2.427 and t-dive_at>1.:
				dive_at=t
				water.splash(hit,t,true)
				burst_point=hit
				burst_at=t+maxf(.0,2.081-q)
			if q>.679 and q<1.414:
				turn_goal=atan2(hit.x-goal.x,hit.z-goal.z)
				pitch=.374
				pace=1.49
				lean=1.
			elif q>=1.413 and q<1.985:
				pitch=.392+.839*smoothstep(1.413,1.763,q)
			elif q<2.479 and q>=1.985:
				pitch=-.612
			else:
				pace=1.21
				bank=-.427*sin(clampf(q-2.49,.0,1.576)*2.)
	elif index==0 and beat>9.5 and beat<17.5:
		var a:=smoothstep(.0,1.,(beat-9.5)/8.)
		var mid:=sin(a*PI)
		goal=perch.lerp(Vector3(7.5,1.93,7.41),mid)
		goal.x+=sin(a*TAU)*.73
		goal.z+=sin(a*TAU)*1.086
		goal.y+=.52*sin(a*TAU)**2
		bank=.32*mid
		flying=true
	n.position=goal
	if flying and old.distance_to(n.position)>.00002 and lean==.0:
		var dir:=old.direction_to(n.position)
		if Vector2(dir.x,dir.z).length()>.036: turn_goal=atan2(dir.x,dir.z)
		if is_zero_approx(pitch): pitch=-asin(clampf(dir.y,-.483,.419))*.701
	var steer:=wrapf(turn_goal-n.rotation.y,-PI,PI)
	n.rotation.y+=steer*(1.-exp(-(16.24 if flying else 4.6)*dt)) if n.visible else steer
	n.rotation.z=lerpf(n.rotation.z,bank-.25*clampf(steer,-1.,1.) if flying else .0,1.-exp(-dt*7.59))
	n.rotation.x=lerpf(n.rotation.x,pitch,1.-exp(-dt*(22. if index else 9.36)))
	n.visible=true
	play(v,"fly" if flying and not closed else "idle",pace,dt,t,focus,steer,lean)

func spray(t:float,water:Pond):
	var age:=t-burst_at
	if age==INF: return
	for i in drops.size():
		var n:Node3D=drops[i][0]
		var v:Vector3=drops[i][1]
		var u:=age-(i%3)*.0341
		var point:=burst_point+v*u-UP*(4.16*u*u)
		n.visible=u>=.0 and u<.64 and point.y>=burst_point.y
		if n.visible:
			n.position=point
			n.quaternion=Quaternion(UP,(v-UP*8.32*u).normalized())
	if age>=.64: burst_at=-INF
	elif age>=.067 and t-water.last_splash>.258 and t-dive_at<.43:
		water.splash(burst_point+Vector3(-.217,.0,-.217),t)

func seek(t:float,dt:float,day:float,water:Pond):
	daylight=day
	var clear:=day>.18 and (not controlled or not frost)
	for i in insects.size():
		var v:Dictionary=insects[i]
		if clear and (not controlled or "butterflies" in fauna):
			forage(v,t,dt,i)
		elif v.since!=INF:
			v.model.hide()
			v.since=INF
	if day>.18 and (not controlled or "birds" in fauna):
		flight(birds[0],t-props.clock-10.2,dt,0,water,t)
	else: birds[0].model.hide()
	if day>.18 and (not controlled or ("koi" in fauna and water.level>.431)):
		flight(birds[1],t-water.began-3.12,dt,1,water,t)
	else: birds[1].model.hide()
	spray(t,water)
	for i in lamps.size():
		var bulbs=lamps[i]
		var progress:=smoothstep(.0,.73,t-props.clock-5.6-.15*absf(i-7))
		var lit:=progress*(1.-smoothstep(.03,.77,day))
		bulbs[0].visible=progress>.015
		bulbs[0].position.y=1.274+(1.-progress)*.12
		bulbs[1].emission_energy_multiplier=lit*3.2
		bulbs[2].visible=lit>.023
		bulbs[2].scale=Vector3.ONE*(.21+.69*lit)
		if bulbs.size()==4: bulbs[3].light_energy=Light.LAMP*lit*.51
	for item in dust:
		var now:=t-terrain.root_times[item[3]]
		var n:MeshInstance3D=item[0]
		n.visible=now>.0
		if not n.visible: continue
		var seed_angle:float=item[2]
		n.position=item[1]+Seed.radial(t*.641+seed_angle)*.26+UP*.156*sin(t*1.5+seed_angle)
		var bright:=.51+.49*sin(t*2.2+seed_angle)
		n.scale=Vector3.ONE*(.004+.263*bright*(.88-day*.616))
	for item in fallen:
		var born:float=props.trellis.petal_at(-1-item[2])+.53 if item[2]<0 else terrain.root_times[item[2]]+5.9
		var p:Vector3=item[1]
		var node:MeshInstance3D=item[0]
		var now:float=t-born-item[5]
		var phase:=fposmod(now,item[4])
		node.visible=now>0. and phase<6.37
		if not node.visible: continue
		var life:=minf(1.,phase/3.65)
		var a:float=item[3]
		var q:=p+Vector3(.39*life,.0,.41*life)+Seed.radial(a+life*7.46)*.21*life
		var height:=maxf(Ground.level(q.x,q.z)+.013,-.033)
		q.y=lerpf(p.y,height,life)+.086*sin(life*PI)*sin(7.86*life+a)
		if phase>5.81: q.y-=smoothstep(5.81,6.37,phase)*.036
		node.position=q
		node.rotation=Vector3(.61*sin(life*12.+a)*(1.-life),a+life*4.8,1.13*cos(life*14.+a)*(1.-life))
