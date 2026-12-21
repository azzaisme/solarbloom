extends Node3D
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
const Props=preload("res://garden/structures.gd")
const Planting=preload("res://garden/planting.gd")
const Pulse=preload("res://play/pulse.gd")
const Hero=preload("res://play/hero.gd")
const Seed=preload("res://plants/sprout.gd")
const UP=Vector3.UP
var island:Node3D
var world:Props
var terrain:Ground
var kit:Kit
var effects:Pulse
var plants:Planting
var harvests:=[]
var pieces:=[]
var bin:={"scrap":0,"seeds":0}
var target:={}
var started:=INF
var copper:StandardMaterial3D
var axle:StandardMaterial3D
var made:=preload("res://play/trinkets.gd").new()
var rng:=RandomNumberGenerator.new()
var found:=0
var taken:=0

func setup(k:Kit,g:Ground,props:Props,vfx:Pulse,planting:Planting):
	world=props
	kit=k
	terrain=g
	effects=vfx
	plants=planting
	rng.seed=40852
	copper=kit.paint("c27832").duplicate()
	copper.metallic=.43
	copper.roughness=.49
	axle=kit.paint("607789").duplicate()
	axle.metallic=.36
	made.setup(kit,copper,axle)

func item(kind:String)->Node3D:
	var part:=kit.group(self,kind)
	if kind in ["scrap","metal","gear","gears"]:
		# A toothed copper gear with a worn blue sleeve.
		kit.lathe(part,Vector3.ZERO,[.052,-.014,.057,-.01,.057,.01,.052,.014,.025,.014,.025,-.014,.052,-.014],copper,20)
		kit.lathe(part,Vector3.ZERO,[.027,-.023,.027,.023,.013,.023,.013,-.023,.027,-.023],axle,12)
		for j in 8:
			var tab:=kit.box(part,Seed.radial(j*PI*.25)*.061,Vector3(.02,.023,.023),copper)
			tab.rotation.y=-j*PI*.25
	elif kind in ["stone","sand","clay","glass","crystal","brick"]:
		var m=kit.paint({"sand":"d6af78","clay":"ac5139","stone":"736960","brick":"d78259","crystal":"8bc196","glass":"69c5d1"}[kind])
		for i in 4:
			var gem=kit.ball(part,Seed.radial(i*1.8)*.027,Vector3(.051,.096,.048),m)
			gem.rotation.z=sin(i*2.4)
	elif kind in ["wood","driftwood","plank","timber"]:
		for i in 3:
			var q:=Seed.radial(i*2.1)*.022
			kit.rod(part,q-UP*.072,q+UP*.065,.034,"a4602f")
			kit.rod(part,q+UP*.063,q+UP*.067,.032,"f1bb69")
		kit.rod(part,-UP*.011,UP*.009,.083,"6e4037")
	elif kind=="biomass":
		var leaves:=Seed.new(44)
		for j in 8:
			var d:=Seed.radial(j*2.4)
			leaves.blade(-UP*.052,UP*leaves.rand(.076,.145)+d*.087,.038,Color("86b834") if j%3 else Color("b7d54b"),-12.,.1,1,.184,.0)
		leaves.bake(part,"Greens",Seed.growth(-38.))
		kit.rod(part,-UP*.054,-UP*.03,.021,"cb9728")
	elif kind=="honey":
		for j in 3:
			var c:=Seed.radial(j*2.094)*.033
			kit.lathe(part,c,[.0,-.018,.034,-.018,.034,.013,.026,.025,.0,.024],"f6ac24",6)
	elif kind=="tomato":
		for j in 6:
			kit.ball(part,Seed.radial(j*PI/3.)*.024,Vector3(.086,.112,.086),"e34324")
			var leaf:=kit.ball(part,Seed.radial(j*PI/3.)*.017+UP*.059,Vector3(.015,.013,.053),"608c26")
			leaf.rotation.y=PI*.5-j*PI/3.
		kit.rod(part,UP*.052,UP*.084,.006,"648433")
	elif kind in ["food","apple","lemon","pear","peach"]:
		var shade={"food":"db4f63","apple":"cb3026","lemon":"f4c728","pear":"c1d543","peach":"ef7259"}[kind]
		kit.ball(part,Vector3.ZERO,Vector3(.116,.12,.116),shade)
		if kind=="pear": kit.ball(part,UP*.056,Vector3(.078,.093,.078),shade)
		kit.rod(part,UP*.043,UP*.107,.007,"6b472e")
		var sprig:=kit.ball(part,UP*.081+Vector3.RIGHT*.024,Vector3(.032,.083,.017),"83bb3e")
		sprig.rotation.z=-1.16
	elif not made.shape(part,kind):
		kit.ball(part,UP*.004,Vector3(.078,.095,.063),"d8913c")
		kit.ball(part,UP*.039,Vector3(.065,.038,.061),"75452d")
		for j in [-1.,1.]:
			var leaf:=kit.ball(part,UP*.061+Vector3.RIGHT*.024*j,Vector3(.033,.08,.017),"a7ce3a")
			leaf.rotation.z=-j*1.072
	kit.instance_fittings(part)
	var shine:=effects.dot(effects.shaft,.26)
	shine.reparent(part,false)
	shine.show()
	return part

func closest(p:Vector3)->Dictionary:
	var best:=1.28
	var obj:={}
	for crate in world.crates.values():
		var d:=p.distance_to(crate.p)
		if crate.remaining>0 and d<best:
			best=d
			obj=crate
	return obj

func take(pile:Dictionary,now:float,bot:Hero):
	if pile.is_empty() or pile.remaining<=0: return
	var count:=mini(3,pile.remaining)
	pile.remaining-=count
	found+=count
	bot.aim(pile.p)
	bot.act("interact",now,.53)
	harvests.append([pile,now])
	for i in count:
		var point:Vector3=pile.p
		var start:=point+UP*.172+Seed.radial(i*2.44)*.087
		var land:=point+Seed.radial(i*2.4+now)*rng.randf_range(.29,.683)
		land.y=(island.surface(land.x,land.z) if island else Ground.level(land.x,land.z))+.053
		pieces.append([item(pile.kind),now+.048*i,start,land,rng.randf_range(.344,.537),pile.kind,rng.randf_range(.8,1.35)])
		pieces.back()[0].hide()
		effects.spark(start,now+.047*i,.8,UP*.31+Seed.radial(i*2.4)*.157,.178,true)
	if pile.remaining>0: return
	for i in range(world.obstacles.size()-1,-1,-1):
		if world.obstacles[i].name==pile.id: world.obstacles.remove_at(i)
	plants.blocked.erase(pile.index)
	terrain.cells[pile.index][3]=false
	plants.awaken(pile.index,now+.42,bot.position)

func press(pile:Dictionary,now:float,bot:Hero):
	if pile.is_empty(): return
	take(pile,now,bot)
	started=now
	target=pile

func release():
	started=INF
	target={}

func update(t:float,bot:Hero):
	if t>=started+.60:
		if target.remaining==0 or bot.position.distance_to(target.p)>1.31:
			release()
		else:
			take(target,t,bot)
			started=t
	for i in range(harvests.size()-1,-1,-1):
		var pile:Dictionary=harvests[i][0]
		var age:float=t-harvests[i][1]
		var wobble:=sin(PI*clampf(age/.45,.0,1.))
		pile.model.position=pile.p+UP*.046*wobble
		pile.model.rotation.z=.057*sin(age*29.)*wobble
		if pile.remaining<=0: pile.model.position.y-=.97*smoothstep(.09,.47,age)
		if age>.48:
			pile.model.visible=pile.remaining>0
			harvests.remove_at(i)
	for i in range(pieces.size()-1,-1,-1):
		var piece=pieces[i]
		var node:Node3D=piece[0]
		var age:float=t-piece[1]
		if age<0: continue
		node.show()
		var land:Vector3=piece[3]
		if island and island.climate.snow.active and land.y<120.:
			var snow=island.climate.snow
			var drift:float=snow.at(land)
			if piece.size()<8 and age>.429:
				piece.append(true)
				if drift>.026:
					snow.stamp(land,.079,.069,piece[6],.243)
					snow.pack.burst(land+UP*drift,3,.14)
			land.y+=drift
		var toss:=clampf(age/.439,0.,1.)
		if age<.439:
			node.position=piece[2].lerp(land,toss)+UP*(4.*piece[4]*toss*(1.-toss))
		elif age<.763:
			var bounce:=clampf((age-.439)/.212,0.,1.)
			node.position=land+UP*(.323*bounce*(1.-bounce))
		else:
			var pull:=clampf((age-.763)/.423,.0,1.)
			var goal:=bot.position+UP*.321
			node.position=land.bezier_interpolate(land+UP*.38,goal+UP*.26,goal,pull*pull)
		var spin:=8.*minf(age,.456)+7.4*maxf(0.,age-.76)
		node.rotation=Vector3(sin(spin)*piece[6],spin*piece[6],spin)
		if age<1.186: continue
		bin[piece[5]]=bin.get(piece[5],0)+1
		taken+=1
		effects.spark(node.position,t,.341,UP*.165,.224,true)
		node.queue_free()
		pieces.remove_at(i)

# Inventory was changed by the simulation before this animation began.
# Display a handful even when a high-level helper brings in a large stack.
func scatter(kind:String,at:Vector3,amount:int,now:float,grounded:=true,lift:=.0):
	for j in mini(amount,7):
		var vec:=Seed.radial(2.41*j+now)
		var start:=at+UP*(.184+lift)+vec*.063
		if island and island.climate.snow.active: start.y+=island.climate.snow.at(at)
		var land:=at+vec*rng.randf_range(.214,.631)
		land.y=island.surface(land.x,land.z)+.063 if grounded else at.y+.083
		if absf(land.y-at.y)>.52: land=at+UP*.072
		var obj:=item(kind)
		obj.hide()
		pieces.append([obj,now+.041*j,start,land,rng.randf_range(.294,.527),kind,rng.randf_range(.83,1.33)])
		effects.spark(start,now+.041*j,.758,vec*.145+UP*.31,.197,true)
