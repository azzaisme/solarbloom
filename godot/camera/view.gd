extends RefCounted
## Save the play camera, pose and live sky as a single visit. Our light
## overrides never advance the garden or change what the panels supply.
const UP=Vector3.UP
const Z=Vector3.BACK
const MASK=1<<18
const FRAMING=["frame","grid","quality","blur"]
var game
var film:ColorRect
var rig:Skeleton3D
var cam:Camera3D
var library:Dictionary
var saved:Dictionary
var body:Dictionary
var sky:={}
var settings:={"frame":0,"grid":0,"quality":0,"blur":.39}
var radius:=4.2
var yaw:=.0
var pitch:=.38
var center:Vector3
var from:=Vector3.ZERO
var posed:=-1
var age:=.0
var locked:=false
var target:Node3D
var actor:Dictionary={}
var joints:={}
var base_pose:={}

func setup(root):
	game=root
	cam=game.cam
	rig=game.hero.body.find_child("*Skeleton*",true,false)
	film=ColorRect.new()
	game.add_child(film)
	film.z_index=21
	film.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	film.mouse_filter=Control.MOUSE_FILTER_IGNORE
	film.material=game.k.shader("camera/film")
	film.hide()
	# The auxiliary relief camera alone sees the normal and depth pass.
	cam.cull_mask&=~MASK

func pose_of_bot()->Dictionary:
	var h=game.hero
	joints.clear()
	if rig:
		for i in rig.get_bone_count(): joints[i]=rig.get_bone_pose(i)
	return {"yaw":h.body.rotation.y,"show":h.visible,"pose":h.pose,"clip":h.anim.assigned_animation,
		"head":h.anim.current_animation_position,"pace":h.pace,"face":h.face.uv1_offset.x,"energy":h.glow.light_energy}

func ready(lesson:bool):
	library=game.link.call_sim({"op":"camera"})
	body=pose_of_bot()
	saved={"framing":[settings.frame,settings.grid],"transform":cam.transform,"focus":cam.focus,"fov":cam.fov,"shot":cam.shot,"macro":cam.macro_lens.visible,
		"intent":game.intent.visible,"field":game.field.visible,"guide":game.guide.visible,"hidden":game.hidden,
		"sky":game.sun.day,"dawn":game.sun.dawn,"vfx":game.vfx.visible,"time":game.t}
	from=game.hero.position
	age=.0
	locked=false
	target=null
	actor={}
	posed=-1
	var opts:={"hide":false,"freeze":true,"pose":0,"face":0,"look":false,"dof":false,"focus":.0,
		"time":-1,"weather":0,"filter":0,"ev":.0,"vignette":.0,"roll":.0}
	settings.merge(opts,true)
	reset()
	if lesson and game.towns.actors.has("tide"):
		actor=game.towns.actors.tide
		target=actor.model
		center=target.position.lerp(from,.5)+UP*.427
		var side:Vector3=(target.position-from)*Vector3(1,0,1)
		yaw=atan2(side.z,-side.x)
		if (Z.rotated(UP,yaw)).x>0.: yaw+=PI
		pitch=.117
		radius=clampf(1.512+side.length()*.312,1.781,3.44)
		settings.grid=0
		settings.frame=0
		settings.dof=true
		settings.blur=.72
		settings.look=true
		settings.lens=40.
		settings.pose=2
		settings.face=1
		saved.tide=target.rotation.y
		target.rotation.y=atan2((center.x+sin(yaw)*radius)-target.position.x,(center.z+cos(yaw)*radius)-target.position.z)
	game.field.hide()
	game.intent.hide()
	game.guide.hide()
	game.vfx.hide()
	game.hidden=true
	sky={}
	film.show()
	draw_view()

func reset():
	center=saved.focus
	var to:Vector3=saved.transform.origin-center
	if to.length_squared()<.2:
		center=game.hero.position+UP*.42
		to=saved.transform.origin-center
	yaw=atan2(to.x,to.z)
	radius=clampf(to.length(),.58,12.)
	pitch=clampf(asin(clampf(to.normalized().y,-1.,1.)),-.244,1.454)
	settings.lens=saved.fov
	settings.roll=.0
	settings.focus=.0

func restore_bot():
	var h=game.hero
	h.visible=body.show
	h.body.rotation.y=body.yaw
	if posed!=0 and body.clip!="" and h.anim.has_animation(body.clip):
		h.anim.play(body.clip,.0)
		h.anim.seek(body.head,true)
		h.pose=body.pose
		h.pace=body.pace
		for i in joints: rig.set_bone_pose(i,joints[i])
	h.face.uv1_offset.x=body.face
	h.glow.light_energy=body.energy
	posed=-1

func finish():
	film.hide()
	restore_bot()
	if saved.has("tide"):
		if is_instance_valid(target): target.rotation.y=saved.tide
		settings.frame=saved.framing[0]
		settings.grid=saved.framing[1]
	game.hidden=saved.hidden
	game.field.visible=saved.field
	game.guide.visible=saved.guide
	game.intent.visible=saved.intent
	game.vfx.visible=saved.vfx
	cam.macro_lens.hide()
	cam.transform=saved.transform
	cam.focus=saved.focus
	cam.fov=saved.fov
	cam.shot=saved.shot
	if saved.macro: cam.close_focus(true)
	sky={}
	if not game.house.inside: light({})
	actor={}
	target=null
	saved.clear()

func override_sky():
	var f:int=settings.time
	var w:int=settings.weather
	sky={} if w==0 and f<0 else game.link.call_sim({"op":"photoLight","face":f,"row":w})
	light(sky)

func light(value:Dictionary):
	if game.house.inside: return
	var moment:Dictionary=game.info.duplicate()
	moment.merge(value,true)
	var sun=game.sun
	sun.day=moment.sun
	sun.dawn=clampf(1.-absf(6.8-float(moment.hour))*.39,.0,1.)*.691
	sun.update(game.t,.0)
	game.climate.tick(.0,game.t,moment)
	game.coast.update_reflections(sun.dawn,sun.day,sun.direction)
	game.props.update(game.t,sun.day,sun.direction)
	game.repose.repair_pose()
	game.fountain.seek(game.t,sun.day,sun.direction)
	game.pond.seek(game.t,sun.day,sun.direction)
	game.gridview.tick(game.t,.0)

func turn(delta:Vector2):
	yaw-=delta.x
	pitch=clampf(pitch+delta.y,-.372,1.504)

func pan(delta:Vector2,height:=.0):
	var move:=Vector3(delta.x,height,delta.y).rotated(UP,yaw)
	var distance:=minf(3.5,radius*.78)
	center+=move*maxf(.818,distance)
	if game.house.inside:
		var r:float=game.house.data.room
		center=center.clamp(Vector3(.119,400.089,.119),Vector3(r-.119,402.53,r-.119))
	else:
		center=center.clamp(Vector3(game.land.lo,-4.,game.land.lo),Vector3(game.land.hi,81.,game.land.hi))

func zoom(delta:float):
	radius=clampf(radius*pow(1.132,delta),.484,maxf(15.5,radius))

func bend(id:String,delta:Basis):
	if not rig: return
	var i:=rig.find_bone(id)
	if i<0: return
	var parent:=rig.get_bone_parent(i)
	var base:=rig.get_bone_global_pose(parent).basis.orthonormalized()
	var oriented:=base.inverse()*delta*base*Basis(rig.get_bone_pose_rotation(i))
	rig.set_bone_pose_rotation(i,oriented.get_rotation_quaternion().normalized())

func portrait():
	var h=game.hero
	h.visible=body.show and not settings.hide
	if not h.visible:
		h.glow.light_energy=.0
		return
	h.glow.light_energy=body.energy
	var dir:Vector3=cam.position-h.position
	h.body.rotation.y=atan2(dir.x,dir.z) if settings.look else body.yaw
	var stance:int=settings.pose
	if stance!=posed:
		if stance==0 and posed>0:
			restore_bot()
			h.body.rotation.y=atan2(dir.x,dir.z) if settings.look else body.yaw
		posed=stance
		if stance>0:
			var which:String=["idle","cheer","idle","pulse"][stance]
			h.anim.play(which,.0)
			h.anim.seek(h.anim.current_animation_length*[.0,.37,.21,.361][stance],true)
			# An animation need not key every joint. Reuse the unmodified
			# pose so a hand or head tilt never accumulates across frames.
			base_pose.clear()
			if rig:
				for i in rig.get_bone_count(): base_pose[i]=rig.get_bone_pose(i)
	if stance==2 and rig:
		for i in base_pose: rig.set_bone_pose(i,base_pose[i])
		var wave:=.0 if game.option("motion",false) else .329*cos(age*5.4)
		bend("LeftArm",Basis(Z,1.485))
		bend("LeftForeArm",Basis(Z,.724+wave)*Basis(Vector3.RIGHT,.259))
		bend("Head",Basis(Z,-.094))
	h.face.uv1_offset.x=body.face if settings.face==0 else (settings.face-1)/7.

func focus_distance()->float: return radius if settings.focus<.01 else settings.focus

func area(bounds:Vector2i)->Rect2i:
	var ratio:float=library.ratios[settings.frame]
	if ratio<=.0: return Rect2i(Vector2i.ZERO,bounds)
	var w:=mini(bounds.x,roundi(bounds.y*ratio))
	var h:=mini(bounds.y,roundi(w/ratio))
	return Rect2i((bounds.x-w)/2,(bounds.y-h)/2,w,h)

func grade(mat:ShaderMaterial,bounds:Vector2i):
	mat.set_shader_parameter("film",Vector2(area(bounds).size)/Vector2(bounds))
	mat.set_shader_parameter("tint",settings.filter)
	mat.set_shader_parameter("stops",settings.ev)
	mat.set_shader_parameter("corners",settings.vignette)

func draw_view():
	var axis:=Vector3(.0,sin(pitch),cos(pitch)).rotated(UP,yaw)
	var eye:=center+axis*radius
	var floor_h:float=game.surface(eye.x,eye.z)
	if not game.house.inside: eye.y=maxf(eye.y,minf(center.y+.02,floor_h+.09))
	else: eye.y=maxf(400.108,eye.y)
	cam.place(eye,center,settings.lens)
	cam.rotate_object_local(Vector3.FORWARD,deg_to_rad(settings.roll))
	if settings.dof:
		cam.optics.set_shader_parameter("distance_to_film",focus_distance())
		cam.optics.set_shader_parameter("aperture",.214+2.288*settings.blur)
	cam.macro_lens.visible=settings.dof
	grade(film.material,Vector2i(game.get_viewport().get_visible_rect().size))
	portrait()
	game.house.refresh_view()
	game.climate.show_precipitation(game.house.inside)

func live(dt:float):
	if locked: return
	age+=dt
	if not settings.freeze:
		restore_bot()
		game.world_frame(dt,true)
		body=pose_of_bot()
		if sky: override_sky()
		game.intent.hide()
		game.guide.hide()
		game.vfx.hide()
	draw_view()

# Both readbacks see the same world with the shutter closed. An auxiliary
# viewport omits the interface, renders double-size at native resolution
# and captures view normals and logarithmic depth at pencil resolution.
func bounds(multiplier:=1.)->Vector2i:
	var size:=Vector2(game.get_window().size)
	var factor:=minf(multiplier,float(library.sizes)/maxf(size.x,size.y))
	return Vector2i((size*factor).round()).max(Vector2i.ONE)

func exposure(depth:bool,limit:=.0)->Image:
	var size:=bounds(2. if settings.quality else 1.)
	if limit>.0: size=Vector2i((Vector2(size)*minf(1.,limit/maxi(size.x,size.y))).round())
	var plate:=SubViewport.new()
	plate.disable_3d=false
	plate.size=size
	plate.render_target_clear_mode=SubViewport.CLEAR_MODE_ALWAYS
	plate.render_target_update_mode=SubViewport.UPDATE_DISABLED
	if not depth:
		# Several pictures of the same moment, each a hair apart, add up to one
		# with clean edges. The shaders for this are already in use on screen.
		game.pace.smooth(plate,1.)
		plate.fsr_sharpness=.6
		plate.mesh_lod_threshold=.5
	game.add_child(plate)
	var lens:=Camera3D.new()
	plate.add_child(lens)
	lens.environment=cam.environment if not depth else null
	lens.attributes=cam.attributes if not depth else null
	lens.fov=cam.fov
	lens.near=cam.near
	lens.far=cam.far
	lens.cull_mask=cam.cull_mask
	lens.keep_aspect=cam.keep_aspect
	lens.transform=cam.global_transform
	lens.current=true
	if depth:
		lens.cull_mask|=MASK
		var cover:=QuadMesh.new()
		cover.size=Vector2(2.,2.)
		var layer:ShaderMaterial=game.k.shader("camera/relief")
		layer.render_priority=127
		var quad:MeshInstance3D=game.k.mesh(lens,cover,Vector3.FORWARD,layer,false)
		quad.extra_cull_margin=2.
		quad.layers=MASK
	else:
		var coat:=ColorRect.new()
		plate.add_child(coat)
		coat.size=Vector2(size)
		coat.material=game.k.shader("camera/film")
		grade(coat.material,size)
	plate.render_target_update_mode=SubViewport.UPDATE_ONCE if depth else SubViewport.UPDATE_ALWAYS
	for i in 1 if depth else 12: await RenderingServer.frame_post_draw
	var image:Image=plate.get_texture().get_image()
	plate.queue_free()
	if not image or image.is_empty(): return null
	return image.get_region(area(image.get_size()))

func pick(at:Vector2)->float:
	var image:=await exposure(true,642.)
	if not image: return .0
	var pixel:=Vector2i((at*Vector2(image.get_size())).floor()).clamp(Vector2i.ZERO,image.get_size()-Vector2i.ONE)
	var colour:=image.get_pixelv(pixel)
	return clampf(pow(2.,colour.b/.14)-1.,library.lens.focusMin,library.lens.focusMax)

# Keep the exact lens on a vista when it becomes a photograph. The ordinary
# photo controls can then orbit around it. Exiting uses the play camera.
func frame_outlook(eye:Vector3,aim:Vector3,lens:float):
	center=aim
	var offset:=eye-aim
	radius=offset.length()
	yaw=atan2(offset.x,offset.z)
	pitch=asin(clampf(offset.normalized().y,-1.,1.))
	settings.lens=lens
	draw_view()
