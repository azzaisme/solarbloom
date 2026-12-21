extends RefCounted
## Indexed stems, blades and petals. Geometry and timing share one source of
## truth. A stem's clock advances in metres travelled, even around corners.

const SHADER = preload("res://plants/living.gdshader")
const UP = Vector3.UP
const STILL = -180.0
# UV2 normally holds a sub-tile offset. A pendant raceme uses the unused
# range above 8 for distance down its stalk and the clock at the attachment.
const PENDANT = 8.
var positions := PackedVector3Array()
var normals := PackedVector3Array()
var colors := PackedColorArray()
var tex := PackedVector2Array()
var sowing := PackedVector2Array()
var seed_offset:=Vector2.ZERO
var origin := PackedFloat32Array()
var source := PackedFloat32Array()
var traits := PackedFloat32Array()
var indices := PackedInt32Array()
# Reuse the same growing vertices at every distance. All clocks, wind,
# moisture and seasonal markings stay attached to the same plant.
var levels:=false
var middle:=PackedInt32Array()
var far:=PackedInt32Array()
var finish := 0.0
var branches := 0
var blades := 0
var petals := 0
var fruit_count:=0
var rng := RandomNumberGenerator.new()

func _init(key:int=857):
	rng.seed=key

func rand(a:float,b:float)->float:
	return rng.randf_range(a,b)

func pick(a:Array):
	return a[rng.randi()%a.size()]

static func radial(a:float)->Vector3:
	return Vector3(cos(a),0,sin(a))

func add(pos:Vector3,n:Vector3,col:Color,uv:Vector2,base:Vector3,birth:float,axis:Vector3,span:float,kind:float,sway:float,life:float,thin:float):
	positions.append(pos)
	normals.append(n)
	colors.append(col)
	tex.append(uv)
	sowing.append(seed_offset)
	origin.append(base.x)
	origin.append(base.y)
	origin.append(base.z)
	origin.append(birth)
	source.append(axis.x)
	source.append(axis.y)
	source.append(axis.z)
	source.append(span)
	traits.append(kind)
	traits.append(sway)
	traits.append(life)
	traits.append(thin)

func quad(a:int,b:int,c:int,d:int):
	indices.append(a)
	indices.append(b)
	indices.append(d)
	indices.append(b)
	indices.append(c)
	indices.append(d)

# Keep the same winding as quad(). Sample the rings of a branch or fruit,
# keeping both ends so limbs still join the trunk and the flowers.
func rings_at(list:PackedInt32Array,base:int,steps:int,sides:int,rows:int,columns:int):
	for j in rows:
		var lo:=base+roundi(j*float(steps)/rows)*sides
		var hi:=base+roundi((j+1)*float(steps)/rows)*sides
		for i in columns:
			var a:=roundi(i*float(sides)/columns)
			var b:=roundi((i+1)*float(sides)/columns)%sides
			list.append(lo+a)
			list.append(hi+a)
			list.append(lo+b)
			list.append(hi+a)
			list.append(hi+b)
			list.append(lo+b)

# Retain individual petals and leaves at a distance. A distant grass blade
# uses a broad base and pointed tip. The nearer one keeps its bent spine.
func blade_at(base:int,rows:int,stride:int,kind:int):
	var side:=stride-1
	var root:=base+side/2
	var tip:=root+rows*stride
	var center:=base+roundi(.5*rows)*stride
	if kind==3:
		far.append_array(PackedInt32Array([base,tip,base+side]))
		middle.append_array(PackedInt32Array([base,center,base+side,center,center+side,base+side,center,tip,center+side]))
		return
	var diamond:=PackedInt32Array([root,center,center+side,center,tip,center+side])
	far.append_array(diamond)
	if rows<3:
		middle.append_array(diamond)
	else:
		var a:=base+roundi(rows/3.)*stride
		var b:=base+roundi(rows*2./3.)*stride
		middle.append_array(PackedInt32Array([root,a,a+side,a,b,a+side,b,b+side,a+side,b,tip,b+side]))

static func length_of(points:PackedVector3Array)->float:
	var length:=0.
	for i in range(1,points.size()): length+=points[i].distance_to(points[i-1])
	return length

static func arc(a:Vector3,b:Vector3,c:Vector3,d:Vector3,segments:int)->PackedVector3Array:
	var out:=PackedVector3Array()
	for i in segments+1: out.append(a.bezier_interpolate(b,c,d,float(i)/segments))
	return out

# Parallel transport keeps the seam of a tube from flipping at a bend.
func stem(points:PackedVector3Array,r0:float,r1:float,col:Color,birth:float,speed:float,sides:int=6,sway:float=0.,end_sway:float=0.,light:float=1.)->float:
	if points.size()<2: return birth
	branches+=1
	var start:=positions.size()
	if levels:
		var span:=points.size()-1
		rings_at(middle,start,span,sides,span if r0>.035 else ceili(span*.613),mini(sides,maxi(3,ceili(sides*.55))))
		rings_at(far,start,span,sides,ceili(span*(.704 if r0>.035 else .36)),mini(sides,5 if r0>.057 else 3))
	var dist:=0.
	var total:=maxf(.0001,length_of(points))
	var tangent:=points[0].direction_to(points[1])
	var across:=tangent.cross(Vector3.RIGHT if absf(tangent.x)<.85 else Vector3.BACK).normalized()
	var last:=points[0]
	for i in points.size():
		var p:=points[i]
		var step:=p.distance_to(last)
		dist+=step
		var k:=dist/total
		var dir:=points[maxi(0,i-1)].direction_to(points[mini(i+1,points.size()-1)])
		across=(across-dir*dir.dot(across)).normalized()
		var ortho:=dir.cross(across)
		var radius:=lerpf(r0,r1,k)
		var c:=col.lightened(.08*k) if birth>STILL else col
		for j in sides:
			var angle:=j*TAU/sides
			var n:=across*cos(angle)+ortho*sin(angle)
			var v:=start+i*sides+j
			add(p+n*radius,n,c.darkened(.12*(1.-n.y)),Vector2(float(j)/sides,k),p,birth+dist/speed,last,maxf(.0001,step/speed),0.,lerpf(sway,end_sway,k),light,.23)
			if i:
				var next:=start+i*sides+(j+1)%sides
				quad(v-sides,v,next,next-sides)
		last=p
	finish=maxf(finish,birth+total/speed+.45)
	return birth+total/speed

# Shape 1 is a leaf, 2 a rounded petal, 3 grass. Pads are built by Bank.
# Shapes 5–7 are the standard, wings and keel of a pea flower.
func blade(p:Vector3,v:Vector3,w:float,col:Color,birth:float,span:float,kind:int=1,bend:float=.16,sway:float=1.,rows:int=4,axis:=Vector3.ZERO,base_sway:float=0.,light:float=1.):
	var dir:=v.normalized()
	var side:Vector3=dir.cross(UP) if axis==Vector3.ZERO else axis
	if side.length_squared()<.00001: side=dir.cross(Vector3.RIGHT)
	side=side.normalized()
	var n:=side.cross(dir).normalized()
	var petal:=kind==2 or kind>=5
	if petal: petals+=1
	else: blades+=1
	var size:=v.length()
	var start:=positions.size()
	var half_steps:=3 if kind==5 else (2 if kind==6 else 1)
	var stride:=2*half_steps+1
	if kind==5: rows=8
	if kind==6: rows=5
	if levels:blade_at(start,rows,stride,kind)
	for i in rows+1:
		var t:=float(i)/rows
		# Shorter steps at the curved edge keep the silhouette of a bud
		# round when it fills the close camera.
		if kind>=5: t=.5-.5*cos(PI*t)
		var breadth:=sin(PI*t)
		if kind==5:
			breadth=pow(maxf(breadth,0.),.43)*(.49+.94*t)
		elif kind>=6:
			breadth=pow(maxf(breadth,0.),.49)*(.8+.36*t)
		elif kind==2:
			breadth=pow(maxf(breadth,0.),.46)*(.5+.88*t)
		elif kind==3:
			breadth=(.75+.5*t)*(1.-t*t)
		else:
			breadth=sqrt(maxf(0.,breadth))*(1.17-.64*t)
		var center:=p+v*t+n*size*bend*4.*t*(1.-t)
		var ridge:=(n-dir*bend*4.*(1.-2.*t)).normalized()
		var c:=col.darkened((.19 if petal else .33)*(1.-t)).lightened(.075*t)
		for step in range(-half_steps,half_steps+1):
			var j:=float(step)/half_steps
			var inset:=absf(j)*w*breadth
			var curl:=-.22 if petal else .22
			if kind==5: curl=(-.57+.82*t)*absf(j)
			if kind>=6: curl=-.5*absf(j)
			var tip:=center+side*w*breadth*j-n*inset*curl
			if kind==5:
				# A shallow cleft in the standard and two soft folded lobes.
				tip-=dir*size*.124*pow(1.-absf(j),3.)*smoothstep(.61,1.,t)
				tip+=n*.079*w*sin(5.*j)*breadth*t
			var normal:=(ridge+side*j*curl+UP*.22).normalized()
			add(tip,normal,c if step!=0 else c.lightened(.038),Vector2(j,t),p,birth,side,span,kind,lerpf(base_sway,sway,t),light,1. if kind!=3 else .4)
		if i:
			for section in stride-1:
				var a:=start+(i-1)*stride+section
				quad(a,a+stride,a+stride+1,a+1)
	finish=maxf(finish,birth+span+1.)

# A tapered, ribbed surface for fruit, roots, seeds and flower centres. Axis
# runs from the petiole towards the blossom end. Negative taper makes a pear.
func fruit(p:Vector3,axis:Vector3,width:float,c:Color,birth:float,span:float,sway:float,taper:=.0,ribs:=.0):
	fruit_count+=1
	var dir:=axis.normalized()
	var right:=dir.cross(Vector3.RIGHT if absf(dir.x)<.81 else UP).normalized()
	var depth:=dir.cross(right)
	var sides:=32 if ribs>.0 else 14 if width>.027 else 8
	var rings:=9 if width>.027 else 5
	var base:=positions.size()
	if levels:
		rings_at(middle,base,rings,sides,5 if width>.027 else 3,8 if width>.027 else 5)
		rings_at(far,base,rings,sides,3 if width>.027 else 2,5 if width>.027 else 4)
	for j in rings+1:
		var f:=float(j)/rings
		var z:=.5-.5*cos(f*PI)
		for i in sides:
			var a:=TAU*i/sides
			var out:=right*cos(a)+depth*sin(a)
			var r:=maxf(.0,sin(f*PI))*(1.+(1.-2.*z)*taper)*(1.+ribs*cos(a*8.))
			var at:=p+axis*z+out*r*width
			var n:=(out*r+dir*(2.*z-1.)*width*2./axis.length()).normalized()
			var blush:=c.lightened(.12*maxf(.0,n.y)).darkened(.26*maxf(.0,-n.y)+ribs*(1.-cos(8.*a)))
			add(at,n,blush,Vector2(float(i)/sides,f),p,birth,dir,span,9.,sway,.09,.18)
			if j:
				var index:=base+j*sides+i
				var next:=base+j*sides+(i+1)%sides
				quad(index-sides,index,next,next-sides)

func bake(parent:Node3D,label:String,material:ShaderMaterial,casts:=true)->MeshInstance3D:
	if positions.is_empty(): return null
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=positions
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_COLOR]=colors
	arrays[Mesh.ARRAY_TEX_UV]=tex
	arrays[Mesh.ARRAY_TEX_UV2]=sowing
	arrays[Mesh.ARRAY_CUSTOM0]=origin
	arrays[Mesh.ARRAY_CUSTOM1]=source
	arrays[Mesh.ARRAY_CUSTOM2]=traits
	arrays[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	var format:=(Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)|(Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT)|(Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM2_SHIFT)
	var lods:={}
	if levels and not middle.is_empty():
		lods[.0038]=middle
		lods[.009]=far
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],lods,format)
	var node:=MeshInstance3D.new()
	node.name=label
	node.mesh=mesh
	node.material_override=material
	node.extra_cull_margin=.25
	node.set_meta("finish",finish)
	node.set_meta("stems",branches)
	node.set_meta("leaves",blades)
	node.set_meta("petals",petals)
	if not casts: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(node)
	return node

static func growth(start:float=1000000.,rate:float=1.)->ShaderMaterial:
	var m:=ShaderMaterial.new()
	m.shader=SHADER
	m.set_shader_parameter("planted",start)
	m.set_shader_parameter("rate",rate)
	return m
