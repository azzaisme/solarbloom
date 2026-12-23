extends Node3D
## Songbirds in the planted woods. They sit out on real boughs near Bloombot,
## sing from where they sit, and cross to the next tree when they feel like it
## or when somebody walks underneath. They come once birds are back on the
## island, and each stands only on a tree that has finished growing.
const UP=Vector3.UP
const FLOCK=7
const NEAR=4.
const FAR=17.
const PACE=2.9
const GROWN=9.
var game
var birds:=[]
var perches:=[]
var canopy:=.0
var look_at_trees:=.0
var song_at:=3.
var rng:=RandomNumberGenerator.new()

func setup(root):
	game=root
	rng.seed=2309

func clear():
	for b in birds: b.model.queue_free()
	birds.clear()
	perches.clear()
	canopy=.0
	look_at_trees=.0

func hatch(t:float):
	var size:=rng.randf_range(1.12,1.32)
	var model:Node3D=game.k.model(self,"visitors/songbird",Vector3.ZERO,size)
	var anim:AnimationPlayer=model.find_child("AnimationPlayer",true,false)
	anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for clip in ["idle","fly"]:
		if anim.has_animation(clip): anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
	var voice:=AudioStreamPlayer3D.new()
	voice.max_distance=24.
	voice.unit_size=5.
	voice.attenuation_filter_db=-9.
	model.add_child(voice)
	model.hide()
	birds.append({"model":model,"anim":anim,"instinct":model.get_meta("instinct"),"voice":voice,"clip":"","perch":{},
		"from":Vector3.ZERO,"to":Vector3.ZERO,"start":-1.,"span":1.,"next":t+rng.randf_range(.5,6.),"phase":rng.randf_range(.0,TAU)})

# Boughs within reach, one or two to a tree, and how thick the wood is here.
func survey(t:float):
	perches.clear()
	var hero:Vector3=game.hero.position
	var count:=.0
	var here:=Vector2i(floori(hero.x),floori(hero.z))
	for x in range(here.x-17,here.x+18):
		for z in range(here.y-17,here.y+18):
			for row in game.estate.by_key.get(Vector2i(x,z),[]):
				if row.design[0]!="tree" or row.slot<0 or t-row.since<GROWN: continue
				var d:=Vector2(x+.5-hero.x,z+.5-hero.z).length()
				count+=1.-smoothstep(4.,12.,d)
				var boughs:PackedVector3Array=game.estate.grown[row.design][3]
				if d>FAR or boughs.is_empty(): continue
				for i in 2:
					var n:int=(x*7+z*13+i*5)
					perches.append({"id":[x,z,i],"at":row.transform*(boughs[posmod(n,boughs.size())]+UP*.02),"tree":row})
	canopy=clampf(count/6.,.0,1.)

func open(perch:Dictionary)->bool:
	for b in birds:
		if b.model.visible and not b.perch.is_empty() and b.perch.id==perch.id: return false
	return true

func pick(from:Vector3,least:float,most:float)->Dictionary:
	var hero:Vector3=game.hero.position
	for i in 12:
		if perches.is_empty(): break
		var perch:Dictionary=perches[rng.randi()%perches.size()]
		var gap:=perch.at.distance_to(from) as float
		if gap<least or gap>most or Vector2(perch.at.x-hero.x,perch.at.z-hero.z).length()<2.2: continue
		if open(perch): return perch
	return {}

func act(b:Dictionary,clip:String,t:float,dt:float,steer:=.0,effort:=.0):
	b.instinct.rewind()
	if b.clip!=clip:
		b.anim.play(clip,.1)
		b.clip=clip
	b.anim.advance(dt)
	b.instinct.sample(b.model,t+b.phase,clip,game.hero.position+UP*.8 if game.playing else Vector3.INF,steer,effort)

func update(t:float,dt:float):
	visible=game.layer=="g" and not game.voyage.active
	if not visible: return
	if t<look_at_trees-2.: look_at_trees=.0
	if t>=look_at_trees:
		look_at_trees=t+.9
		survey(t)
	var about:bool="birds" in game.habitat.active and not game.habitat.night
	if about and not perches.is_empty() and birds.size()<(4 if game.compact else FLOCK): hatch(t)
	var hero:Vector3=game.hero.position
	for b in birds:
		var m:Node3D=b.model
		if not about:
			m.hide()
			b.perch={}
			continue
		if not m.visible or b.perch.is_empty():
			if t<b.next: continue
			var spot:=pick(hero,NEAR,FAR)
			b.next=t+2.
			if spot.is_empty(): continue
			# Arrive from above, out of the canopy.
			b.perch=spot
			b.from=spot.at+Vector3(cos(b.phase),.55,sin(b.phase))*7.
			b.to=spot.at
			b.start=t
			b.span=7./PACE
			m.position=b.from
			m.rotation=Vector3(.0,atan2(b.to.x-b.from.x,b.to.z-b.from.z),.0)
			m.show()
		if b.start>=.0:
			var u:=clampf((t-b.start)/b.span,.0,1.)
			var eased:=smoothstep(.0,1.,u)
			var arc:=sin(PI*u)
			var was:=m.position
			m.position=(b.from as Vector3).lerp(b.to,eased)+UP*(arc*minf(.7,b.span*.28)+.03*arc*sin(t*9.+b.phase))
			var way:=m.position-was
			var steer:=.0
			if Vector2(way.x,way.z).length()>.0005:
				steer=wrapf(atan2(way.x,way.z)-m.rotation.y,-PI,PI)
				m.rotation.y+=steer*(1.-exp(-dt*9.))
			m.rotation.x=lerpf(m.rotation.x,-.45*cos(PI*u)*arc,1.-exp(-dt*8.))
			m.rotation.z=lerpf(m.rotation.z,-.3*clampf(steer,-1.,1.)*arc,1.-exp(-dt*7.))
			act(b,"fly" if u<.97 else "idle",t,dt,clampf(steer,-1.,1.),arc)
			if u>=1.:
				b.start=-1.
				b.next=t+rng.randf_range(5.,16.)
			continue
		m.position=b.perch.at
		m.rotation.x=lerpf(m.rotation.x,.0,1.-exp(-dt*8.))
		m.rotation.z=lerpf(m.rotation.z,.0,1.-exp(-dt*8.))
		act(b,"idle",t,dt)
		var gap:=Vector2(m.position.x-hero.x,m.position.z-hero.z).length()
		var gone:bool=b.perch.tree.slot<0
		if gap>FAR+5.:
			m.hide()
			b.perch={}
			b.next=t+rng.randf_range(.3,2.)
		elif t>=b.next or gone or (gap<1.3 and m.position.y-hero.y<2.4):
			var goal:=pick(m.position,1.6,11.)
			b.next=t+3.
			if goal.is_empty():
				if gone:
					m.hide()
					b.perch={}
				continue
			b.perch=goal
			b.from=m.position
			b.to=goal.at
			b.start=t
			b.span=maxf(.7,(b.to as Vector3).distance_to(b.from)/PACE)
	sing(t)

# Each call comes from a bird you could look up and find.
func sing(t:float):
	if t<song_at-30.: song_at=t
	var sounds=game.sounds
	if t<song_at or not sounds.enabled or sounds.muted: return
	song_at=t+rng.randf_range(1.6,5.2)*(2. if game.option("quiet",false) else 1.)
	var sitting:=birds.filter(func(b): return b.model.visible and b.start<.0 and not b.perch.is_empty())
	if sitting.is_empty(): return
	var b:Dictionary=sitting[rng.randi()%sitting.size()]
	b.voice.stream=sounds.tones[sounds.choose("bird",8)]
	b.voice.pitch_scale=rng.randf_range(.9,1.1)
	b.voice.volume_db=-7.+linear_to_db(maxf(.0001,sounds.world*(1.-.849*sounds.sheltered)))
	b.voice.play()
