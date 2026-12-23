extends RefCounted
## Indexed stems, blades and petals. Geometry and timing share one source of
## truth. A stem's clock advances in metres travelled, even around corners.

const SHADER = preload("res://plants/living.gdshader")
const UP = Vector3.UP
const STILL = -180.0
# UV2 normally holds a sub-tile offset. A pendant raceme uses the unused
# range above 8 for distance down its stalk and the clock at the attachment.
const PENDANT = 8.
# Positions and texture coordinates at half size, two full custom values.
const LEAN = Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES|(Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)|(Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT)
var positions := PackedVector3Array()
var normals := PackedVector3Array()
var colors := PackedColorArray()
var tex := PackedVector2Array()
var sowing := PackedVector2Array()
var seed_offset:=Vector2.ZERO
var origin := PackedFloat32Array()
var source := PackedFloat32Array()
# What a point is, how far it sways, how it glows when new and how thin it is,
# packed into the 24 bits one number holds exactly. The Compatibility renderer
# only passes on half of a custom value made of half-size floats.
var traits := PackedFloat32Array()
var indices := PackedInt32Array()
# Reuse the same growing vertices at every distance. All clocks, wind,
# moisture and seasonal markings stay attached to the same plant.
var levels:=false
# Leaves and petals are closed, rounded forms with an underside.
var solid:=true
# Screen error at which the lighter index lists take over.
var detail:=.0038
# How much coarser the last level is than the one before it.
var spread:=2.37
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

# No two flowers match. A few open wide, most are middling, and the rest are
# still small.
func bloom()->float:
	var luck:=rng.randf()
	return rand(1.25,1.62) if luck<.2 else rand(.86,1.14) if luck<.62 else rand(.48,.78)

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
	# Both centres are kept as offsets from the point itself.
	origin.append(base.x-pos.x)
	origin.append(base.y-pos.y)
	origin.append(base.z-pos.z)
	origin.append(birth)
	if kind==0.: axis-=pos
	source.append(axis.x)
	source.append(axis.y)
	source.append(axis.z)
	source.append(span)
	traits.append(kind+16.*(roundf(sway*63.5)+128.*(roundf(life*63.)+64.*roundf(thin*127.))))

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
func stem(points:PackedVector3Array,r0:float,r1:float,col:Color,birth:float,speed:float,sides:int=6,sway:float=0.,end_sway:float=0.,light:float=1.,flare:float=0.)->float:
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
		# A branch starts narrow, hidden inside its parent, so no cut end shows.
		var radius:=lerpf(r0,r1,k)+flare*exp(-18.*k)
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

# One old tree. Every strand runs unbroken from a root tip, up the trunk and
# out along a limb. Where strands touch, the wood swells into a fillet and
# both sides share a normal, so forks and buttresses have no join.
func timber(strands:Array,widths:Array,col:Color,web:float,sides:int):
	var ring:=sides+1
	for s in strands.size():
		branches+=1
		var line:PackedVector3Array=strands[s]
		var wide:PackedFloat32Array=widths[s]
		var span:=line.size()-1
		var start:=positions.size()
		if levels:
			bough_rings(middle,start,span,ring,ceili(span*.7),ceili(sides*.6))
			bough_rings(far,start,span,ring,ceili(span*.45),5)
		var phase_a:=rand(0.,TAU)
		var phase_b:=rand(0.,TAU)
		var knot:=rand(.2,.5)
		var knot_turn:=rand(0.,TAU)
		var tangent:=line[0].direction_to(line[1])
		var across:=tangent.cross(Vector3.RIGHT if absf(tangent.x)<.85 else Vector3.BACK).normalized()
		var skin:=PackedVector3Array()
		var lean:=PackedVector3Array()
		var crease:=PackedFloat32Array()
		var bark:=PackedFloat32Array()
		var run:=0.
		for i in span+1:
			var p:=line[i]
			var r:=wide[i]
			if i: run+=p.distance_to(line[i-1])/maxf(.004,(r+wide[i-1])*.5)
			bark.append(run)
			var dir:=line[maxi(0,i-1)].direction_to(line[mini(i+1,span)])
			across=(across-dir*dir.dot(across)).normalized()
			var ortho:=dir.cross(across)
			# Find the wood alongside this ring once, then fuse each vertex.
			var close:=[]
			for o in strands.size():
				if o==s: continue
				var other:PackedVector3Array=strands[o]
				var best:=-1
				var gap:=INF
				for m in other.size():
					var d:=p.distance_squared_to(other[m])
					if d<gap:
						gap=d
						best=m
				if sqrt(gap)<r+widths[o][best]+web: close.append([o,best])
			var k:=float(i)/span
			for j in ring:
				var a:=(j%sides)*TAU/sides
				var n:=across*cos(a)+ortho*sin(a)
				var swell:=.075*sin(a*2.+run*.21+phase_a)+.05*sin(a*3.-run*.37+phase_b)+.045*sin(run*.83+phase_a)
				swell+=.13*exp(-pow((k-knot)*12.,2.)-2.6*(1.-cos(a-knot_turn)))
				var v:=p+n*r*(1.+swell)
				var toward:=Vector3.ZERO
				var joined:=0.
				for c in close:
					var other:PackedVector3Array=strands[c[0]]
					var m:int=c[1]
					var near:=other[m]
					var fat:float=widths[c[0]][m]
					var least:=INF
					for q in [m-1,m]:
						if q<0 or q+1>=other.size(): continue
						var spot:=Geometry3D.get_closest_point_to_segment(v,other[q],other[q+1])
						var d:=spot.distance_squared_to(v)
						if d<least:
							least=d
							near=spot
							fat=lerpf(widths[c[0]][q],widths[c[0]][q+1],other[q].distance_to(spot)/maxf(.0001,other[q].distance_to(other[q+1])))
					var h:=clampf(1.-absf(near.distance_to(v)-fat)/web,.0,1.)
					if h>joined:
						joined=h
						toward=near.direction_to(v)
				v+=(n+toward).normalized()*web*.27*joined*joined
				skin.append(v)
				lean.append(toward)
				crease.append(joined)
		for i in span+1:
			for j in ring:
				var at:=i*ring+j
				var along:=skin[mini(i+1,span)*ring+j]-skin[maxi(i-1,0)*ring+j]
				var round:=skin[i*ring+(j+1)%sides]-skin[i*ring+(j%sides+sides-1)%sides]
				var normal:=round.cross(along).normalized()
				if normal.dot(skin[at]-line[i])<0.: normal=-normal
				var h:=crease[at]
				normal=normal.lerp(lean[at],.5*h*h*(3.-2.*h)).normalized()
				var c:=col.darkened(.3*h*h).lightened(.07*maxf(.0,normal.y))
				add(skin[at],normal,c,Vector2(float(j)/sides,bark[i]),line[i],STILL,line[maxi(0,i-1)],.01,0.,.0,.0,.02)
				if i and j:
					var next:=start+at
					quad(next-1-ring,next-1,next,next-ring)

func bough_rings(list:PackedInt32Array,base:int,steps:int,ring:int,rows:int,columns:int):
	for j in rows:
		var lo:=base+roundi(j*float(steps)/rows)*ring
		var hi:=base+roundi((j+1)*float(steps)/rows)*ring
		for i in columns:
			var a:=roundi(i*float(ring-1)/columns)
			var b:=roundi((i+1)*float(ring-1)/columns)
			list.append_array(PackedInt32Array([lo+a,hi+a,lo+b,hi+a,hi+b,lo+b]))

# Shape 1 is a leaf, 2 a rounded petal, 3 grass. Pads are built by Bank.
# Shapes 5–7 are the standard, wings and keel of a pea flower.
const MOON:=10
func blade(p:Vector3,v:Vector3,w:float,col:Color,birth:float,span:float,made:int=1,bend:float=.16,sway:float=1.,rows:int=4,axis:=Vector3.ZERO,base_sway:float=0.,light:float=1.):
	# A moon flower's petal has a petal's shape and its own light.
	var kind:=2 if made==MOON else made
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
	var plump:=solid and kind<3
	var spine:=PackedVector3Array()
	var keel:=PackedVector3Array()
	var stride:=2*half_steps+1
	var leaf:=kind==1 and plump
	if leaf: rows=maxi(rows,4 if w<.011 else 7)
	if kind==5: rows=8
	if kind==6: rows=5
	if levels:blade_at(start,rows,stride,kind)
	for i in rows+1:
		var t:=float(i)/rows
		# Shorter steps at the curved edge keep the silhouette of a bud
		# round when it fills the close camera.
		if kind>=5 or plump: t=.5-.5*cos(PI*t)
		var breadth:=sin(PI*t)
		if kind==5:
			breadth=pow(maxf(breadth,0.),.43)*(.49+.94*t)
		elif kind>=6:
			breadth=pow(maxf(breadth,0.),.49)*(.8+.36*t)
		elif kind==2:
			breadth=pow(maxf(breadth,0.),.46)*(.5+.88*t)
		elif kind==3:
			breadth=(.75+.5*t)*(1.-t*t)
		elif leaf:
			breadth=(1.06*pow(maxf(0.,sin(PI*pow(t,.84))),.68) if t<.72 else 1.06*pow(maxf(0.,sin(PI*pow(.72,.84))),.68)*pow(maxf(.0,(1.-t)/.28),.8))
		else:
			breadth=sqrt(maxf(0.,breadth))*(1.17-.64*t)
		var center:=p+v*t+n*size*bend*4.*t*(1.-t)
		var ridge:=(n-dir*bend*4.*(1.-2.*t)).normalized()
		# One pigment from end to end. Light alone shades a leaf or petal. Grass
		# keeps a little depth at its foot, where the blades crowd together.
		var c:=col.darkened(.16*(1.-t)) if kind==3 else col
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
			var normal:=(ridge+side*j*(.34 if leaf else 1.18 if plump else curl)+UP*.22).normalized()
			if plump and step==0: tip+=ridge*w*breadth*(-.05 if leaf else .13)
			add(tip,normal,c if step!=0 else c.lightened(.038),Vector2(j,t),p,birth,side,span,made,lerpf(base_sway,sway,t),light,1. if kind!=3 else .4)
		if i:
			for section in stride-1:
				var a:=start+(i-1)*stride+section
				quad(a,a+stride,a+stride+1,a+1)
		if plump:
			spine.append(center-ridge*w*breadth*(.25 if petal else .06))
			keel.append((UP*(.0 if leaf else .1)-ridge).normalized())
	if plump:
		# One row down the middle of the underside meets both edges. Their
		# outward normals carry the light around the rim of the petal.
		var under:=positions.size()
		var shade:=col.darkened(.04)
		if leaf:
			# The two faces of a leaf keep their own light right to the rim.
			for i in rows+1:
				var t:=.5-.5*cos(PI*i/rows)
				for q in 3:
					var at:=start+i*3+q
					var spot:=positions[at] if q!=1 else spine[i]
					add(spot,keel[i],shade,Vector2(q-1.,t),p,birth,side,span,made,lerpf(base_sway,sway,t),light,1.)
					if i and q:
						var j:=under+i*3+q
						quad(j-4,j-1,j,j-3)
			finish=maxf(finish,birth+span+1.)
			return
		for i in rows+1:
			var t:=float(i)/rows
			add(spine[i],keel[i],shade,Vector2(0.,t),p,birth,side,span,made,lerpf(base_sway,sway,t),light,1.)
			if i:
				var left:=start+i*stride
				var right:=left+stride-1
				quad(left-stride,under+i-1,under+i,left)
				quad(under+i-1,right-stride,right,under+i)
	finish=maxf(finish,birth+span+1.)

# An open flower of five plump petals, like spoons laid in a ring. Each is
# narrow at the heart, widest past the middle, and rolls down at the rim. The colour is the flower's own:
# bright rims and glowing shade come from the light in the shader.
func flower(heart:Vector3,out:Vector3,size:float,col:Color,birth:float,open:=.17,sway:=.6,broad:=.38,bed:=false):
	var across:=out.cross(Vector3.RIGHT if absf(out.x)<.8 else UP).normalized()
	var spin:=rand(0.,TAU)
	var rows:=4 if bed else 6
	var fruits:=fruit_count
	for m in 5:
		petals+=1
		var ray:=(across.rotated(out,spin+m*TAU/5.+rand(-.07,.07))+out*(open+rand(-.08,.1))).normalized()
		var side:=ray.cross(out).normalized()
		var n:=side.cross(ray).normalized()
		if n.dot(out)<0.: n=-n
		# Each petal turns on its own claw. A shared lean lays one edge over
		# the next, like a pinwheel, and chance keeps any two from matching.
		var roll:=.2+rand(-.15,.15)
		side=side.rotated(ray,roll)
		n=n.rotated(ray,roll)
		var seat:=heart+out*size*rand(-.035,.05)+ray*size*.03
		var length:=size*rand(.92,1.07)
		var wide:=length*broad*rand(.95,1.05)
		var curl:=rand(.05,.2)
		var begin:=birth+m*.03
		var start:=positions.size()
		var tone:=col.darkened(rand(.0,.1))
		if levels:
			for pair in ([[0,2],[2,4]] if bed else [[0,2],[2,4],[4,6]]):
				for c in [0,2]:
					var a:int=start+pair[0]*5+c
					var b:int=start+pair[1]*5+c
					middle.append_array(PackedInt32Array([a,b,a+2,b,b+2,a+2]))
			for pair in ([[0,2],[2,4]] if bed else [[0,4],[4,6]]):
				var a:int=start+pair[0]*5
				var b:int=start+pair[1]*5
				far.append_array(PackedInt32Array([a,b,a+4,b,b+4,a+4]))
		for i in rows+1:
			var u:=float(i)/rows
			var s:=1.-pow(1.-u,1.35)
			var breadth:=.2+.8*sin(PI*.5*pow(minf(1.,s/.7),1.5))-.27*pow(maxf(.0,(s-.6)/.4),2.2)
			# Pink deepens to rose in the throat.
			var c:=tone.lerp(Color(tone.r*.93,tone.g*.5,tone.b*.62),pow(1.-s,2.6)*(.0 if bed else .85))
			for step in range(-2,3):
				var j:=step*.5
				var e:=absf(j)
				var reach:=length*(1.-.34*pow(e,2.2))
				var lift:=.15*sin(PI*s)-curl*s*s
				var pos:=seat+ray*reach*s+side*wide*breadth*j*(1.-.06*e)+n*(length*lift-wide*breadth*(.3*j*j+.07*pow(1.-e,3.)))
				var normal:=(n-ray*(.15*PI*cos(PI*s)-2.*curl*s)+side*(.62*j-.2*signf(j)*pow(1.-e,2.))).normalized()
				add(pos,normal,c,Vector2(j,s),seat,begin,side,.6,2.,lerpf(sway*.75,sway,s),1.,1.)
			if i:
				for q in 4:
					var a:=start+(i-1)*5+q
					quad(a,a+5,a+6,a+1)
		# A fine underside closes the petal, so its edge has a thickness.
		var under:=positions.size()
		for i in rows+1:
			var k:=start+i*5+2
			var u:=float(i)/rows
			add(positions[k]-n*length*.13*sin(PI*clampf(u,.05,.95)),-normals[k],colors[k].darkened(.06),Vector2(0.,tex[k].y),seat,begin,side,.6,2.,lerpf(sway*.75,sway,u),1.,1.)
			if i:
				var left:=start+i*5
				quad(left-5,under+i-1,under+i,left)
				quad(under+i-1,left-1,left+4,under+i)
	# One lumpy knob of pollen, brightest on its crown.
	fruit(heart+out*size*.01,out*size*.22,size*.165,Color("ee8420"),birth+.2,.4,sway*.8)
	# Pollen is not fruit.
	fruit_count=fruits
	if bed:
		finish=maxf(finish,birth+1.6)
		return
	for m in 3:
		var bead:=across.rotated(out,spin+m*TAU/3.)*size*.075+out*size*.15
		fruit(heart+bead,out*size*.1,size*.07,Color("ffc246"),birth+.3,.4,sway*.8)
	fruit_count=fruits
	finish=maxf(finish,birth+1.6)

# A daisy: separate plump petals around a domed eye. Broad is half a petal's
# width against its length, and point draws a round tip out to a soft one.
func rays(heart:Vector3,out:Vector3,size:float,count:int,broad:float,point:float,col:Color,eye:Color,disc:float,birth:float,sway:=.6,light:=.6):
	out=out.normalized()
	var across:=out.cross(Vector3.RIGHT if absf(out.x)<.8 else UP).normalized()
	var spin:=rand(0.,TAU)
	for m in count:
		petals+=1
		var ray:=(across.rotated(out,spin+(m+rand(-.13,.13))*TAU/count)+out*rand(.02,.3)).normalized()
		var side:=ray.cross(out).normalized()
		var n:=side.cross(ray).normalized()
		if n.dot(out)<.0: n=-n
		var roll:=rand(-.26,.26)
		side=side.rotated(ray,roll)
		n=n.rotated(ray,roll)
		var length:=size*rand(.9,1.06)
		var wide:=length*broad*rand(.93,1.07)
		var droop:=rand(.04,.2)
		var begin:=birth+rand(.0,.16)
		var tone:=col.lightened(rand(.0,.07))
		var start:=positions.size()
		if levels:
			for pair in [[0,2],[2,4],[4,6]]:
				var a:int=start+pair[0]*5
				var b:int=start+pair[1]*5
				middle.append_array(PackedInt32Array([a,b,a+2,b,b+2,a+2,a+2,b+2,a+4,b+2,b+4,a+4]))
			for pair in [[0,3],[3,6]]:
				var a:int=start+pair[0]*5
				var b:int=start+pair[1]*5
				far.append_array(PackedInt32Array([a,b,a+4,b,b+4,a+4]))
		for i in 7:
			var s:=1.-pow(1.-i/6.,1.5)
			var q:=maxf(.0,(s-.58)/.42)
			var breadth:=lerpf(.34,1.,smoothstep(.0,.6,s))*(1.-lerpf(.5*pow(q,2.4),.84*pow(q,1.5),point))
			var arch:=.16*sin(PI*s)-droop*s*s
			var along:=n-ray*(.16*PI*cos(PI*s)-2.*droop*s)
			for step in range(-2,3):
				var j:=step*.5
				var e:=absf(j)
				# The middle of the tip runs on past its sides, which rounds it.
				var reach:=length*s*(1.-.34*pow(e,1.8)*s)
				var pos:=heart+ray*(size*.08+reach)+side*wide*breadth*j+n*(length*arch+wide*breadth*(.2-.44*j*j))
				add(pos,(along+side*.95*j).normalized(),tone,Vector2(j,s),heart,begin,side,.62,2.,lerpf(sway*.96,sway+.04,s),light,1.)
			if i:
				for c in 4:
					var a:=start+(i-1)*5+c
					quad(a,a+5,a+6,a+1)
		var under:=positions.size()
		for i in 7:
			var k:=start+i*5+2
			add(positions[k]-n*length*.13*sin(PI*clampf(i/6.,.06,.94)),-normals[k],tone,Vector2(.0,tex[k].y),heart,begin,side,.62,2.,lerpf(sway*.96,sway+.04,tex[k].y),light,1.)
			if i:
				var left:=start+i*5
				quad(left-5,under+i-1,under+i,left)
				quad(under+i-1,left-1,left+4,under+i)
	fruit(heart-out*size*.09,out*size*(.24 if disc>.3 else .34),size*disc,eye,birth+.1,.45,sway)
	if disc>.3: fruit(heart+out*size*.07,out*size*.12,size*disc*.52,eye.darkened(.45),birth+.16,.45,sway)
	finish=maxf(finish,birth+1.8)

# A tapered, ribbed surface for fruit, roots, seeds and flower centres. Axis
# runs from the petiole towards the blossom end. Negative taper makes a pear.
func fruit(p:Vector3,axis:Vector3,width:float,c:Color,birth:float,span:float,sway:float,taper:=.0,ribs:=.0,bud:=false):
	fruit_count+=1
	var dir:=axis.normalized()
	var right:=dir.cross(Vector3.RIGHT if absf(dir.x)<.81 else UP).normalized()
	var depth:=dir.cross(right)
	var sides:=32 if ribs>.0 else 14 if width>.027 else 6 if bud else 8
	var rings:=9 if width>.027 else 4 if bud else 5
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
			var blush:=c.lightened(.12*maxf(.0,n.y)).darkened(.06*maxf(.0,-n.y)+ribs*(1.-cos(8.*a)))
			add(at,n,blush,Vector2(float(i)/sides,f),p,birth,dir,span,9.,sway,.09,.18)
			if j:
				var index:=base+j*sides+i
				var next:=base+j*sides+(i+1)%sides
				quad(index-sides,index,next,next-sides)

# The finished surface on its own. A worker thread may call this.
func sheet()->ArrayMesh:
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
	if levels and not far.is_empty(): sort_points(arrays)
	var mesh:=ArrayMesh.new()
	var format:=LEAN|(Mesh.ARRAY_CUSTOM_R_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM2_SHIFT)
	var lods:={}
	if levels and not middle.is_empty():
		lods[detail]=near_first(middle)
		lods[detail*spread]=near_first(far)
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],lods,format)
	if levels and not far.is_empty(): mesh.set_meta("shade",silhouette())
	return mesh

# The graphics chip reads points in blocks. The few that a distant plant uses
# go to the front of the list, side by side, instead of one here and one there
# among all the fine detail. Nothing about the shape changes.
var seats:=PackedInt32Array()
func sort_points(arrays:Array):
	var many:=positions.size()
	seats.resize(many)
	seats.fill(-1)
	var order:=PackedInt32Array()
	order.resize(many)
	var n:=0
	for list in [far,middle]:
		for v in list:
			if seats[v]<0:
				seats[v]=n
				order[n]=v
				n+=1
	for v in many:
		if seats[v]<0:
			seats[v]=n
			order[n]=v
			n+=1
	for kind in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL,Mesh.ARRAY_COLOR,Mesh.ARRAY_TEX_UV,Mesh.ARRAY_TEX_UV2,Mesh.ARRAY_CUSTOM2]:
		var old=arrays[kind]
		var fresh=old.duplicate()
		for i in many: fresh[i]=old[order[i]]
		arrays[kind]=fresh
	for kind in [Mesh.ARRAY_CUSTOM0,Mesh.ARRAY_CUSTOM1]:
		var old:PackedFloat32Array=arrays[kind]
		var fresh:=old.duplicate()
		for i in many:
			var q:=i*4
			var o:=order[i]*4
			fresh[q]=old[o]
			fresh[q+1]=old[o+1]
			fresh[q+2]=old[o+2]
			fresh[q+3]=old[o+3]
		arrays[kind]=fresh
	arrays[Mesh.ARRAY_INDEX]=near_first(indices)

func near_first(list:PackedInt32Array)->PackedInt32Array:
	if seats.is_empty(): return list
	var out:=list.duplicate()
	for i in out.size(): out[i]=seats[out[i]]
	return out

# What the sun needs to draw this plant's shadow, and nothing else: the points
# of its simplest level, where each is rooted, and when it grows. A span below
# zero tells the shader to take the short way through.
func silhouette()->ArrayMesh:
	var place:=PackedInt32Array()
	place.resize(positions.size())
	place.fill(-1)
	var order:=PackedInt32Array()
	order.resize(far.size())
	var points:=PackedVector3Array()
	var roots:=PackedFloat32Array()
	var habits:=PackedFloat32Array()
	for i in far.size():
		var v:=far[i]
		if place[v]<0:
			place[v]=points.size()
			points.append(positions[v])
			var q:=v*4
			roots.append(origin[q])
			roots.append(origin[q+1])
			roots.append(origin[q+2])
			roots.append(origin[q+3])
			var where:=sowing[v]
			habits.append(where.x)
			habits.append(where.y)
			habits.append(source[q+3])
			habits.append(-1.-fmod(traits[v],2048.))
		order[i]=place[v]
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=points
	arrays[Mesh.ARRAY_CUSTOM0]=roots
	arrays[Mesh.ARRAY_CUSTOM1]=habits
	arrays[Mesh.ARRAY_INDEX]=order
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},LEAN)
	return mesh

# Sends work to another processor core. Without a screen, Godot's stand-in for
# the graphics card can only make one mesh at a time, so there it finishes first.
static func hire(work:Callable)->int:
	var task:=WorkerThreadPool.add_task(work)
	if DisplayServer.get_name()=="headless":
		while not WorkerThreadPool.is_task_completed(task): OS.delay_usec(100)
	return task

# The finished mesh, when a worker thread has already made it.
var made:ArrayMesh
func press():
	if not positions.is_empty(): made=sheet()

func bake(parent:Node3D,label:String,material:ShaderMaterial,casts:=true)->MeshInstance3D:
	if positions.is_empty(): return null
	var node:=MeshInstance3D.new()
	node.name=label
	node.mesh=made if made else sheet()
	node.material_override=material
	node.extra_cull_margin=.25
	node.set_meta("finish",finish)
	node.set_meta("stems",branches)
	node.set_meta("leaves",blades)
	node.set_meta("petals",petals)
	if not casts: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	elif material and node.mesh.has_meta("shade"): shade(node)
	parent.add_child(node)
	return node

# While the game opens, a plant can be placed now and its shape finished on
# another core. Settle collects them all before the first picture of the garden.
static var opening:=false
static var owed:=[]
func bake_later(parent:Node3D,label:String,material:ShaderMaterial,casts:=true)->MeshInstance3D:
	if positions.is_empty() or not opening: return bake(parent,label,material,casts)
	var node:=MeshInstance3D.new()
	node.name=label
	node.material_override=material
	node.extra_cull_margin=.25
	node.set_meta("finish",finish)
	node.set_meta("stems",branches)
	node.set_meta("leaves",blades)
	node.set_meta("petals",petals)
	if not casts: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(node)
	owed.append([node,self,casts,hire(press)])
	return node

static func settle():
	opening=false
	for part in owed:
		WorkerThreadPool.wait_for_task_completion(part[3])
		if not is_instance_valid(part[0]): continue
		part[0].mesh=part[1].made
		if part[2] and part[0].mesh.has_meta("shade"): shade(part[0])
	owed.clear()

# A shadow shows none of the folds in a leaf, so the sun draws it from a small
# mesh of its own. The plant keeps its full detail for the eye.
static func shade(node:GeometryInstance3D):
	var under:GeometryInstance3D
	if node is MultiMeshInstance3D:
		var seen:MultiMesh=node.multimesh
		var many:=MultiMesh.new()
		many.transform_format=seen.transform_format
		many.use_colors=seen.use_colors
		many.use_custom_data=seen.use_custom_data
		many.instance_count=seen.instance_count
		many.custom_aabb=seen.custom_aabb
		many.mesh=seen.mesh.get_meta("shade")
		# Without a screen there are no placings to copy.
		var places:=seen.buffer
		if not places.is_empty(): many.buffer=places
		under=MultiMeshInstance3D.new()
		under.multimesh=many
	else:
		under=MeshInstance3D.new()
		under.mesh=node.mesh.get_meta("shade")
	under.name="Shade"
	under.material_override=node.material_override
	under.extra_cull_margin=node.extra_cull_margin
	under.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(under)

static func growth(start:float=1000000.,rate:float=1.)->ShaderMaterial:
	var m:=ShaderMaterial.new()
	m.shader=SHADER
	m.set_shader_parameter("planted",start)
	m.set_shader_parameter("rate",rate)
	return m
