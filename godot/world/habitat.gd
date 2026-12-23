extends Node3D
## Each visitor keeps its own refuge and a short set of safe routes. Crossing
## a chunk boundary mustn't reset a hop or change which shrub a rabbit likes.
const Night=preload("res://wildlife/night.gd")
const Guide=preload("res://camera/studies.gd")
const Instinct=preload("res://wildlife/instinct.gd")
const Coat=preload("res://wildlife/coat.gd")
const UP=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
const KINDS={
	"rabbits":["island/rabbit",1.13,"rabbit",.95],
	"squirrels":["island/squirrel",1.26,"squirrel",1.28],
	"pigeons":["island/pigeon",.919,"pigeon",.48],
	"groundBirds":["visitors/songbird",1.25,"songbird",.57],
	"cats":["island/sleeping-cat",1.125,"cat",.0],
	"ducks":["visitors/duck",1.04,"duck",.32],
	"frogs":["visitors/frog",1.44,"frog",.69],
	"koi":["visitors/golden-carp",.93,"carp",.386],
	"butterflies":["visitors/butterfly",1.26,"butterfly",.41],
	"mistMoths":["",1.,"moth",.74],
	"fireflies":["",1.,"glow",.59],"robots":["",1.,"tender",.723]
}
const SPEED={"butterfly":.441,"bumblebee":.691,"swallowtail":.437,"fox":1.136,"otter":.82,
	"magpie":1.476,"kingfisher":1.772,"heron":1.328,"owl":1.294,"hedgehog":.452,"badger":.73,"fawn":1.314}
const FLIERS=["heron","owl","magpie","kingfisher"]
const COMPACT={"visitor":2,"butterflies":5,"groundBirds":2,"koi":4,"robots":2,"cats":3,"fireflies":10,
	"mistMoths":6,"rabbits":2,"pigeons":3,"ducks":2,"frogs":2,"squirrels":2}
var game
var k
var animals:={}
var active:=[]
var births:=[]
var nocturne:=Night.new()
var soft:StandardMaterial3D
var night:=false
var awake:=false

func setup(root):
	game=root
	k=game.k
	soft=k.bright("aceede",1.13)

func clear():
	for row in animals.values(): row.body.queue_free()
	animals.clear()
	active.clear()
	births.clear()
	awake=false

func sync(data:Dictionary,loading:bool):
	if loading: clear()
	night=data.night
	active=data.active
	awake=true
	births.clear()
	var keep:={}
	var counts:={}
	for found in data.places:
		var plan:Dictionary=found
		# Where streets have turned back into wood, its own animals replace the
		# pigeons.
		if plan.type=="pigeons" and game.estate.code(Vector2i(floori(plan.home.x),floori(plan.home.z))) in [1,2,3,5] and posmod(str(plan.key).hash(),7)>0:
			plan=plan.duplicate()
			plan.type="squirrels" if posmod(str(plan.key).hash(),5)<3 else "rabbits"
		if not KINDS.has(plan.type) and (plan.type!="visitor" or not Guide.SIZE.has(plan.animal)): continue
		var n:int=counts.get(plan.type,0)
		if game.compact and n>=COMPACT[plan.type]: continue
		counts[plan.type]=n+1
		keep[plan.key]=true
		if animals.has(plan.key):
			var row:Dictionary=animals[plan.key]
			# A machine may have been built on the next landing.
			if plan.stops!=row.data.stops and not row.back and row.going:
				var ok:=false
				for p in plan.stops:
					if vec(p).is_equal_approx(row.to): ok=true
				if not ok: return_home(row,game.t)
			row.data=plan
		else: births.append(plan)
	for id in animals.keys():
		if keep.has(id): continue
		animals[id].body.queue_free()
		animals.erase(id)
	births.reverse()
	game.visitors.fauna=active
	game.visitors.controlled=true

func vec(a:Dictionary)->Vector3:
	return Vector3(a.x,0.,a.z)

# A palm-sized service automaton. Both wheels ride the same axle and
# the sprung glass seed case bobs independently of the drive.
func tender(row:Dictionary)->Node3D:
	var base:Node3D=k.group(self,"Seed carrier")
	k.rod(base,-X*.101+UP*.059,X*.101+UP*.059,.019,"886635")
	var wheels:=[]
	for sign_x in [-1,1]:
		var wheel:Node3D=k.group(base,"Drive",UP*.059+X*(sign_x*.092))
		k.ball(wheel,Vector3.ZERO,Vector3(.045,.118,.118),"473433")
		k.ball(wheel,X*.017*sign_x,Vector3(.018,.082,.082),"e5a74c")
		k.rod(wheel,X*.024*sign_x,X*.024*sign_x+Z*.036,.006,"fff0cd")
		wheels.append(wheel)
	var box:Node3D=k.group(base,"Seed",UP*.115)
	k.ball(box,Vector3.ZERO,Vector3(.172,.149,.186),"f7e5bb")
	k.ball(box,Z*.066,Vector3(.142,.101,.077),"ba7338")
	k.ball(box,Z*.073,Vector3(.133,.092,.072),"213a37")
	for sign_x in [-1,1]:
		k.ball(box,Vector3(sign_x*.028,.007,.108),Vector3(.014,.023,.008),soft)
		var blade:Node3D=k.ball(box,Vector3(sign_x*.029,.097,-.028),Vector3(.079,.018,.045),"9fc544" if sign_x>0 else "5e923b")
		blade.rotation.z=.53*sign_x
	k.ball(box,UP*.067-Z*.023,Vector3(.065,.037,.065),"b97638")
	k.instance_fittings(box)
	row.box=box
	row.wheels=wheels
	return base

func make(plan:Dictionary,t:float):
	var variant:Array
	if plan.type=="visitor":
		var id:String=plan.animal
		var path:=("visitors/" if id in Guide.PATHS else "island/")+id
		var speed:float=SPEED.get(id,{"squirrel":1.276,"frog":.698,"songbird":.552}.get(id,.72))
		variant=[path,plan.length/Guide.SIZE[id][0],id,speed]
	else: variant=KINDS[plan.type]
	var home:=vec(plan.home)
	var seed_value:float=(plan.key.hash()%5647)/5647.
	var phase:=TAU*seed_value
	var row:={"data":plan,"id":variant[2],"speed":variant[3],"home":home,"to":home,"from":home,
		"phase":phase,"going":false,"back":false,"next":t+.32+seed_value*2.65,"clip":"",
		"at":home,"pos":home,"start":t,"step":0,"duration":1.,"anim":null,"track":0.,"pose":-.01,"steer":.0,"effort":.0,"wake":-1.}
	var body:Node3D
	if plan.type=="robots": body=tender(row)
	elif row.id in ["glow","moth"]: body=nocturne.make(k,self,row.id,row,game.vfx.quad)
	else:
		body=k.model(self,variant[0],Vector3.ZERO,variant[1])
		var anim:AnimationPlayer=body.find_child("AnimationPlayer",true,false)
		if anim:
			anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			for clip in ["idle","follow","sit","fly"]:
				if anim.has_animation(clip): anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
			row.anim=anim
		row.instinct=body.get_meta("instinct")
		if row.id=="cat":
			var dye:=Color(["faf2dc","bdafb1","efb68d"][int(plan.get("coat",plan.key.hash()%3))])
			Coat.tint(body,dye)
	body.rotation.y=deg_to_rad(plan.rot) if plan.has("rot") else phase
	row.body=body
	animals[plan.key]=row

func leg(row:Dictionary,to:Vector3,t:float,back:bool):
	row.from=row.at
	row.to=to
	row.start=t
	row.going=true
	row.back=back
	var length:float=to.distance_to(row.at)
	row.duration=maxf(.17,length/row.speed)
	row.landed=0
	if row.id in Instinct.CONTACTS:
		var stride:float={"rabbit":.393,"squirrel":.34,"frog":.328,"songbird":.204}[row.id]
		row.hops=maxi(1,roundi(length/stride))
		var clip_duration:float=row.anim.get_animation("follow").length
		row.duration=clampf(row.duration,clip_duration*.738*row.hops,clip_duration*1.105*row.hops)
	elif row.id in FLIERS:
		row.duration=maxf(.95,row.duration)
	elif row.id=="pigeon":
		var steps:=maxi(1,roundi(length/.176))
		row.duration=steps*.36
		row.hops=steps

func return_home(row:Dictionary,t:float):
	leg(row,row.home,t,true)

func stroll(row:Dictionary,t:float,dt:float):
	var body:Node3D=row.body
	var p:Vector3=row.at
	var sky:=.0
	var lift:=.0
	var hops:bool=row.id in Instinct.CONTACTS
	row.pose=-.01
	row.steer=.0
	row.effort=.0
	var stops:Array=row.data.stops
	if not row.going:
		var startle:=false
		if not row.data.get("water",false) and p.distance_squared_to(Vector3(game.hero.position.x,0.,game.hero.position.z))<(.505 if game.hero.active else .153):
			startle=true
		if (t>=row.next or startle) and not stops.is_empty():
			var bot:=Vector3(game.hero.position.x,0.,game.hero.position.z)
			var space:=.439 if row.id in ["fawn","fox","heron"] else .338
			var limit:=minf(space,p.distance_to(bot))
			if not p.is_equal_approx(row.home):
				# Wait by the verge if Bloombot is using this route.
				var clear:=Geometry3D.get_closest_point_to_segment(bot,p,row.home).distance_to(bot)
				if clear+.001>=limit: return_home(row,t)
				else: row.next=t+.438
			else:
				var goal:=p
				for i in stops.size():
					var sample:=vec(stops[(row.step+i)%stops.size()])
					var pass_by:=Geometry3D.get_closest_point_to_segment(bot,p,sample)
					if pass_by.distance_to(bot)+.001<limit: continue
					if not startle or sample.distance_squared_to(bot)>goal.distance_squared_to(bot):
						goal=sample
						if not startle: break
				if goal!=p: leg(row,goal,t,false)
				else: row.next=t+.6
				row.step+=1
	var was:=p
	if row.going:
		var u:=clampf((t-row.start)/row.duration,0.,1.)
		var progress:=u
		if hops:
			var hop:=fposmod(u*row.hops,1.)
			row.pose=hop
			var contacts:Vector2=Instinct.CONTACTS[row.id]
			var landings:=mini(row.hops,floori(u*row.hops+1.-contacts.y))
			# Sample every landing even at a low physics rate. There should
			# never be a paw print in the middle of a leap.
			while row.landed<landings:
				row.landed+=1
				var hit:Vector3=row.from.lerp(row.to,row.landed/float(row.hops))
				game.climate.snow.landing(hit,row.from.direction_to(row.to),row.id)
			var flight:=clampf((hop-contacts.x)/(contacts.y-contacts.x),.0,1.)
			# Keep momentum over the apex, ease only the push-off and landing.
			flight=lerpf(flight,smoothstep(.0,1.,flight),.34)
			progress=(floorf(u*row.hops)+flight)/row.hops
		elif row.id in ["duck","carp"]:
			progress=smoothstep(.0,1.,u)
			row.effort=sin(PI*u)
		elif row.id in FLIERS:
			progress=smoothstep(.0,1.,u)
			var arc:=sin(PI*u)
			sky=arc*(.465 if row.id=="magpie" else .794 if row.id=="owl" else .604)
			lift=cos(PI*u)*arc
			row.effort=arc
		elif row.id=="pigeon": row.pose=fposmod(u*row.hops,1.)
		p=row.from.lerp(row.to,progress)
		var heading:Vector3=row.to-row.from
		var goal_angle:=atan2(heading.x,heading.z)
		var turn:=wrapf(goal_angle-body.rotation.y,-PI,PI)
		row.steer=clampf(turn,-1.,1.)
		var response:=6.18 if row.id in ["duck","carp"] else 22.14 if hops else 13.53
		body.rotation.y+=turn*(1.-exp(-dt*response))
		if u>=1.:
			row.next=t+.83+absf(sin(t*.61+row.phase))*2.614
			row.going=false
	row.at=p
	var water:bool=row.data.get("water",false)
	if row.data.key=="perch:fountain": p.y=.388
	elif water:
		p.y=waterline(p)+(-.137 if row.id=="carp" else .006 if row.id=="duck" else -.028)+.009*sin(t*3.124+row.phase)
		body.rotation.z=lerpf(body.rotation.z,-row.steer*.168,1.-exp(-dt*6.28))
		if row.id=="duck":
			body.rotation.x=.051*sin(4.47*t+row.phase)-.048*row.effort
			if t>row.wake:
				var origin:=p-Z.rotated(UP,body.rotation.y)*.093
				if origin.x>=.0 and origin.z>=.0 and origin.x<16. and origin.z<16.: game.pond.splash(origin,t)
				else: game.river.ripple(origin,t)
				row.wake=t+(.683 if row.going else 3.129)
	else:
		p.y=game.land.foot(p.x,p.z)
		if game.climate.snow.active:
			p.y+=game.climate.snow.at(p)*.879
			if not hops and not row.id in FLIERS and row.going and row.id!="tender": game.climate.snow.trail(row,p,row.id)
	if row.id=="tender":
		for wheel in row.wheels: wheel.rotation.x+=was.distance_to(row.at)/.059
		row.box.position.y=.115+.005*sin(t*7.+row.phase)
		row.box.rotation.y=sin(t*2.+row.phase)*(.067 if row.going else .356)
	var clip:="follow" if row.going or row.id=="carp" else "idle"
	if row.id in FLIERS:
		p.y+=sky
		body.rotation.x=-.511*lift
		body.rotation.z=-row.steer*.215*row.effort
		if sky>.058:
			clip="fly" if row.anim.has_animation("fly") else "follow"
		else: clip="idle"
	elif row.data.type=="visitor" and not row.going and row.data.has("rot"):
		body.rotation.y=lerp_angle(body.rotation.y,deg_to_rad(row.data.rot),1.-exp(-dt*2.14))
	body.position=p
	animate(row,clip,t,dt)

func waterline(p:Vector3)->float:
	if p.x>=0. and p.z>=0. and p.x<16. and p.z<16.: return -.043-(1.-game.pond.level)*.404
	return game.river.height(Vector2i(floori(p.x),floori(p.z)))

func orbit(row:Dictionary,t:float,dt:float):
	var p:Vector3=row.home
	var ground:float=game.land.level(p.x,p.z)
	if row.id in ["moth","glow"]:
		if row.id=="glow":
			row.body.visible=game.option("fireflies",true)
			if not row.body.visible: return
		Night.orbit(row,t,ground)
		return
	var a:float=row.phase+t*row.speed
	p.y=ground+row.data.lift+sin(a*2.7)*.095
	p+=Vector3(cos(a)*.48,.086*sin(3.*a+row.phase),sin(a*2.)*.48)
	var body:Node3D=row.body
	body.position=p
	body.rotation.y=atan2(-sin(a),cos(2.*a)*2.)
	body.rotation.z=.216*cos(a*1.5)
	animate(row,"follow",t,dt)

func animate(row:Dictionary,clip:String,t:float,dt:float):
	var anim:AnimationPlayer=row.anim
	if not anim: return
	row.instinct.rewind()
	if row.clip!=clip:
		anim.play(clip,.048 if row.pose>=0. else .114)
		if row.clip=="": anim.seek(fposmod(t+row.phase,anim.current_animation_length),true)
		row.clip=clip
	if row.pose>=0.:
		anim.advance(dt)
		anim.seek(row.pose*anim.current_animation_length,true)
	else: anim.advance(dt*(1.+.083*sin(row.phase)))
	var attention:Vector3=game.hero.position+UP*.826 if game.playing else Vector3.INF
	var clock:float=t+row.phase
	if row.id=="pigeon" and row.going: clock=(t-row.start)/.986
	row.instinct.sample(row.body,clock,clip,attention,row.steer,row.effort)

func update(t:float,dt:float):
	visible=game.layer=="g" and not game.voyage.active
	if not visible:
		part_grass()
		return
	# Time-slice the first uploads when arriving by boat or loading a garden.
	for i in mini(3,births.size()): make(births.pop_back(),t)
	for row in animals.values():
		if row.id in ["glow","butterfly","moth","bumblebee","swallowtail"]: orbit(row,t,dt)
		else: stroll(row,t,dt)
	part_grass()

# Pay for a fixed number of influences even beside a meadow with dozens
# of visitors. Keep resting companions first, followed by the nearest paws.
const FOOTFALL=["footfall_a","footfall_b","footfall_c","footfall_d"]
func part_grass():
	var paws:=[]
	if visible:
		for row in game.repose.guests.people.values():
			if not row.model.visible or row.on_body or row.traits.flies: continue
			var v:Vector3=row.model.position
			paws.append([.0,Vector4(v.x,v.y,v.z,.36)])
		for row in animals.values():
			if row.data.has("lift") or row.data.get("water",false): continue
			var p:Vector3=row.body.position
			var d:float=p.distance_squared_to(game.cam.position)
			if row.data.type=="visitor": d*=.026
			if row.id in ["cat","rabbit"]: d*=.62
			var r:=clampf(row.data.get("length",.29)*1.27,.242,.476)
			paws.append([d,Vector4(p.x,p.y,p.z,r)])
	if paws.size()>4: paws.sort_custom(func(a,b):return a[0]<b[0])
	for i in 4:
		RenderingServer.global_shader_parameter_set(FOOTFALL[i],paws[i][1] if i<paws.size() else Vector4.ZERO)
