extends RefCounted
## A rolled sandstone lip over a continuous face. Every section uses ground
## coordinates for erosion and shares tangents with the two adjacent banks.
## The collision plane and the corners used by the tile picker stay put.
const Y=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const O=Vector3.ZERO
var land
var material:ShaderMaterial
var st:SurfaceTool
var count:=0
var top_dirs:={}
var water_dirs:={}
var seeds:=[]
var dry:=Vector2i(-91,-91)

func start(ground):
	land=ground
	material=land.k.shader("world/ledges",{"roots":land.soil,"span":float(land.span),"origin":float(land.lo),
		"turf":preload("res://art/meadow-grass.png"),"earth":preload("res://art/park/soil.jpg")})
	if land.has_meta("plan"): material.set_shader_parameter("plan",land.get_meta("plan"))

func reset():
	st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	count=0

func close():
	if count:
		var m:MeshInstance3D=land.k.mesh(land,st.commit(),O,material)
		m.name="Eroded shelf"
		m.visibility_range_end=81.
		m.visibility_range_end_margin=9.8
		m.set_layer_mask_value(4,true)

func finish():
	top_dirs.clear()
	water_dirs.clear()
	st=null

func slope(node:Vector2i,face:Vector3,shore:bool)->Vector3:
	var cache:=water_dirs if shore else top_dirs
	if not cache.has(node):
		var dir:=O
		for offset in [Vector2i.ZERO,Vector2i.LEFT,Vector2i.UP,Vector2i(-1,-1)]:
			var key:Vector2i=node+offset
			var h:float=land.base(key.x,key.y)
			if shore: h=-1. if land.beds.has(key) else .0
			dir-=Vector3(offset.x+.5,0,offset.y+.5)*h
		cache[node]=dir.normalized()
	var value:Vector3=cache[node]
	if value.dot(face)<.167: return face
	return value

func from_water(cell:Vector2i,other:Vector2i)->Vector2i:
	if land.beds.has(other): return other
	if land.beds.has(cell): return cell
	if cell.y==15 and cell.x>=-6 and cell.x<=.0: return Vector2i(clampi(cell.x,-3,-2),16)
	if cell.y==21 and cell.x>=-5 and cell.x<=-1: return Vector2i(clampi(cell.x,-3,-2),22)
	if cell.x==63 and cell.y>=45 and cell.y<=49: return Vector2i(64,47)
	return dry

func form(cell:Vector2i,j:int,a:Vector3,b:Vector3,hw:float,he:float):
	var d:Vector2i=land.CARDINAL[j]
	var other:=cell+d
	var rim:bool=land.beds.has(cell)
	var bath:bool=land.beds.has(other)
	var rise:=maxf(a.y-hw,b.y-he)
	var shore:bool=bath and not rim and rise<.618
	var spilling:=rim and bath and rise>.66
	var top:Array=land.at(cell.x,cell.y)
	if not shore and rise<.66: return
	# The map stops halfway along the pier. The pier does not.
	if other.x>=land.hi: return
	if land.rooftops.has(cell) or land.rooftops.has(other): return
	if int(top[1])==land.JETTY or int(top[1])==land.OCEAN: return
	if cell.x>=0 and cell.y>=0 and cell.x<16 and cell.y<16 and other.x>=0 and other.x<16 and other.y>=0 and other.y<16: return
	var n:=Vector3(d.x,0,d.y)
	var node0:Vector2i=cell+land.TURN[j]
	var node1:Vector2i=cell+land.TURN[(j+1)%4]
	var n0:=slope(node0,n,shore)
	var n1:=slope(node1,n,shore)
	var supply:=from_water(cell,other)
	var key:=(Vector2(supply)+Vector2(.5,.5))
	var root:=(Vector2(cell)+Vector2(.5,.5))
	var h_steps:=5 if shore else (8 if supply!=dry else 4)
	var v_steps:=6 if shore else clampi(ceili(rise*3.8)+5,9,24)
	var cut:bool=top.size()>4
	var path:bool=cut or int(top[1])==2
	var ocean:bool=int(land.at(other.x,other.y)[1])==land.OCEAN
	var point:Vector3
	var start:=count
	# UV selects living soil. UV2 selects the water touching the foot of
	# the ledge. Colour holds curvature, height and the two shore masks.
	st.set_uv(root)
	st.set_uv2(key)
	var count_v:=v_steps+1
	var plane:=PackedVector3Array()
	var tags:=PackedColorArray()
	for col in h_steps+1:
		var u:=float(col)/h_steps
		var top_edge:=a.lerp(b,u)
		var axis:=n0.lerp(n1,u).normalized()
		var x:=top_edge.x
		var z:=top_edge.z
		var drop:=maxf(.001,top_edge.y-lerpf(hw,he,u))
		var seat:=clampf(drop/.43,.0,1.)
		var along:=x+.926*z+.36*sin(1.512*z-x*.573)
		var broad:=.513*cos(2.969*along+.78)+.349*sin(6.077*along)+.163*cos(along*10.25)
		var swell:=.62*sin(1.642*z+.968*x)+.267*cos(3.713*x+2.123*z)+.11*sin(9.754*along)
		var radius:=(.176+.075*broad+.063*swell) if shore else (.231+.056*broad+.102*swell)
		var roll:=.051+.032*broad+.009*swell
		if shore: roll*=.562
		if path: roll*=.31
		if rim: roll*=.363
		if cut: radius*=.44
		if shore: radius*=.843
		if ocean: radius*=1.23
		if spilling: radius*=.537
		var cap:=clampf(radius,.072,.441)
		var relief:=clampf(.381+1.361*seat,.11,1.)
		for i in count_v:
			var f:=float(i-3)/(v_steps-3.)
			var across:=.0
			var y:=.0
			var wave:=.0
			if i==0:
				y=-.031
				across=-cap*.982
			elif i==1:
				y=roll*.402
				across=-cap*.521
			elif i==2:
				y=roll
				across=-cap*.013
			elif i==3:
				y=roll*.57
				across=cap*.638
			else:
				var g:=pow(f,1.39)
				y=lerpf(.0,-drop-.081,g)
				var erode:=sin(x*2.134-z*2.58)+cos(along*6.341+1.08*y)+.22*sin(12.031*along-2.1*y)
				wave=.6*sin(y*5.1+.741*erode)+.4*sin(y*1.91+erode)+.21*cos(along*2.8+y*1.73)
				var fold:=.821+.22*wave+.19*erode+.538*smoothstep(.68,.98,g)
				if shore:
					fold=.994+.432*f+.242*erode
				if ocean: fold+=2.47*g*g
				across=cap*fold
			if spilling:
				# Leave space for the water's horizontal tangent at the sill.
				y-=.028
				if i<=3: across*=.5
			point=top_edge+axis*(across*relief)+Y*y
			plane.append(point)
			var coverage:=clampf(-y/maxf(.1,drop),.0,1.)
			var ridge:=clampf(.43+broad*.246+wave*.31,.0,1.)
			tags.append(Color(coverage,ridge,1. if shore else .0,1.-smoothstep(.9,1.9,rise)))
			if i==3 and col==h_steps/2 and not spilling and not path:
				seeds.append([cell,supply,point,n,drop,shore])
	for col in h_steps+1:
		for i in count_v:
			var p:=col*count_v+i
			var up:=plane[p if i==0 else p-1]-plane[p if i==v_steps else p+1]
			var across:=plane[p if col==h_steps else p+count_v]-plane[p if col==0 else p-count_v]
			var normal:=across.cross(up).normalized()
			var face:=n0.lerp(n1,float(col)/h_steps).normalized()
			if i<3 and normal.y<0. or i>=3 and normal.dot(face)<0.: normal=-normal
			if col==0 or col==h_steps:
				var tilt:=.933 if i<3 else (.618 if i==3 else normal.y*.34)
				normal=(Y*tilt+face*sqrt(maxf(.0,1.-tilt*tilt))).normalized()
			st.set_normal(normal)
			st.set_color(tags[p])
			st.add_vertex(plane[p])
			if col>0 and i>0:
				for r in [p-count_v-1,p-count_v,p,p-count_v-1,p,p-1]: st.add_index(start+r)
	count+=plane.size()
