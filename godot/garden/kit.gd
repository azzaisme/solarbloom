extends RefCounted

const Instinct=preload("res://wildlife/instinct.gd")
const Coat=preload("res://wildlife/coat.gd")
var pelage:=Coat.new()
var paints := {}
var profiles := {}
var cube := BoxMesh.new()
var globe := SphereMesh.new()
var pipe := CylinderMesh.new()
var lights := []
var stone := StandardMaterial3D.new()
var dirt := StandardMaterial3D.new()

func _init():
	globe.radial_segments=16
	globe.rings=9
	pipe.radial_segments=16
	pipe.rings=1

func put(parent,obj,pos:=Vector3.ZERO):
	parent.add_child(obj)
	obj.position=pos
	return obj

func group(parent,label:String,p:=Vector3.ZERO)->Node3D:
	var n:=Node3D.new()
	n.name=label
	return put(parent,n,p)

func model(parent,id:String,pos:Vector3,size:=1.,angle:=0.)->Node3D:
	var obj:Node3D=put(parent,load("res://art/"+id+".glb").instantiate(),pos)
	var tag:=id.get_file()
	if Coat.animal(tag) and (id.begins_with("visitors/") or id.begins_with("island/")):
		pelage.dress(obj,tag)
		obj.set_meta("instinct",Instinct.new(obj,tag))
	elif id.begins_with("park/") or id.begins_with("visitors/") or id.begins_with("island/"):
		for piece in obj.find_children("*","MeshInstance3D",true,false):
			for surface in piece.mesh.get_surface_count():
				var paint_layer=piece.mesh.surface_get_material(surface)
				if not paint_layer is StandardMaterial3D or not (piece.mesh.surface_get_format(surface)&Mesh.ARRAY_FORMAT_COLOR): continue
				paint_layer.vertex_color_use_as_albedo=true
				paint_layer.vertex_color_is_srgb=false
	obj.scale*=size
	obj.rotation.y=angle
	return obj

func paint(c)->Material:
	if c is Material: return c
	if paints.has(c): return paints[c]
	var m:=StandardMaterial3D.new()
	m.albedo_color=Color(c) if c is String else c
	m.roughness=.85
	if m.albedo_color.a<.999:
		m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	paints[c]=m
	return m

func bright(c:String,emission:float)->StandardMaterial3D:
	var m:=StandardMaterial3D.new()
	m.albedo_color=Color(c)
	m.emission_enabled=true
	m.emission=m.albedo_color
	m.emission_energy_multiplier=emission
	return m

func shader(file:String,args:Dictionary={})->ShaderMaterial:
	var m:=ShaderMaterial.new()
	m.shader=load("res://"+file+".gdshader")
	for k in args: m.set_shader_parameter(k,args[k])
	return m

func mesh(parent,m:Mesh,p:Vector3,c=null,casts:=true)->MeshInstance3D:
	var obj:MeshInstance3D=put(parent,MeshInstance3D.new(),p)
	obj.mesh=m
	if c!=null: obj.material_override=paint(c)
	if not casts: obj.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return obj

func shape(parent,m:Mesh,p:Vector3,dims:Vector3,c,casts:=true)->MeshInstance3D:
	var obj:=mesh(parent,m,p,c,casts)
	obj.scale=dims
	return obj

func box(parent,p:Vector3,dims:Vector3,c,casts:=true)->MeshInstance3D:
	return shape(parent,cube,p,dims,c,casts)

func ball(parent,p:Vector3,dims:Vector3,c,casts:=true)->MeshInstance3D:
	return shape(parent,globe,p,dims,c,casts)

func rod(parent,a:Vector3,b:Vector3,w:float,c,casts:=true)->MeshInstance3D:
	var v:=b-a
	var obj:=shape(parent,pipe,(a+b)*.5,Vector3(w,v.length()*.5,w),c,casts)
	obj.quaternion=Quaternion(Vector3.UP,v.normalized())
	return obj

func lathe(parent,p:Vector3,profile:Array,c,segments:=48)->MeshInstance3D:
	# An alternating list of radius and height pairs, from the foot upwards.
	var key:=[segments,profile]
	if profiles.has(key): return mesh(parent,profiles[key],p,c)
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(0,profile.size(),2):
		for j in segments:
			var a:=TAU*j/segments
			st.add_vertex(Vector3(cos(a)*profile[i],profile[i+1],sin(a)*profile[i]))
			if i>0:
				var n:=i/2*segments+j
				var q:=i/2*segments+(j+1)%segments
				for k in [n-segments,q-segments,n,n,q-segments,q]: st.add_index(k)
	st.generate_normals()
	var surface:=st.commit()
	profiles[key]=surface
	return mesh(parent,surface,p,c)

# Batch fixed fittings with identical geometry and finishes. Relative transforms
# let the tracker head and fountain assemblies continue moving as units.
func instance_fittings(parent:Node3D,deep:=false,static_parts:=false):
	var pieces:=parent.find_children("*","MeshInstance3D",deep,false)
	var groups:={}
	for obj in pieces:
		if not static_parts and obj.mesh!=globe and obj.mesh!=pipe and obj.mesh!=cube and not obj.mesh in profiles.values(): continue
		var key:=[obj.mesh,obj.material_override,obj.cast_shadow]
		if not groups.has(key): groups[key]=[]
		groups[key].append(obj)
	for key in groups:
		var parts:Array=groups[key]
		if parts.size()<3: continue
		var shared:=MultiMesh.new()
		shared.transform_format=MultiMesh.TRANSFORM_3D
		shared.mesh=key[0]
		shared.instance_count=parts.size()
		var xf:=parent.global_transform.affine_inverse()
		for i in parts.size():
			shared.set_instance_transform(i,xf*parts[i].global_transform)
			parts[i].free()
		var holder:=MultiMeshInstance3D.new()
		holder.multimesh=shared
		holder.material_override=key[1]
		holder.cast_shadow=key[2]
		parent.add_child(holder)
