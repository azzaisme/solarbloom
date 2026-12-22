extends RefCounted
## The brush follows the skin. Store the two-dimensional lay of the fur,
## down or scales in bind space, once per species, before the joints move.
## Keep the fish's painted UVs, eyelids and the separate flight surfaces.
const Eyes=preload("res://wildlife/eyes.gdshader")
const Surface=preload("res://wildlife/satin.gdshader")
const PLUMAGE=["duck","heron","pigeon","kingfisher","songbird","owl","magpie"]
const FISH=["koi","rainbow-minnow","golden-carp"]
const WINGS=["butterfly","swallowtail"]
const FUR=["fox","fawn","badger","hedgehog","squirrel","otter","rabbit","sleeping-cat","bumblebee"]
const SHEEN={
	"magpie":Color("2778ad"),"kingfisher":Color("14aec1"),"pigeon":Color("3d9885"),
	"swallowtail":Color("288fb9"),"rainbow-minnow":Color("62cfe0"),"golden-carp":Color("ffbc48"),
	"koi":Color("fcdbc9"),"heron":Color("6874a4")
}
var stock:={}
var glass:=ShaderMaterial.new()

func _init():
	glass.shader=Eyes

static func animal(tag:String)->bool:
	return tag=="frog" or tag in PLUMAGE or tag in FISH or tag in WINGS or tag in FUR

func finish(tag:String,source:StandardMaterial3D,wing:bool)->ShaderMaterial:
	var m:=ShaderMaterial.new()
	m.shader=Surface
	var shape:=0
	if tag in PLUMAGE: shape=1
	if tag in FISH: shape=2
	if tag in WINGS: shape=3
	if tag=="frog": shape=4
	if tag=="bumblebee": shape=5
	m.set_shader_parameter("kind",shape)
	m.set_shader_parameter("flight_feathers",wing)
	if source.albedo_texture: m.set_shader_parameter("markings",source.albedo_texture)
	if tag in SHEEN:
		m.set_shader_parameter("sheen",SHEEN[tag])
		m.set_shader_parameter("silk",.56 if tag=="heron" else 1.)
	if tag=="songbird": m.set_shader_parameter("chestnut",.987)
	if tag=="sleeping-cat": m.set_shader_parameter("chestnut",.74)
	if tag=="frog": m.set_shader_parameter("dye",Color("d1dcbe"))
	if tag=="butterfly": m.set_shader_parameter("chestnut",.851)
	if tag=="magpie": m.set_shader_parameter("dye",Color("dee5ee"))
	if tag=="otter": m.set_shader_parameter("sleek",.64)
	if tag=="hedgehog": m.set_shader_parameter("bristle",.94)
	if tag=="pigeon": m.set_shader_parameter("neck",true)
	if tag=="owl": m.set_shader_parameter("plume",.131)
	if tag=="duck": m.set_shader_parameter("plume",.118)
	if tag in ["squirrel","fox","fawn"]: m.set_shader_parameter("dye",Color("f1d3cc"))
	return m

func weave(tag:String,base:Mesh)->ArrayMesh:
	var out:=ArrayMesh.new()
	var box:=base.get_aabb()
	var height:=maxf(.001,box.size.y)
	for i in base.get_surface_count():
		var a:=base.surface_get_arrays(i)
		var src:Material=base.surface_get_material(i)
		var cloth:=src
		if src is StandardMaterial3D and a[Mesh.ARRAY_COLOR]!=null:
			if "eyes" in src.resource_name or src.resource_name=="daylight":
				cloth=glass
			else:
				var points:PackedVector3Array=a[Mesh.ARRAY_VERTEX]
				var lay:=PackedVector2Array()
				lay.resize(points.size())
				for j in points.size():
					var p:Vector3=(points[j]-box.position)/box.size
					if tag in FISH: lay[j]=Vector2(p.z,p.y)
					elif tag in WINGS: lay[j]=Vector2(p.x,p.z)
					else:
						var x:float=points[j].x/height
						# Fur grows away from the nose, around the shoulder and
						# down the flanks. This coordinate never slides on a turn.
						lay[j]=Vector2(p.z+.294*x,p.y-.161*x+.18*p.z*(1.-p.z))
				a[Mesh.ARRAY_TEX_UV2]=lay
				cloth=finish(tag,src,i>0 and tag in PLUMAGE)
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
		out.surface_set_material(i,cloth)
	return out

func dress(model:Node3D,tag:String):
	for part in model.find_children("*","MeshInstance3D",true,false):
		var base:Mesh=part.mesh
		if not stock.has(base): stock[base]=weave(tag,base)
		part.mesh=stock[base]
		part.extra_cull_margin=.481

static func tint(model:Node3D,dye:Color):
	for part in model.find_children("*","MeshInstance3D",true,false):
		for i in part.mesh.get_surface_count():
			var source=part.mesh.surface_get_material(i)
			if source is ShaderMaterial and source.shader==Surface:
				var m:ShaderMaterial=source.duplicate()
				m.set_shader_parameter("dye",dye)
				part.set_surface_override_material(i,m)
