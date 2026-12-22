extends Node3D
const Light:=preload("res://garden/light.gd")
const LIT:=1.93*Light.GLASS
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
const Props=preload("res://garden/structures.gd")
const START=Vector3(5.65,.0,11.6)
const UP=Vector3.UP
var body:Node3D
var face:=StandardMaterial3D.new()
var anim:AnimationPlayer
var pose:="idle"
var idle_since:=0.
var locked_until:=-1.
var listening_until:=-1.
var smile_until:=-1.
var active:=false
var anchor:=START
var bench:=[]
var aimed_at:=Vector3.ZERO
var glow:=OmniLight3D.new()
var clock:=0.
var pace:=1.
var blink:=0.
var world:Props
var terrain:Ground
var walk_distance:=0.

func build(k:Kit,props:Props,ground:Ground):
	position=START
	world=props
	terrain=ground
	body=k.model(self,"bloombot",Vector3.ZERO,.95,PI)
	anim=body.find_child("AnimationPlayer",true,false)
	anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	anim.playback_default_blend_time=.117
	for clip in ["idle","walk","sit","meditate","doze","hover"]:
		anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
	anim.play("idle")
	anim.advance(0.)
	face.albedo_color=Color("101422")
	face.roughness=.24
	face.emission_enabled=true
	face.emission_operator=BaseMaterial3D.EMISSION_OP_MULTIPLY
	face.emission=Color("97ff76")
	face.emission_energy_multiplier=LIT
	face.emission_texture=preload("res://art/bloombot-faces.png")
	face.uv1_scale.x=1./7.
	for item in body.find_children("*","MeshInstance3D",true,false):
		for i in item.mesh.get_surface_count():
			var id:String=item.mesh.surface_get_material(i).resource_name
			if "visor" in id:
				item.set_surface_override_material(i,face)
			elif "shell" in id or "champagne" in id or "gold" in id:
				var pigment:=Color("f4e5d1")
				if "gold" in id: pigment=Color("eda538")
				if "champagne" in id: pigment=Color("d79d60")
				item.set_surface_override_material(i,k.shader("play/enamel",{"clay":pigment,"metal":0. if "shell" in id else .92}))
	k.put(self,glow,Vector3(0,.37,0))
	glow.light_color=Color("e8ff8d")
	glow.light_energy=0.
	glow.omni_range=1.34

func facing()->Vector3:
	return Vector3.BACK.rotated(UP,body.rotation.y)

func aim(p:Vector3):
	var d:=p-position
	if d.length_squared()>.0001: body.rotation.y=atan2(d.x,d.z)

func play(id:String,speed:float,force:=false):
	if force or pose!=id:
		pose=id
		anim.play(id,.1)
	pace=speed

func act(id:String,t:float,hold:float):
	var length:=anim.get_animation(id).length
	play(id,length/hold,true)
	idle_since=t+hold
	locked_until=t+hold

func rest(item:Array,t:float):
	if bench.is_empty():
		anchor=position
		bench=item
		body.rotation.y=item[0].rotation.y
		act("sit-down",t,.54)
	else:
		position=anchor
		bench=[]
		body.position=Vector3.ZERO
		act("stand-up",t,.46)

func move_by(move:Vector3,t:float,dt:float,fast:bool):
	active=false
	if not bench.is_empty():
		var place:Vector3=bench[0].position+Vector3(0,.17,.143)
		position=anchor.lerp(place,smoothstep(locked_until-.54,locked_until,t))
		if t>=locked_until: play("sit",.89)
		if t>=locked_until and move.length()>.1: rest([],t)
		return
	if t<locked_until: return
	var step:=move.limit_length()*(2.88 if fast else 1.53)*dt
	if step.length()>.0001:
		var yaw:=atan2(move.x,move.z)
		body.rotation.y=lerp_angle(body.rotation.y,yaw,1.-exp(-19.*dt))
		var was:=position
		var count:=maxi(1,ceili(step.length()/.065))
		for i in count:
			for v in [Vector3.RIGHT*step.x/count,Vector3.BACK*step.z/count]:
				var next:Vector3=position+v
				var h:=Ground.level(next.x,next.z)
				if absf(h-position.y)>.094 or not world.open_at(next): continue
				position=Vector3(next.x,h,next.z)
		var distance:=position.distance_to(was)
		walk_distance+=distance
		active=distance>.0001
	if active:
		play("walk",lerpf(.66,1.92 if fast else 1.29,move.length()))
		idle_since=t
	else:
		play("doze" if t-idle_since>37. else "idle",1.)

func update(t:float,dt:float,charge:float,warmth:float):
	anim.advance(dt*pace)
	clock=t
	face.emission=Color("ff4630").lerp(Color("ffe071"),smoothstep(.0,.42,charge)).lerp(Color("86ff79"),smoothstep(.35,.89,charge))
	var shut:=fposmod(t,4.34)<.12 or fposmod(t,8.68)>.0 and fposmod(t,8.68)<.32 and fposmod(t,8.68)>.235
	face.uv1_offset.x=(2. if t<listening_until else 3. if shut or pose=="doze" else (1. if t<smile_until or pose in ["pulse","cheer"] else 0.))/7.
	glow.light_energy=Light.LAMP*warmth*.94
	glow.position=facing()*.213+UP*.346
	RenderingServer.global_shader_parameter_set("gardener",position)
