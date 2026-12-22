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
var garden
var grove
# The camera leans this far around a trunk. The player's own aim, and the
# direction they walk, stay as they left them.
var swerve:=.0
var swerve_speed:=.0
var swerve_aim:=.0

func trunks(from_point:Vector3,to_point:Vector3)->Array:
	var out:=[]
	var seen:={}
	var steps:=ceili(from_point.distance_to(to_point)/.6)
	for i in steps+1:
		var p:=from_point.lerp(to_point,float(i)/steps)
		for x in [floori(p.x-.35),floori(p.x+.35)]:
			for z in [floori(p.z-.35),floori(p.z+.35)]:
				var key:=Vector2i(x,z)
				if seen.has(key): continue
				seen[key]=true
				if garden and garden.is_visible_in_tree() and garden.timber.has(key): out.append_array(garden.timber[key])
				if grove and grove.is_visible_in_tree() and grove.trees.has(key):
					var tree:Node3D=grove.trees[key]
					var foot:=tree.global_position
					var girth:float=tree.scale.x*tree.get_meta("stature",1.)
					out.append([foot,foot+UP*.72*girth,.055*girth])
	for b in world.obstacles:
		if not slim(b): continue
		var foot:=Vector3(b.p.x,b.get("bottom",.0),b.p.z)
		if Vector2(foot.x-from_point.x,foot.z-from_point.z).length()>7.6: continue
		out.append([foot,Vector3(foot.x,b.h,foot.z),maxf(b.r.x,b.r.y)])
	return out

# A lamp post or a column covers little of the view. The camera moves around
# it and keeps its distance.
func slim(b:Dictionary)->bool:
	return maxf(b.r.x,b.r.y)<.24

# The hedges between districts are solid, but there is usually a clear side.
func hedged(at:Vector3,eye:Vector3)->bool:
	if not banks: return false
	for i in range(1,15):
		if banks.blocked(at.lerp(eye,i/14.)): return true
	return false

# Clear space between the line of sight and the nearest trunk.
func daylight(from_point:Vector3,to_point:Vector3)->float:
	var gap:=INF
	var near:=from_point.move_toward(to_point,.24)
	if hedged(near,to_point): return .0
	for bar in trunks(near,to_point):
		var pair:=Geometry3D.get_closest_points_between_segments(near,to_point,bar[0],bar[1])
		gap=minf(gap,pair[0].distance_to(pair[1])-bar[2])
	return gap

func lean(at:Vector3,dt:float,snap:bool):
	var stance:=Vector3(0,sin(pitch),cos(pitch))*minf(arm,maxf(current_arm,1.3))
	var open:=daylight(at,at+stance.rotated(UP,yaw))
	# Once it has moved aside, wait for a clear margin before coming back.
	if open>(.2 if swerve_aim==.0 else .33): swerve_aim=.0
	elif swerve_aim==.0 or daylight(at,at+stance.rotated(UP,yaw+swerve_aim))<.18:
		var best:=INF
		var turn:=swerve_aim
		for i in range(1,9):
			for hand in [-1.,1.]:
				var angle:float=hand*i*.105
				var cost:=absf(angle)+(.0 if angle*swerve>=.0 else .3)
				if cost>=best: continue
				var eye:=at+stance.rotated(UP,yaw+angle)
				if daylight(at,eye)<.26 or not clear_to(eye): continue
				best=cost
				turn=angle
		swerve_aim=turn
	if snap:
		swerve=swerve_aim
		swerve_speed=.0
		return
	# A critically damped spring: it starts and stops gently at any frame rate.
	var w:=5.2
	var x:=swerve-swerve_aim
	var drift:=(swerve_speed+w*x)*dt
	var fade:=exp(-w*dt)
	swerve_speed=(swerve_speed-w*drift)*fade
	swerve=swerve_aim+(x+drift)*fade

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

func clear_to(p:Vector3,passing:=false)->bool:
	if inside_wall(p):return false
	if banks and banks.blocked(p): return false
	if utilities and p.y<utilities.clearance(p)+.082: return false
	if island:
		if p.y<island.foot(p.x,p.z)+.142: return false
	elif p.y<Ground.level(p.x,p.z)+.142: return false
	if not island and p.y<1.94 and (p.x<.5 or p.x>15.5 or p.z<.5): return false
	for b in world.obstacles:
		if p.y>b.h+.064 or passing and slim(b): continue
		if b.has("bottom") and p.y<b.bottom-.064: continue
		if b.name=="Rafters" and p.y<1.078: continue
		if world.surface_distance(p,b)<.093: return false
	return true

func follow(player:Vector3,dt:float,snap:=false,on_bench:=false):
	var center:=player+UP*.435
	origin=center if snap or center.distance_to(origin)>.93 else origin.lerp(center,1.-exp(-14.*dt))
	if shot>=0: return
	if on_bench: swerve=lerpf(swerve,.0,1.-exp(-4.*dt))
	else: lean(origin,dt,snap)
	var dir:=Vector3(0,sin(pitch),cos(pitch)).rotated(UP,yaw+swerve)
	var safe:=arm
	var wall_safe:=INF
	for j in range(1,49):
		var span:=j*arm/48.
		if on_bench and span<.599: continue
		if not clear_to(origin+dir*span,j<46):
			if inside_wall(origin+dir*span):wall_safe=maxf(.034,span-.155)
			safe=maxf(.81,span-.17)
			break
	# House walls stop the lens at once. Anything else draws it in quickly but
	# smoothly, so passing an object is never a cut.
	if snap: current_arm=safe
	elif wall_safe<current_arm: current_arm=minf(current_arm,safe)
	else: current_arm=lerpf(current_arm,safe,1.-exp(-(11. if current_arm>safe else 3.4)*dt))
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
