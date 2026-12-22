extends RefCounted
## One draw per shared design in a small patch of the island. Only the
## visible prefix is drawn. Updating a single bed never rebuilds its peers.
const SIDE=14
const UP=Vector3.UP
const Sap=preload("res://plants/sprout.gd")
var lots:={}
var base:ShaderMaterial
var leaves:ShaderMaterial
var count:=0

func register(key:Vector2i,kind:String,variant:int,p:Vector3,spin:float)->Dictionary:
	var section:=Vector2i(floori(key.x/float(SIDE)),floori(key.y/float(SIDE)))
	var name_of_set:=kind+str(variant)
	var tag:=name_of_set+str(section)
	if not lots.has(tag):lots[tag]={"members":[],"drawing":name_of_set}
	var members:Array=lots[tag].members
	var item:={"kind":kind,"key":key,"transform":Transform3D(Basis(UP,spin),p),
		"awake":false,"clear":false,"since":-30.,"slot":-1,"growth_slot":-1,"batch":tag}
	members.append(item)
	count+=1
	return item

func assemble(game,designs:Dictionary):
	base=game.k.shader("world/street",{"copse":true})
	leaves=Sap.growth(.0,1.32)
	leaves.set_shader_parameter("copse",true)
	for batch in lots.values():
		var pair:Array=designs[batch.drawing]
		var count_in_batch:int=batch.members.size()
		var patch:=AABB(batch.members[0].transform.origin,Vector3.ZERO)
		for item in batch.members:patch=patch.expand(item.transform.origin)
		for i in pair.size():
			var group:=MultiMesh.new()
			group.transform_format=MultiMesh.TRANSFORM_3D
			group.use_custom_data=true
			group.use_colors=true
			group.mesh=pair[i]
			group.instance_count=count_in_batch
			for i0 in count_in_batch:group.set_instance_color(i0,Color.WHITE)
			group.visible_instance_count=0
			group.custom_aabb=patch.grow(1.24).expand(patch.end+UP*2.89)
			var node:=MultiMeshInstance3D.new()
			node.multimesh=group
			node.name=batch.drawing
			node.visibility_range_end=18. if i==1 else 28.
			node.visibility_range_end_margin=1.
			node.set_layer_mask_value(4,true)
			node.material_override=leaves if i else base
			node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if i==1 else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			game.towns.add_child(node)
			batch["growth" if i else "base"]={"mesh":group,"visible":[],"attr":"growth_slot" if i else "slot"}

func update(row:Dictionary,awake:bool,clear:bool,cell:Dictionary,now:float,loading:bool):
	if loading or awake!=row.awake:row.since=now
	row.awake=awake
	row.clear=clear
	var batch:Dictionary=lots[row.batch]
	# Two parts keep sub-frame timing in the half-floats on Compatibility
	# even when a garden has been running for an afternoon.
	var epoch:=floorf(row.since/16.)
	var life:=.0
	if awake:life=.21 if cell.get("wilt",false) else .64 if cell.get("thirsty",false) else 1.
	row.state=Color(epoch,row.since-epoch*16.,life,fposmod(row.key.x*.81+row.key.y*.413,TAU))
	apply(batch.base,row,clear)
	if batch.has("growth"):apply(batch.growth,row,clear and awake)

func apply(part:Dictionary,row:Dictionary,active:bool):
	var key:String=part.attr
	var slot:int=row[key]
	var mesh:MultiMesh=part.mesh
	var visible:Array=part.visible
	if not active:
		if slot<0:return
		var last:Dictionary=visible.pop_back()
		if slot<visible.size():
			last[key]=slot
			visible[slot]=last
			mesh.set_instance_transform(slot,last.transform)
			mesh.set_instance_custom_data(slot,last.state)
		row[key]=-1
		mesh.visible_instance_count=visible.size()
		return
	if slot<0:
		slot=visible.size()
		row[key]=slot
		visible.append(row)
		mesh.set_instance_transform(slot,row.transform)
		mesh.visible_instance_count=visible.size()
	mesh.set_instance_custom_data(slot,row.state)
