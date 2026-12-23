extends RefCounted
## Apply a committed simulation response to the world. The film, menus and
## harvest animations all read this snapshot, including on a cold load.
const Land=preload("res://world/land.gd")
const Ground=preload("res://garden/terrain.gd")
const UP=Vector3.UP
var game
var land:Land
var towns
var piles:={}
var known:={}
var beds:={}
var restored:={}
var simulation_time:=.0
var target_pace:=.0
var steps:=.0
var clock_steps:=.0
var footprints:=[]
var seed:=RandomNumberGenerator.new()
var area_changed:=-100.
var last_layer:=""
var gift:Dictionary={}
var sleeping:=false
var next_thought:=.0
var initial_obstacles:=[]
var initial_piles:={}
var absent:={}
var markers:={}

func setup(root):
	game=root
	land=game.land
	towns=game.towns
	seed.seed=74871
	initial_obstacles=game.props.obstacles.duplicate()
	initial_piles=game.planting.blocked.duplicate()
	for mark in towns.glints:
		if mark[2].begins_with("pile:"):markers[mark[2].trim_prefix("pile:")]=mark[0]
	for id in game.props.crates: piles[id]=game.props.crates[id]
	for id in towns.crates:
		var n:Node3D=towns.crates[id]
		var data:Dictionary=land.data.piles[id]
		var count:int=data.units
		piles[id]={"p":n.position,"model":n,"remaining":count,"total":count,"id":id,"index":-1,"kind":data.material,"dig":data.has("dig")}

# Saves are sparse. A missing tile is the original island, even when the
# previous garden had a mature tree or a path on that exact cell.
func reset():
	if known.is_empty(): return
	game.release_all()
	game.tour.end(game.cam)
	game.awake=false
	game.ready_count=0
	game.earliest=INF
	game.props.clock=INF
	game.props.briars.set_shader_parameter("planted",1e6)
	game.props.trellis.reset()
	game.props.fallen_joinery()
	game.fountain.reset()
	game.pond.reset()
	game.vfx.reset()
	game.pollen.clear()
	game.parcel.reset()
	game.sounds.clocks.clear()
	game.planting.flowers.clear()
	for i in game.terrain.laid.keys(): game.terrain.relay(i,"")
	game.gridview.lift_floors()
	for i in 256:
		if game.terrain.root_times[i]<Ground.NEVER: game.planting.fade(i)
	game.bloom.reset()
	land.soil_map.fill(Color(1e6,.0,.0,.0))
	land.dirty=true
	restored.clear()
	beds.clear()
	game.chart.lookup.clear()
	for id in piles:
		var pile:Dictionary=piles[id]
		if pile.remaining!=pile.total or pile.model.position!=pile.p:
			pile.model.rotation.z=.0
			pile.model.position=pile.p
			stack(id,pile.total)
	game.props.obstacles=initial_obstacles.duplicate()
	game.planting.blocked=initial_piles.duplicate()
	footprints.clear()
	steps=.0
	clock_steps=.0

func stack(id:String,count:int,animate:=false,force:=false):
	if not piles.has(id): return
	var pile:Dictionary=piles[id]
	var was:int=pile.remaining
	pile.remaining=count
	if was==count and not animate and not force: return
	var consumed:bool=count<=0 and not pile.get("dig",false)
	var model:Node3D=pile.model
	model.visible=not absent.has(id) and (animate or not consumed)
	if markers.has(id):markers[id].visible=model.visible and count>0
	towns.depot.amount(model,count,pile.total,game.t,animate or (count>was and not force))
	if not animate:model.rotation.z=.0
	model.position=pile.p
	if animate:
		game.harvest.harvests.append([pile,game.t])
	var ix:int=pile.index
	if ix!=-1:
		if consumed:
			game.planting.blocked.erase(ix)
			for j in range(game.props.obstacles.size()-1,-1,-1):
				if game.props.obstacles[j].name==id: game.props.obstacles.remove_at(j)
		else: game.planting.blocked[ix]=true

func world(next:Dictionary,loading:bool):
	known=next
	game.climate.snow.surroundings()
	game.chart.reveals(known)
	game.repose.repair(known.get("mended",[]),loading)
	if loading:
		if gift:
			gift.model.queue_free()
			gift={}
		for piece in game.harvest.pieces: piece[0].queue_free()
		game.harvest.pieces.clear()
		game.harvest.harvests.clear()
		for id in towns.actors:
			var actor=towns.actors[id]
			var awake:bool=known.keepers.get(id,"asleep")!="asleep"
			actor.greet=-INF
			actor.pose="idle" if awake else "sleep"
			actor.model.position=actor.base
			actor.model.rotation=UP*actor.turn
			if actor.anim:
				actor.anim.play(actor.pose,.0)
				actor.anim.advance(.0)
	game.spires.sync(next,loading)
	game.causeway.sync(next,loading)
	game.places.sync(next.places,loading)
	game.works.sync(next.sites,loading)
	game.landmarks.sync(next,loading)
	towns.homes.wake_districts(next.sites)
	game.house.sync(known.home,loading)
	game.gridview.refresh(known,loading)
	game.estate.sails(known.machines)
	game.pollen.refresh(known)
	var skipped:Dictionary={}
	for id in known.absentPiles:skipped[id]=true
	var last_absent:=absent
	absent=skipped
	if loading or last_absent!=absent:
		for id in piles:
			if loading or last_absent.has(id)!=absent.has(id):
				stack(id,int(known.piles.get(id,piles[id].total)),false,true)
	# Live takes and refills arrive below as ordered events. Applying the
	# snapshot first would lose the old fill level before the burst.
	game.crossings.sync(next,loading)
	game.veil.sync(next,loading)
	if game.info.get("tier",0)>0 and not game.awake:
		game.wake(game.t-(54. if loading else .0),true)

func patch(cell:Dictionary,loading:bool):
	var x:=int(cell.x)
	var z:=int(cell.z)
	var key:=Vector2i(x,z)
	if cell.layer==game.spires.ID:
		# The ground here is the solid footprint of this building and
		# cannot be planted. Its empty space in the foliage map can carry
		# the garden. Never paint the underlying ground or minimap.
		beds[key]=cell
		cell.feature=cell.get("feature","lawn")
		game.spires.patch(key,cell,loading)
		game.bloom.changed(cell,key,game.t-(65. if loading else .0),loading)
		return
	if cell.layer!="g": return
	if game.spires.tiles.has(key) and game.spires.glass.base.visible: return
	var prev:Dictionary=beds.get(key,{})
	beds[key]=cell
	if not loading:
		towns.shops.changed(key)
		towns.fittings.changed(key)
		if towns.homes.doors.has(key):
			for id in towns.homes.doors[key]:towns.homes.dirty[id]=true
		if towns.kerbs.rows.has(key):towns.kerbs.pending[key]=true
		game.estate.changed(key)
	game.chart.pixel(key)
	game.gridview.set_floor(key,cell)
	var live:bool=cell.ground in ["restored","growing"]
	var scale_value:float=(.58 if cell.wilt else .86 if cell.thirsty else 1.) if live else .0
	var age:float=game.t-(65. if loading else -.063)
	var new_life:=live and not restored.has(key)
	var was_green:=restored.has(key)
	if live: restored[key]=int(cell.bloom)
	else: restored.erase(key)
	var path:float={"paving":1.,"sand":5.,"road":2.,"soil":3.,"grass":4.}.get(cell.get("path",""),0.)
	land.update_tile(x,z,age,scale_value,path,1. if cell.lush else .0)
	game.bloom.changed(cell,key,age,loading)
	if x>=0 and x<16 and z>=0 and z<16:
		var index:=x+z*16
		game.terrain.relay(index,str(cell.get("path","")))
		if new_life:
			if not cell.blocked: game.planting.blocked.erase(index)
			game.restore(index,age,game.hero.position)
		elif not live and was_green:
			game.planting.fade(index)
	if not loading and (new_life or (live and prev.get("bloom",0)<cell.bloom)):
		var at:=land.midpoint(x,z)
		if at.distance_to(game.hero.position)<12.:
			for j in 10:
				var d:=Vector3.RIGHT.rotated(UP,j*2.4)
				game.vfx.spark(at+UP*.046+d*.23,age+.064*j,.78,d*.143+UP*seed.randf_range(.164,.497),seed.randf_range(.071,.162),j%3==0)
	if new_life: game.ready_count=restored.size()

func handle(kind:String,body:Dictionary):
	var t:float=game.t
	var bot=game.hero
	var voice=game.sounds
	match kind:
		"garden.present":game.parcel.receive(body.pieces)
		"chain.event": game.pollen.step(body.event,int(body.combo))
		"chain.ended": game.pollen.finished(body)
		"relay.city":
			game.gridview.bloom_link(body)
			game.pollen.step({"chainId":body.chainId,"source":body.from,"target":body.to,"cause":"relay","type":"RELAY"},0,body.travel)
		"drone.woken":
			voice.emit("event",-11.,1.29)
			game.fleet.celebrate(body.droneId)
		"drone.roleWork": game.fleet.celebrate(body.droneId)
		"house.level":
			voice.speak("happy",t)
			voice.concord(t)
			bot.act("cheer",t,1.88)
		"house.delivered": voice.emit("copper",-11.,.942)
		"house.radio":
			game.house.tune=t
			voice.emit("copper",-13.,.62)
			var code:int=body.tomorrow.hash()%6
			for i in 3: voice.clocks.append([t+.133+i*.096,"seed",-15.,.73+.081*((i+code)%4)])
		"meal.cooked":
			game.house.cooking=t
			voice.emit("copper",-17.,.78)
			voice.clocks.append([t+.098,"seed",-12.,.97])
			if game.house.furniture.has("stove"):
				var q:Vector3=game.house.furniture.stove.global_position
				if game.house.inside: game.harvest.scatter(body.meal,q,1,t,false,.771)
				for i in 8: game.vfx.spark(q+UP*1.01,t+i*.047,.743,UP*.234+Vector3.RIGHT.rotated(UP,i*1.658)*.17,.131,true)
		"craft.done":
			voice.emit("seed",-14.,1.27)
			var bench:Dictionary=known.get("bench",{})
			if bench and game.layer=="g" and body.id in game.forage.defs.get("items",[]):
				var p:=land.midpoint(int(bench.x),int(bench.z))
				if p.distance_to(bot.position)<6. and game.harvest.pieces.size()<24:
					game.harvest.scatter(body.id,p,body.made,t,true,.538)
		"research.done","research.upgraded":
			voice.emit("event",-12.,1.24)
		"bot.built":
			bot.act("interact",t,.683)
			voice.emit("event",-14.,1.17)
			for tile in body.points:
				var mid:=Vector3(tile.x+.5,game.surface(tile.x+.5,tile.z+.5),tile.z+.5)
				for j in 6:
					var dir:=Vector3.RIGHT.rotated(UP,1.73*j)
					game.vfx.spark(mid+dir*.34+UP*.126,t+j*.021,.62,dir*.29+UP*.36,.122,j%3!=2)
		"bot.act":
			if str(body.id).begins_with("lift:"): return
			if str(body.id) in ["house:enter","house:exit"]: return
			bot.aim(Vector3(body.x+.5,bot.position.y,body.z+.5))
			bot.act("interact",t,.54)
			voice.emit("copper",-18.,1.12)
		"bot.pulse":
			var p:=land.midpoint(int(body.x),int(body.z))
			p.y=game.surface(p.x,p.z)
			bot.aim(p)
			bot.act("pulse",t,1.14 if body.mega else .624)
			game.vfx.fired(t,bot.position,p,2.87 if body.mega else 1.074)
			game.climate.snow.pulse(p,body.mega)
			voice.ping(t,body.mega)
		"pulse.ripple": game.forage.listen(body,t)
		"cache.opened":
			game.forage.opened(body)
			voice.emit("event",-14.,1.23)
		"pile.salvaged","buried.dug","night.found":
			var p:=land.midpoint(int(body.x),int(body.z))
			if body.has("pileId"):
				stack(body.pileId,int(body.left),true)
			game.harvest.scatter(body.material,p,int(body.get("got",body.get("n",1))),t)
			if body.get("clay",0)>0: game.harvest.scatter("clay",p,int(body.clay),t+.125)
			voice.emit("copper",-10.,.87)
			voice.clocks.append([t+.432,"step-stone-02",-12.,1.431])
			voice.clocks.append([t+1.128,"seed",-14.,1.16])
		"tomato.picked":
			game.harvest.scatter("tomato",land.midpoint(int(body.x),int(body.z)),1,t+.072,true,.189)
		"heads.saved":
			game.bloom.heads.pick(Vector2i(int(body.x),int(body.z)),t)
			game.harvest.scatter("seeds",land.midpoint(int(body.x),int(body.z)),int(body.seeds),t+.14)
		"planter.harvested","farm.harvested","biomass.gathered","planter.ripe":
			game.growing.collect(kind,body)
		"pile.refilled": stack(body.pileId,int(body.left))
		"fountain.tier":
			if body.tier==1:game.vista.offer("park","",2.461)
			game.notice("The water’s running! You can sprint now." if body.tier==1 else "The fountain has grown again.",5.)
			bot.act("cheer",t,1.72)
			voice.concord(t)
		"bench.mended":
			bot.act("assemble",t,.82)
			for j in 12:
				game.vfx.spark(land.midpoint(body.x,body.z)+UP*.39,t+.036*j,.65,UP*.248+Vector3.FORWARD.rotated(UP,j)*.204,.112,true)
		"landmark.woken": game.landmarks.wake(body.region)
		"canopy.burst": game.landmarks.release(body)
		"works.running": game.works.start(body)
		"journal.page":
			if body.id!="p-bloom":
				voice.emit("seed",-16.,.729)
				voice.clocks.append([t+.149,"seed",-18.,.916])
				voice.clocks.append([t+.321,"seed",-17.,1.086])
		"gate.opened":
			game.crossings.celebrate(body.gateId)
			var gate:Dictionary=game.crossings.gates[body.gateId]
			game.vista.offer(gate.district,body.gateId,gate.duration+.131)
		"pack.full": game.notice("Your pack is full. There’s storage at the fountain.")
		"charge.empty":
			voice.speak("worried",t)
			game.notice("Low battery. A sunny spot or a bite to eat will help.")
		"charge.eat": bot.act("interact",t,.82)
		"rest.sat":
			game.field.flash("",.0)
			bot.act("sit-down" if body.kind=="bench" else "meditate",t,.834 if body.kind=="bench" else .576)
		"cat.found": game.whiskers.found(body)
		"rest.stood": bot.act("stand-up",t,.618)
		"weather.lightning": game.climate.lightning(body)
		"season.changed": game.notice(str(body.season).capitalize()+" has arrived.",4.)
		"clock.dawn":
			voice.speak("sleepy",t)
			game.notice("Good morning, little one.",3.)
		"tally.trade":
			var tally:Dictionary=towns.actors.get("tally",{})
			if tally:
				game.harvest.scatter(body.item,tally.model.position,1,t)
				tally.greet=t
			voice.emit("copper",-12.,1.02)
			voice.clocks.append([t+.173,"copper",-15.,1.33])
		"keeper.gift":
			var actor:Dictionary=towns.actors.get(body.keeperId,{})
			if actor and body.item!="garden":
				if gift: gift.model.queue_free()
				var toes:Vector3=bot.position
				var go:Vector3=actor.model.position
				if go.distance_squared_to(toes)<11.:
					var item:Node3D=game.harvest.item(body.item)
					var hand:=toes+toes.direction_to(go)*.186+UP*.328
					item.position=hand
					gift={"from":hand,"to":go+go.direction_to(toes)*.161+UP*.446,"model":item,"begin":t}
					bot.aim(go)
					bot.act("interact",t,.943)
					actor.greet=t+.338
					game.dialogue.check=t+1.341
					voice.emit("seed",-13.,1.037)
			if actor and actor.model.position.distance_squared_to(bot.position)<36.:
				for i in 7:
					game.vfx.spark(actor.model.position+UP*.75,t+.631+i*.077,.88,Vector3.BACK.rotated(UP,2.418*i)*.18+UP*.41,.106,i%2==0)
				voice.clocks.append([t+.566,"seed",-14.,1.267])
		"keeper.friend": voice.concord(t)
		"keeper.tended":
			var plant:=land.midpoint(body.x,body.z)
			if plant.distance_squared_to(bot.position)<196.:
				for i in 13:
					game.vfx.spark(plant+UP*.13,t+.042*i,.84,seed.randf_range(.11,.37)*Vector3.BACK.rotated(UP,2.412*i)+UP*.58,.107,i%2==0)
				voice.emit("leaf-03",-16.,1.181)
		"keeper.said": game.field.reply(body)
		"keeper.woke":
			voice.speak("hello",t)
			var keeper_key:String=body.keeperId
			game.dialogue.check=.0
			if towns.actors.has(keeper_key):
				var actor=towns.actors[keeper_key]
				actor.greet=t
				actor.pose="idle"
				if actor.anim: actor.anim.play("idle",.51)
		"restored","charge.full": voice.emit("event",-14.,1.23)

func take(data:Dictionary,loading:bool,dt:float):
	if loading:
		game.repose.release()
		reset()
	if data.has("time"):
		simulation_time=data.time
		game.climate.snow.time=data.time
	if data.has("action"): game.action=data.action if data.action is Dictionary else {}
	if data.has("focus"): game.focus_cell=data.focus
	if data.has("info"):
		game.info=data.info
		game.guide.route_changed(game.info.get("trail",[]))
		game.charge=clampf(game.info.charge,0.,1.)
		game.field.charge=game.charge
		if loading: game.field.displayed=game.charge
	if data.has("pose"):
		game.pose=data.pose
		if last_layer!=game.pose.roofId:
			last_layer=game.pose.roofId
			game.layer_changed()
		var bot=game.hero
		var at:=Vector3(game.pose.x,game.surface(game.pose.x,game.pose.z),game.pose.z)
		if game.layer=="g" and game.climate.snow.active:
			at.y+=game.climate.snow.at(at)*.487
		var landing:bool=game.flight.active and not data.has("journey")
		at=game.flight.pose(data,at,loading)
		if loading or game.flight.active or landing:
			bot.position=at
			bot.active=false
			if not game.spires.active_shot: bot.body.rotation.y=game.pose.facing
			bot.walk_distance=data.stride
		else:
			var gap:=at.distance_to(bot.position)
			if gap<1.57: at.y=lerpf(bot.position.y,at.y,1.-exp(-36.*dt))
			bot.position=at
			bot.active=data.stride>bot.walk_distance+.00001
			bot.walk_distance=data.stride
		game.layer=game.pose.roofId
	if data.has("island"): world(data.island,loading)
	if data.has("cast"): towns.track(data.cast,loading)
	if data.has("air"): game.fleet.sync(data.air)
	if data.has("networks"):
		game.gridview.power_readings(data.networks)
		game.crossings.reading(data.networks)
	var reading:Dictionary=data.get("networks",data.get("island",{}))
	if reading.has("lamps"): game.plaza.sync(reading,loading)
	game.landmarks.reading(reading)
	game.river.sync(reading,loading)
	if reading.has("sounds"): game.sounds.hear=reading.sounds
	if reading.has("farm"):
		game.growing.sync(reading.farm,loading)
		towns.kerbs.plots(reading.farm)
		game.estate.plots(reading.farm)
	if reading.has("channels"):towns.kerbs.irrigate(reading.channels)
	if reading.has("pond"):
		game.pond.supply(reading.pond,game.t,game.awake,loading)
	if data.has("tiles"):
		for tile in data.tiles: patch(tile,loading)
		if loading: game.ready_count=restored.size()
	towns.shops.sync(loading)
	towns.fittings.sync(loading)
	towns.kerbs.sync(loading)
	game.estate.sync(loading)
	if data.has("tiles") or loading: 
		game.margins.wake(game.live.beds)
		game.spires.wake(loading)
	towns.homes.sync(loading)
	if loading:
		# Old repairs are already visible on entry. Their original sound
		# sequence would otherwise play all at once on the first frame.
		game.sounds.clocks.clear()
	game.repose.register(data,loading)
	for item in data.get("events",[]): handle(item.kind,item.body)
	if data.has("objects"): game.forage.reload(data.objects)
	if data.has("discoveries"): game.forage.update_state(data.discoveries,loading)
	if data.has("habitats"): game.habitat.sync(data.habitats,loading)
	if data.has("cats"): game.whiskers.sync(data.cats,loading)
	if data.has("feedback"): game.notice(data.feedback.text,data.feedback.seconds)
	if data.has("cut"): game.cam.follow(game.hero.position,.0,true)

func act(dt:float):
	var hero=game.hero
	if gift:
		var age:float=game.t-gift.begin
		var p:float=smoothstep(.05,.733,age)
		var present:Node3D=gift.model
		present.position=gift.from.lerp(gift.to,p)+UP*(.773*p*(1.-p))
		present.rotation.z=sin(p*PI)*.192
		present.scale=Vector3.ONE*(.02+1.27*smoothstep(.0,.155,age)*(1.-smoothstep(.893,1.073,age)))
		if age>1.073:
			present.queue_free()
			gift={}
	var info:Dictionary=game.info
	var until:float=hero.locked_until-game.t
	var seated=info.get("sleeping")
	game.repose.position_bot()
	if game.flight.active:
		hero.idle_since=game.t
	elif seated:
		if until<=0.: hero.play("sit" if seated.kind=="bench" else "meditate",1.)
		hero.idle_since=game.t
	elif hero.active:
		hero.body.rotation.y=lerp_angle(hero.body.rotation.y,game.pose.facing,1.-exp(-18.*dt))
		hero.play("hover" if game.running else "walk",1.54 if not game.running else 1.2)
		hero.idle_since=game.t
		hero.locked_until=-1.
		if game.wading and game.t>clock_steps:
			game.coast.ripple(hero.position,game.t)
			clock_steps=game.t+.23
	elif until<=.0:
		if game.charging:
			hero.play("meditate",1.)
		else:
			hero.play("doze" if game.t-hero.idle_since>38. else "idle",1.)
	hero.update(game.t,dt,game.charge,maxf(game.field.magic,1.-smoothstep(.0,.83,game.t-game.vfx.last)))
