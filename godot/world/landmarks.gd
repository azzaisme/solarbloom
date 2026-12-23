extends Node3D
const Crew:=preload("res://garden/crew.gd")
## A landmark keeps the consequences of the repairs made here. The clock can
## have new glass while the hands are still stuck. The Elder Tree can gather
## charge before Moss has enough resources to get the grove growing again.
const Seed=preload("res://plants/sprout.gd")
const Ivy=preload("res://plants/masonry.gd")
const Elder=preload("res://plants/elder.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const GLASS="91cde98a"
var game
var k
var f
var land
var sites:={}
var beacons:=preload("res://world/beacons.gd").new()
var house:=preload("res://world/conservatory.gd").new()
var hands:=[]
var unbroken:Node3D
# The four dials are lit from behind after dark, once the clock is mended.
var dial:StandardMaterial3D
var dial_lamps:=[]
var dial_glow:=-1.
var shards:Node3D
var pieces:Node3D
var door:=[]
var bevel:Node3D
var dial_minutes:=260.
var last_minute:=-1
var gust:Node3D
var vanes:=[]
var foliage:ShaderMaterial
var elder:MeshInstance3D
var buds:=[]
var leaf_tips:=PackedVector3Array()
var charge:=-1
var burst_at:=-INF
var pulses:=[]
var initialised:=false
var weather:=""
var range_m:=3.

# Fit the original models onto their two by two foundations. Keep the
# clock and spire visible across the island. The brass work and detached
# moving pieces share the same dimensions as their building.
const FIT:={
	"mast":Vector3(.76,1.,.792),
	"hall":Vector3(.51,.818,.789),
	"sealock":Vector3(.839,.92,.941),
	"elder":Vector3(.851,1.,.851),
	"cistern":Vector3(.619,.818,.589),
	"clock":Vector3(.734,.868,.734),
	"crystal":Vector3(.758,.918,.758),
	"greenhouse":Vector3(.394,.61,.489),
	"observatory":Vector3(.39,.516,.34),
	"spire":Vector3(.518,.768,.514)}
const ABOVE:={"mast":6.04,"hall":2.45,"sealock":1.94,"elder":4.3,"cistern":3.48,"clock":6.8,"crystal":2.71,"greenhouse":4.18,"observatory":6.2,"spire":9.58}
var orders:={}
# The ivy and the old tree grow on other cores while the rest goes up.
func sow(g):
	game=g
	k=g.k
	f=g.factory
	land=g.land
	var jobs:={}
	for region in land.data.regions:
		if region.landmark.kind=="elder":
			jobs[region.id]=func():
				var tree:=Elder.new(50137)
				tree.levels=true
				tree.make()
				tree.press()
				return tree
			continue
		var ivy:=Ivy.new(747+region.id.hash())
		ivy.levels=true
		ivy.sample(game.towns.landmarks[region.id])
		var kind:String=region.landmark.kind
		jobs[region.id]=func():
			ivy.climb(kind)
			ivy.press()
			return ivy
	orders=Crew.begin(jobs)

func setup(g):
	beacons.setup(g)
	var grown:Dictionary=await Crew.finish(orders,func(part:float): await g.loading(.842+.012*part,"Finding the Keepers"))
	for region in land.data.regions:
		await g.loading(.854+.024*sites.size()/land.data.regions.size(),"Finding the Keepers")
		var model:Node3D=game.towns.landmarks[region.id]
		var bed:Node3D=k.group(self,region.name,model.position)
		var row:={"area":region,"base":bed,"body":model,"since":INF,"open":false,"lit":false,"awake":false,
			"last":-1.}
		sites[region.id]=row
		if region.landmark.kind!="elder":
			var plant:Ivy=grown[region.id]
			if not plant.positions.is_empty():
				row.foliage=Seed.growth()
				row.vines=plant.bake(bed,"Masonry climbers",row.foliage)
				row.vines.visibility_range_end=39.
				row.vines.set_meta("contacts",plant.face_count)
				row.vines.hide()
		match region.landmark.kind:
			"clock": make_clock(model)
			"greenhouse": house.setup(g,row)
			"sealock":
				door=[model.find_child("leaf_left",true,false),model.find_child("leaf_right",true,false)]
				bevel=model.find_child("gear",true,false)
			"elder":
				# The roots have split the collar and grown over its lip.
				model.scale=Vector3(1.506,.255,1.506)
				make_elder(bed,grown[region.id])
			"mast":
				gust=model.find_child("vane",true,false)
				collectors(row,1.112,1.06)
			"spire": collectors(row,1.503,1.464)
		beacons.install(row)
		var kind:String=region.landmark.kind
		var fit:Vector3=FIT[kind]
		model.scale*=fit
		bed.scale=fit
		game.cam.shelter(model.position,Vector2.ONE*1.006,fit.y*ABOVE[kind])
	for home in game.towns.homes.homes.values():
		var at:Vector3=home.node.position
		var size2:=Vector2(at.x-home.key.x,at.z-home.key.y)
		game.cam.shelter(at,size2,home.high)

func collectors(row:Dictionary,reach:float,front:float):
	for side in [-1.,1.]:
		var p:=Vector3(reach*side,.0,front)
		f.disc(row.base,.0,.166,.104,"ac8e71",p)
		k.rod(row.base,p+Y*.086,p+Y*.718,.073,"77522f")
		k.ball(row.base,p+Y*.732,Vector3.ONE*.134,f.brass)
		var module:Node3D=game.props.panel.duplicate(0)
		row.base.add_child(module)
		module.position=p+Y*.736
		module.scale=Vector3.ONE*.694
		module.visible=true
		vanes.append(module)

func face_point(q:Array,n:Vector3)->Vector3:
	var face:Dictionary=land.data.clock.face
	return n*face.glassOut+Y*(face.centreY+q[1])+Y.cross(n)*q[0]

func glass_layer(parent:Node3D,st:SurfaceTool):
	st.generate_normals()
	var mat:=k.paint(GLASS).duplicate() as StandardMaterial3D
	mat.roughness=.217
	mat.metallic=.294
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	var glass:MeshInstance3D=k.mesh(parent,st.commit(),O,mat,false)
	glass.visibility_range_end=32.

func make_clock(body:Node3D):
	unbroken=k.group(body,"Mended glass")
	dial=StandardMaterial3D.new()
	dial.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	dial.albedo_color=Color("accfd925")
	dial.emission_enabled=true
	dial.emission=Color("ffc36b")
	dial.emission_energy_multiplier=.0
	dial.roughness=.2
	shards=k.group(body,"Broken pane")
	pieces=k.group(body,"Fallen glass")
	var face:Dictionary=land.data.clock.face
	var glass:=SurfaceTool.new()
	glass.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 4:
		var tag:String=["front","right","back","left"][i]
		var normal:Vector3=[Z,X,-Z,-X][i]
		for id in ["hour","minute"]:
			var hand:Node3D=body.find_child(id+"_"+tag,true,false)
			if hand: hands.append([hand,normal,id=="minute"])
		var source:Dictionary=land.data.clock.broken[i]
		for triangle in source.shards:
			for v in triangle: glass.add_vertex(face_point(v,normal))
		for line in source.cracks:
			for j in range(1,line.size()):
				k.rod(shards,face_point(line[j-1],normal)+normal*.003,face_point(line[j],normal)+normal*.003,.0061,"bfe7ef",false)
		var centre:Vector3=normal*face.glassOut+Y*face.centreY
		var cover:MeshInstance3D=k.ball(unbroken,centre,Vector3(.831,.831,.019),dial,false)
		var lamp:=OmniLight3D.new()
		lamp.light_color=Color("ffbe6a")
		lamp.omni_range=4.6
		lamp.omni_attenuation=1.25
		lamp.position=centre+normal*.62
		lamp.visible=false
		unbroken.add_child(lamp)
		dial_lamps.append(lamp)
		cover.quaternion=Quaternion(Z,normal)
		for j in 12:
			var d:=Y.rotated(normal,TAU*j/12.)
			k.rod(body,centre+d*.346-normal*.08,centre+d*.405-normal*.08,.015,"805a36",false)
	glass_layer(shards,glass)
	var fallen:=SurfaceTool.new()
	fallen.begin(Mesh.PRIMITIVE_TRIANGLES)
	for tri in land.data.clock.fallen:
		for v in tri: fallen.add_vertex(Vector3(v[0],.029,v[1]))
	glass_layer(pieces,fallen)
	k.instance_fittings(shards)
	k.instance_fittings(body)

func make_elder(base:Node3D,plant:Elder):
	k.lathe(base,O,[1.104,.054,1.096,.196,1.064,.226,.916,.26,.743,.377,.531,.573,.114,.617],"63442b",54)
	game.works.lip(base,Y*.149,1.123,.018,Y,f.brass)
	foliage=Seed.growth()
	elder=plant.bake(base,"Mother of the grove",foliage)
	leaf_tips=plant.flowers
	var seeds:Node3D=k.group(base,"Seed ring")
	var sleeping:StandardMaterial3D=k.paint("997049")
	var awake:StandardMaterial3D=k.bright("ffce59",1.72)
	for i in 12:
		var p:=Z.rotated(Y,(i+.5)*TAU/12.)*1.117+Y*.153
		var cradle:Node3D=k.ball(base,p,Vector3(.133,.17,.083),f.brass)
		cradle.rotation.y=(i+.5)*TAU/12.
		var seed:Node3D=k.ball(seeds,p+p.normalized()*.047,Vector3(.092,.122,.052),sleeping)
		seed.rotation.y=(i+.5)*TAU/12.
		buds.append([seed,sleeping,awake])
	k.instance_fittings(base)

func sync(data:Dictionary,loading:bool):
	for state in data.sites:
		var row:Dictionary=sites[state.id]
		var alive:bool=state.fog=="cleared"
		if row.awake!=alive or loading:
			row.awake=alive
			row.since=game.t-(70. if loading else .0) if alive else INF
			row.last=-1.
			beacons.step(row,game.t,true)
			if row.has("vines"):
				row.vines.visible=alive
				row.foliage.set_shader_parameter("planted",row.since if alive else game.t)
		row.open=state.open
		row.lit=state.active
		if state.id=="elderGrove":
			# The old scaffold is present even when the vegetative clock is
			# stopped. Advancing it grows each branch from its own attachment.
			foliage.set_shader_parameter("planted",row.since if alive else game.t)
			foliage.set_shader_parameter("growth_stop",elder.get_meta("finish") if alive else -.01)
			range_m=data.canopy.burstRadiusAwake if alive else data.canopy.burstRadius
	unbroken.visible=not data.brokenDial
	shards.visible=data.brokenDial
	pieces.visible=data.brokenDial
	if loading:
		burst_at=-INF
		last_minute=-1
		weather=""
		charge=-1
	initialised=true
	tick(game.t)

func reading(d:Dictionary):
	if not d.has("elderCharge"): return
	var n:=int(d.elderCharge)
	if charge==n: return
	charge=n
	for i in buds.size():
		var item:Array=buds[i]
		item[0].material_override=item[2 if i<n else 1]

func wake(id:String):
	var row:Dictionary=sites[id]
	var p:Vector3=row.base.position
	var t:float=game.t
	game.hero.act("cheer",t,1.672)
	game.sounds.concord(t)
	if game.layer!="g" or p.distance_squared_to(game.hero.position)>106.: return
	game.vfx.wave(p,t,2.7,2.92,Color("ffe068"),2,.454)
	for j in 44:
		var a:=TAU*j/22.
		var dir:=Vector3(cos(a),0,sin(a))
		game.vfx.spark(p+dir*(1.36+.186*cos(a*7.))+Y*(.282+.033*j),t+.043*j,1.46,Y*.64+dir*.126,.178,j%3==0)

func release(d:Dictionary):
	var p:Vector3=sites.elderGrove.base.position
	burst_at=game.t
	if game.layer!="g" or p.distance_squared_to(game.hero.position)>392.: return
	game.vfx.wave(p,game.t,d.radius+.744,3.17,Color("cbeb73"),2,.557)
	game.sounds.emit("leaf-01",-6.,.534)
	game.sounds.clocks.append([game.t+.2,"leaf-02",-10.,1.14])
	for i in 52:
		var h:Vector3=leaf_tips[(i*73)%leaf_tips.size()]
		game.vfx.spark(p+h,game.t+i*.017,1.485,(O-h).normalized()*.813,.145,i%3==0)

# The little bells answer the tower. Only ring on a normal passage
# across the hour, never when a garden opens or the player sleeps.
func toll(t:float,minute:int,wound:float):
	var previous:=last_minute
	last_minute=minute
	if wound<.999 or previous<0 or minute==previous:return
	var elapsed:=posmod(minute-previous,1440)
	if elapsed>3 or posmod(minute,60)>=elapsed:return
	if game.layer!="g" or game.house.inside:return
	var distance:float=game.hero.position.distance_to(sites.clockPlaza.body.position)
	if distance>=19.:return
	var volume:= -14.-18.*smoothstep(4.,19.,distance)
	var pitch:float=[.671,.751,.842,1.003][posmod(minute/60,4)]
	game.sounds.clocks.append([t+.014,"seed",volume,pitch*.5])
	game.sounds.clocks.append([t+.047,"copper",volume-6.,pitch])
	game.sounds.clocks.append([t+.539,"seed",volume-5.,pitch*.75])

func tick(t:float):
	if not initialised: return
	house.pose(t)
	house.pollinate(t)
	var cfg:Dictionary=land.data.clock
	var hour:float=game.info.get("hour",4)
	var minute:float=game.info.get("minute",20)
	var time:=hour*60.+minute
	var wound:=smoothstep(.0,cfg.duration,t-sites.clockPlaza.since)
	dial_minutes=cfg.stopped+fposmod(time-cfg.stopped,720.)*wound
	RenderingServer.global_shader_parameter_set("tock_clock",Vector2(dial_minutes,wound))
	toll(t,floori(time),wound)
	var shine:float=snappedf((1.-smoothstep(.12,.77,game.sun.day))*wound,.01)
	if dial and shine!=dial_glow:
		dial_glow=shine
		dial.emission_energy_multiplier=2.3*shine
		for lamp in dial_lamps:
			lamp.visible=shine>.0
			lamp.light_energy=1.35*shine
	for hand in hands:
		var angle:=60.-dial_minutes*6. if hand[2] else -55.-dial_minutes*.5
		hand[0].quaternion=Quaternion(hand[1],deg_to_rad(angle))
	var opening:=smoothstep(.0,land.data.lock.duration,t-sites.saltwind.since)
	var angle:=opening*deg_to_rad(land.data.lock.degrees)
	if bevel: bevel.rotation.x=opening*TAU*1.46
	if door[0]: door[0].rotation.y=-angle
	if door[1]: door[1].rotation.y=angle
	if gust:
		var wind:=.239+.473*sin(t*.173)+.157*sin(t*.57)
		gust.rotation.y=wind*smoothstep(.0,1.267,t-sites.mastRow.since)
	for row in sites.values():
		if row.awake: beacons.step(row,t)
	for panel in vanes:
		panel.global_basis=Basis(Quaternion(Y,game.sun.direction.normalized())).scaled(Vector3.ONE*.425)
	if weather!=game.bloom.season:
		weather=game.bloom.season
		game.bloom.dye(foliage,{},true)
		for row in sites.values():
			if row.has("vines"): game.bloom.dye(row.foliage,{})
	foliage.set_shader_parameter("breeze",game.bloom.wind+.442*maxf(.0,1.-(t-burst_at)*.798))
