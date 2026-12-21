extends RefCounted
## The short understorey. One draw per group of plots, with the same
## propagation map as the soil, even while the camera moves.
const Ground=preload("res://garden/terrain.gd")
const Kit=preload("res://garden/kit.gd")
const Seed=preload("res://plants/sprout.gd")
const UP=Vector3.UP
const PALETTE=["628531","547829","749534","739726","93af38","b7c251","749a39"]
var positions:=PackedVector3Array()
var normals:=PackedVector3Array()
var seeds:=PackedFloat32Array()
var uvs:=PackedVector2Array()
var colors:=PackedColorArray()
var indices:=PackedInt32Array()
var rng:=RandomNumberGenerator.new()
var total:=0

func grass(p:Vector3,degree:float,c:Color,delay:float,size:float):
	var side:=Seed.radial(degree)
	var lean:=side.cross(UP)
	var a:=positions.size()
	var w:=size*rng.randf_range(.043,.091)
	var tip:=p+UP*size+lean*size*rng.randf_range(.12,.82)
	var mid:=tip.lerp(p,.38)+UP*.012-lean*.007
	var n:=(lean*.76+UP*.64).normalized()
	var left:=side*w
	for f in [p-left,p+left,mid-left*.57,mid+left*.57,tip]:
		positions.append(f)
		normals.append(n)
		seeds.append(p.x)
		seeds.append(p.y)
		seeds.append(p.z)
		seeds.append(delay)
	uvs.append_array([Vector2(-1,0),Vector2(1,0),Vector2(-1,.56),Vector2(1,.56),Vector2(0,1)])
	var base:=c.darkened(.65)
	colors.append_array([base,base,c.darkened(.17),c,c.lightened(.12)])
	indices.append_array([a,a+1,a+2,a+2,a+1,a+3,a+2,a+3,a+4])
	total+=1

func build(parent:Node3D,k:Kit,g:Ground):
	var m:=k.shader("plants/fescue",{"state":g.map})
	for block in 16:
		for off in 16:
			var i:=64*(block/4)+4*(block%4)+16*(off/4)+off%4
			var tile=g.cells[i]
			if tile[0]!="lawn" or tile[4]!=null: continue
			var center:=g.center(i)
			rng.seed=2261+i
			for cluster in 84:
				var point:=center+Vector3(rng.randf_range(-.496,.496),0,rng.randf_range(-.496,.496))
				if point.distance_to(Vector3(8,0,8))<1.447: continue
				point.y=Ground.level(point.x,point.z)-.005
				var pattern:=.57+.16*sin(point.x*5.+point.z*8.)+.203*cos(point.x*12.-point.z*1.8)
				var c:=Color(PALETTE[rng.randi()%PALETTE.size()])
				var delay:=rng.randf_range(.0,1.)
				for blade in 5:
					var a:=rng.randf_range(0.,TAU)
					var p:=point+Seed.radial(a)*.029
					p.x=clampf(p.x,center.x-.499,center.x+.499)
					p.z=clampf(p.z,center.z-.499,center.z+.499)
					grass(p,a+1.57,c,delay,rng.randf_range(.067,.128)*(.41+.9*pattern))
		if positions.is_empty(): continue
		var fields:=[]
		fields.resize(Mesh.ARRAY_MAX)
		fields[Mesh.ARRAY_VERTEX]=positions
		fields[Mesh.ARRAY_NORMAL]=normals
		fields[Mesh.ARRAY_COLOR]=colors
		fields[Mesh.ARRAY_TEX_UV]=uvs
		fields[Mesh.ARRAY_CUSTOM0]=seeds
		fields[Mesh.ARRAY_INDEX]=indices
		var mesh:=ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields,[],{},Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
		k.mesh(parent,mesh,Vector3.ZERO,m,false).name="Meadow%02d"%block
		positions.clear()
		indices.clear()
		normals.clear()
		seeds.clear()
		uvs.clear()
		colors.clear()
