extends RefCounted
## Smooth rings and cambered vanes shared by the hand-built insects and gull.
## The flexible parts sit on named pivots, each rigid part is one draw call.
const Matte=preload("res://wildlife/satin.gdshader")
const Glass=preload("res://wildlife/eyes.gdshader")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
var points:=PackedVector3Array()
var normals:=PackedVector3Array()
var paint:=PackedColorArray()
var lay:=PackedVector2Array()
var triangles:=PackedInt32Array()

func point(at:Vector3,normal:Vector3,c:Color,uv:Vector2):
	points.append(at)
	normals.append(normal.normalized())
	paint.append(c.srgb_to_linear())
	lay.append(uv)

func span(a:int,b:int,c:int,d:int):
	# Godot's front face is clockwise. Both left and right parts share
	# this builder, so use the surface normals to choose index order.
	if (points[b]-points[a]).cross(points[c]-points[a]).dot(normals[a])>.0:
		triangles.append_array(PackedInt32Array([a,c,b,b,c,d]))
	else: triangles.append_array(PackedInt32Array([a,b,c,b,d,c]))

# A series of [centre, radius across, radius up, dorsal paint, ventral paint]
# stations. The normals follow the change of radius around the whole body.
func loft(rows:Array,res:=14,axis:=X,out:=Y):
	var base:=points.size()
	for i in rows.size():
		var row:Array=rows[i]
		var previous:Array=rows[maxi(0,i-1)]
		var ahead:Array=rows[mini(rows.size()-1,i+1)]
		var end:Color=Color(row[4] if row.size()>4 else row[3])
		for j in res:
			var a:=TAU*j/res
			var h:=sin(a)
			var w:=cos(a)
			var p:Vector3=row[0]+axis*w*row[1]+out*h*row[2]
			var n:Vector3=axis*w/row[1]+out*h/row[2]
			var along:Vector3=ahead[0]-previous[0]+axis*w*(ahead[1]-previous[1])+out*h*(ahead[2]-previous[2])
			var front:=axis.cross(out)
			if absf(front.dot(along))>.000001: n-=front*n.dot(along)/front.dot(along)
			point(p,n,end.lerp(Color(row[3]),smoothstep(-.19,.47,h)),Vector2(float(i)/(rows.size()-1),h*.5+.5))
			if i:
				var q:=base+i*res+j
				var r:=base+i*res+(j+1)%res
				span(q-res,r-res,q,r)

func bud(p:Vector3,d:Vector3,shade:String,high:="",res:=12):
	var rows:=[]
	for i in 9:
		var a:=lerpf(-1.567,1.567,i/8.)
		rows.append([p+Z*sin(a)*d.z,cos(a)*d.x,cos(a)*d.y,shade,high if high else shade])
	loft(rows,res)

func stroke(a:Vector3,b:Vector3,r:float,shade:String,end_radius:=-1.):
	var along:=a.direction_to(b)
	var axis:=along.cross(X if absf(along.x)<.5 else Y).normalized()
	var normal:=along.cross(axis)
	var tip:=r if end_radius<.0 else end_radius
	loft([[a,r,r,shade],[b,tip,tip,shade]],6,axis,normal)

# Overlapping feathers, translucent wing cases, the web of a foot.
func vane(a:Vector3,b:Vector3,mid:Vector3,width:float,side:Vector3,normal:Vector3,
		start:String,end:String,curl:float,segments:=7,tip:=.02,soft:=.736):
	var base:=points.size()
	var front:=Color(start)
	var edge:=Color(end)
	for i in segments+1:
		var u:=float(i)/segments
		var p:=a.lerp(mid,u).lerp(mid.lerp(b,u),u)
		var bend:=a.direction_to(mid).lerp(mid.direction_to(b),u).normalized()
		var n:=normal-bend*normal.dot(bend)
		var across:=side-bend*side.dot(bend)
		var r:=width*(.016+pow(maxf(.0,sin(u*PI)),soft)*(.708+u*.449)+tip*u)
		for j in 5:
			var f:=(j-2)*.5
			var d:=p+across*f*r+n*(1.-f*f)*r*curl
			var tone:=front.lerp(edge,smoothstep(.283,.986,u)).lightened(.084*(1.-absf(f)))
			point(d,n+across*curl*2.*f,tone,Vector2(u,f*.5+.5))
			if i and j:
				var k:=base+i*5+j
				span(k-6,k-5,k-1,k)

func finish(kind:=1,wing:=false,eyes:=false,material:Material=null)->ArrayMesh:
	var a:=[]
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX]=points
	a[Mesh.ARRAY_COLOR]=paint
	a[Mesh.ARRAY_TEX_UV2]=lay
	a[Mesh.ARRAY_NORMAL]=normals
	a[Mesh.ARRAY_INDEX]=triangles
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
	if not material:
		var shader:=ShaderMaterial.new()
		shader.shader=Glass if eyes else Matte
		if not eyes:
			shader.set_shader_parameter("kind",kind)
			shader.set_shader_parameter("flight_feathers",wing)
		material=shader
	mesh.surface_set_material(0,material)
	return mesh

func mount(parent:Node3D,label:String,kind:=1,wing:=false,eyes:=false,material:Material=null)->MeshInstance3D:
	var piece:=MeshInstance3D.new()
	piece.name=label
	piece.mesh=finish(kind,wing,eyes,material)
	parent.add_child(piece)
	return piece
