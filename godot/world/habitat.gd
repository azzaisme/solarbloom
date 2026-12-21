extends Node3D
## Each visitor keeps its own refuge and a short set of safe routes. Crossing
## a chunk boundary mustn't reset a hop or change which shrub a rabbit likes.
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
	"mistMoths":["visitors/butterfly",.884,"moth",.74],
	"fireflies":["",1.,"glow",.59],"robots":["",1.,"tender",.723]
}
const COMPACT={"butterflies":5,"groundBirds":2,"koi":4,"robots":2,"cats":3,"fireflies":10,
	"mistMoths":6,"rabbits":2,"pigeons":3,"ducks":2,"frogs":2,"squirrels":2}
var game
var k
var animals:={}
var active:=[]
var births:=[]
var lights:ShaderMaterial
var lit:StandardMaterial3D
var soft:StandardMaterial3D
var night:=false
var awake:=false

func setup(root):
	game=root
	k=game.k
	lights=k.shader("play/dew",{"tint":Color("f2ff76"),"soft":.72,"strength":.869})
	lit=k.bright("f6ff84",1.49)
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
	for plan in data.places:
		if not KINDS.has(plan.type): continue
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

func firefly(row:Dictionary)->Node3D:
	var b:Node3D=k.group(self,"Firefly")
	row.glow=k.mesh(b,game.vfx.quad,Vector3.ZERO,lights,false)
	k.ball(b,UP*.008,Vector3(.008,.011,.01),"625935",false)
	row.core=k.ball(b,Vector3.ZERO,Vector3(.016,.021,.016),lit,false)
	return b

func make(plan:Dictionary,t:float):
	var variant:Array=KINDS[plan.type]
	var home:=vec(plan.home)
	var seed_value:float=(plan.key.hash()%5647)/5647.
	var phase:=TAU*seed_value
	var row:={"data":plan,"id":variant[2],"speed":variant[3],"home":home,"to":home,"from":home,
		"phase":phase,"going":false,"back":false,"next":t+.32+seed_value*2.65,"clip":"",
		"at":home,"pos":home,"start":t,"step":0,"duration":1.,"anim":null,"track":0.}
	var body:Node3D
	if plan.type=="robots": body=tender(row)
	elif plan.type=="fireflies": body=firefly(row)
	else:
		body=k.model(self,variant[0],Vector3.ZERO,variant[1])
		var anim:AnimationPlayer=body.find_child("AnimationPlayer",true,false)
		if anim:
			anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			for clip in ["idle","follow","sit"]:
				if anim.has_animation(clip): anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
			row.anim=anim
		if row.id in ["cat","moth"]:
			var tint:=Color("c7cfed") if row.id=="moth" else Color(["fff5df","baa7a1","e09055"][int(plan.get("coat",plan.key.hash()%3))])
			for mesh in body.find_children("*","MeshInstance3D",true,false):
				var old=mesh.mesh.surface_get_material(0)
				if old is StandardMaterial3D:
					var dye:StandardMaterial3D=old.duplicate()
					dye.albedo_color*=tint
					if row.id=="moth":
						dye.emission_enabled=true
						dye.emission=Color("b9c5d8")
						dye.emission_energy_multiplier=.245
					mesh.set_surface_override_material(0,dye)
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
	row.hops=maxi(1,roundi(length/(.352 if row.id=="rabbit" else .225)))

func return_home(row:Dictionary,t:float):
	leg(row,row.home,t,true)

func stroll(row:Dictionary,t:float,dt:float):
	var body:Node3D=row.body
	var p:Vector3=row.at
	var height:=.0
	var hops:bool=row.id in ["rabbit","frog","squirrel","songbird"]
	var stops:Array=row.data.stops
	if not row.going:
		var startle:=false
		if not row.data.get("water",false) and game.hero.active and p.distance_squared_to(Vector3(game.hero.position.x,0.,game.hero.position.z))<.505:
			startle=true
		if (t>=row.next or startle) and not stops.is_empty():
			if not p.is_equal_approx(row.home):
				return_home(row,t)
			else:
				var goal:=vec(stops[row.step%stops.size()])
				if startle:
					var bot:=Vector3(game.hero.position.x,0.,game.hero.position.z)
					for stop in stops:
						var sample:=vec(stop)
						if sample.distance_squared_to(bot)>goal.distance_squared_to(bot): goal=sample
				leg(row,goal,t,false)
				row.step+=1
	var was:=p
	if row.going:
		var u:=clampf((t-row.start)/row.duration,0.,1.)
		var progress:=u
		if hops:
			var hop:=fposmod(u*row.hops,1.)
			var landings:=mini(row.hops,floori(u*row.hops+.154))
			# Sample every landing even at a low physics rate. There should
			# never be a paw print in the middle of a leap.
			while row.landed<landings:
				row.landed+=1
				var hit:Vector3=row.from.lerp(row.to,row.landed/float(row.hops))
				game.climate.snow.landing(hit,row.from.direction_to(row.to),row.id)
			var flight:=smoothstep(.047,.846,hop)
			progress=(floorf(u*row.hops)+flight)/row.hops
			height=sin(flight*PI)*(.086 if row.id=="rabbit" else .108 if row.id=="frog" else .047)
		elif row.id in ["duck","carp"]: progress=smoothstep(.0,1.,u)
		p=row.from.lerp(row.to,progress)
		var heading:Vector3=row.to-row.from
		body.rotation.y=lerp_angle(body.rotation.y,atan2(heading.x,heading.z),1.-exp(-dt*14.))
		if u>=1.:
			row.next=t+.83+absf(sin(t*.61+row.phase))*2.614
			row.going=false
	row.at=p
	var water:bool=row.data.get("water",false)
	if row.data.key=="perch:fountain": p.y=.388
	elif water:
		p.y=waterline(p)+(-.143 if row.id=="carp" else -.103)+.012*sin(t*3.124+row.phase)
	else:
		p.y=game.land.foot(p.x,p.z)+height
		if game.climate.snow.active:
			p.y+=game.climate.snow.at(p)*.879
			if not hops and row.going and row.id!="tender": game.climate.snow.trail(row,p,row.id)
	if row.id=="tender":
		for wheel in row.wheels: wheel.rotation.x+=was.distance_to(row.at)/.059
		row.box.position.y=.115+.005*sin(t*7.+row.phase)
		row.box.rotation.y=sin(t*2.+row.phase)*(.067 if row.going else .356)
	body.position=p
	animate(row,"follow" if row.going or row.id=="carp" else "idle",t,dt)

func waterline(p:Vector3)->float:
	if p.x>=0. and p.z>=0. and p.x<16. and p.z<16.: return -.043-(1.-game.pond.level)*.404
	return game.river.height(Vector2i(floori(p.x),floori(p.z)))

func orbit(row:Dictionary,t:float,dt:float):
	var a:float=row.phase+t*row.speed
	var p:Vector3=row.home
	var r:=.28 if row.id=="moth" else .48
	p.y=game.land.level(p.x,p.z)+row.data.lift+sin(a*2.7)*.095
	p+=Vector3(cos(a)*r,.086*sin(3.*a+row.phase),sin(a*2.)*r)
	var body:Node3D=row.body
	body.position=p
	body.rotation.y=atan2(-sin(a),cos(2.*a)*2.)
	if row.id=="glow":
		var twinkle:=.5+.5*sin(t*1.88+row.phase+sin(a))
		var amount:=smoothstep(.26,.87,twinkle)
		row.core.scale=Vector3(.016,.021,.016)*(.07+.93*amount)
		row.glow.scale=Vector3.ONE*(.005+.312*amount)
	else:
		body.rotation.z=.216*cos(a*1.5)
		animate(row,"follow",t,dt)

func animate(row:Dictionary,clip:String,t:float,dt:float):
	var anim:AnimationPlayer=row.anim
	if not anim: return
	if row.clip!=clip:
		anim.play(clip,.114)
		if row.clip=="": anim.seek(fposmod(t+row.phase,anim.current_animation_length),true)
		row.clip=clip
	anim.advance(dt*(1.+.083*sin(row.phase)))

func update(t:float,dt:float):
	visible=game.layer=="g" and not game.voyage.active
	if not visible: return
	# Time-slice the first uploads when arriving by boat or loading a garden.
	for i in mini(3,births.size()): make(births.pop_back(),t)
	for row in animals.values():
		if row.id in ["glow","butterfly","moth"]: orbit(row,t,dt)
		else: stroll(row,t,dt)
