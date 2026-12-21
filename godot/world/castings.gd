extends RefCounted
## Moulds and finishes shared by the island workshops.
const X:=Vector3.RIGHT
const Z:=Vector3.BACK
const Y:=Vector3.UP
const TEAL="1c6b67"
const SHADE="143b41"
const DARK="322d2b"
const SEAL="b34129"
const PALE="e9c88e"
const LIGHT="f7d473"
const Kit=preload("res://garden/kit.gd")
var k:Kit
var f
var copper:Material
var casing:Material
var trim:Material
var belt:Material
var lacquer:Material
var chestnut:Material
var timber:Material
var shadow:ShaderMaterial
var plane:=PlaneMesh.new()

func setup(factory):
	f=factory
	k=f.k
	copper=k.shader("world/patina",{"paint":Color("ba6331"),"brass":.69,"running":.46})
	casing=k.shader("world/patina",{"paint":Color("25726c"),"running":.52})
	trim=k.shader("world/patina",{"paint":Color("dca246"),"brass":.53,"running":.451})
	lacquer=k.shader("world/patina",{"paint":Color("a63524"),"running":.512})
	belt=k.shader("world/patina",{"paint":Color("2b4950"),"running":.58})
	chestnut=k.shader("world/oak",{"stain":Color("6d3625")})
	timber=k.shader("world/oak",{"stain":Color("ad6431")})
	shadow=k.shader("play/contact")

func block(n:Node3D,p:Vector3,d:Vector3,mat,r:=.014)->MeshInstance3D:
	return f.rounded_box(n,p,d,mat,r)

func plate(n:Node3D,p:Vector3,r:float,h:float,mat,normal:=Y)->Node3D:
	var disc:Node3D=f.disc(n,.0,r,h,mat,p)
	disc.position=p
	disc.quaternion=Quaternion(Y,normal)
	return disc

func foot(n:Node3D,rx:float,rz:float):
	var ring:MeshInstance3D=k.mesh(n,plane,Y*.006,shadow,false)
	ring.scale=Vector3(rx,1.,rz)

func badge(n:Node3D,p:Vector3,d:Vector3,r:float):
	var holder:Node3D=k.group(n,"Little wings",p)
	holder.quaternion=Quaternion(Y,d)
	holder.scale=Vector3.ONE*r
	plate(holder,Vector3.ZERO,.91,.091,trim)
	plate(holder,Y*.086,.746,.063,belt)
	for side in [-1.,1.]:
		k.ball(holder,Y*.155+X*.299*side-Z*.035,Vector3(.272,.079,.837),PALE,false).rotation.y=-.724*side
	k.ball(holder,Y*.148+Z*.271,Vector3(.212,.098,.464),LIGHT,false)
	k.ball(holder,Y*.148-Z*.092,Vector3(.234,.125,.239),f.ember,false)

func elbow(n:Node3D,points:Array,r:float,mat):
	for i in range(1,points.size()):
		var a:Vector3=points[i-1]
		var b:Vector3=points[i]
		k.rod(n,a,b,r,mat)
		if i<points.size()-1:k.ball(n,b,Vector3.ONE*2.19*r,mat)

# The pointer is a child of the frame. Static parts are batched separately.
func dial(n:Node3D,p:Vector3,r:float):
	var face:=k.group(n,"Dial",p)
	face.scale=Vector3.ONE*r
	plate(face,Vector3.ZERO,1.,.224,trim,Z)
	plate(face,Z*.18,.884,.086,belt,Z)
	plate(face,Z*.254,.771,.042,"ffdf9b",Z)
	for j in 11:
		var a:=2.3-.46*j
		var v:=Y.rotated(Z,a)
		var tone=lacquer if j<2 else SHADE
		k.rod(face,Z*.322+v*(.51 if j%2==0 else .609),Z*.322+v*.721,.034,tone,false)
	var needle:=k.group(face,"Needle",Z*.37)
	needle.rotation.z=2.3
	k.rod(needle,Y*(-.16),Y*.536,.067,lacquer,false)
	plate(face,Z*.389,.114,.079,belt,Z)
	k.instance_fittings(face,false,true)
