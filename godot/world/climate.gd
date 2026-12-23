extends Node3D
## The simulation is the only clock for sunrise, weather and grid production.
## Smooth their visual transitions while keeping the sky and panels together.
const Meadow=preload("res://plants/meadow.gd")
const Garden=preload("res://garden/terrain.gd")
const UP=Vector3.UP
const Z=Vector3.BACK
const PALETTE={"spring":Vector3(1.027,1.042,.953),"summer":Vector3(.918,.958,.815),
	"autumn":Vector3(1.642,.828,.648),"winter":Vector3(.801,.906,1.143)}
const Daylight=preload("res://garden/daylight.gd")
var veil:=.0
var game
var sky:ShaderMaterial
var mist:ShaderMaterial
var sheet:MultiMeshInstance3D
var beads:MultiMeshInstance3D
var streaks:ShaderMaterial
var low:=false
var kind:=""
var rain:=.0
var overcast:=.0
var wet:=.0
var petals:=.0
var frost:=.0
var sight:=1.
var clearer:=false
var wind:=.0
var sunset:=.0
var flash:=-100.
var last:=Vector2i(-333,-444)
var green:=Vector3.ONE
var first:=true
var last_day:=-1
var soles:MultiMesh
var into:=.0
var mark:=0
var snow:=preload("res://world/snow.gd").new()
var winter:=false
var frosting:ShaderMaterial
var iced:=[]
var rescan:=-100.
var rng:=RandomNumberGenerator.new()

func setup(root):
	game=root
	sky=game.sun.sky
	rng.seed=5127653
	streaks=game.k.shader("world/drizzle")
	mist=game.k.shader("world/drops")
	var drop:=QuadMesh.new()
	drop.size=Vector2.ONE
	sheet=scatter(drop,2432,streaks)
	beads=scatter(PlaneMesh.new(),280,mist)
	frosting=game.k.shader("world/dusting")
	var shoe:=PlaneMesh.new()
	shoe.size=Vector2(.163,.216)
	var imprint=scatter(shoe,48,game.k.shader("world/tracks"))
	imprint.visible=true
	soles=imprint.multimesh
	soles.visible_instance_count=0
	add_child(snow)
	snow.setup(game)
	clear()

func scatter(mesh:Mesh,amount:int,mat:ShaderMaterial)->MultiMeshInstance3D:
	var holder:=MultiMeshInstance3D.new()
	var group:=MultiMesh.new()
	group.mesh=mesh
	group.transform_format=MultiMesh.TRANSFORM_3D
	group.use_custom_data=true
	group.instance_count=amount
	for i in amount:
		group.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
		group.set_instance_transform(i,Transform3D.IDENTITY)
	holder.multimesh=group
	holder.material_override=mat
	holder.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.ignore_occlusion_culling=true
	holder.layers=1<<12
	holder.custom_aabb=AABB(Vector3(-140,-24,-140),Vector3(280,496,280))
	holder.visible=false
	add_child(holder)
	return holder

func clear():
	sheet.hide()
	beads.hide()
	for name_tag in ["gleam","evening","wind","clouds"]: sky.set_shader_parameter(name_tag,.0)
	sky.set_shader_parameter("moon",Vector3.DOWN)
	game.sun.env.fog_sky_affect=.0
	clear_traces()
	RenderingServer.global_shader_parameter_set("weather_outside",Vector4(0,0,0,1))
	RenderingServer.global_shader_parameter_set("sun_bearing",game.sun.direction)
	RenderingServer.global_shader_parameter_set("season_green",Vector3.ONE)
	kind=""
	flash=-100.
	first=true
	wet=.0
	frost=.0
	petals=.0
	snow.hide()
	last=Vector2i(-333,-444)

func lightning(body:Dictionary):
	flash=game.t
	var found:bool=body.has("poleId") and body.poleId!=null
	if found: game.notice("Lightning tripped a pole. Follow the power line to reset it.",6.1)
	game.sounds.clocks.append([flash+.851,"thunder",-9. if found else -14.,.85 if found else 1.])
	if found:
		var node=game.gridview.power.get(body.poleId)
		if node:
			var p:Vector3=game.land.midpoint(node.x,node.z)+UP*1.426
			for i in (6 if game.option("motion",false) else 24):
				game.vfx.spark(p,flash+i*.047,.874,Meadow.radial(i*2.4)*.337-UP*.355,.157,i%3==0)

func tick(dt:float,t:float,preview:Dictionary={}):
	var framing:=not preview.is_empty()
	var info:Dictionary=preview if framing else game.info
	if not info.has("weather"): return
	var w:Dictionary=info.weather
	var sky_kind:String=w.kind
	var in_house:bool=game.house.inside
	var fall:float=.79 if sky_kind=="snow" else minf(1.,w.rain*.624)
	var amount:float=fall if sky_kind!="snow" else .0
	var blend:float=1. if framing or first or t<.0 or last_day!=info.day else 1.-exp(-dt*.761)
	rain=lerpf(rain,amount,blend)
	wind=lerpf(wind,w.wind,blend)
	overcast=lerpf(overcast,w.cloud,blend)
	sight=lerpf(sight,w.view,blend)
	frost=lerpf(frost,minf(1.,.64*sqrt(info.snow)+.36*info.snow),blend)
	petals=lerpf(petals,fall if sky_kind=="snow" else .0,blend)
	var wanted_wet:float=smoothstep(.0,.75,amount)
	wet=wanted_wet if framing or first else move_toward(wet,wanted_wet,dt*(.413 if wanted_wet>wet else .052))
	green=green.lerp(PALETTE.get(w.season,Vector3.ONE),blend)
	game.bloom.wind=1.+.704*wind
	var label:String=str(w.season).capitalize()
	if label!=game.bloom.season or sky_kind!=kind or first:
		game.bloom.season=label
		game.estate.dress(game.bloom.SEASONS.get(label,Vector3.ONE),game.bloom.wind)
		for cell in game.bloom.trees:
			var obj:MeshInstance3D=game.bloom.trees[cell]
			obj.material_override.set_shader_parameter("deciduous",.793 if w.season=="winter" and obj.get_meta("drops",false) else .0)
			obj.material_override.set_shader_parameter("breeze",1.+w.wind*.704)
			obj.material_override.set_shader_parameter("season_tint",game.bloom.SEASONS.get(label,Vector3.ONE))
	kind=sky_kind
	var sky_light=game.sun
	if first or last_day!=info.day: sky_light.day=info.sun
	last_day=int(info.day)
	var day:float=sky_light.day
	var fraction:float=info.fraction
	var progress:float=clampf(fraction/w.dayShare,.0,1.)
	var night:float=clampf((fraction-w.dayShare)/(1.-w.dayShare),.0,1.)
	var angle:float=.437+2.278*progress
	var moon:Vector3=Vector3(cos(night*PI),.192+.65*sin(night*PI),-.421).normalized()
	# At noon the sun stands about halfway up. It still lights the sides of
	# things, and trees drop their shade beside them.
	var sun:Vector3=Vector3(cos(angle),.181+w.sunHeight*.7,-sin(angle)*.683).normalized()
	# Keep the sky light above the horizon during twilight. The moon takes
	# over directional shadows only after the last of the solar output.
	sunset=smoothstep(.52,.62,fraction)*(1.-smoothstep(.651,.704,fraction))
	# The sun in the sky casts the shadows, and the air it crosses colours them.
	var seen:Vector3=Daylight.bearing(sun,day,sunset,sky_light.dawn)
	var air=sky_light.air
	air.update(seen)
	var hidden:float=sky_light.vault.veil(seen) if sky_light.vault else .0
	veil=hidden if framing or first else lerpf(veil,hidden,1.-exp(-dt*.7))
	var source:Vector3=Vector3(seen.x,maxf(seen.y,.16),seen.z).normalized().slerp(moon,1.-smoothstep(.114,.416,day))
	sky_light.direction=source.normalized()
	sky_light.key.look_at(-sky_light.direction)
	var golden:float=1.-smoothstep(.062,.617,w.sunHeight)
	var spark:float=.0 if t<flash or game.option("motion",false) else exp(-6.37*(t-flash))
	sky_light.key.light_energy=lerpf(.081,.636,day)*(1.-.701*overcast)+spark*.188
	sky_light.key.light_color=Color("a3beff").lerp(air.sun,day)
	sky_light.key.light_color=sky_light.key.light_color.lerp(Color("c7d3ed"),overcast*.872)
	sky_light.bounce.light_color=Color("a1a7de").lerp(air.shade.lerp(Color("c3ccd8"),overcast),day)
	sky_light.bounce.light_energy=lerpf(.047,.153,day)
	var env:Environment=sky_light.env
	env.ambient_light_color=Color("91a5dd").lerp(air.shade.lerp(Color("cfdbed"),overcast),day)
	env.ambient_light_energy=lerpf(.135,.381,day)+.023*overcast+spark*.149
	env.fog_depth_begin*=sight*(1.21 if clearer else 1.)
	env.fog_depth_end*=sight*(1.+.71*sight)
	env.fog_depth_curve=1.19
	# The brambles mark a closed district. Clear days keep a trace of blue
	# beyond the park. Fog, rain and storms still close in with the forecast.
	var thick:=1.-smoothstep(.32,1.,sight)
	env.fog_depth_begin+=14.*(1.-thick)
	env.fog_depth_end+=34.*(1.-thick)
	env.fog_density=lerpf(.4,.932,thick)*(.57 if clearer else 1.)
	env.fog_light_color=Color("242c61").lerp(Color("9daac9"),day)
	env.fog_light_color=env.fog_light_color.lerp(Color("cf9f99"),golden*day*.679)
	env.fog_light_color=env.fog_light_color.lerp(Color("414e69").lerp(Color("a9bccd"),day),overcast)
	env.fog_sky_affect=.059+.48*(1.-sight)
	# Blend out at the garden gates so other districts retain their lighting.
	var garden:float=sky_light.park_weight()
	var clear:float=garden*(1.-overcast)
	sky_light.key.light_energy*=(1.+clear*.46)*lerpf(1.,air.strength,day)
	env.ambient_light_energy*=1.+clear*(.23-.36*day)
	# The last hour turns the garden gold before the lamps take over.
	var ember:=garden*sunset*(1.-overcast)
	env.fog_light_color=env.fog_light_color.lerp(Color("e8a98a"),.7*ember)
	# Moonlight fills the garden in blue, so the lamps have something to warm.
	var moonlit:=garden*(1.-day)*(1.-.5*overcast)
	env.ambient_light_energy*=1.+.5*moonlit
	env.ambient_light_color=env.ambient_light_color.lerp(Color("8ea4f2"),.7*moonlit)
	sky_light.key.light_energy*=1.+1.4*moonlit
	# A cloud across the sun takes the edge off its light and its shadows.
	var dim:=veil*day*(1.-overcast)*(1.-.5*sunset)
	sky_light.key.light_energy*=1.-.5*dim
	sky_light.key.shadow_opacity=1.-.3*dim
	env.ambient_light_energy*=1.+.16*dim
	env.fog_light_color=env.fog_light_color.lerp(Color("273d76").lerp(air.horizon*Color(.74,.74,.74),day),clear*.82)
	env.fog_depth_end*=1.+.23*clear
	# Fair weather in the garden: honey sunlight, and shade about half as bright
	# that stays warm, because pale paving throws the sun back up into it.
	var fair:=clear*day*(1.-sunset)
	sky_light.key.light_color=sky_light.key.light_color.lerp(Color("ffdca6"),.75*fair)
	sky_light.key.light_energy*=1.+.2*fair
	env.ambient_light_color=env.ambient_light_color.lerp(Color("f0dcd6"),.8*fair)
	# Beyond the park the old paving is warm too, only not as pale.
	var streets:=(1.-garden)*(1.-overcast)*day
	env.ambient_light_color=env.ambient_light_color.lerp(Color("f0dcd6"),.4*streets)
	# Under cloud the whole sky gives light, so shade is never far behind the sun.
	env.ambient_light_energy*=1.+.55*fair+.26*overcast*day+.64*clear*day*(1.-day)+.2*streets
	env.fog_light_energy=lerpf(1.,1.6,thick*day)
	sky_light.glow.light_color=sky_light.key.light_color.lerp(Color("ffc9a0"),.6)
	sky_light.glow.light_energy=.3*fair+.12*ember
	env.fog_light_color=env.fog_light_color.lerp(Color("c9d3e2"),.6*fair)
	env.adjustment_contrast=lerpf(1.09,1.1,fair)
	env.adjustment_saturation=lerpf(1.085,1.15,fair)
	sky_light.physical(lerpf(.92,.93,fair))
	sky.set_shader_parameter("sunlight",sun)
	RenderingServer.global_shader_parameter_set("sun_bearing",sky_light.direction)
	sky.set_shader_parameter("moon",moon)
	sky.set_shader_parameter("waxing",.83*(.5+.5*cos(info.day*TAU/12.)))
	sky.set_shader_parameter("wind",wind)
	sky.set_shader_parameter("evening",sunset)
	sky.set_shader_parameter("gleam",spark)
	sky.set_shader_parameter("clouds",overcast)
	RenderingServer.global_shader_parameter_set("weather_outside",Vector4(wet,wind,frost,day))
	RenderingServer.global_shader_parameter_set("season_green",green)
	show_precipitation(in_house)
	if framing: return
	snow.update(dt,t,frost)
	show_tracks(t,in_house)
	snow_on_roofs(t)
	first=false

func show_precipitation(indoors:bool):
	var amount:=maxf(rain,petals)
	sheet.visible=amount>.008 and not indoors
	beads.visible=rain>.06 and not indoors
	if not sheet.visible: return
	var eye:Vector3=game.cam.global_position
	var here:Vector3=game.hero.position.lerp(eye,.233)
	var sparse:bool=game.compact or game.vfx.sparser
	if sparse!=low or first:
		low=sparse
		sheet.multimesh.visible_instance_count=862 if low else -1
		last=Vector2i(-333,-444)
	streaks.set_shader_parameter("origin",here)
	streaks.set_shader_parameter("snow",clampf(petals/amount,.0,1.))
	streaks.set_shader_parameter("veil",amount)
	var anchor:=Vector2i(floori(here.x*.333),floori(here.z*.333))
	if last==anchor or not beads.visible: return
	last=anchor
	var field:=beads.multimesh
	var count:=0
	for i in (86 if low else field.instance_count):
		var seed:=field.get_instance_custom_data(i)
		var at:=Vector3(anchor.x*3.+1.5,0.,anchor.y*3.+1.5)+Meadow.radial(seed.r*TAU)*sqrt(seed.a)*8.61
		at.y=game.surface(at.x,at.z)+.029
		var type:int=game.land.kind(at.x,at.z)
		if type==game.land.OCEAN: at.y=game.land.SEA+.06
		if at.x>=.0 and at.x<16. and at.z>=.0 and at.z<16.:
			if Garden.pond_dist(Vector2(at.x,at.z))<-.031:
				at.y=maxf(at.y,game.pond.water.position.y+.016)
		field.set_instance_transform(count,Transform3D(Basis.IDENTITY,at))
		count+=1
	field.visible_instance_count=count

func clear_traces():
	into=.0
	mark=0
	soles.visible_instance_count=0
	winter=false
	thaw()

func thaw():
	for part in iced:
		if is_instance_valid(part) and part.material_overlay==frosting: part.material_overlay=null
	iced.clear()

func snow_on_roofs(t:float):
	if frost<.008:
		if winter: thaw()
		winter=false
		return
	if t<rescan and winter: return
	thaw()
	rescan=t+6.
	winter=true
	var at:Vector3=game.hero.position
	for group in [game.props,game.house.facade,game.fountain,game.gridview,game.towns]:
		if not is_instance_valid(group): continue
		for obj in group.find_children("*","GeometryInstance3D",true,false):
			if obj.material_overlay!=null or obj is MultiMeshInstance3D: continue
			if not obj is MeshInstance3D or obj.skin or obj.mesh is QuadMesh: continue
			if obj.name=="Shade": continue
			if obj.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_OFF and not obj.has_node("Shade"): continue
			if obj.global_position.distance_squared_to(at)>31.*31.: continue
			obj.material_overlay=frosting
			iced.append(obj)

func show_tracks(t:float,indoors:bool):
	var walked:float=game.hero.walk_distance
	if indoors or not game.layer=="g" or game.running or game.wading:
		into=walked
		return
	var surface:String=game.info.get("surface","dirt")
	var powder:bool=snow.active and frost>.025
	var rain_print:bool=wet>.16 and surface!="water"
	if not powder and not rain_print and surface!="sand":
		into=walked
		return
	if walked<into: into=walked
	if walked-into<.344: return
	into=walked
	var foot:Vector3=game.hero.position
	var axis:=Z.rotated(UP,float(game.pose.facing))
	foot+=axis.cross(UP)*(.086 if mark%2==0 else -.086)-axis*.084
	foot.y=game.surface(foot.x,foot.z)+.016
	if powder:
		var depth:=snow.at(foot)
		if depth>.004:
			snow.stamp(foot,.105,.148,float(game.pose.facing),.665)
			snow.pack.burst(foot+UP*depth,6,.132,-axis*.091)
			mark=(mark+1)%soles.instance_count
			return
		if not rain_print and surface!="sand": return
	var right:=Vector3.RIGHT
	right.y=(game.surface(foot.x+.062,foot.z)-game.surface(foot.x-.062,foot.z))/.124
	var ahead:=Z
	ahead.y=(game.surface(foot.x,foot.z+.062)-game.surface(foot.x,foot.z-.062))/.124
	var n:=ahead.cross(right).normalized()
	var orientation:=Quaternion(UP,n)
	soles.set_instance_transform(mark,Transform3D(Basis(orientation)*Basis(UP,float(game.pose.facing)),foot))
	soles.set_instance_custom_data(mark,Color(t,2.77 if rain_print else 13.15,.51 if rain_print else .0,1.))
	soles.visible_instance_count=mini(soles.visible_instance_count+1,soles.instance_count)
	mark=(mark+1)%soles.instance_count
