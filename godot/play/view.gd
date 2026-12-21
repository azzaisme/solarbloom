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
var walls:={}

# Cache just the occupied cells. A camera ray never needs to visit the
# hundreds of houses on the far side of the island.
func shelter(at:Vector3,half:Vector2,h:float):
	var box:=AABB(at-Vector3(half.x,.084,half.y),Vector3(half.x*2.,h+.125,half.y*2.)).grow(.036)
	for x in range(floori(box.position.x),ceili(box.end.x)):
		for z in range(floori(box.position.z),ceili(box.end.z)):
			var key:=Vector2i(x,z)
			if not walls.has(key):walls[key]=[]
			walls[key].append(box)

func inside_wall(p:Vector3)->bool:
	var key:=Vector2i(floori(p.x),floori(p.z))
	if not walls.has(key):return false
	for box in walls[key]:
		if box.has_point(p):return true
	return false

# When loading an outdoor save, prefer the open side of the doorstep.
# Subsequent orbits belong entirely to the player.
func doorstep(player:Vector3):
	if walls.is_empty():return
	var start:=player+UP*.435
	var room:=.0
	var best:=yaw
	for turn in [0.,PI,PI*.5,-PI*.5,PI*.25,-PI*.25,PI*.75,-PI*.75]:
		var angle:float=yaw+turn
		var dir:=Vector3(0,sin(pitch),cos(pitch)).rotated(UP,angle)
		var span:=.0
		for j in range(1,25):
			var pos:=start+dir*(arm*j/24.)
			if not clear_to(pos):
				# Leave the saved yaw alone on other terrain or when there
				# is already plenty of room to watch the whole character.
				if turn==.0 and (span>2.4 or not inside_wall(pos)):return
				break
			span=arm*j/24.
		if span>room:
			room=span
			best=angle
		if room>=arm-.001:break
	yaw=best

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
	if inside_wall(p):return false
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
	var wall_safe:=INF
	for j in range(1,49):
		var span:=j*arm/48.
		if on_bench and span<.599: continue
		if not clear_to(origin+dir*span):
			if inside_wall(origin+dir*span):wall_safe=maxf(.034,span-.155)
			safe=maxf(.81,span-.17)
			break
	current_arm=safe if snap or current_arm>safe else lerpf(current_arm,safe,1.-exp(-5.7*dt))
	var pos:=origin+dir*current_arm
	if wall_safe<current_arm:
		# Keep the lens outside the wall even when the player backs up
		# against it. The remaining distance lifts us over their sprout.
		var side:=Vector3(dir.x,.0,dir.z)*wall_safe
		pos=origin+side+UP*sqrt(maxf(.0,current_arm*current_arm-side.length_squared()))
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
