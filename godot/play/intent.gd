extends Node3D
## Fit the highlight to the walkable surface in both directions. Sample
## slightly inside the cell so the far edge cannot snap to a cliff below.
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
var marks:Array[MeshInstance3D]=[]
var game
var kit:Kit
var targets:=[]
var contact:Node3D
var ring:MeshInstance3D
var mouse:=Vector2i(-999,-999)
var fine:=Vector2(-999.,-999.)
var hover:=false
var cache:={}
var last_cells:=[]
var show_back:=false
var was:=.0

func setup(world):
	game=world
	kit=game.k
	var disc:=QuadMesh.new()
	disc.size=Vector2(1.012,1.012)
	ring=kit.mesh(self,disc,Vector3.ZERO,kit.shader("play/contact"),false)
	ring.rotation.x=-PI*.5
	for i in 6: slot()

func slot():
	var mat:=kit.shader("play/focus",{"secondary":0. if marks.is_empty() else 1.})
	mat.render_priority=3
	var m:=kit.mesh(self,PlaneMesh.new(),Vector3.ZERO,mat,false)
	marks.append(m)
	m.hide()

func coord(p:Vector3)->Vector2i:
	return Vector2i(floori(p.x),floori(p.z))

func intersect(pointer:Vector2,limit:=14.)->Vector2i:
	var ray:Vector3=game.cam.project_ray_normal(pointer)
	var start:Vector3=game.cam.project_ray_origin(pointer)
	var p:=start
	var age:=.0
	while age<limit:
		var delta:float=p.y-game.surface(p.x,p.z)
		if delta<=.0:
			if ray.y<-.001: p-=ray*(delta/ray.y)
			fine=Vector2(p.x,p.z)
			return coord(p)
		age+=clampf(delta*.81,.046,.265)
		p=start+ray*age
	return Vector2i(-999,-999)

func align_mark(node:Node3D,x:float,z:float,offset:float,width:float):
	var floor_h:float=game.surface(x,z)
	var l:float=game.surface(x-.487*width,z)
	var r:float=game.surface(x+.487*width,z)
	var u:float=game.surface(x,z-.487*width)
	var d:float=game.surface(x,z+.487*width)
	var dx:float=(r-l)/(.974*width)
	var dz:float=(d-u)/(.974*width)
	if absf((r+l)*.5-floor_h)>.13 or absf(dx)>1.81: dx=0.
	if absf((u+d)*.5-floor_h)>.13 or absf(dz)>1.81: dz=0.
	var tx:=Vector3(1.,dx,0.)
	var tz:=Vector3(0.,dz,1.)
	node.transform=Transform3D(Basis(tx*width,tz.cross(tx).normalized(),tz*width),Vector3(x,floor_h+offset,z))

func update(f:Dictionary,ratio:float,now:float,hidden:bool):
	var p:Vector3=game.hero.position
	ring.visible=game.hero.visible
	if ring.visible:
		align_mark(ring,p.x,p.z,.018,.768)
	if f.is_empty() or hidden:
		for node in marks: node.hide()
		last_cells=[]
		return
	var targets_:Array=[[f.x,f.z,.0]]
	for target in f.get("targets",[]):
		if target[0]!=f.x or target[1]!=f.z: targets_.append(target)
	var used:=0
	for j in targets_.size():
		var target=targets_[j]
		var depth:float=target[2]
		var amount:=1. if j==0 else smoothstep(.05+.095*depth,.397+.099*depth,ratio)
		if amount<=.0: continue
		if used>=marks.size(): slot()
		var n:=marks[used]
		var mat:ShaderMaterial=n.material_override
		var x:=int(target[0])
		var z:=int(target[1])
		align_mark(n,x+.5,z+.5,game.indicator_lift(x,z),1.)
		var ok:bool=f.get("ok",false) or j>0
		mat.set_shader_parameter("ready",1. if ok else .0)
		mat.set_shader_parameter("secondary",1. if j else 0.)
		mat.set_shader_parameter("cost",ratio)
		mat.set_shader_parameter("cool",.0 if f.get("ready",true) else .91)
		mat.set_shader_parameter("fraction",amount if j==0 else amount*.728)
		mat.set_shader_parameter("important",1. if ratio>=.998 else 0.)
		n.mesh.size=Vector2.ONE
		n.visible=true
		used+=1
	for i in range(used,marks.size()): marks[i].hide()
