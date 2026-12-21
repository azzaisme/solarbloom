extends Camera3D
const Props=preload("res://garden/structures.gd")
const Ground=preload("res://garden/terrain.gd")
const UP=Vector3.UP
# All camera coordinates are relative to the same park datum as the browser.
const VIEWS=[
	[Vector3(8,3,15.5),Vector3(5.35,.67,9.7),46],
	[Vector3(4.5,2.3,14.8),Vector3(5.45,.8,8.8),45],
	[Vector3(6.696,.657,10.045),Vector3(5.65,.473,11.53),41],
	[Vector3(6.99,1.53,13.4),Vector3(4.7,.85,10.53),53],
	[Vector3(8,20,8.1),Vector3(8,0,8),46],
	[Vector3(11.6,1.84,12.2),Vector3(7.45,.85,8.38),50],
	[Vector3(9.5,3.3,2.8),Vector3(7.6,.74,10.9),48],
	[Vector3(13.7,1.72,8.36),Vector3(4.5,.87,8.8),49],
	[Vector3(2.2,.88,8),Vector3(7.1,.9,8),55],
	[Vector3(4.6,.9,13.8),Vector3(2.2,.14,11.78),48],
	[Vector3(4.36,.81,10.76),Vector3(4.85,.83,8.92),53],
	[Vector3(10.18,1.63,10.07),Vector3(8,.82,8),41]]
const REEL=[0,3,2,10,8,11,9,4]
var shot:=-1
var pitch:=.443
var yaw:=.337
var arm:=4.12
var current_arm:=4.12
var origin:=Vector3.ZERO
var banks:Node3D
var utilities:Node3D
var world:Props
var island:Node3D
var focus:=Vector3.ZERO

func from(i:int):
	shot=i
	if i<0: return
	place(VIEWS[i][0],VIEWS[i][1],VIEWS[i][2])

func cycle():
	var i:=REEL.find(shot)
	from(REEL[i+1] if i<REEL.size()-1 else -1)

func place(pos:Vector3,target:Vector3,angle:float):
	fov=angle
	position=pos
	look_at(target)
	focus=target

func orbit(motion:Vector2,zoom:float=0.):
	if motion.length()>.0001 or zoom!=0.: shot=-1
	yaw-=motion.x
	pitch=clampf(pitch+motion.y,.103,1.29)
	arm=clampf(arm+zoom,1.28,7.)

func clear_to(p:Vector3)->bool:
	if banks and banks.blocked(p): return false
	if utilities and p.y<utilities.clearance(p)+.082: return false
	if island:
		if p.y<island.foot(p.x,p.z)+.142: return false
	elif p.y<Ground.level(p.x,p.z)+.142: return false
	if not island and p.y<1.94 and (p.x<.5 or p.x>15.5 or p.z<.5): return false
	for b in world.obstacles:
		if p.y>b.h+.064: continue
		if b.has("bottom") and p.y<b.bottom-.064: continue
		if b.name=="Rafters" and p.y<1.078: continue
		if world.surface_distance(p,b)<.093: return false
	return true

func follow(player:Vector3,dt:float,snap:=false,on_bench:=false):
	var center:=player+UP*.435
	origin=center if snap or center.distance_to(origin)>.93 else origin.lerp(center,1.-exp(-14.*dt))
	if shot>=0: return
	var dir:=Vector3(0,sin(pitch),cos(pitch)).rotated(UP,yaw)
	var safe:=arm
	for j in range(3,49):
		var span:=j*arm/48.
		if on_bench and span<.599: continue
		if not clear_to(origin+dir*span):
			safe=maxf(.81,span-.17)
			break
	current_arm=safe if snap or current_arm>safe else lerpf(current_arm,safe,1.-exp(-5.7*dt))
	var pos:=origin+dir*current_arm
	pos.y=maxf(pos.y,(island.foot(pos.x,pos.z) if island else Ground.level(pos.x,pos.z))+.16)
	place(pos,origin,lerpf(63.,49.,smoothstep(.84,2.174,current_arm)))

var macro_lens:MeshInstance3D
var optics:ShaderMaterial

func _ready():
	optics=ShaderMaterial.new()
	optics.shader=preload("res://play/macro.gdshader")
	optics.render_priority=-115
	var screen:=QuadMesh.new()
	screen.size=Vector2(2,2)
	macro_lens=MeshInstance3D.new()
	macro_lens.name="Vine lens"
	macro_lens.mesh=screen
	macro_lens.material_override=optics
	macro_lens.position=Vector3.FORWARD
	macro_lens.extra_cull_margin=2.
	macro_lens.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	macro_lens.hide()
	add_child(macro_lens)

func close_focus(on:bool):
	var depth:=position.distance_to(focus)
	macro_lens.visible=on and depth<2.6
	if not macro_lens.visible: return
	optics.set_shader_parameter("distance_to_film",depth)
	optics.set_shader_parameter("aperture",1.-smoothstep(.73,2.6,depth))
