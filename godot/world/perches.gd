extends RefCounted
## Perches ride the animated rig. Where a visitor actually rests, find the
## upper surface of the ceramic or gauntlet. Store that point in bone
## space, so later breaths and glances don't make the feet slide.
const UP=Vector3.UP
const JOINTS={"head":["Head"],"left":["LeftForeArm","LeftHand"],"right":["RightForeArm","RightHand"],"lap":["LeftUpLeg","LeftLeg","RightUpLeg","RightLeg","Hips"]}
var rig:Skeleton3D
var groups:={}
var body:Node3D

func joint(label:String)->Transform3D:
	var index:=rig.find_bone(label)
	return rig.global_transform*rig.get_bone_global_pose(index) if index>=0 else body.global_transform

func setup(hero):
	body=hero.body
	rig=body.find_child("*Skeleton*",true,false)
	for k in JOINTS: groups[k]={}
	var part:MeshInstance3D=body.find_child("bloombot_body",true,false)
	if not part or not part.skin or not rig: return
	# Cache only rigid triangles and only in the player's model.
	# No GPU readback and no need to skin the mesh on every frame.
	var skin:=part.skin
	for s in part.mesh.get_surface_count():
		var name:String=part.mesh.surface_get_material(s).resource_name
		if name.ends_with("_leaf") or name.ends_with("_bulb") or name.ends_with("_glow"): continue
		var arrays:=part.mesh.surface_get_arrays(s)
		var pts:PackedVector3Array=arrays[Mesh.ARRAY_VERTEX]
		var ids:PackedInt32Array=arrays[Mesh.ARRAY_INDEX]
		var bones:PackedInt32Array=arrays[Mesh.ARRAY_BONES]
		if bones.is_empty(): continue
		var stride:=bones.size()/pts.size()
		for i in range(0,ids.size(),3):
			var bone:=bones[ids[i]*stride]
			if bone!=bones[ids[i+1]*stride] or bone!=bones[ids[i+2]*stride]: continue
			var label:=String(skin.get_bind_name(bone))
			for key in JOINTS:
				if not label in JOINTS[key]: continue
				if key=="head" and not name.ends_with("_shell"): continue
				if not groups[key].has(label): groups[key][label]=[]
				var faces:Array=groups[key][label]
				var to_bone:=skin.get_bind_pose(bone)
				for j in 3: faces.append(to_bone*pts[ids[i+j]])

func find(point:Vector3,key:String,span:float)->Dictionary:
	var out:={}
	var high:=-INF
	for label in groups[key]:
		var pose:=joint(label)
		var inverse:=pose.affine_inverse()
		var ray:=inverse*(point+UP*span)
		var tip:=inverse*(point-UP*span)
		var faces:Array=groups[key][label]
		for i in range(0,faces.size(),3):
			var contact=Geometry3D.segment_intersects_triangle(ray,tip,faces[i],faces[i+1],faces[i+2])
			if contact==null: continue
			var world_point:Vector3=pose*contact
			if world_point.y>high:
				high=world_point.y
				out={"label":label,"local":contact}
	return out

func seat(entry:Dictionary,point:Dictionary)->Vector3:
	var turn:=body.global_rotation.y
	var name:String=entry.data.perch
	var v:Array=point.offset
	var offset:=Vector3(v[0],v[1],v[2]).rotated(UP,turn)
	if not point.has("bone"): return body.global_position+offset
	var base:=joint(point.bone)
	if not entry.has("grip"):
		var key:="head" if point.bone=="head_end" else "left" if name=="landOn" else "right" if name=="landOnR" else "lap"
		var from:=base.origin+offset
		if name=="lap": from+=Vector3.RIGHT.rotated(UP,turn)*.058
		# Keep the central antenna free for the light at its tip.
		if name in ["head","nest"]: from+=Vector3(.028,0.,.023).rotated(UP,turn)
		var grip:=find(from,key,.167)
		if grip.is_empty() and key in ["left","right","lap"]:
			for i in 6:
				grip=find(from+Vector3.FORWARD.rotated(UP,turn+TAU*i/6.)*.029,key,.186)
				if grip: break
		entry.grip=grip if grip else {"label":point.bone,"local":base.affine_inverse()*(base.origin+offset)}
	var anchor:Dictionary=entry.grip
	return joint(anchor.label)*anchor.local
