extends Node3D
## Snow that leaves a track belongs to the ball. Its volume, not its
## radius, grows with the distance rolled and the powder under it.
const UP=Vector3.UP
const Z=Vector3.BACK
const R=Vector3.RIGHT
const STICK="694138"
const START=.072
const ENOUGH=.208
const LIMIT=.286
const ACCENTS=["d54a37","068670","d98b19","416cc4","c75878"]
var game
var patch
var kit
var flakes:MultiMesh
var cursor:=0
var rng:=RandomNumberGenerator.new()
var packed:ShaderMaterial
var ball:MeshInstance3D
var radius:=.0
var rolled:=.0
var walkers:=[]
var throws:=[]
var sweeps:=[]
var earlier:=Vector3.ZERO
var since:=-1.
var audible:=.0
var number:=0
var globes:=SphereMesh.new()

func setup(root,field):
	game=root
	kit=root.k
	patch=field
	rng.seed=5041301
	packed=kit.shader("world/packed_snow")
	globes.radial_segments=40
	globes.rings=24
	ball=kit.mesh(self,globes,Vector3.ZERO,packed)
	ball.hide()
	var seed:=QuadMesh.new()
	seed.size=Vector2.ONE
	flakes=game.climate.scatter(seed,390,kit.shader("world/flurry")).multimesh
	for i in flakes.instance_count: flakes.set_instance_custom_data(i,Color(-2.,1.,.0,.0))
	flakes.visible_instance_count=0
	# A separate layer keeps the sparkle pass out of the water reflection.
	var cloud:MultiMeshInstance3D=game.climate.get_child(-1)
	cloud.reparent(self)
	cloud.visible=true

func clear():
	for item in walkers: item.node.queue_free()
	for item in throws: item.snow.queue_free()
	walkers.clear()
	throws.clear()
	sweeps.clear()
	unroll()
	flakes.visible_instance_count=0
	cursor=0
	number=0
	since=-1.
	audible=.0

func state()->Array:
	var out:=[]
	for f in walkers:
		var p:Vector3=f.node.position
		out.append([p.x,p.z,f.angle,f.r,f.colour,f.cold])
	return out

func restore(list:Array):
	for f in list: snowbot(Vector3(f[0],game.land.level(f[0],f[1]),f[1]),f[2],f[3],f[4],f[5],true)

func burst(p:Vector3,n:int,power:float,direction:=Vector3.ZERO,delay:=.0):
	var quiet:bool=game.option("motion",false)
	var count:=clampi(roundi(n*(.17 if quiet else .58 if game.compact else 1.)),1,390)
	for i in count:
		var axis:=R.rotated(UP,rng.randf()*TAU)
		var delta:=axis*rng.randf_range(.25,1.)*power+direction*rng.randf_range(.37,.94)
		var h:=power*rng.randf_range(.22,1.19)
		var size:=rng.randf_range(.024,.081)*clampf(power*2.2,.57,1.57)
		var life:=clampf(sqrt(h)*.91,.16,.81)
		# Pack the travel and the apex into two unused basis vectors.
		flakes.set_instance_transform(cursor,Transform3D(Basis(delta,Z,Vector3(1.,h,.0)),p+axis*.05))
		flakes.set_instance_custom_data(cursor,Color(game.t+delay+rng.randf_range(.0,.06),life,size,rng.randf_range(.25,1.)))
		cursor=(cursor+1)%flakes.instance_count
	flakes.visible_instance_count=mini(flakes.instance_count,flakes.visible_instance_count+count)

func crunch(gain:=.0,rate:=1.):
	game.sounds.emit("crunch-"+str(rng.randi_range(1,4)),-10.+gain,rate*rng.randf_range(.88,1.107))

func sweep(p:Vector3,wide:bool):
	sweeps.append({"pos":p,"begin":game.t+.174,"d":1.21 if wide else .557,"stage":0})
	if sweeps.size()>6: sweeps.pop_front()

func nearby()->Dictionary:
	var d:=1.078
	var found:={}
	for f in walkers:
		var distance:float=f.node.position.distance_to(game.hero.position)
		if distance<d:
			found=f
			d=distance
	return found

func progress()->float: return clampf((radius-START)/(ENOUGH-START),0.,1.)

func ahead()->Vector3:
	var pos:Vector3=game.hero.position
	var dest:Vector3=pos+game.hero.facing()*(.325+maxf(radius,START))
	dest.y=game.land.level(dest.x,dest.z)
	return dest

func can_roll(p:Vector3)->bool:
	if not patch.active or game.building or game.house.inside or game.info.has("sleeping"): return false
	if absf(game.hero.position.y-p.y)>.487 or not patch.available(floori(p.x),floori(p.z)): return false
	var key:=Vector2i(floori(p.x),floori(p.z))
	if game.live.beds.get(key,{}).get("blocked",false): return false
	return true

func hint()->String:
	if not patch.active or not visible or game.building or game.info.has("sleeping") or game.layer!="g": return ""
	if radius>=ENOUGH: return "Build a snowbot"
	if radius>.0: return "Throw snowball"
	if nearby(): return "Say hello"
	var p:=ahead()
	return "Roll snow" if can_roll(p) and patch.at(p)>.007 else ""

func press():
	if game.wading or game.info.has("sleeping") or game.layer!="g": return
	var aim:=ahead()
	var t:float=game.t
	if t<since+.219: return
	if radius>.0:
		if radius<ENOUGH:
			throw_ball()
		elif can_roll(aim):
			for sculpture in walkers:
				if sculpture.node.position.distance_to(aim)<.591:
					game.notice("Give this one a little more room.",2.)
					return
			game.hero.act("assemble",t,1.07)
			burst(ball.position,27,.296)
			snowbot(aim,game.hero.body.rotation.y+PI,radius,number%ACCENTS.size(),patch.level,false)
			patch.stamp(aim,radius*1.42,radius*1.42,.0,.796)
			crunch(1.,.78)
			game.sounds.clocks.append([t+.579,"seed",-12.,1.287])
			unroll()
		else:
			game.notice("Walk to a clear patch to build your snowbot.",2.)
			return
	elif not nearby().is_empty():
		var f:=nearby()
		f.hello=t
		game.hero.aim(f.node.position)
		game.hero.act("cheer",t,1.523)
		game.sounds.speak("giggle",t)
		burst(f.node.position+UP*.573,17,.244)
	elif can_roll(aim) and patch.at(aim)>.007:
		game.hero.act("interact",t,.54)
		since=t
		radius=START
		ball.scale=Vector3.ONE*radius*2.
		ball.position=aim+UP*radius
		earlier=aim
		rolled=.0
		patch.stamp(aim,.134,.153,.0,1.)
		burst(aim,19,.247)
		ball.show()
		crunch(-1.,1.27)
		game.notice("Walk to roll it bigger. "+game.glyph("snow")+" throws a small one.",3.4)
	else:
		game.notice("Look for a fresh drift just in front of your boots.",2.)
	since=t

func unroll():
	radius=.0
	ball.hide()

func roll(dt:float,t:float):
	var target:=ahead()
	if not can_roll(target):
		ball.position=game.hero.position+game.hero.facing()*.282+UP*(.37+radius*.48)
		earlier=target
		return
	var diff:=target-earlier
	var forward:=Vector3(diff.x,.0,diff.z)
	var length:=forward.length()
	var fresh:float=patch.at(target)
	if length>.031 and length<1.17:
		var dir:=forward/length
		ball.rotate(UP.cross(dir),length/radius)
		var distance:=length/ceili(length/.064)
		var was:=radius
		for i in ceili(length/.064):
			var pt:=earlier+dir*(distance*(i+1))
			# Gather along the moving front, before the centre of the ball
			# reaches it. Sampling the centre would sample our own new rut.
			var nose:=pt+dir*radius*.984
			var side:=UP.cross(dir)*radius*.612
			var h:float=patch.at(nose)*.4+.3*(patch.at(nose-side)+patch.at(nose+side))
			var amount:float=h*distance*radius*1.47
			radius=minf(LIMIT,pow(pow(radius,3.)+.23873*amount,1./3.))
			patch.stamp(pt,radius*1.027,radius*1.027,.0,1.)
		rolled+=length
		earlier=target
		if was<ENOUGH and radius>=ENOUGH:
			game.sounds.emit("seed",-11.,1.451)
			game.notice("That’s enough for a little snowbot. Press "+game.glyph("snow")+" to build.",3.41)
		if fresh>.006:
			burst(target,6,.199,-dir*.097)
			if t>audible:
				crunch(-9.,.82)
				audible=t+.247
	elif length>=1.17: earlier=target
	ball.position=ball.position.lerp(target+UP*radius*.917,1.-exp(-dt*52.))
	ball.scale=Vector3.ONE*radius*2.

func throw_ball():
	var root:Vector3=game.hero.position
	var p:Vector3=root+UP*.481+game.hero.facing()*.288
	var obj=kit.mesh(self,globes,p,packed)
	obj.scale=Vector3.ONE*radius*2.
	var speed:=6.51-radius*8.
	throws.append({"snow":obj,"start":game.t,"v":game.hero.facing()*speed+UP*2.39,"r":radius})
	game.hero.act("pulse",game.t,.717)
	game.sounds.emit("leaf-02",-12.,1.547)
	unroll()

func flight(dt:float,t:float):
	for f in throws.duplicate():
		if t<f.start+.155: continue
		var node:MeshInstance3D=f.snow
		var hit:=false
		var skip:=false
		var slices:=maxi(1,ceili(dt*56.))
		var d:=dt/slices
		for k in slices:
			f.v.y-=9.81*d
			node.position+=f.v*d
			var p:=node.position
			var id:int=game.land.kind(p.x,p.z)
			if id>=game.land.FRESH:
				var water_h:float=game.land.SEA if id==game.land.OCEAN else game.land.base(floori(p.x),floori(p.z))+.129
				if p.y<water_h+f.r:
					hit=true
					skip=true
					if id==game.land.OCEAN: game.coast.ripple(p,t)
					break
			if p.y<=game.land.level(p.x,p.z)+patch.at(p)+f.r or id==7 or t-f.start>2.74:
				hit=true
				break
			for friend in walkers:
				if p.distance_to(friend.node.position+UP*.389)<.327+f.r:
					hit=true
					friend.hello=t
					break
			if hit: break
		if hit:
			if not skip: patch.stamp(node.position,f.r*1.33,f.r*1.33,.0,.62)
			burst(node.position,45,.328)
			if skip: game.sounds.emit("step-water",-12.,1.29)
			else: crunch(.0,.98)
			node.queue_free()
			throws.erase(f)

func snowbot(p:Vector3,angle:float,r:float,colour:int,cold:float,old:bool):
	var node:Node3D=kit.group(self,"Snow gardener",p)
	node.rotation.y=angle
	var body:MeshInstance3D=kit.mesh(node,globes,UP*.165,packed)
	body.scale=Vector3(.445,.403,.427)
	var hat:Node3D=kit.group(node,"Tucked scarf",UP*.353)
	var head:Node3D=kit.group(hat,"Button eyes",UP*.128)
	var snow:MeshInstance3D=kit.mesh(head,globes,Vector3.ZERO,packed)
	snow.scale=Vector3(.367,.298,.354)
	var wool:String=ACCENTS[colour]
	kit.lathe(hat,Vector3.ZERO,[.128,-.042,.159,-.035,.164,-.021,.165,.001,.154,.015,.095,.019],wool)
	kit.lathe(hat,Vector3.ZERO,[.156,-.037,.161,-.033,.164,-.027,.164,-.025],"ffcf60")
	var flap:MeshInstance3D=kit.ball(hat,Vector3(.084,-.079,.163),Vector3(.086,.2,.039),wool)
	flap.rotation.z=.185
	flap.rotation.x=-.376
	for j in 4:
		kit.rod(hat,Vector3(.071+.017*j,-.145,.185),Vector3(.071+.019*j,-.182-.014*sin(j),.207),.008,"ffe7ac")
	var mittens:=[]
	for sign_id in [-1.,1.]:
		var v:Vector3=R*sign_id
		var point:=v*.066+.017*UP+.158*Z
		kit.ball(head,point,Vector3(.045,.055,.042),"281d29")
		kit.ball(head,point-.005*R+.009*UP+.017*Z,Vector3.ONE*.013,"fffcea",false)
		kit.ball(head,v*.104-.015*UP+.137*Z,Vector3(.042,.024,.015),"ff9c84").rotation.y=sign_id*.551
		kit.ball(head,v*.173,Vector3(.047,.105,.103),wool)
		kit.ball(head,v*.193,Vector3(.024,.069,.066),"e99739")
		var arm:Node3D=kit.group(node,"Driftwood",v*.178+UP*.22)
		var wrist:=v*.135+UP*.06
		kit.rod(arm,Vector3.ZERO,wrist,.015,STICK)
		kit.rod(arm,wrist*.662,wrist+UP*.03-v*.026,.009,STICK)
		kit.ball(arm,wrist,Vector3(.07,.086,.069),wool).rotation.z=-sign_id*.591
		kit.ball(arm,wrist+UP*.019-.035*v,Vector3.ONE*.037,wool)
		kit.ball(arm,wrist*.807,Vector3(.034,.07,.063),"ffd476").rotation.z=sign_id*.582
		mittens.append(arm)
	for j in 5:
		var s:=j-2
		kit.ball(head,Vector3(s*.015,s*s*.0028-.043,.169),Vector3.ONE*.011,STICK,false)
	kit.ball(head,Vector3(0.,-.005,.182),Vector3(.046,.039,.059),"ed7832").rotation.y=.259
	for i in 2:
		kit.ball(node,Vector3(.0,.137+.078*i,.207),Vector3(.038,.038,.029),"554337")
	var sprout:=UP*.147
	kit.rod(head,sprout-.016*UP,sprout+.043*UP,.007,"63802b")
	for i in 2:
		var delta:=Vector3(.062,.061,-.022) if i==0 else Vector3(-.053,.043,.019)
		var leaf:MeshInstance3D=kit.ball(head,sprout+delta*.649,Vector3(.045,delta.length()*1.259,.021),"8fc339" if i==0 else "afdb46")
		leaf.quaternion=Quaternion(UP,delta.normalized())
		kit.rod(head,sprout+Z*.009,sprout+delta+Z*.009,.0024,"647b2a")
	var recipe:={"node":node,"hat":hat,"head":head,"mittens":mittens,"angle":angle,"colour":colour,
		"r":r,"cold":maxf(.01,cold),"begin":game.t-(6. if old else .0),"hello":-30. if old else game.t+.601}
	walkers.append(recipe)
	number+=1
	node.scale=Vector3.ONE*r/.222
	hat.visible=old
	if walkers.size()>12: walkers.pop_front().node.queue_free()

func greet(f:Dictionary,t:float):
	var node:Node3D=f.node
	var p:=node.position
	if patch.blocked.has(Vector2i(floori(p.x),floori(p.z))):
		burst(p,33,.356)
		node.queue_free()
		walkers.erase(f)
		return
	var life:=clampf(patch.level/f.cold,.0,1.)
	var age:float=maxf(.0,t-f.begin)
	var reduced:bool=game.option("motion",false)
	var move:float=.0 if reduced else 1.
	var hop:float=clampf((t-f.hello)*1.83,.0,1.)
	var hello:=sin(PI*hop)*move
	node.scale=Vector3(1.,.21+.79*life,1.)*(f.r/.222)*(.772+.228*life)
	node.position.y=game.land.level(p.x,p.z)+hello*.042
	f.hat.visible=age>.24
	f.hat.rotation.z=.096+sin(t*1.41+p.x)*.025*move+hello*.131
	var bounce:=sin(PI*smoothstep(.24,.688,age))
	f.hat.position=UP*(.353+.201*(1.-smoothstep(.26,.61,age))+.041*bounce)
	f.hat.scale=Vector3.ONE*maxf(.001,smoothstep(.226,.512,age))
	var wave:=smoothstep(.0,.238,t-f.hello)*(1.-smoothstep(.81,1.681,t-f.hello))*move
	var to:Vector3=game.hero.position-p
	f.head.rotation.y=lerp_angle(.0,clampf(wrapf(atan2(to.x,to.z)-f.angle,-PI,PI),-.631,.631),wave)
	for j in 2:
		var arm:Node3D=f.mittens[j]
		arm.scale=Vector3.ONE*maxf(.001,smoothstep(.31,.63,age))
		arm.rotation.z=(1. if j else -1.)*(.073+.15*hello+(.714+.473*sin(t*17.))*wave*(1. if j else .3))

func update(dt:float,t:float):
	if radius>.0:
		if not patch.active or game.building or game.info.has("sleeping"): unroll()
		else: roll(dt,t)
	for f in walkers.duplicate(): greet(f,t)
	flight(dt,t)
	for wave in sweeps.duplicate():
		while t>=wave.begin+wave.stage*.077 and wave.stage<4:
			var count:=5 if wave.stage==0 else 16
			var reach:float=wave.d*(wave.stage+1)*.25
			for i in count:
				var d:=R.rotated(UP,TAU*i/count)
				var p:Vector3=wave.pos+d*reach
				p.y=game.land.level(p.x,p.z)+.024
				if absf(p.y-wave.pos.y)>.677: continue
				burst(p,4,.213,d*wave.d*.29)
			if wave.stage==0:
				crunch(-4.,.71)
				patch.stamp(wave.pos,wave.d,wave.d,.0,1.)
			wave.stage+=1
		if wave.stage>=4: sweeps.erase(wave)
