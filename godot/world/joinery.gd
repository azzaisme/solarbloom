extends RefCounted
## One local mesh for a whole structure. Finish, hinge and stitch data
## live on the vertices, so repeating a shop uses one draw per copy.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const I=Basis.IDENTITY
const OAK=0
const ENAMEL=1
const BRASS=2
const CANVAS=3
const STRIPE=4
const LAMP=5
const STOCK=6
const IRON=7
const PANE=8
const LIME=9
const SLATE=10
const LEAF=11
const BLOOM=12
const HINGE=13
const NEEDLE=14
const TILE=15
const PORCELAIN=16
var t:=SurfaceTool.new()
var n:=0
var frame:=Transform3D.IDENTITY
var delay:=.0
var colours:={}
var finish:int=OAK

func _init():
	t.begin(Mesh.PRIMITIVE_TRIANGLES)

func take()->ArrayMesh:
	return t.commit()

func paint(c,kind:int):
	if c is Color:t.set_color(c)
	else:
		if not colours.has(c):colours[c]=Color(c)
		t.set_color(colours[c])
	finish=kind
	t.set_uv(Vector2(float(kind),delay))

func put(p:Vector3,normal:Vector3,st:=Vector2.ZERO):
	t.set_normal(frame.basis*normal)
	t.set_uv2(st)
	t.add_vertex(frame*p)
	n+=1

func stitch(a:int,b:int,c:int,d:int):
	t.add_index(a)
	t.add_index(b)
	t.add_index(c)
	t.add_index(c)
	t.add_index(b)
	t.add_index(d)

func quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3):
	# Opposite corners a,d. Clockwise from the outside.
	var normal:Vector3=(c-a).cross(b-a).normalized()
	put(a,normal)
	put(b,normal)
	put(c,normal)
	put(d,normal)
	stitch(n-4,n-3,n-2,n-1)

func flat(at:Vector3,r:Vector3,h:Vector3):
	quad(at-r-h,at-r+h,at+r-h,at+r+h)

func board(at:Vector3,dims:Vector3,c,kind:=OAK,axes:=I):
	paint(c,kind)
	var x:=axes.x*dims.x*.5
	var y:=axes.y*dims.y*.5
	var z:=axes.z*dims.z*.5
	flat(at+x,-z,y)
	flat(at-x,z,y)
	flat(at+y,x,-z)
	flat(at-y,x,z)
	flat(at+z,x,y)
	flat(at-z,-x,y)

# One array of radius, height pairs, read from foot to crown. The
# differential of the profile gives a smooth shading normal on the bell.
func turn(at:Vector3,profile:Array,c,kind:=OAK,sides:=12,axes:=I):
	paint(c,kind)
	var count:=profile.size()>>1
	for i in count:
		var j:=i<<1
		var l:=maxi(j-2,0)
		var r:=mini(j+2,profile.size()-2)
		var tangent:=Vector2(profile[r+1]-profile[l+1],profile[l]-profile[r]).normalized()
		var first:=n
		for k in sides:
			var angle:=k*TAU/sides
			var out:=axes.x*cos(angle)+axes.z*sin(angle)
			put(at+out*float(profile[j])+axes.y*float(profile[j+1]),out*tangent.x+axes.y*tangent.y)
			if i>0:
				var a:=first+k
				var b:=first+(k+1)%sides
				stitch(a-sides,b-sides,a,b)

func pin(a:Vector3,b:Vector3,r:float,c,kind:=OAK,r2:=-1.,sides:=8):
	var d:=b-a
	if d.length_squared()<1e-9:return
	var basis:=Basis(Quaternion(Y,d.normalized()))
	turn(a,[r,.0,r if r2<.0 else r2,d.length()],c,kind,sides,basis)

func bead(at:Vector3,diameter:Vector3,c,kind:=OAK,axes:=I,sides:=9,rings:=6):
	paint(c,kind)
	var radii:=diameter*.5
	for i in range(rings+1):
		var u:float=PI*(i/float(rings)-.5)
		var first:=n
		for k in sides:
			var v:=k*TAU/sides
			var p:=Vector3(cos(u)*cos(v),sin(u),cos(u)*sin(v))
			put(at+axes*(p*radii),axes*(p/radii).normalized())
			if i>0:
				var a:=first+k
				var b:=first+(k+1)%sides
				stitch(a-sides,b-sides,a,b)

func rim(at:Vector3,radius:float,w:float,c,kind:=BRASS,axes:=I,sides:=16):
	var profile:Array=[]
	for i in 7:
		var a:=i*TAU/6.
		profile.append(radius+w*cos(a))
		profile.append(w*sin(a))
	turn(at,profile,c,kind,sides,axes)

# An extruded arch. The local front looks down +Z. Radius can differ
# vertically for shallow fanlights over a rectangular sash or a door.
func arch(at:Vector3,w:float,h:float,d:float,cap:float,c,kind:=OAK,sides:=12):
	paint(c,kind)
	var up:=Y*(h-cap)
	var left:=at-X*w*.5
	var right:=at+X*w*.5
	var depth:=Z*d*.5
	quad(left+depth,left+up+depth,right+depth,right+up+depth)
	quad(left-depth,right-depth,left+up-depth,right+up-depth)
	quad(left-depth,left+up-depth,left+depth,left+up+depth)
	quad(right+depth,right+up+depth,right-depth,right+up-depth)
	var prev:=right+up
	for i in range(1,sides+1):
		var a:=PI*i/sides
		var next:=at+up+X*(w*.5*cos(a))+Y*(cap*sin(a))
		quad(prev+depth,next+depth,prev-depth,next-depth)
		for signum in [-1.,1.]:
			var z:Vector3=depth*signum
			var normal:Vector3=Z*signum
			put(at+up+z,normal)
			put((next if signum>0. else prev)+z,normal)
			put((prev if signum>0. else next)+z,normal)
			for j in range(n-3,n):t.add_index(j)
		prev=next
