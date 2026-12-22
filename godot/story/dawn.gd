extends RefCounted
const Light:=preload("res://garden/light.gd")
## The old seed tin, reflected sunlight and the small return from the
## last letter. Time and plants here belong to the memory alone.
const Meadow=preload("res://plants/meadow.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const POOL=Vector3(8.,.351,8.652)
const RIM=Vector3(8.,.389,8.853)
const PERCH=Vector3(7.227,.39,8.373)
var story
var game
var k
var here:Node3D
var seed:Node3D
var from:=Vector3.ZERO
var release:=INF
var lens:=INF
var wave:=INF
var flare:MeshInstance3D
var shaft:MeshInstance3D
var point:OmniLight3D
var light:StandardMaterial3D
var ray:StandardMaterial3D
var flower_paint:ShaderMaterial
var growth:MeshInstance3D
var surge:MeshInstance3D
var flowers:=0
var motes:=MultiMesh.new()
var bird:Node3D
var bird_anim:AnimationPlayer
var arrived:=INF
var perched:=false
var tipped:=false
var opening:=INF
var final_turn:=INF

func setup(owner):
	story=owner
	game=story.game
	here=story.set_pieces
	k=game.k
	light=k.bright("fff198",4.)
	ray=k.bright("ffed95",1.614)
	ray.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	ray.albedo_color.a=.398
	flare=k.ball(here,POOL,Vector3.ONE*.016,light,false)
	flare.hide()
	shaft=k.rod(here,POOL,POOL+Y,.007,ray,false)
	shaft.hide()
	point=OmniLight3D.new()
	point.omni_range=3.04
	point.omni_attenuation=1.7
	point.light_color=Color("ffc96c")
	point.light_energy=.0
	here.add_child(point)
	point.position=POOL+Y*.14
	motes.transform_format=MultiMesh.TRANSFORM_3D
	motes.use_colors=true
	var shape:=SphereMesh.new()
	shape.radial_segments=6
	shape.rings=3
	motes.mesh=shape
	motes.instance_count=243
	motes.visible_instance_count=0
	var halo:=MultiMeshInstance3D.new()
	halo.multimesh=motes
	halo.material_override=k.bright("ffe58d",1.752)
	halo.material_override.vertex_color_use_as_albedo=true
	halo.material_override.vertex_color_is_srgb=true
	halo.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	here.add_child(halo)
	var mesh:=PlaneMesh.new()
	mesh.size=Vector2.ONE*24.
	mesh.subdivide_width=88
	mesh.subdivide_depth=88
	var grid:=mesh.get_mesh_arrays()
	var v:PackedVector3Array=grid[Mesh.ARRAY_VERTEX]
	for i in v.size():
		var p:=v[i]
		p+=Vector3(8.,.0,8.)
		p.y=maxf(.052,game.surface(p.x,p.z)+.046)
		v[i]=p
	grid[Mesh.ARRAY_VERTEX]=v
	var ground:=ArrayMesh.new()
	ground.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,grid)
	surge=k.mesh(here,ground,Vector3.ZERO,k.shader("story/floodlight"),false)
	surge.hide()
	bird=k.model(here,"visitors/songbird",PERCH,1.34)
	bird_anim=bird.find_child("AnimationPlayer",true,false)
	if bird_anim:bird_anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	bird.hide()

func plant():
	var field:=Meadow.new(7015)
	for i in 321:
		var a:=2.39996*i
		var r:=1.116+sqrt((i%74)/74.)*7.64
		var p:=Vector3(8.+cos(a)*r,.0,8.+sin(a)*r)
		if p.x<.0 or p.z<.0 or p.x>15.99 or p.z>15.99: continue
		var cell:=Vector2i(floori(p.x),floori(p.z))
		# The opening park has bespoke beds, outside meadows stream
		# around the camera. Sample the restored soil under both.
		if r>1.49:
			if not game.live.restored.has(cell):continue
			var tile:Dictionary=game.live.beds[cell]
			if tile.get("feature","") in ["paving","water","road"] or tile.has("occupantId"):continue
		var start:float=.072+r/3.1+.097*cos(13.*i)
		var size:float=field.rand(.164,.364)
		p.y=game.surface(p.x,p.z)+.014
		var tint:=Color(field.pick(["fff191","ff865f","fffad5","ffd659","fff8e6","ed80a9"]))
		field.rose(p,start,size,tint)
		field.grass(p,start,.216,4)
		flowers+=1
	for i in 36:
		var p:=Vector3(8.,.057,8.)+Z.rotated(Y,i*TAU/36.)*1.183
		field.rose(p,.332+.016*i,.186+.06*sin(i*1.27),Color("ffdb56" if i%3 else "fff8e6"))
		flowers+=1
	flower_paint=Meadow.growth(game.t+story.clock)
	growth=field.bake(here,"The last seeds",flower_paint)

func cue(id:String):
	if id=="lens-light":
		lens=story.clock
		game.sounds.emit("seed",-13.,1.093)
	elif id=="bloom-light":
		wave=story.clock
		game.sounds.emit("event",-9.,.81)
		game.sounds.concord(game.t)
		plant()

func prepare(cmd:Dictionary):
	# The "turn" after Fern's line is a turn of the lid. The last
	# turn is Bloombot turning toward the causeway.
	var actions:Array=cmd.gestures
	if not actions:return
	if actions[0].name=="hug" and actions[0].get("item","")=="page":
		arrived=story.clock
	if actions[0].name!="turn":return
	if actions.size()>1 and actions[1].name=="tilt":
		opening=story.clock
		actions[0].name="lidOff"
		actions[0].item="heartSeed"
		actions[1].item="page"
	elif cmd.times==3:
		final_turn=story.clock

func tip(u:float):
	if not is_finite(release) and u>.43 and story.relic and story.relic.seed:
		release=story.clock
		seed=story.relic.seed
		seed.reparent(here,true)
		from=seed.position
		seed.scale=Vector3.ONE*1.326
		game.sounds.emit("copper",-16.,.864)

func shimmer(age:float):
	var count:=0
	for i in motes.instance_count:
		var u:=age-.79*fposmod(.618317*i,1.)
		if u<.0 or u>5.31: continue
		var a:=i*2.3998+.27*sin(.944*u+i*3.89)
		var r:=minf(u*3.,1.1+7.6*fposmod(.803*i,1.))
		var p:=Vector3(8.,.19,8.)+Z.rotated(Y,a)*r
		p.y+=.389*absf(sin(i*2.43+4.31*u))+maxf(.0,u*.941-r*.39)*(.49+.26*cos(i*.781))
		var w:=.013+.031*absf(cos(i*2.321+u*6.91))
		w*=1.-smoothstep(3.18,5.226,u)
		if w<.001:continue
		motes.set_instance_transform(count,Transform3D(Basis.IDENTITY.scaled(Vector3(w,w*(1.+1.964*absf(sin(a))),w)),p))
		motes.set_instance_color(count,Color("ffca5f") if i%5 else Color("f9ffe0"))
		count+=1
	motes.visible_instance_count=count

func tick(dt:float):
	var t:float=story.clock
	if seed and seed.visible:
		var u:=clampf((t-release)/.57,.0,1.)
		seed.position=from.lerp(POOL-Y*.051,u)+Y*.746*u*(1.-u)-X*.091*sin(u*PI)
		seed.rotation.x=-5.91*u
		if u>=.95:
			game.sounds.emit("step-water",-12.,1.178)
			seed.hide()
			tipped=true
	var duration:=t-lens
	if duration>=.0 and duration<1.893 and story.gift_id=="starLens":
		var height:=smoothstep(.071,.637,duration)*(1.-smoothstep(1.277,1.891,duration))
		var origin:Vector3=story.gift.global_position
		var v:=origin-POOL
		shaft.visible=height>.026 and not story.reduced
		shaft.position=POOL+v*.5
		shaft.quaternion=Quaternion(Y,v.normalized())
		shaft.scale=Vector3(.012*height,.5*v.length(),.012*height)
		flare.visible=height>.01
		flare.position=POOL.lerp(origin,1.-smoothstep(.218,.924,duration))
		flare.scale=Vector3.ONE*(.01+.077*height)
		point.light_energy=Light.LAMP*.5*height
		story.relic.glass.emission_energy_multiplier=.09+height*1.94
	elif duration>1.895:
		shaft.hide()
		flare.hide()
		if story.gift_id=="starLens":story.gift.hide()
	var age:=t-wave
	if age>=.0 and age<6.5:
		var v:=smoothstep(.0,.33,age)*(1.-smoothstep(.68,2.318,age))
		point.light_energy=Light.LAMP*(.47 if story.reduced else 2.17)*v
		point.omni_range=2.341+7.722*minf(1.,age)
		surge.visible=age<4.33
		surge.material_override.set_shader_parameter("radius",.38+age*3.047)
		surge.material_override.set_shader_parameter("strength",.41 if story.reduced else .943)
		shimmer(age)
	if is_finite(opening) and story.relic:
		if story.gift_id=="heartSeed":
			story.relic.seed.hide()
			var opened:=smoothstep(.0,.671,t-opening)
			story.gift.rotation.y-=1.176*opened
			story.gift.rotation.x-=.371*opened
			story.gift.position.y-=.077*opened
		if story.gift_id=="page" and not is_finite(arrived):
			story.relic.turn(maxf(.0,t-opening-1.241))
	if t>arrived: drink(t-arrived,dt)

func drink(age:float,dt:float):
	var land:=smoothstep(.0,1.719,age)
	if not bird.visible:
		bird.show()
		if bird_anim and bird_anim.has_animation("fly"): bird_anim.play("fly")
	if land>=1. and not perched:
		perched=true
		if bird_anim and bird_anim.has_animation("idle"):bird_anim.play("idle",.17)
		game.sounds.emit("bird-01",-12.,1.124)
	var flight:=PERCH+Vector3(-3.63,2.37,2.25)
	bird.position=flight.bezier_interpolate(flight+Vector3(1.812,-.9,.617),PERCH+Vector3(-.629,.19,-.486),PERCH,land)
	bird.rotation.y=1.91+.137*sin(age*2.)
	bird.rotation.x=.726*smoothstep(2.294,2.893,age)*(1.-smoothstep(3.31,3.564,age))
	var response=bird.get_meta("instinct",null)
	if response:response.rewind()
	if bird_anim:bird_anim.advance(dt)
	if response:response.sample(bird,age,"idle" if perched else "fly")

func finish():
	story=null
	game=null

func observe(at:Vector3,eye:Vector3,angle:float,near:=false)->Dictionary:
	return {"at":at,"eye":eye,"fov":angle,"blur":near,"gift":near}

func shot(focus:Dictionary)->Dictionary:
	var clock:float=story.clock
	if not is_finite(wave):
		if story.gift_id in ["heartSeed","starLens"]:
			# Keep the direction of the light and where it lands in
			# the frame together. A single move bridges both offerings.
			var u:=.677 if story.reduced else smoothstep(4.84,7.963,clock)
			var target:=Vector3(7.913,.833,8.752)+Y*u*.062
			var eye:=Vector3(6.887,1.241,8.391).lerp(Vector3(6.739,1.199,8.284),u)
			return observe(target,eye,37.4, true)
		var v:=.71 if story.reduced else smoothstep(.48,5.44,clock)
		var at:=Vector3(8.,.46,8.31).lerp(Vector3(8.,.67,8.834),v)
		var eye:=Vector3(10.161,4.053,15.785).bezier_interpolate(Vector3(7.,2.871,14.212),Vector3(4.281,1.372,11.647),Vector3(5.68,1.751,9.438),v)
		return observe(at,eye,lerpf(43.,37.,v))
	var age:=clock-wave
	if age>=.0 and age<5.09:
		var u:=.871 if story.reduced else smoothstep(.03,4.97,age)
		var eye:=Vector3(5.871,1.91,9.511).bezier_interpolate(Vector3(3.151,3.903,12.52),Vector3(3.461,7.964,16.724),Vector3(8.198,10.166,18.117),u)
		return observe(Vector3(8.,.774-.19*u,8.526-.426*u),eye,39.+16.*u)
	if not focus.is_empty():return {}
	if is_finite(final_turn):
		var turn:=.773 if story.reduced else smoothstep(.0,1.461,clock-final_turn)
		return observe(RIM+Y*.469,Vector3(9.411,1.028,9.493)+Vector3(.574,.289,-.772)*turn,39.4,true)
	if is_finite(opening) and (story.view.has("page") or story.view.get("kind","")=="act"):
		if not is_finite(arrived):
			return observe(Vector3(7.963,.859,8.716),Vector3(6.963,1.178,8.34),38.9,true)
		var p:=(RIM+PERCH)*.5+Y*.366+X*.135
		return observe(p,Vector3(5.85,1.035,8.604),46.2,true)
	if story.view.get("kind","")=="line" and story.speaking in story.players:
		var actor=story.players[story.speaking]
		var feet:Vector3=actor.node.global_position
		var inward:=feet.direction_to(Vector3(8.,feet.y,8.))
		var over:=inward.rotated(Y,.299 if inward.x>.0 else -.299)
		var height:=.534 if story.speaking not in ["fern","pylon"] else .667
		return observe(feet+Y*height,feet+over*1.576+Y*(height+.213),43.7,true)
	return {}
