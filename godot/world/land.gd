extends Node3D

## Cell centres and movement retain Old City coordinates. Only the outer edges of
## rock and sand are rounded, so the sill of a ramp still meets its neighbour.
const Kit = preload("res://garden/kit.gd")
const Garden = preload("res://garden/terrain.gd")
const UP = Vector3.UP
const SEA = -3.84
const DECK = -3.6
const SAND = 3
const JETTY = 8
const FRESH = 9
const RIVER = 10
const CANAL = 11
const OCEAN = 12
const NONE = [-4300, OCEAN, -1, 1]
const CARDINAL = [Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT]
const TURN = [Vector2i.ZERO, Vector2i.RIGHT, Vector2i.ONE, Vector2i.DOWN]
var k: Kit
var data: Dictionary
var cells: Array
var lo: int
var hi: int
var span: int
var ledges:=preload("res://world/ledges.gd").new()
var stairs:=preload("res://world/stairs.gd").new()
var pigment: ShaderMaterial
var soil_map: Image
var soil: ImageTexture
var dirty := false
var heights := PackedFloat32Array()
var offsets := PackedVector2Array()
# Squares on a slope: the height of each corner, clockwise from the north-west.
var hills: Dictionary = {}
var records: Dictionary = {}
var beds: Dictionary = {}
var trenches: Dictionary = {}
var banks: Dictionary = {}
var seen: Dictionary = {}
var rooftops: Dictionary = {}
var bodies: Dictionary = {}
var sky_high := false

func load_plan(kit: Kit):
	k = kit
	data = JSON.parse_string(FileAccess.get_file_as_string("res://sim/atlas.json"))
	lo = data.lo
	hi = data.hi
	span = hi - lo
	cells = data.cells
	for row in data.get("hills",[]):
		var i:=int(row[0])
		hills[Vector2i(lo+i%span,lo+i/span)]=PackedFloat32Array([row[1]*.001,row[2]*.001,row[3]*.001,row[4]*.001])
	stairs.start(self)
	soil_map = Image.create_empty(span,span,false,Image.FORMAT_RGBAF)
	soil_map.fill(Color(1e6,0.,0.,0.))
	soil = ImageTexture.create_from_image(soil_map)
	pigment = k.shader("world/land",{
		"origin":float(lo), "span":float(span), "roots":soil,
		"earth":preload("res://art/park/soil.jpg"),"stone":preload("res://art/park/finish.png"),
		"brick":preload("res://art/park/footpath.jpg"), "turf":preload("res://art/meadow-grass.png"),
		"silt":preload("res://art/park/silt.jpg")})
	if FileAccess.file_exists("res://sim/streets.json"):
		var picture:=Image.new()
		picture.load_png_from_buffer(Marshalls.base64_to_raw(JSON.parse_string(FileAccess.get_file_as_string("res://sim/streets.json")).png))
		pigment.set_shader_parameter("streets",ImageTexture.create_from_image(picture))
	for a in data.props:
		records[Vector2i(int(a[0]),int(a[1]))]=a[2]
	for place in data.journeys.places:
		if place.ground=="sand": continue
		for x in range(place.x,place.x+place.w):
			for z in range(place.z,place.z+place.d):
				rooftops[Vector2i(x,z)]=place.id
	# Sink a channel below the actual walking plane. Opening a bridge only
	# moves the deck, so a returning player lands at exactly the road height.
	for district in data.regions:
		for perch in district.perches:
			for i in 2: trenches[Vector2i(perch.x+1,perch.z+i)]=2.276
		if district.gate.kind not in ["bridge","lockBridge","water"]: continue
		for cell in district.gate.cells:
			trenches[Vector2i(cell[0],cell[1])]=.856 if district.gate.kind=="bridge" else .37
	prepare_heights()

func at(x:int,z:int)->Array:
	if x<lo or z<lo or x>=hi or z>=hi: return NONE
	return cells[(z-lo)*span+x-lo]

func kind(x:float,z:float)->int:
	return int(at(floori(x),floori(z))[1])

func region(x:float,z:float)->String:
	var i:int=at(floori(x),floori(z))[2]
	return data.areas[i] if i>=0 else ""

func prepare_heights():
	heights.resize(span*span)
	offsets.resize(span*span)
	for i in cells.size():
		var c:Array=cells[i]
		var h:float=c[0]*.001
		var kind_id:int=c[1]
		var x:=lo+i%span
		var z:=lo+i/span
		if kind_id==OCEAN or kind_id==JETTY or (kind_id==CANAL and h<-3.5):
			h=SEA-.58+.082*sin(x*1.52+.973*z)
		elif kind_id==FRESH or kind_id==RIVER or kind_id==CANAL and trenches.has(Vector2i(x,z)):
			if x<0 or z<0 or x>=16 or z>=16: beds[Vector2i(x,z)]=h
			if kind_id!=CANAL:
				h-=.164
				if h>SEA+.615 and kind_id==FRESH: trenches[Vector2i(x,z)]=.172
		heights[i]=h
	# Keep the wet contour on solid ground even at a terraced pond.
	for pt in beds:
		for offset in TURN: banks[pt+offset]=true
	# Shared corner positions. A cap and all meeting walls always use the same
	# point, even where four unrelated districts have different heights.
	for i in cells.size():
		var x:=lo+i%span
		var z:=lo+i/span
		if x>=0 and x<=16 and z>=0 and z<=16: continue
		if banks.has(Vector2i(x,z)):
			offsets[i]=meander(x,z)
			continue
		if rooftops.has(Vector2i(x,z)) or rooftops.has(Vector2i(x-1,z)) or rooftops.has(Vector2i(x,z-1)) or rooftops.has(Vector2i(x-1,z-1)): continue
	smooth_edges()

# The coast and the cliffs run in curves. Every corner on an edge is drawn
# towards its neighbours along that edge, a few times over, never far enough
# to leave a walkable square without its ground.
func smooth_edges():
	var links:={}
	for z in range(lo+1,hi):
		for x in range(lo+1,hi):
			# The edge between two squares, from this corner east and from it south.
			for j in 2:
				var a:=Vector2i(x,z)+(Vector2i.UP if j==0 else Vector2i.LEFT)
				var b:=Vector2i(x,z)
				var wet:=(int(at(a.x,a.y)[1])==OCEAN)!=(int(at(b.x,b.y)[1])==OCEAN)
				var gap:=absf(corner(a.x,a.y,3 if j==0 else 1)-corner(b.x,b.y,0))
				var gap2:=absf(corner(a.x,a.y,2)-corner(b.x,b.y,1 if j==0 else 3))
				if not wet and maxf(gap,gap2)<.5: continue
				var end:=Vector2i(x,z)+(Vector2i.RIGHT if j==0 else Vector2i.DOWN)
				for pair in [[Vector2i(x,z),end],[end,Vector2i(x,z)]]:
					if not links.has(pair[0]): links[pair[0]]=[]
					links[pair[0]].append(pair[1])
	var fixed:={}
	for node in links:
		if links[node].size()!=2 or banks.has(node) or node.x>=0 and node.x<=16 and node.y>=0 and node.y<=16: fixed[node]=true
		for d in TURN:
			var key:Vector2i=node-d
			var id:=int(at(key.x,key.y)[1])
			if id in [JETTY,CANAL,RIVER,FRESH] or rooftops.has(key) or at(key.x,key.y).size()>4 or trenches.has(key) or records.get(key,"")=="building" or int(at(key.x,key.y)[3])&2: fixed[node]=true
	for district in data.regions:
		for cell in district.gate.cells:
			for i in range(-1,3):
				for j in range(-1,3): fixed[Vector2i(int(cell[0])+i,int(cell[1])+j)]=true
	for turn in 7:
		var next:={}
		for node in links:
			if fixed.has(node): continue
			var i:int=(node.y-lo)*span+node.x-lo
			var sum:=Vector2.ZERO
			for other in links[node]:
				sum+=Vector2(other)
				if other.x<hi and other.y<hi: sum+=offsets[(other.y-lo)*span+other.x-lo]
			next[i]=((Vector2(node)+offsets[i]).lerp(sum*.5,.6)-Vector2(node)).limit_length(.62)
		for i in next: offsets[i]=next[i]

# Round each bend using the four cells that meet there. Move the common
# corner into the odd cell, leaving room for a controller at every centre.
# Keep spillways and transport infrastructure pinned to their sockets.
func meander(x:int,z:int)->Vector2:
	var head:=at(x,z)
	var count:=0
	var sum:=Vector2.ZERO
	if z in [16,22,36,38] and x>=-4 and x<=-1: return Vector2.ZERO
	if x==64 and z in [47,48]: return Vector2.ZERO
	for d in TURN:
		var key:Vector2i=Vector2i(x,z)-d
		var raw:=at(key.x,key.y)
		if raw.size()>4 or raw[1] in [CANAL,JETTY,OCEAN] or absf(head[0]-raw[0])>.01: return Vector2.ZERO
		if beds.has(key):
			sum+=Vector2(.5,.5)-Vector2(d)
			count+=1
	var wave:=sin(.568*x+z*.923)+.341*sin(2.55*z+2.12*x)
	if count==1: return sum*(.627+.074*wave)
	if count==3: return -sum*(.598+.066*wave)
	return sum*wave*.101

func base(x:int,z:int)->float:
	if x<lo or z<lo or x>=hi or z>=hi: return SEA-.62
	return heights[(z-lo)*span+x-lo]

# The height of one corner of a square, clockwise from the north-west.
func corner(x:int,z:int,i:int)->float:
	var h:=base(x,z)
	var key:=Vector2i(x,z)
	if hills.has(key): return hills[key][i]
	var c:=at(x,z)
	if c.size()>4: h+=.001*((TURN[i].x-.5)*c[4]+(TURN[i].y-.5)*c[5])
	return h

func slope_of(x:int,z:int)->Vector2:
	var key:=Vector2i(x,z)
	if hills.has(key):
		var q:PackedFloat32Array=hills[key]
		return Vector2(q[1]+q[2]-q[0]-q[3],q[2]+q[3]-q[0]-q[1])*.5
	var c:=at(x,z)
	return Vector2(c[4],c[5])*.001 if c.size()>4 else Vector2.ZERO

func tilt(x:int,z:int)->Vector3:
	var s:=slope_of(x,z)
	return Vector3(-s.x,1.,-s.y).normalized()

# Turns something low so that it lies along the slope it stands on.
func lean(x:int,z:int)->Basis:
	return Basis(Quaternion(UP,tilt(x,z)))

# Loose heaps settle a little way with the hill, never as far as it falls.
func settle(x:int,z:int)->Basis:
	var up:=UP.slerp(tilt(x,z),.45)
	return Basis(Quaternion(UP,up.normalized()))

# Whatever people put up on a hillside stands straight, on a small stone
# footing let into the bank. Returns how far to lift it so the uphill side
# does not bury it.
func footing(parent:Node3D,x:int,z:int,half:float)->float:
	var fall:=slope_of(x,z).length()
	if fall<.09: return 0.
	var lift:=half*fall*.62
	var tall:=lift+half*fall*1.3+.14
	var top:=midpoint(x,z)+UP*lift
	k.box(parent,top-UP*(tall*.5+.02),Vector3(half*2.,tall,half*2.),"a08b72")
	k.box(parent,top-UP*.01,Vector3(half*2.+.07,.05,half*2.+.07),"b8a488")
	return lift

# A low stone base, so whatever stands on a hillside stands level.
func plinth(parent:Node3D,x:int,z:int,w:int,d:int,top:float):
	var low:=INF
	var high:=-INF
	for i in w:
		for j in d:
			for c in 4:
				var h:=corner(x+i,z+j,c)
				low=minf(low,h)
				high=maxf(high,h)
	if high-low<.07: return
	var middle:=Vector3(x+w*.5-parent.position.x,0.,z+d*.5-parent.position.z)
	var tall:=top-low+.09
	k.box(parent,middle+UP*(top-parent.position.y-tall*.5-.02),Vector3(w-.14,tall,d-.14),"b9a184")
	k.box(parent,middle+UP*(top-parent.position.y-.006),Vector3(w-.07,.055,d-.07),"d8c6a6")

# Shade a hillside as one surface: each corner takes the slopes of the squares that share it.
func corner_tilt(x:int,z:int,i:int)->Vector3:
	var h:=corner(x,z,i)
	var node:Vector2i=Vector2i(x,z)+TURN[i]
	var sum:=Vector2.ZERO
	var count:=0
	for j in 4:
		var key:Vector2i=node-TURN[j]
		if absf(corner(key.x,key.y,j)-h)>.06: continue
		sum+=slope_of(key.x,key.y)
		count+=1
	sum/=maxf(1.,count)
	return Vector3(-sum.x,1.,-sum.y).normalized()

func bed_level(x:int,z:int)->float:
	return base(x,z)-trenches.get(Vector2i(x,z),.0)

func edge_point(x:int,z:int,h:float)->Vector3:
	var delta:=Vector2.ZERO
	if x>=lo and z>=lo and x<hi and z<hi: delta=offsets[(z-lo)*span+x-lo]
	return Vector3(x+delta.x,h,z+delta.y)

func level(x:float,z:float)->float:
	if x>=0 and x<16 and z>=0 and z<16: return Garden.level(x,z)
	var col:=floori(x)
	var row:=floori(z)
	var c:=at(col,row)
	if int(c[1])==JETTY: return DECK
	if stairs.cells.has(Vector2i(col,row)):
		var step:=stairs.level(x,z)
		if step<INF: return step
	var h:=base(col,row)
	var key:=Vector2i(col,row)
	if hills.has(key):
		var q:PackedFloat32Array=hills[key]
		var u:=x-col
		var v:=z-row
		return q[0]+(q[1]-q[0])*u+(q[2]-q[1])*v if u>v else q[0]+(q[2]-q[3])*u+(q[3]-q[0])*v
	if c.size()>4: h+=.001*((x-col-.5)*c[4]+(z-row-.5)*c[5])
	return h

func foot(x:float,z:float)->float:
	# Bloombot wades in the shallows with its boots below the surface.
	return maxf(SEA-.127,level(x,z))

func midpoint(x:int,z:int)->Vector3:
	return Vector3(x+.5,level(x+.5,z+.5),z+.5)

func build(beat:Callable):
	ledges.start(self)
	for z in range(lo,hi,16):
		for x in range(lo,hi,16):
			section(x,z)
			await beat.call()
	ledges.finish()
	stairs.build(k)
	dirty=true
	sync()

# A fixed prop occupies a cell but does not own a square of turf. Continue
# the paving, soil or sand of the adjoining street under its foot.
func backing(x:int,z:int,h:float)->int:
	var thing:String=records.get(Vector2i(x,z),"")
	if thing=="stall":return 0
	if thing not in ["pillar","drain","bollard","stump","post","barrel"] and not thing.begins_with("pile:"):return 6
	var votes:={}
	for i in range(-1,2):
		for j in range(-1,2):
			if i==0 and j==0:continue
			var a:=at(x+i,z+j)
			var surface:=int(a[1])
			if surface>5 or absf(base(x+i,z+j)-h)>.6:continue
			votes[surface]=votes.get(surface,0)+(2 if i==0 or j==0 else 1)
	var chosen:=6 if thing=="stump" else 0
	for candidate in votes:
		if votes[candidate]>votes.get(chosen,0):chosen=candidate
	return chosen

func section(cx:int,cz:int):
	ledges.reset()
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count:=0
	for z in range(cz,cz+16):
		for x in range(cx,cx+16):
			var c:=at(x,z)
			var id:int=c[1]
			if id==OCEAN and not near_coast(x,z): continue
			var h:=bed_level(x,z)
			var dx:float=c[4]*.001 if c.size()>4 else 0.
			var dz:float=c[5]*.001 if c.size()>4 else 0.
			var center:=Vector2(x+.5,z+.5)
			var normal:=Vector3(-dx,1.,-dz).normalized()
			var hill:=hills.has(Vector2i(x,z))
			var corners:=[edge_point(x,z,h-.5*(dx+dz)),edge_point(x+1,z,h+.5*(dx-dz)),
				edge_point(x+1,z+1,h+.5*(dx+dz)), edge_point(x,z+1,h+.5*(dz-dx))]
			if hill:
				for i in 4: corners[i].y=hills[Vector2i(x,z)][i]
			elif salt(x,z):
				for i in 4: corners[i].y=seabed(Vector2i(x,z)+TURN[i])
			var park:=x>=0 and x<16 and z>=0 and z<16
			var on_sand:=z>=16 and z<49 and x>=-16 and x<16
			var under:float=SAND if on_sand and (id==6 or id==5) else id
			if id==6 and not on_sand:under=backing(x,z,h)
			if not park:
				st.set_uv2(center)
				st.set_uv(Vector2(under,-1.))
				var bends:=[normal,normal,normal,normal]
				if c.size()<5 and id<OCEAN:
					for i in 4: bends[i]=corner_tilt(x,z,i)
				for i in [0,1,2,0,2,3]:
					st.set_normal(bends[i])
					st.add_vertex(corners[i])
				count+=6
			# The opening park already owns its paths and the ramp's retaining cheeks.
			if park and x>0 and x<15 and z>0 and z<15: continue
			for j in 4:
				var v:Vector2i=CARDINAL[j]
				var nx:=x+v.x
				var nz:=z+v.y
				if park and nx>=0 and nx<16 and nz>=0 and nz<16: continue
				var below:=at(nx,nz)
				var span_y:=bed_level(nx,nz)
				var ex:float=below[4]*.001 if below.size()>4 else 0.
				var ez:float=below[5]*.001 if below.size()>4 else 0.
				var p0:Vector3=corners[j]
				var p1:Vector3=corners[(j+1)%4]
				var toe0:float=span_y+ex*(x+TURN[j].x-nx-.5)+ez*(z+TURN[j].y-nz-.5)
				var toe1:float=span_y+ex*(x+TURN[(j+1)%4].x-nx-.5)+ez*(z+TURN[(j+1)%4].y-nz-.5)
				var low:=Vector2i(nx,nz)
				if hills.has(low):
					toe0=hills[low][TURN.find(Vector2i(x,z)+TURN[j]-low)]
					toe1=hills[low][TURN.find(Vector2i(x,z)+TURN[(j+1)%4]-low)]
				elif salt(nx,nz):
					toe0=seabed(Vector2i(x,z)+TURN[j])
					toe1=seabed(Vector2i(x,z)+TURN[(j+1)%4])
				if p0.y<toe0+.004 and p1.y<toe1+.004: continue
				if maxf(p0.y,p1.y)<SEA-.151: continue
				st.set_uv2(center)
				var beach:=maxf(p0.y,p1.y)<SEA+.49
				ledges.form(Vector2i(x,z),j,p0,p1,toe0,toe1)
				count+=wall(st,p0,p1,toe0,toe1,Vector3(v.x,0,v.y),beach)
	ledges.close()
	if count==0: return
	var mesh:=k.mesh(self,st.commit(),Vector3.ZERO,pigment)
	mesh.name="Bank %d %d"%[cx,cz]
	mesh.set_layer_mask_value(4,true)

# The bed of the sea starts at the waterline and slopes away as one surface, so
# the shallows fade from sand to blue. Beyond SHELF squares it is out of sight.
const SHELF:=6
var shoals:={}
func sound():
	var edge:Array[Vector2i]=[]
	for z in range(lo,hi):
		for x in range(lo,hi):
			if salt(x,z): continue
			for turn in TURN:
				var node:Vector2i=Vector2i(x,z)+turn
				if not shoals.has(node):
					shoals[node]=0
					edge.append(node)
	for step in range(1,SHELF+1):
		var next:Array[Vector2i]=[]
		for node in edge:
			for d in CARDINAL:
				var other:Vector2i=node+d
				if shoals.has(other): continue
				shoals[other]=step
				next.append(other)
		edge=next

# Open sea, and the harbour that opens on to it.
func salt(x:int,z:int)->bool:
	var c:Array=at(x,z)
	var id:=int(c[1])
	return id==OCEAN or id==JETTY or id==CANAL and c[0]<-3500

func seabed(node:Vector2i)->float:
	if shoals.is_empty(): sound()
	var far:float=shoals.get(node,SHELF+1)
	var wander:=sin(node.x*.83+node.y*.37)*cos(node.y*.71-node.x*.29)
	return SEA+.035-far*(.2+.045*far)*(1.+.22*wander)

func near_coast(x:int,z:int)->bool:
	if shoals.is_empty(): sound()
	for turn in TURN:
		if shoals.has(Vector2i(x,z)+turn): return true
	return false

func wall(st:SurfaceTool,a:Vector3,b:Vector3,toe0:float,toe1:float,v:Vector3,beach:bool)->int:
	var depth:=maxf(a.y-toe0,b.y-toe1)
	var p:=Vector3(a.x,minf(toe0,a.y)-.006,a.z)
	var q:=Vector3(b.x,minf(toe1,b.y)-.006,b.z)
	var cuts:=4 if beach else clampi(ceili(depth*1.36),2,12)
	var dir:=(b-a).cross(UP).normalized()
	if dir.dot(v)<0.: dir=-dir
	var n0:=(dir+v+Vector3(-.24*(a.z-roundf(a.z)),0,.24*(a.x-roundf(a.x)))).normalized()
	var n1:=(dir+v+Vector3(-.24*(b.z-roundf(b.z)),0,.24*(b.x-roundf(b.x)))).normalized()
	for s in cuts:
		for j in [0,2,1,1,2,3]:
			var t:=(s+float(j>=2))/cuts
			var left:bool=j%2==0
			var top:=a if left else b
			var foot_point:=p if left else q
			var pos:=top.lerp(foot_point,t)
			# Keep all shared corners welded even at a junction where
			# two neighbouring walls end on different terraces. The
			# sloping outer skin supplies the variation in silhouette.
			var n:=n0 if left else n1
			var crown:=.46 if s==0 and t==0. else -.05
			if beach: crown=1.64
			st.set_normal((n+UP*crown).normalized())
			st.set_uv(Vector2(14. if beach else 13.,t))
			st.add_vertex(pos)
	return cuts*6

func update_tile(x:int,z:int,clock:float,life:float,path:float=0.,wet:float=0.):
	if x<lo or x>=hi or z<lo or z>=hi: return
	var pixel:=soil_map.get_pixel(x-lo,z-lo)
	var born:=pixel.r
	stairs.freshen(Vector2i(x,z),pixel.g,life)
	if life>0. and pixel.g<=0.: born=clock
	if life<=0.: born=1e6
	soil_map.set_pixel(x-lo,z-lo,Color(born,life,path,wet))
	dirty=true

func sync():
	if dirty:
		soil.update(soil_map)
		dirty=false
