extends Node3D
const Kit=preload("res://garden/kit.gd")
const SUN=Vector3(.76333088,.48713085,-.42429883)
const FILL=Vector3(-.66308856,.65150833,.36857897)
const UP=Vector3.UP
var key:=DirectionalLight3D.new()
var bounce:=DirectionalLight3D.new()
var env:=Environment.new()
var sky:=ShaderMaterial.new()
var scenery:ShaderMaterial
var fog_patch:ShaderMaterial
var direction:=SUN
var day:=1.
var target:=1.
var tool:Kit
var island:=false
var dawn:=.0
var distance_fog:=1.
var draw_distance:=259.
var drift:=false
var view:Camera3D

func setup(k:Kit,camera:Camera3D):
	tool=k
	view=camera
	camera.near=.06
	camera.far=100.
	env.background_mode=Environment.BG_SKY
	env.sky=Sky.new()
	sky.shader=preload("res://garden/firmament.gdshader")
	env.fog_sky_affect=.0
	env.sky.sky_material=sky
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("cfdaef")
	env.ambient_light_energy=.47
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure=.92
	env.fog_enabled=true
	env.fog_mode=Environment.FOG_MODE_DEPTH
	env.fog_depth_begin=9
	env.fog_depth_end=21
	env.fog_depth_curve=1.45
	env.fog_density=.96
	env.fog_light_color=Color("ced7e4")
	env.glow_enabled=true
	env.glow_intensity=.43
	env.glow_bloom=.016
	env.adjustment_enabled=true
	env.adjustment_saturation=1.035
	env.adjustment_contrast=1.04
	camera.environment=env
	add_child(key)
	key.look_at(-SUN)
	key.light_color=Color("ffe7c1")
	key.light_energy=1.
	key.shadow_enabled=true
	key.directional_shadow_max_distance=30
	key.directional_shadow_split_1=.18
	key.directional_shadow_split_2=.36
	key.directional_shadow_split_3=.58
	key.directional_shadow_blend_splits=true
	key.shadow_bias=.038
	key.shadow_normal_bias=.53
	key.shadow_blur=1.53
	add_child(bounce)
	bounce.look_at(-FILL)
	bounce.light_color=Color("d6e1fa")
	bounce.light_energy=.19
	if not island: surroundings()

func surroundings():
	# Same generator and datum as the playable tiles. Surrounding districts
	# are silhouettes in the mist. Only the park is open in this study.
	var grid:Array=JSON.parse_string(FileAccess.get_file_as_string("res://art/park/surrounds.json"))
	scenery=tool.shader("garden/far")
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=7128
	for z in range(-35,51):
		for x in range(-35,51):
			if x>=0 and x<16 and z>=0 and z<16: continue
			var h:float=grid[z+36][x+36]
			var p:=Vector3(x,h-.055,z)
			var a:=Vector3.RIGHT
			var b:=Vector3.BACK
			for v in [p,p+a,p+a+b,p,p+a+b,p+b]: st.add_vertex(v)
			for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
				var height:float=grid[z+36+d.y][x+36+d.x]
				if d.x+x>=0 and d.x+x<16 and d.y+z>=0 and d.y+z<16: height=-4.2
				if height>=h: continue
				var q:=p+a*maxi(0,d.x)+b*maxi(0,d.y)
				var r:=q+(a if d.x==0 else b)
				var down:=UP*(height-h)
				for v in [q,q+down,r,r,q+down,r+down]: st.add_vertex(v)
	st.generate_normals()
	tool.mesh(self,st.commit(),Vector3.ZERO,scenery,false)
	# Reservoir arcades and old vents, just visible above the cloud.
	for i in 28:
		var angle:=i*2.4
		var point:=Vector3(cos(angle),0,sin(angle))*rng.randf_range(15.7,38.)+Vector3(8,0,8)
		point.y=grid[floori(point.z)+36][floori(point.x)+36]
		var height:=rng.randf_range(1.4,3.27)
		var node:=tool.group(self,"Ruins",point)
		node.rotation.y=angle
		for j in range(-1,2):
			var top:=Vector3(j*1.5,height,0)
			tool.rod(node,top-UP*height,top,.48,scenery,false)
			tool.rod(node,top-UP*.17,top+UP*.03,.62,scenery,false)
			for side in [-1.,1.]:
				if j==side: continue
				tool.rod(node,top-UP*.723,top-UP*.23+Vector3.RIGHT*side*.427,.26,scenery,false)
		tool.box(node,UP*height,Vector3(3.7,.31,.82),scenery,false)
		for j in 4:
			var a:=Vector3(rng.randf_range(-1.37,1.32),height+.076,0)
			var b:=a+Vector3(rng.randf_range(-.19,.19),rng.randf_range(.09,.4),0)
			tool.rod(node,a,b,.084,scenery,false)
	tool.instance_fittings(self,true)
	var mist:=tool.shader("garden/mist")
	fog_patch=mist
	var plane:=PlaneMesh.new()
	plane.size=Vector2(106,106)
	tool.mesh(self,plane,Vector3(8,-.21,8),mist,false)

func update(t:float,dt:float):
	var altitude:=maxf(0.,view.global_position.y-3.)
	env.fog_depth_begin=10.+altitude
	env.fog_depth_end=22.+altitude
	day=move_toward(day,target,.46*dt)
	direction=SUN.rotated(UP,.071*sin(t*.036) if drift else 0)
	key.look_at(-direction)
	key.light_energy=lerpf(.087,.624,day)
	bounce.light_energy=lerpf(.049,.147,day)
	key.light_color=Color("9ebcfa").lerp(Color("ffe7c1"),day)
	env.ambient_light_energy=lerpf(.144,.387,day)
	env.fog_light_color=Color("263561").lerp(Color("d5d4d1"),day)
	env.background_energy_multiplier=lerpf(.34,.93,day)
	sky.set_shader_parameter("daylight",day)
	sky.set_shader_parameter("sunlight",direction)
	sky.set_shader_parameter("hours",t)
	if island:
		var beach:=smoothstep(14.,36.,view.position.z)
		env.fog_depth_begin=(10.+altitude*.9+beach*4.)*distance_fog
		env.fog_depth_end=(41.+altitude*1.36+beach*88.)*distance_fog
		# Let the horizon recede for elevated shots. At ground level, fade
		# to the sky before the far plane drops the distant districts.
		view.far=minf(259.,draw_distance+altitude*2.4)
		env.fog_depth_end=minf(view.far*.86,env.fog_depth_end)
		env.fog_depth_curve=1.61
		env.fog_density=.94
		env.fog_light_color=env.fog_light_color.lerp(Color("d2a8ac"),dawn)
		direction=SUN.slerp(Vector3(.717,.233,-.619).normalized(),dawn)
		key.look_at(-direction)
		key.light_color=key.light_color.lerp(Color("ffc894"),dawn)
		key.light_energy*=1.-.076*dawn
		env.ambient_light_color=Color("cedbf1").lerp(Color("d9c6ec"),dawn)
		sky.set_shader_parameter("sunlight",direction)
		sky.set_shader_parameter("morning",dawn)
		return
	fog_patch.set_shader_parameter("day",day)
	scenery.set_shader_parameter("day",day)
