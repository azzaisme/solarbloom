extends Node3D
## The island's planting outside the opening park, laid out by hand. Each
## section has a plan in art/plan that says what every square becomes once it
## is restored, and where each tree and clump stands. Nothing here grows before
## its square is restored, and anything the player builds or lays comes first.
const Bedding=preload("res://plants/bedding.gd")
const Palm=preload("res://plants/palm.gd")
const Hedge=preload("res://plants/hedge.gd")
const Hanging=preload("res://plants/hanging.gd")
const Seed=preload("res://plants/sprout.gd")
const Bloom=preload("res://world/bloom.gd")
const Copse=preload("res://world/copse.gd")
const Lantern=preload("res://world/lantern.gd")
const UP=Vector3.UP
const SIDE=16
## What a letter in a plan stands for. The number is what the ground shader reads.
const SOIL={".":0,"g":1,"m":2,"w":3,"b":4,"p":5,"v":6,"s":7}
const LAWN=1
const MEADOW=2
const WOODLAND=3
const BED=4
const PATH=5
const GRAVEL=6
const SAND=7
const VARIANTS=2
const TREES=["oak","birch","cherry","willow","pine","palm"]
const CLIPPED=["hedge","shrub","grasses"]
var game
var land
var codes:=PackedByteArray()
var rows:=[]
var by_key:={}
var pending:={}
var lots:={}
var orders:={}
var grown:={}
var keeper:=Copse.new()

func code(k:Vector2i)->int:
	var span:int=land.span
	var x:int=k.x-land.lo
	var z:int=k.y-land.lo
	return codes[z*span+x] if x>=0 and z>=0 and x<span and z<span else 0

# Read every plan, then send each different plant to another core to be made.
func draw_up(root,beat:Callable):
	game=root
	land=root.land
	codes.resize(land.span*land.span)
	var folder:="res://art/plan"
	var names:=Array(DirAccess.get_files_at(folder))
	names.sort()
	for file in names:
		if file.get_extension()!="json": continue
		read(JSON.parse_string(FileAccess.get_file_as_string(folder.path_join(file))))
	await beat.call()
	meadow()
	await cliffs(beat)
	light_the_way()
	await beat.call()
	var both:=PackedByteArray()
	both.resize(codes.size()*2)
	for i in codes.size():
		both[i*2]=codes[i]
		both[i*2+1]=street(land.lo+i%land.span,land.lo+i/land.span)
	both=bays(both)
	var chart:=ImageTexture.create_from_image(Image.create_from_data(land.span,land.span,false,Image.FORMAT_RG8,both))
	land.pigment.set_shader_parameter("plan",chart)
	land.set_meta("plan",chart)
	if land.ledges.material: land.ledges.material.set_shader_parameter("plan",chart)
	for row in rows:
		if grown.has(row.design): continue
		grown[row.design]=null
		var job:={}
		var design:Array=row.design
		job.task=Seed.hire(func(): job.made=make(design))
		orders[design]=job

# What the old city's ground was, seen until a square is restored. 3 is a
# road, 4 a car park, 5 pavement, 6 a broken bank and 7 plain tarmac. The roads' lines and curves come from
# sim/streets.json.
const WILD=["park","saltwind","sea",""]
func street(x:int,z:int)->int:
	var kind:=int(land.at(x,z)[1])
	if not kind in [0,1,2,4,5,6,7] or land.region(x,z) in WILD: return 0
	if kind==2: return 5 if land.stairs.cells.has(Vector2i(x,z)) else 3
	if land.region(x,z) in ["oldMarket","clockPlaza"]: return 5
	for i in range(-1,2):
		for j in range(-1,2):
			if land.records.get(Vector2i(x+i,z+j),"")=="building": return 5
			if road(x+i,z+j): return 5
	# People park on level ground. The slopes between are banks of broken tarmac.
	return 7 if level_ground(x,z) else 6

# Bays are only painted where a whole block of them fits: at least six squares
# long, and as deep as the two rows the ground shader draws.
func bays(chart:PackedByteArray)->PackedByteArray:
	for z in range(land.lo,land.hi-4):
		if posmod(z+1,6)!=0: continue
		var from:int=land.lo
		for x in range(land.lo,land.hi+1):
			var open:bool=x<land.hi
			if open:
				for d in 4:
					if chart[((z+d-land.lo)*land.span+x-land.lo)*2+1]!=7: open=false
			if open: continue
			if x-from>=6:
				for i in range(from,x):
					for d in 4: chart[((z+d-land.lo)*land.span+i-land.lo)*2+1]=4
			from=x+1
	return chart

func level_ground(x:int,z:int)->bool:
	var low:=INF
	var high:=-INF
	for i in 4:
		var h:float=land.corner(x,z,i)
		low=minf(low,h)
		high=maxf(high,h)
	return high-low<.02

# Ground no plan speaks for: every open square that is not a road comes back as
# grass, with drifts of flowers and shady woodland floor in it. Never bare paving.
func meadow():
	for z in range(land.lo,land.hi):
		for x in range(land.lo,land.hi):
			var i:int=(z-land.lo)*land.span+x-land.lo
			if codes[i]!=0: continue
			var kind:=int(land.at(x,z)[1])
			var key:=Vector2i(x,z)
			# The strip of shore below the beach belongs to the sea, and is sand too.
			if kind in [0,1,3,4,5,6,7] and land.region(x,z)=="sea" and z>=40 and x>=-36 and x<=20 and not land.rooftops.has(key):
				codes[i]=SAND
				continue
			if not kind in [0,1,4,5,6,7] or Bloom.in_park(key) or land.region(x,z) in ["saltwind","sea",""] or land.rooftops.has(key): continue
			var broad:=sin(x*.21+1.3)*cos(z*.19-.4)+.6*sin((x+z)*.13+2.1)+.35*sin(x*.57-z*.49)
			codes[i]=3 if broad>.62 else 2 if broad<-.78 else 1

func road(x:int,z:int)->bool: return int(land.at(x,z)[1])==2

# Lanterns stand on the grass beside every street and garden walk, a few paces
# apart and never where something else grows.
func light_the_way():
	var set:={}
	for z in range(land.lo+1,land.hi-1):
		for x in range(land.lo+1,land.hi-1):
			var key:=Vector2i(x,z)
			var i:int=(z-land.lo)*land.span+x-land.lo
			if not codes[i] in [LAWN,MEADOW,WOODLAND,SAND] or by_key.has(key) or land.records.has(key) or land.stairs.cells.has(key) or absf(land.level(x+.5,z+.5)-land.level(x+1.5,z+.5))>.3: continue
			var way:=Vector2i.ZERO
			for d in [Vector2i.DOWN,Vector2i.RIGHT,Vector2i.UP,Vector2i.LEFT]:
				if road(x+d.x,z+d.y) or codes[i+d.y*land.span+d.x] in [PATH,GRAVEL]:
					way=d
					break
			if way==Vector2i.ZERO: continue
			var near:=false
			for u in range(-5,6):
				for v in range(-5,6):
					if u*u+v*v<=17 and set.has(key+Vector2i(u,v)): near=true
			if near: continue
			set[key]=true
			add(["lantern","",posmod(x*3+z,2)],x+.5+way.x*.27,z+.5+way.y*.27,atan2(-way.y,way.x),1.05)

func read(plan:Dictionary):
	var at:Array=plan.origin
	for j in plan.ground.size():
		var line:String=plan.ground[j]
		for i in line.length():
			# A dot leaves the square to the neighbouring plan.
			if line[i]==".": continue
			var spot:=Vector2i(int(at[0])+i,int(at[1])+j)
			var c:Array=land.at(spot.x,spot.y)
			# Water keeps its bed and the opening park its own beds.
			if int(c[1])>=8 or Bloom.in_park(spot): continue
			codes[(spot.y-land.lo)*land.span+spot.x-land.lo]=SOIL.get(line[i],0)
	for t in plan.get("trees",[]):
		var spin:float=t.get("turn",fposmod(t.x*2.31+t.z*1.17,TAU))
		add(["tree",t.kind,int(absf(t.x*3.+t.z*5.))%VARIANTS],t.x,t.z,spin,t.get("size",1.))
	for c in plan.get("clumps",[]):
		var spin:float=c.get("turn",fposmod(c.x*4.71+c.z*2.93,TAU))
		add([c.kind,c.get("color",""),int(absf(c.x*7.+c.z*3.))%VARIANTS],c.x,c.z,spin,c.get("size",1.))

func add(design:Array,x:float,z:float,spin:float,size:float):
	var key:=Vector2i(floori(x),floori(z))
	var c:Array=land.at(key.x,key.y)
	if int(c[1])>=8 or int(c[3])&1 or Bloom.in_park(key) or land.stairs.cells.has(key): return
	var place:=Transform3D(Basis(UP,spin).scaled(Vector3.ONE*size),Vector3(x,land.level(x,z)-.008,z))
	var row:={"key":key,"design":design,"transform":place,"awake":false,"clear":false,"since":-90.,"slot":-1,"shade_slot":-1,"far_slot":-1}
	rows.append(row)
	if not by_key.has(key): by_key[key]=[]
	by_key[key].append(row)

# Every tall face greens over: curtains fall from the lip once the ground above
# is restored, and climbers go up from the foot once the ground below is.
func cliffs(beat:Callable):
	for z in range(land.lo+1,land.hi-1):
		if z%16==0: await beat.call()
		for x in range(land.lo+1,land.hi-1):
			var key:=Vector2i(x,z)
			var high:Array=land.at(x,z)
			if int(high[1])>=7 or int(high[3])&2 or Bloom.in_park(key) or land.rooftops.has(key): continue
			# Nothing hangs from the edge of a beach.
			if codes[(z-land.lo)*land.span+x-land.lo]==SAND: continue
			for j in 4:
				var d:Vector2i=land.CARDINAL[j]
				var other:=key+d
				var low:Array=land.at(other.x,other.y)
				if int(low[1]) in [9,10,11] or Bloom.in_park(other) or land.rooftops.has(other): continue
				var a:Vector2i=key+land.TURN[j]
				var b:Vector2i=key+land.TURN[(j+1)%4]
				var top:float=(land.corner(x,z,j)+land.corner(x,z,(j+1)%4))*.5
				var foot:float=(land.corner(other.x,other.y,land.TURN.find(a-other))+land.corner(other.x,other.y,land.TURN.find(b-other)))*.5
				var drop:=top-foot
				if drop<.8: continue
				# Bare rock shows between the drifts.
				var drift:=sin(x*.61+z*.43)+.7*sin(x*.23-z*.71+1.3)
				var luck:=fposmod(sin(x*12.99+z*78.23+j*3.1)*437.5,1.)
				var out:=Vector3(d.x,0.,d.y)
				var middle:=Vector3((a.x+b.x)*.5,0.,(a.y+b.y)*.5)
				var spin:=atan2(out.x,out.z)
				var kind:=int(luck*97.)%VARIANTS
				if drift>-.75 and luck<.86:
					var long:=clampf(drop*.75,.9,2.3)
					hang_up(key,"blossom" if luck<.2 else "curtain",kind,Transform3D(Basis(UP,spin)*Basis.from_scale(Vector3(1.12,long,1.25)),middle+out*.2+UP*(top-.02)))
				if int(low[1])!=12 and not int(low[3])&1 and drift<.9 and luck>.3:
					hang_up(other,"climber",kind,Transform3D(Basis(UP,spin)*Basis.from_scale(Vector3(1.5,clampf(drop*(.55+.4*luck),.7,4.),1.2)),middle+out*.42+UP*(foot-.04)))

func hang_up(key:Vector2i,kind:String,variant:int,place:Transform3D):
	var row:={"key":key,"design":["hanging",kind,variant],"transform":place,"awake":false,"clear":false,"since":-90.,"slot":-1,"shade_slot":-1,"far_slot":-1}
	rows.append(row)
	if not by_key.has(key): by_key[key]=[]
	by_key[key].append(row)

# Runs on a worker thread. It must not touch the scene.
static func make(design:Array)->Array:
	var seed_value:=str(design).hash()
	if design[0]=="tree" and design[1]=="palm":
		var palm:=Palm.new(seed_value)
		palm.levels=true
		palm.raise()
		return [palm.sheet(),palm.finish,Palm.crown(),PackedVector3Array()]
	if design[0]=="tree":
		var tree:Array=Bloom.raise(seed_value,1.7,design[1],"standard")
		return [tree[0],tree[1],crown(tree[2][4],design[1]),tree[2][4]]
	var g
	if design[0]=="lantern": return [Lantern.new().grow(),1.,null,PackedVector3Array()]
	if design[0]=="hanging":
		g=Hanging.new(seed_value)
		g.levels=true
		g.hang(design[1])
	elif design[0] in CLIPPED:
		g=Hedge.new(seed_value)
		g.levels=true
		g.clip(design[0])
	else:
		g=Bedding.new(seed_value)
		g.levels=true
		g.set_out(design[0],Vector3.ZERO,.1,1.,Color(design[1]) if design[1]!="" else Color.WHITE)
	return [g.sheet(),g.finish,null,PackedVector3Array()]

# Low masses of leaf along the roofs and terraces of the tall buildings, some
# of them hanging over the edge.
static func mounds(places:Array,tone:Color)->ArrayMesh:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n:=0
	for place in places:
		var at:Vector3=place[0]
		var r:float=place[1]
		var hang:float=.0 if place[2].y>.5 else (.3+.7*absf(sin(at.x*7.+at.z*11.+at.y*3.)))*.8
		var dye:=Color("cf7f9b") if place.size()>3 and place[3] else tone
		for j in 4:
			for i in 6:
				var lift:=(j/3.-.5)*PI
				var a:=i*TAU/6.+j*.4
				var d:=Vector3(cos(a)*cos(lift),sin(lift),sin(a)*cos(lift))
				var bump:float=1.+.2*sin(i*2.7+j*4.1+at.x*9.+at.z*5.)
				var p:Vector3=at+d*r*bump
				if d.y<.0: p.y+=d.y*r*hang*3.
				st.set_normal((d+UP*.35).normalized())
				st.set_color(dye.lightened(.12*maxf(.0,d.y)).darkened(.3*maxf(.0,-d.y)+.1*sin(at.x*5.+at.z)*sin(i*2.)))
				st.add_vertex(p)
		for j in 3:
			for i in 6:
				var a:=n+j*6+i
				var b:=n+j*6+(i+1)%6
				for v in [a,a+6,b,b,a+6,b+6]: st.add_index(v)
		n+=24
	return st.commit()

# A crown for the far side of the island: soft masses of leaf where the real
# boughs are, a few hundred triangles in all.
static func crown(tips:PackedVector3Array,species:String)->ArrayMesh:
	var tone:Color=Color({"cherry":"c48f96","willow":"86a845","pine":"3a6238","birch":"93a83a"}.get(species,"6f8f2c"))
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var masses:=[]
	for tip in tips:
		var home:=false
		for m in masses:
			if m[0].distance_to(tip)<.42:
				m[0]=m[0].lerp(tip,1./(m[1]+1.))
				m[1]+=1.
				home=true
				break
		if not home: masses.append([tip,1.])
	var top:=.0
	for m in masses: top=maxf(top,m[0].y)
	var n:=0
	for m in masses:
		var r:float=clampf(.24+.03*m[1],.27,.44)
		for j in 5:
			for i in 7:
				var lift:=(j/4.-.5)*PI
				var a:=(i%7)*TAU/7.+j*.4
				var d:=Vector3(cos(a)*cos(lift),sin(lift),sin(a)*cos(lift))
				var bump:float=1.+.2*sin(i*2.7+j*4.1+m[0].x*9.)
				st.set_normal((d+UP*.35).normalized())
				st.set_color(tone.darkened(clampf(.34-.3*(m[0].y+d.y*r)/maxf(.1,top),.0,.4)).lightened(.08*maxf(.0,d.y)))
				st.add_vertex(m[0]+d*r*bump*Vector3(1.,.72,1.))
		for j in 4:
			for i in 7:
				var a:=n+j*7+i
				var b:=n+j*7+(i+1)%7
				for v in [a,a+7,b,b,a+7,b+7]: st.add_index(v)
		n+=35
	var post:=n
	for j in 2:
		for i in 5:
			var d:=Vector3(cos(i*TAU/5.),0.,sin(i*TAU/5.))
			st.set_normal(d)
			st.set_color(Color("5d4130"))
			st.add_vertex(d*(.11 if j==0 else .05)+UP*(top*.7*j))
	for i in 5:
		var a:=post+i
		var b:=post+(i+1)%5
		for v in [a,a+5,b,b,a+5,b+5]: st.add_index(v)
	return st.commit()

func setup():
	for design in orders:
		WorkerThreadPool.wait_for_task_completion(orders[design].task)
		grown[design]=orders[design].made
	orders.clear()
	for row in rows:
		var tag:=[row.design,Vector2i(floori(row.key.x/float(SIDE)),floori(row.key.y/float(SIDE)))]
		if not lots.has(tag): lots[tag]={"members":[],"design":row.design}
		lots[tag].members.append(row)
		# Only the name: a row that held its batch would keep both alive for ever.
		row.lot=tag
	var paints:={}
	for lot in lots.values():
		var made:Array=grown[lot.design]
		var tree:bool=lot.design[0]=="tree"
		if lot.design[0]=="lantern":
			if not paints.has(lot.design): paints[lot.design]=game.k.shader("world/street",{"copse":true})
			for row in lot.members:
				row.node=Node3D.new()
				row.node.position=row.transform.origin
				row.node.visible=false
				add_child(row.node)
				game.towns.pools.mount(row,.8,"ffb45c",5.6,2.1)
		if not paints.has(lot.design):
			var m:=Seed.growth(.0,maxf(.8,made[1]/(8. if tree else 3.4)))
			m.set_shader_parameter("copse",true)
			if tree: m.set_shader_parameter("tree_duration",made[1])
			paints[lot.design]=m
		var room:=AABB(lot.members[0].transform.origin,Vector3.ZERO)
		for row in lot.members: room=room.expand(row.transform.origin)
		room=room.grow(4.4 if tree else 1.2)
		var paint:ShaderMaterial=paints[lot.design]
		var near:=batch(made[0],lot,room,paint,"slot")
		near.node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		near.node.visibility_range_end=78. if tree else 64. if lot.design[0]=="lantern" else 30.
		near.node.visibility_range_end_margin=2.
		lot.parts=[near]
		if made[0].has_meta("shade"):
			var under:=batch(made[0].get_meta("shade"),lot,room,paint,"shade_slot")
			under.node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
			under.node.visibility_range_end=60. if tree else 14.
			lot.parts.append(under)
		if made[2]:
			var far:=batch(made[2],lot,room,distant(),"far_slot")
			far.node.visibility_range_begin=78.
			far.node.visibility_range_begin_margin=2.
			far.node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			lot.parts.append(far)

## Paints for plants that stand on buildings (world/houses.gd).
var guests:=[]
var haze:ShaderMaterial
func distant()->ShaderMaterial:
	if not haze: haze=game.k.shader("plants/crown",{})
	return haze

func batch(mesh:Mesh,lot:Dictionary,room:AABB,paint:Material,attr:String)->Dictionary:
	var many:=MultiMesh.new()
	many.transform_format=MultiMesh.TRANSFORM_3D
	many.use_custom_data=true
	many.mesh=mesh
	many.instance_count=lot.members.size()
	many.visible_instance_count=0
	many.custom_aabb=room
	var node:=MultiMeshInstance3D.new()
	node.multimesh=many
	node.material_override=paint
	node.set_layer_mask_value(4,true)
	add_child(node)
	return {"mesh":many,"visible":[],"attr":attr,"node":node}

# A garden plot takes the place of whatever was planted there.
var taken:={}
func plots(data:Dictionary):
	var next:={}
	for plot in data.plots:
		for i in int(plot.size):
			for j in int(plot.size): next[Vector2i(plot.x+i,plot.z+j)]=true
	if next==taken: return
	for key in taken: changed(key)
	for key in next: changed(key)
	taken=next

# A wind turbine needs open sky: the big trees laid out round it make room, and
# come back if it is taken away.
var windy:={}
func sails(machines:Array):
	var next:={}
	for m in machines:
		if m.type!="windTurbine" or m.roofId!="g": continue
		for i in range(-3,4):
			for j in range(-3,4):
				if i*i+j*j<=10: next[Vector2i(m.x+i,m.z+j)]=true
	if next==windy: return
	for key in windy: changed(key)
	for key in next: changed(key)
	windy=next

func changed(key:Vector2i):
	if by_key.has(key): pending[key]=true

func sync(loading:bool):
	if not loading and pending.is_empty(): return
	for key in (by_key.keys() if loading else pending.keys()):
		var cell:Dictionary=game.live.beds.get(key,{})
		var clear:bool=not (taken.has(key) or cell.get("occupied",false) or cell.get("path","")!="")
		var awake:bool=cell.get("ground","")=="restored"
		for row in by_key[key]:
			var show:bool=clear and awake and not (row.design[0]=="tree" and (cell.get("tree",0)>0 or windy.has(key)))
			if loading or awake!=row.awake: row.since=game.t-(60. if loading else .0)
			row.awake=awake
			var epoch:=floorf(row.since/16.)
			var life:=.21 if cell.get("wilt",false) else .64 if cell.get("thirsty",false) else 1.
			row.state=Color(epoch,row.since-epoch*16.,life,.0)
			if row.has("node"): row.node.visible=show
			for part in lots[row.lot].parts: keeper.apply(part,row,show)
	pending.clear()

func dress(tint:Vector3,wind:float):
	for lot in lots.values():
		var m:ShaderMaterial=lot.parts[0].node.material_override
		m.set_shader_parameter("season_tint",tint)
		m.set_shader_parameter("breeze",wind)
	for m in guests:
		m.set_shader_parameter("season_tint",tint)
		m.set_shader_parameter("breeze",wind)
