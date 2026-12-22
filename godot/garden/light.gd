extends Node3D
const Kit=preload("res://garden/kit.gd")
const SUN=Vector3(.76333088,.48713085,-.42429883)
const FILL=Vector3(-.66308856,.65150833,.36857897)
const UP=Vector3.UP
var key:=DirectionalLight3D.new()
var bounce:=DirectionalLight3D.new()
# Sunlight returned from the ground. It reaches the undersides of things.
var glow:=DirectionalLight3D.new()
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
var drift:=false
var view:Camera3D
var vault:SubViewport
var air:=preload("res://garden/daylight.gd").new()

func setup(k:Kit,camera:Camera3D):
	tool=k
	view=camera
	camera.near=.06
	camera.far=100.
	env.background_mode=Environment.BG_SKY
	env.sky=Sky.new()
	sky.shader=preload("res://garden/firmament.gdshader")
	# A headless run draws no sky, so it needs no cloud map.
	if DisplayServer.get_name()!="headless":
		vault=preload("res://garden/vault.gd").new()
		add_child(vault)
		vault.setup(sky)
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
	# Soft contact shade where things meet.
	env.ssao_enabled=true
	env.ssao_radius=.34
	env.ssao_intensity=1.1
	env.ssao_power=1.3
	# Sunlit paving and petals colour the shade beside them.
	env.ssil_radius=3.
	env.ssil_intensity=1.5
	env.adjustment_enabled=true
	env.adjustment_saturation=1.085
	env.adjustment_contrast=1.09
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
	key.shadow_bias=.034
	key.shadow_normal_bias=.55
	key.shadow_blur=.8
	add_child(bounce)
	bounce.look_at(-FILL)
	bounce.light_color=Color("d6e1fa")
	bounce.light_energy=.19
	add_child(glow)
	glow.look_at(UP,Vector3.BACK)
	glow.light_energy=.0
	glow.light_specular=.0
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

# The hour and the weather choose how strong each light should look beside the
# others. This turns those choices into the strengths the renderer works in.
# Lamps carry the same rule where they are lit: see LAMP.
const LAMP:=1.85
# How much hotter lit glass, bulbs and eyes burn, so they still bloom to white.
const GLASS:=1.9
# The parts of a lamp stand on a layer of their own. Its bulb sits inside them,
# so without this every lamp would wear the shadow of its own rim and foot. The
# sun still sees them. Layer 4 is the sea's reflection and says nothing here.
const FITTING:=1<<10
const CASTS:=0xffffffff&~(FITTING|1<<3)
static func fitting(node:Node3D):
	for part in [node]+node.find_children("*","GeometryInstance3D",true,false):
		if part is GeometryInstance3D: part.layers=(part.layers&~1)|FITTING

var backdrop:=.93
func physical(exposure:=.92):
	key.light_energy*=4.64
	bounce.light_energy*=1.75
	glow.light_energy*=1.75
	env.ambient_light_energy*=1.59
	env.background_energy_multiplier=1.54*backdrop*backdrop
	env.tonemap_exposure=exposure*.826
	env.tonemap_white=lerpf(2.2,2.7,day)

# The lamps closest to the gardener throw shadows, so benches, pots and the
# gardener stand in real lamplight. Each one fades in and out as you walk by.
var casters:=3
var casting:Array[OmniLight3D]=[]
var next_cast:=0.
func lamp_shadows(t:float,dt:float):
	if t>=next_cast or t<next_cast-.4:
		next_cast=t+.3
		var spot:=view.global_position-view.global_basis.z*3.2
		var near:=[]
		for lamp:OmniLight3D in get_tree().get_nodes_in_group("lamplight"):
			if day>=.7 or lamp.light_energy<.3 or not lamp.is_visible_in_tree(): continue
			var d:=spot.distance_to(lamp.global_position)
			if d<11.: near.append([d*(.8 if lamp in casting else 1.),lamp])
		near.sort_custom(func(a,b): return a[0]<b[0])
		var chosen:Array[OmniLight3D]=[]
		for row in near.slice(0,casters): chosen.append(row[1])
		for lamp in chosen:
			if lamp.shadow_enabled: continue
			lamp.omni_shadow_mode=OmniLight3D.SHADOW_DUAL_PARABOLOID
			lamp.shadow_blur=1.5
			lamp.shadow_caster_mask=CASTS
			lamp.shadow_opacity=.0
			lamp.shadow_enabled=true
		casting=chosen
	for lamp:OmniLight3D in get_tree().get_nodes_in_group("lamplight"):
		if not lamp.shadow_enabled: continue
		lamp.shadow_opacity=move_toward(lamp.shadow_opacity,1. if lamp in casting else .0,dt*2.5 if dt>.0 else 1.)
		if lamp.shadow_opacity<=.0 and not lamp in casting: lamp.shadow_enabled=false

func park_weight()->float:
	var camera:=view.global_position
	return 1.-smoothstep(6.,13.,Vector2(camera.x-8.,camera.z-8.).length())

func update(t:float,dt:float):
	var altitude:=maxf(0.,view.global_position.y-3.)
	env.fog_depth_begin=10.+altitude
	env.fog_depth_end=22.+altitude
	day=move_toward(day,target,.46*dt)
	if day<.7 or casting: lamp_shadows(t,dt)
	direction=SUN.rotated(UP,.071*sin(t*.036) if drift else 0)
	key.look_at(-direction)
	key.light_energy=lerpf(.087,.624,day)
	bounce.light_energy=lerpf(.049,.147,day)
	key.light_color=Color("9ebcfa").lerp(Color("ffe7c1"),day)
	env.ambient_light_energy=lerpf(.144,.387,day)
	env.fog_light_color=Color("263561").lerp(Color("d5d4d1"),day)
	backdrop=lerpf(.34,.93,day)
	env.fog_light_energy=1.
	sky.set_shader_parameter("daylight",day)
	sky.set_shader_parameter("sunlight",direction)
	sky.set_shader_parameter("hours",t)
	if island:
		var beach:=smoothstep(14.,36.,view.position.z)
		env.fog_depth_begin=(10.+altitude*.9+beach*4.)*distance_fog
		env.fog_depth_end=(41.+altitude*1.36+beach*88.)*distance_fog
		env.fog_depth_curve=1.61
		env.fog_density=.94
		env.fog_light_color=env.fog_light_color.lerp(Color("d2a8ac"),dawn)
		var park:=park_weight()
		env.fog_light_color=env.fog_light_color.lerp(Color("263f79").lerp(Color("869fbd"),day),park)
		env.ambient_light_energy*=1.+park*(.25-.34*day)
		key.light_energy*=1.+park*.29
		direction=SUN.slerp(Vector3(.717,.233,-.619).normalized(),dawn)
		key.look_at(-direction)
		key.light_color=key.light_color.lerp(Color("ffc894"),dawn)
		key.light_energy*=1.-.076*dawn
		env.ambient_light_color=Color("cedbf1").lerp(Color("d9c6ec"),dawn)
		sky.set_shader_parameter("sunlight",direction)
		sky.set_shader_parameter("morning",dawn)
		glow.light_energy=.0
		# The title and the crossing have no forecast. Everywhere else the
		# weather sets its own strengths after this.
		env.ambient_light_energy*=1.35
		key.light_energy*=1.12
		physical(.98)
		return
	fog_patch.set_shader_parameter("day",day)
	scenery.set_shader_parameter("day",day)
