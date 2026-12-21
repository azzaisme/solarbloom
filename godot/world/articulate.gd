extends RefCounted
## The island GLBs were baked for a static scene. Give a complete connected
## shell a pivot without pulling on neighbours, even across a UV seam. Keep
## its indexed normals, tangents, UVs and the original imported materials.
static func find(roots:PackedInt32Array,i:int)->int:
	while roots[i]!=i:
		roots[i]=roots[roots[i]]
		i=roots[i]
	return i

static func add(out:ArrayMesh,source:Array,indices:PackedInt32Array,mat:Material):
	if indices.is_empty(): return
	var a:=source.duplicate()
	a[Mesh.ARRAY_INDEX]=indices
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
	out.surface_set_material(out.get_surface_count()-1,mat)

# Pivot and selector coordinates are in metres relative to the building's
# origin. Parents do not have to be uniformly scaled.
static func detach(parent:Node3D,model:MeshInstance3D,pivot:Vector3,select:Callable)->Node3D:
	var original:=model.mesh
	var xf:=parent.global_transform.affine_inverse()*model.global_transform
	var solid:=ArrayMesh.new()
	var moving:=ArrayMesh.new()
	for i in original.get_surface_count():
		var source:=original.surface_get_arrays(i)
		var vertices:PackedVector3Array=xf*source[Mesh.ARRAY_VERTEX]
		var index:PackedInt32Array=source[Mesh.ARRAY_INDEX]
		if index.is_empty():
			for j in vertices.size(): index.append(j)
		var welded:={}
		var roots:=PackedInt32Array()
		for j in vertices.size():
			var point:=vertices[j].snappedf(.00005)
			if not welded.has(point): welded[point]=j
			roots.append(welded[point])
		for j in range(0,index.size(),3):
			var a:=find(roots,index[j])
			roots[find(roots,index[j+1])]=a
			roots[find(roots,index[j+2])]=a
		var bounds:={}
		for j in vertices.size():
			var id:=find(roots,j)
			if bounds.has(id): bounds[id]=bounds[id].expand(vertices[j])
			else: bounds[id]=AABB(vertices[j],Vector3.ZERO)
		var wanted:={}
		for id in bounds:
			if select.call(bounds[id]): wanted[id]=true
		var keep:=PackedInt32Array()
		var part:=PackedInt32Array()
		for j in index:
			if wanted.has(find(roots,j)): part.append(j)
			else: keep.append(j)
		add(solid,source,keep,original.surface_get_material(i))
		add(moving,source,part,original.surface_get_material(i))
	if moving.get_surface_count()==0 or solid.get_surface_count()==0: return null
	model.mesh=solid
	var joint:=Node3D.new()
	parent.add_child(joint)
	joint.position=pivot
	var piece:=MeshInstance3D.new()
	joint.add_child(piece)
	piece.mesh=moving
	piece.transform=joint.transform.affine_inverse()*xf
	piece.layers=model.layers
	piece.cast_shadow=model.cast_shadow
	piece.visibility_range_end=model.visibility_range_end
	return joint
