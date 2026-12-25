extends Node3D
## Depth and discharge come from the live watershed. A small shared texture
## keeps both sides of every tile seam at the same water height. The tide
## only affects this view. It can never replenish an empty pump.
const Land=preload("res://world/land.gd")
const Kit=preload("res://garden/kit.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
var game
var k:Kit
var land:Land
var cells:={}
var current:={}
var source:={}
var basins:=[]
var hazards:=[]
var stream:={}
var channels:Dictionary
var paint:ShaderMaterial
var field:Image
var values:ImageTexture
var changes:={}
var began:=.0
var pending:=false
var taps:=PackedVector3Array()
var tap_index:=0
var step_at:=-1.
var impact:=PackedVector3Array()
var pools:=[]
var live:=false
var front:=-1
var lock:=false
var jam:=true
var mill:=false
var power:=.0
var intake:=.0
var basin:=preload("res://water/basin.gd").new()
var reeds:=preload("res://water/riparian.gd").new()
var wheel:=preload("res://water/mill.gd").new()
var spills:=[]
var speed:=.0
var average:=.0
var tide_height:=.0
var rotor:=.0
var gauges:=Vector3.ZERO

func setup(g):
	game=g
	k=game.k
	land=game.land
	channels=land.data.water
	field=Image.create_empty(land.span,land.span,false,Image.FORMAT_RGBAF)
	field.fill(Color(.0,.0,.0,.0))
	values=ImageTexture.create_from_image(field)
	land.pigment.set_shader_parameter("supply",values)
	land.ledges.material.set_shader_parameter("supply",values)
	taps.resize(6)
	taps.fill(Vector3(.0,.0,-14.))
	impact=PackedVector3Array([Vector3(-2.,16.937,.0),Vector3(-1.99,22.746,.0),Vector3(64.624,47.513,.0)])
	paint=k.shader("water/channels",{"supply":values,"origin":float(land.lo),"span":float(land.span),
		"splash":taps,"impact":impact,"reflect_bank":not game.compact})
	paint.render_priority=-91
	for i in channels.courses.size():
		var q:Array=channels.courses[i]
		stream[Vector2i(q[0],q[1])]=i
	for z in range(channels.river.spring,channels.river.lip):
		for x in [-3,-2]: land.beds[Vector2i(x,z)]=.0
	await game.rest()
	bake()
	await game.rest()
	for i in 3:
		var spill:=preload("res://water/fall.gd").new()
		add_child(spill)
		spill.setup(k,i,game.compact)
		spills.append(spill)
	await game.rest()
	add_child(wheel)
	wheel.setup(game)
	add_child(reeds)
	reeds.setup(self)
	await game.rest()
	add_child(basin)
	basin.setup(self)

func bake():
	var builders:={}
	for cell in land.beds:
		var x:int=cell.x
		var z:int=cell.y
		var tag:=sector(x,z)
		var h:float=land.beds[cell]
		var bed:=land.bed_level(x,z)
		var dir:=Color(.0,.0,.0,1.)
		var upper:=h-.026
		match tag:
			"spring":
				bed=h+.004
				upper=h+.064
				dir.g=1.
			"run":
				dir.g=1.
				upper=h-.017
			"flume":
				dir.r=1.
				upper=h+.011
			"moat": hazards.append(cell)
			"basin": basins.append(cell)
			"pond": pools.append(cell)
		var cap:=upper-bed
		cells[cell]=Vector2(bed,cap)
		current[cell]=Vector3.ZERO
		field.set_pixel(x-land.lo,z-land.lo,Color(.0,.0,.0,1.))
		var id:=Vector2i(floori(x/16.),floori(z/16.))
		if not builders.has(id):
			var tool:=SurfaceTool.new()
			tool.begin(Mesh.PRIMITIVE_TRIANGLES)
			builders[id]={"st":tool,"index":0}
		var row:Dictionary=builders[id]
		var st:SurfaceTool=row.st
		var divisions:=8 if game.compact else 13
		var dx:=.0
		var dz:=.0
		var raw:=land.at(x,z)
		if raw.size()>5:
			dx=.001*raw[4]
			dz=.001*raw[5]
		var p00:=land.edge_point(x,z,bed)
		var p10:=land.edge_point(x+1,z,bed)
		var p01:=land.edge_point(x,z+1,bed)
		var p11:=land.edge_point(x+1,z+1,bed)
		for j in divisions+1:
			var b:=j/float(divisions)
			for i in divisions+1:
				var a:=i/float(divisions)
				var pos:=p00.lerp(p10,a).lerp(p01.lerp(p11,a),b)
				pos.y+=dx*(a-.5)+dz*(b-.5)
				st.set_normal(Y)
				st.set_color(dir)
				st.set_uv(Vector2(x+a,z+b))
				st.set_uv2(Vector2(.0,cap))
				st.add_vertex(pos)
				var v:int=row.index
				row.index+=1
				if i and j:
					var w:=v-divisions-1
					for n in [w-1,w,v,w-1,v,v-1]: st.add_index(n)
	for b in builders.values():
		var surface:=k.mesh(self,b.st.commit(),O,paint,false)
		surface.name="Water surface"
		surface.extra_cull_margin=.427
		surface.visibility_range_end=75.
		surface.visibility_range_end_margin=6.
	values.update(field)

func sector(x:int,z:int)->String:
	if x>=-3 and x<=-2 and z<=15 and z>=13: return "spring"
	if x>=64 and z>=40 and z<=56 or land.at(x,z)[0]==-3600 and land.kind(x,z)==Land.FRESH: return "basin"
	if x>=57 and z==47: return "flume"
	if land.kind(x,z)==Land.CANAL: return "moat"
	if land.kind(x,z)==Land.RIVER: return "run"
	return "pond"

func target(cell:Vector2i,value:Vector3,loading:bool):
	if not cells.has(cell): return
	if loading:
		current[cell]=value
		field.set_pixel(cell.x-land.lo,cell.y-land.lo,Color(value.x,value.y,value.z,1.))
	elif (current[cell] as Vector3).distance_squared_to(value)>.00000001:
		changes[cell]=[current[cell],value]

func sync(data:Dictionary,loading:bool):
	if not data.has("river"): return
	var state:Dictionary=data.river
	basin.reset(state,loading)
	source=state
	live=state.flowing
	front=int(state.front)
	lock=state.tide
	jam=state.jam
	mill=state.mill
	intake=state.intake
	power=state.current
	if loading:
		for spill in spills: spill.clear()
		step_at=game.hero.walk_distance
		taps.fill(Vector3(.0,.0,-14.))
		paint.set_shader_parameter("splash",taps)
		speed=power
		average=intake
	var levels:Array=state.levels
	var rates:Array=state.stream
	began=game.t
	changes.clear()
	for key in stream:
		var j:int=stream[key]
		var depth:float=levels[j]*.001
		var velocity:float=rates[j]*.001
		var wet:=smoothstep(.0,.043,depth) if depth>.024 else .0
		var sample:=Vector3(depth,velocity,wet)
		target(key,sample,loading)
		if key.x==-3 and key.y<channels.river.lip:
			target(Vector2i(-2,key.y),sample,loading)
	var east:float=levels[-1]*.001
	# Fill the eastern pond outwards from the deep water. Lower water
	# uncovers the shoals first, so the pads stay with their reflections.
	for cell in basins:
		var from_lip:=Vector2(cell-Vector2i(64,47)).length()
		var border:=smoothstep(.0,1.,east*4.6-.182*from_lip)
		target(cell,Vector3(east,.0,border),loading)
	for cell in hazards: target(cell,Vector3(.937,.116,1.),loading)
	var puddles:={}
	for a in state.pools: puddles[Vector2i(a[0],a[1])]=Vector3(a[2],.0,a[3])
	for cell in pools: target(cell,puddles.get(cell,O),loading)
	pending=not changes.is_empty()
	if loading:
		values.update(field)
		tide_height=state.mark
		rotor=.0
		instruments(.0)
		wheel.reset(self)
		reeds.update(self,game.t,true)

func wet(key:Vector2i)->bool:
	var v:Vector3=current.get(key,O)
	return v.x>.017 and v.z>.098

func height(key:Vector2i)->float:
	if not cells.has(key): return land.level(key.x+.5,key.y+.5)
	var span:Vector2=cells[key]
	var value:Vector3=current[key]
	return span.x+span.y*(.068+.932*sqrt(maxf(.0,value.x)))

func ripple(p:Vector3,t:float):
	taps[tap_index]=Vector3(p.x,p.z,t)
	tap_index=(tap_index+1)%taps.size()
	paint.set_shader_parameter("splash",taps)

func contact(at:Vector3,t:float):
	var v:=Vector2i(floori(at.x),floori(at.z))
	if not wet(v): return
	var h:=height(v)
	if absf(at.y-h)>.22: return
	var stride:float=game.hero.walk_distance
	if absf(stride-step_at)<.283: return
	step_at=stride
	var p:=Vector3(at.x,h,at.z)
	ripple(p,t)
	for i in 5:
		var d:=X.rotated(Y,i*2.411+t*1.72)
		game.vfx.spark(p+d*.117,t+i*.023,.295,d*.294+Y*.312,.048,false)
	game.sounds.emit("step-water",-21.,1.316)

func settle(t:float):
	if not pending: return
	var blend:=smoothstep(.0,.72,t-began)
	for key in changes:
		var pair:Array=changes[key]
		var v:Vector3=pair[0].lerp(pair[1],blend)
		current[key]=v
		field.set_pixel(key.x-land.lo,key.y-land.lo,Color(v.x,v.y,v.z,1.))
	values.update(field)
	if blend>=1.: pending=false

# Each float follows the channel that feeds it. The tide has no effect on
# the little flume turbines, even during the first surge through the lock.
func instruments(dt:float):
	var lip:=Vector2i(channels.east.lip,channels.east.z)
	var feed:Vector3=current.get(lip+Vector2i.LEFT,O)
	var pond:Vector3=current.get(lip,O)
	tide_height=lerpf(tide_height,source.mark,1.-exp(-dt*3.4))
	rotor=fposmod(rotor+dt*feed.y*smoothstep(.018,.21,feed.x)*2.938,TAU)
	gauges=Vector3(tide_height,clampf(pond.x,.0,1.),rotor)
	RenderingServer.global_shader_parameter_set("water_marks",gauges)

func update(t:float,dt:float):
	if source.is_empty(): return
	settle(t)
	basin.settle(dt)
	instruments(dt)
	paint.set_shader_parameter("day",game.sun.day)
	paint.set_shader_parameter("sun_dir",game.sun.direction)
	contact(game.hero.position,t)
	speed=lerpf(speed,power,1.-exp(-dt*2.13))
	average=lerpf(average,intake,1.-exp(-dt*2.93))
	for i in 3:
		impact[i]=spills[i].advance(self,t,dt,game.sun.day,game.sun.direction)
	paint.set_shader_parameter("impact",impact)
	wheel.advance(self,t,dt)
	reeds.update(self,t)
