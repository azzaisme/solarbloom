extends Node3D
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
const Bank=preload("res://plants/bank.gd")
const UP=Vector3.UP
const POND=Vector3(2.5,0,12)
const SURFACE=-.043
const RISE=2.75
const WELL=Vector3(2.498,-.519,11.47)
var kit:Kit
var terrain:Ground
var water:MeshInstance3D
var surface:ShaderMaterial
var roots:MeshInstance3D
var bank:MeshInstance3D
var school:=[]
var began:=INF
var primed:=false
var level:=1.
var start_level:=1.
var target_level:=1.
var shift:=-INF
var ripples:=[Vector3(0,0,-10),Vector3(0,0,-10),Vector3(0,0,-10)]
var last_splash:=-20.
var splash_index:=0
var frog:Node3D
var croak:AnimationPlayer
var audience:=Vector3.INF
var on_pad:=false
var launch_at:=INF
var next_pad:=-1
var frog_pads:Array[Vector3]=[]
var seat:=0
var landed:=false
var stir_at:=-100.
var stir_point:=Vector3.ZERO
var air:=[]
const OUTLET=Vector3(7.13,0.,9.02)
const BEND=.65
var feed:=[]

# Boulders are split along a few weathered planes with worn, rounded
# arrises. The crown is sun-bleached and moss darkens the waterline.
var rocks:=[]
var stones:=Node3D.new()
var stone_paint:={}
func boulder(p:Vector3,dims:Vector3,tone:String,which:int)->MeshInstance3D:
	if rocks.is_empty():
		var rng:=RandomNumberGenerator.new()
		rng.seed=4409
		for n in 5: rocks.append(carve(rng))
	if not stone_paint.has(tone):
		var m:=StandardMaterial3D.new()
		m.albedo_color=Color(tone)
		m.vertex_color_use_as_albedo=true
		m.vertex_color_is_srgb=true
		m.roughness=.9
		stone_paint[tone]=m
	return kit.shape(stones,rocks[which%rocks.size()],p,dims,stone_paint[tone])

func carve(rng:RandomNumberGenerator)->ArrayMesh:
	var planes:=[]
	for n in 13:
		var y:=lerpf(-.9,.95,(n+.5)/13.)
		var a:=n*2.4+rng.randf_range(-.5,.5)
		var r:=sqrt(1.-y*y)
		planes.append([Vector3(cos(a)*r,y,sin(a)*r).normalized(),rng.randf_range(.74,.98)])
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows:=12
	var sides:=20
	for j in rows:
		for i in sides:
			var a:=facet(planes,i,j,sides,rows)
			var b:=facet(planes,(i+1)%sides,j,sides,rows)
			var c:=facet(planes,(i+1)%sides,j+1,sides,rows)
			var d:=facet(planes,i,j+1,sides,rows)
			for v in ([a,b,c,a,c,d] if j>0 and j<rows-1 else ([a,c,d] if j==0 else [a,b,c])):
				var lift:=clampf(v.y*.62+.5,.0,1.)
				var grain:=.93+.07*sin(v.x*31.+v.z*23.+v.y*17.)
				st.set_color((Color("8f9c66").lerp(Color("ead9c6"),smoothstep(.12,.5,lift)).lerp(Color("fffaf0"),smoothstep(.55,1.,lift)))*grain)
				st.add_vertex(v)
	st.generate_normals()
	return st.commit()

func facet(planes:Array,i:int,j:int,sides:int,rows:int)->Vector3:
	var u:=i*TAU/sides
	var w:=j*PI/rows
	var dir:=Vector3(sin(w)*cos(u),cos(w),sin(w)*sin(u))
	var total:=.0
	for q in planes:
		var facing:float=dir.dot(q[0])
		if facing>.04: total+=pow(facing/q[1],15.)
	return dir*pow(maxf(total,.000001),-1./15.)

func build(k:Kit,g:Ground):
	terrain=g
	kit=k
	stones.name="Stones"
	add_child(stones)
	var pool:=PlaneMesh.new()
	pool.subdivide_width=84
	pool.subdivide_depth=107
	pool.size=Vector2(3.62,4.46)
	surface=k.shader("water/surface")
	if OS.has_feature("web"): surface.set_shader_parameter("reflect_bank",false)
	water=k.mesh(self,pool,POND,surface,false)
	water.name="Spring"
	water.hide()
	var reeds:=Bank.new(75)
	var lilies:=Bank.new(1087)
	var rock_palette:=["a99a90","d2bfa8","9d9391","c2ab98","d8c3a8","b9b3a6"]
	# Cluster stones in existing hollows. Sample the exact same bank curve
	# as the walk surface so even the partially submerged stones have roots.
	for i in 134:
		var a:=TAU*(i+reeds.rand(-.45,.45))/134.
		var v:=Bank.radial(a)
		var lo:=1.
		var hi:=2.68
		for j in 10:
			var center:=POND+v*(lo+hi)*.5
			if Ground.pond_dist(Vector2(center.x,center.z))>0.: hi=(lo+hi)*.5
			else: lo=(lo+hi)*.5
		var edge:=POND+v*lo
		if i%11==3 or i==44:
			var shrub:=edge+v*.024
			shrub.y=Ground.level(shrub.x,shrub.z)-.031
			reeds.reeds(shrub,.76+reeds.rand(.0,1.11))
			for j in 4:
				var bloom:=edge+v*.108+v.cross(UP)*reeds.rand(-.21,.21)
				bloom.y=Ground.level(bloom.x,bloom.z)-.017
				reeds.rose(bloom,1.36+reeds.rand(.0,.54),reeds.rand(.124,.212),Color("ffebb3"))
		if sin(a*9.)<-.6 and i%4: continue
		var p:=edge+v*reeds.rand(.015,.096)
		var diam:=reeds.rand(.08,.215)*(1.+.51*sin(a*9.))
		p.y=Ground.level(p.x,p.z)-.002-diam*.105
		var rock:=boulder(p,Vector3(diam*.86,diam*.6,diam*.66),reeds.pick(rock_palette),i)
		rock.rotation=Vector3(reeds.rand(-.43,.43),a+reeds.rand(-1.,1.),reeds.rand(-.19,.19))
		g.stamp(p,diam*1.16,diam,.624)
		if i%19==7:
			# A few larger stones hold the bank and break its outline.
			var big:=p+v*.13
			var size:=.17+.07*absf(sin(i*1.7))
			if Vector2(big.x-4.5,big.z-12.5).length()>.55 and Ground.pond_dist(Vector2(big.x,big.z))>.02:
				big.y=Ground.level(big.x,big.z)+size*.1
				var mass:=boulder(big,Vector3(size*1.35,size*.92,size),rock_palette[(i/19)%3+2],i+2)
				mass.rotation.y=i*1.9
				g.stamp(big,size*.95,size*.85,.6)
		if i%5==0:
			var gravel:=p-v*reeds.rand(.18,.54)
			gravel.y=Ground.level(gravel.x,gravel.z)
			k.ball(self,gravel,Vector3(diam,diam*.53,diam*.94),reeds.pick(rock_palette))
	# Stones of one shape and tone are drawn together.
	kit.instance_fittings(stones,false,true)
	for c in [Vector2(1.58,10.68),Vector2(3.27,11.19),Vector2(1.68,12.54),Vector2(3.22,13.26)]:
		var begin:=RISE-.77+lilies.rand(.0,.52)
		for i in 5:
			var p:=Vector3(c.x,SURFACE+.008,c.y)+Bank.radial(i*1.53)*(.242 if i>0 else 0.)
			var foot:=p-Bank.radial(i*2.4)*.085
			lilies.lotus(p,begin+i*.16,i*2.4,lilies.rand(.089,.149),i==0,Ground.level(foot.x,foot.z))
			if is_equal_approx(c.y,12.54) and i in [2,1,4]: frog_pads.append(p)
	# A low seam of river pebbles and ribbon grass follows the hollows.
	# The leaves grow from the bed through the refracting layer.
	var creek:=Bank.new(307)
	for i in 23:
		var d:=Bank.radial(i*2.4)
		var at:=POND+Vector3(d.x*1.087,0,d.z*1.521)*creek.rand(.73,.98)
		for j in 11:
			var p:=at+Bank.radial(j*2.4)*creek.rand(.02,.18)
			p.y=Ground.level(p.x,p.z)
			if p.y>-.149: continue
			var w:=creek.rand(.022,.121)
			var stone:=kit.ball(self,p,Vector3(w,w*.58,w*.826),creek.pick(["776354","816959","bc9c78","665349"]),false)
			stone.rotation=Vector3(creek.rand(-.18,.36),j,creek.rand(-.37,.36))
			g.stamp(p,w,w,.69)
		if i%3==1: continue
		for j in 15:
			var p:=at+Bank.radial(j*2.4)*creek.rand(.015,.103)
			p.y=Ground.level(p.x,p.z)-.013
			var tip:=Bank.radial(j*1.81)*.072+UP*creek.rand(.069,.181)
			reeds.blade(p,tip,creek.rand(.008,.025),Color(creek.pick(["519f79","689b37","87aa47"])),1.66+creek.rand(.07,1.24),1.63,3,.16,.67,5)
	kit.instance_fittings(self)
	var dew:=kit.shader("play/dew",{"tint":Color("d1fff8"),"soft":1.,"strength":1.4})
	for i in 21:
		var bubble:=kit.mesh(self,QuadMesh.new(),WELL,dew,false)
		bubble.scale=Vector3.ONE*creek.rand(.032,.088)
		bubble.hide()
		air.append([bubble,creek.rand(.0,.83),creek.rand(.43,.91),Bank.radial(i*2.4)*creek.rand(.047,.20)])
	bank=reeds.bake_later(self,"Bulrushes",Bank.growth())
	bank.hide()
	roots=lilies.bake_later(self,"Lily bed",Bank.growth())
	roots.hide()
	for i in 4:
		var n:=k.model(self,"visitors/"+("golden-carp" if i==2 else "koi"),POND,1.37-.119*i)
		n.hide()
		var anim:AnimationPlayer=n.find_child("AnimationPlayer",true,false)
		anim.get_animation("follow").loop_mode=Animation.LOOP_LINEAR
		anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		anim.play("follow")
		school.append([n,anim])
	frog=k.model(self,"visitors/frog",Vector3(1.45,-.216,12.55),1.21,.53)
	frog.hide()
	croak=frog.find_child("AnimationPlayer",true,false)
	croak.get_animation("idle").loop_mode=Animation.LOOP_LINEAR
	croak.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	croak.play("idle")

func feeder_path(u:float)->Vector3:
	var p:=OUTLET.lerp(WELL,u)
	p.z+=BEND*sin(u*PI)
	p.y=Ground.level(p.x,p.z)
	return p

func prime_line(from:float,arrival:float):
	var floor_mat:=terrain.paint
	floor_mat.set_shader_parameter("first_drop",from)
	floor_mat.set_shader_parameter("culvert",Vector4(OUTLET.x,OUTLET.z,WELL.x,WELL.z))
	floor_mat.set_shader_parameter("bend",BEND)
	var glint:=kit.shader("play/dew",{"tint":Color("96f9ef"),"strength":1.43})
	var rng:=RandomNumberGenerator.new()
	rng.seed=5435
	var drop:=QuadMesh.new()
	for i in 58:
		var f:=i/58.
		var v:=feeder_path(f)
		var velocity:=Vector3(rng.randf_range(-.23,-.04),rng.randf_range(.043,.22),rng.randf_range(-.154,.23))
		var n:=kit.mesh(self,drop,v,glint,false)
		n.hide()
		feed.append([n,lerpf(from,arrival,f)+rng.randf_range(.01,.29),v,velocity,rng.randf_range(.31,.62)])

func reset():
	began=INF
	primed=false
	terrain.paint.set_shader_parameter("first_drop",1e6)
	terrain.paint.set_shader_parameter("flood",1e6)
	for n in [water,roots,bank,frog]: n.hide()
	for d in feed: d[0].queue_free()
	feed.clear()
	for group in [school,air]:
		for v in group: v[0].hide()
	for j in ripples.size(): ripples[j]=Vector3(.0,.0,-10.)
	last_splash=-20.
	stir_at=-100.
	launch_at=INF
	landed=false
	on_pad=false

func supply(state:Dictionary,now:float,fed:bool,loading:bool):
	var amount:float=clampf(state.level,.0,1.)
	if not fed: amount*=smoothstep(-3.,12.,state.wet) if state.wet else .0
	if began==INF and state.wet and amount>.001:
		start(now-(30. if loading else .0),INF)
	if loading: level=amount
	if not is_equal_approx(target_level,amount) or loading:
		start_level=level
		shift=now
		target_level=amount

func start(t:float,pressure:float):
	if pressure<INF and not primed:
		prime_line(pressure,t)
		primed=true
	if began<INF: return
	began=t
	terrain.paint.set_shader_parameter("flood",t)
	for g in [bank,roots]:
		g.show()
		g.material_override.set_shader_parameter("planted",t)
	surface.set_shader_parameter("began",t)
	launch_at=t+6.295
	next_pad=0
	seat=1

func splash(point:Vector3,t:float,startle:=false):
	if t-began<.33: return
	if startle:
		stir_point=point
		stir_at=t
		if on_pad and t-launch_at>1. and point.distance_to(frog.position)<1.96:
			launch_at=t+.21
			next_pad=(seat+1)%frog_pads.size()
			landed=false
	ripples[splash_index]=Vector3(point.x,point.z,t)
	splash_index=(splash_index+1)%3
	last_splash=t

func swim(i:int,t:float,now:float)->Vector3:
	var a:=t*(.471+.034*i)+i*1.87+.23*sin(t*.83+i)
	var x:=(.75+.135*cos(a*2.-i))*cos(a)+.109*sin(3.*a+i)
	var z:=1.28*sin(a+.28*cos(a*2.+i))+.125*sin(a*4.+i)
	var y:=-.216+.051*sin(t*.954+i*2.4)-.021*cos(a)
	var roam:=POND+Vector3(x,y,z)
	var age:=now-stir_at
	if age>=0. and age<3.3:
		var away:=(roam-stir_point)*Vector3(1,0,1)
		var impulse:=smoothstep(.0,.54,age)*(1.-smoothstep(.7,3.27,age))
		var wake:=impulse*(1.-smoothstep(.25,1.69,away.length()))
		roam+=wake*(away.normalized()*.38-UP*.075)
		roam.x=clampf(roam.x,1.49,3.51)
		roam.z=clampf(roam.z,10.64,13.36)
	# As the bank dries, turn into the deeper channel with room for
	# the largest fish and the trough of a wave.
	var top:=SURFACE-(1.-level)*.404
	var high:=top-.091*(1.37-.119*i)-.009
	if level<.999:
		roam=POND.lerp(roam,.43+.57*level)
		roam.y=top+(y-SURFACE)*(.72+.28*level)
		for j in 9:
			if Ground.level(roam.x,roam.z)+.075<=high: break
			roam.x=lerpf(roam.x,WELL.x,.183)
			roam.z=lerpf(roam.z,WELL.z,.183)
	roam.y=minf(maxf(roam.y,Ground.level(roam.x,roam.z)+.078),high)
	var source:=WELL+UP*.089+Bank.radial(i*2.4)*.066
	var entry:=smoothstep(.0,1.85,t)
	return source.lerp(roam,entry)+UP*.053*sin(entry*PI)

func frog_pose(clip:String,s:float):
	var expression=frog.get_meta("instinct")
	expression.rewind()
	if croak.current_animation!=clip: croak.play(clip)
	croak.seek(fposmod(maxf(s,.0),croak.current_animation_length),true)
	expression.sample(frog,s,clip,audience)

func visit_pads(now:float):
	var age:=now-began
	frog.visible=age>4.88
	if not frog.visible: return
	var k:=now-launch_at
	if not on_pad:
		frog.position=frog_pads[seat]+UP*lerpf(-.271,.003,smoothstep(4.92,6.01,age))+Vector3(-.146,.0,-.178)*(1.-smoothstep(5.71,6.125,age))
		frog_pose("idle",age)
		frog.rotation.y=1.053
		if age<6.11: return
		on_pad=true
		splash(frog.position,now)
	if k<0.:
		frog_pose("sit",age)
		return
	if k<.65:
		var a:=frog_pads[seat]
		var b:=frog_pads[next_pad]
		var aim:=atan2(b.x-a.x,b.z-a.z)
		frog.rotation.y=lerp_angle(1.053,aim,smoothstep(0.,.124,k))
		# The original rig has its crouch, takeoff and landing baked into
		# the follow clip. Move across the pads only while the feet are up.
		frog.position=a.lerp(b,clampf((k-.143)/.323,0.,1.))+UP*.003
		frog_pose("follow",k)
		if k>=.466 and not landed:
			landed=true
			splash(b,now)
			roots.material_override.set_shader_parameter("landing",Vector3(b.x,b.z,now))
	else:
		seat=next_pad
		frog_pose("sit",k-.65)
		frog.position=frog_pads[seat]+UP*.003
		frog.rotation.y=lerp_angle(frog.rotation.y,1.053,smoothstep(.78,1.35,k))

func seek(now:float,day:float,sun:Vector3):
	var t:=now-began
	for i in range(feed.size()-1,-1,-1):
		var d=feed[i]
		var phase:float=(now-d[1])/d[4]
		if phase<0.: continue
		if phase>=1.:
			d[0].queue_free()
			feed.remove_at(i)
			continue
		var displacement:Vector3=d[3]*phase
		displacement.y*=4.*(1.-phase)
		displacement.y+=.02
		d[0].position=d[2]+displacement
		d[0].scale=Vector3.ONE*maxf(.001,(d[4]*.48)*sin(phase*PI))
		d[0].show()
	level=lerpf(start_level,target_level,smoothstep(.0,.91,now-shift))
	water.visible=t>0. and level>.005
	if began==INF: return
	bank.visible=t>0. and level>.167
	roots.visible=t>0. and level>.746
	roots.position.y=-(1.-level)*.404
	water.position.y=lerpf(-.527,SURFACE+roots.position.y,smoothstep(0.,RISE,t))
	surface.set_shader_parameter("day",day)
	surface.set_shader_parameter("sun_dir",sun)
	for bubble in air:
		var age:float=fposmod((t-bubble[1])/bubble[2],1.)
		bubble[0].visible=water.visible and t>.42 and t>bubble[1] and (bubble[1]<.18 or t<7.2)
		if bubble[0].visible:
			bubble[0].position=WELL+bubble[3]*(1.+sin(5.*age)*.32)+UP*(water.position.y-WELL.y)*age
	if t>1.26 and t<4.1 and now-last_splash>.57: splash(WELL,now)
	for i in school.size():
		var fish:Node3D=school[i][0]
		var clock:=t-1.68-i*.46
		fish.visible=clock>0. and level>(.336+.041*i)
		if not fish.visible: continue
		var v:=swim(i,clock,now)
		var d:=v.direction_to(swim(i,clock+.036,now+.036))
		var entry:=smoothstep(.0,.92,clock)
		v.y=lerpf(WELL.y-.084,v.y,entry)
		fish.position=v
		var target:=atan2(d.x,d.z)
		var ahead:=v.direction_to(swim(i,clock+.391,now+.391))
		var bend:=wrapf(atan2(ahead.x,ahead.z)-target,-PI,PI)
		var flight:=smoothstep(.0,.286,now-stir_at)*(1.-smoothstep(.87,2.12,now-stir_at))
		fish.rotation.y=target
		fish.rotation.z=-clampf(bend,-1.,1.)*.318
		fish.rotation.x=-asin(clampf(d.y,-.55,.55))-.18*(1.-entry)
		var anim:AnimationPlayer=school[i][1]
		var motion=fish.get_meta("instinct")
		motion.rewind()
		anim.seek(fposmod(clock*(.81+i*.129)+.18*sin(clock*.94),anim.current_animation_length),true)
		motion.sample(fish,clock+.642*i,"follow",Vector3.INF,bend,flight)
		if now-last_splash>.56 and v.y<-.120 and v.y>-.19: splash(v+d*.066,now)
	if roots.visible:
		visit_pads(now)
		# visit_pads() may retain a pose during a pause on a pad.
		if on_pad and now<launch_at: frog.position=frog_pads[seat]+UP*.003
		frog.position.y+=roots.position.y
	else: frog.hide()
	for i in 3: surface.set_shader_parameter(["ripple_a","ripple_b","ripple_c"][i],ripples[i])
