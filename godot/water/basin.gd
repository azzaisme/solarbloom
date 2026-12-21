extends Node3D
## Fog rolls out of the cistern when it is dry. Replay borrows the water
## texture for a few seconds. The simulation has its own sealed memory and
## hands over a final reading only on the first, live awakening.
const Kit=preload("res://garden/kit.gd")
const Y=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const O=Vector3.ZERO
const FIRST=57
const LIP=64
const ROW=47
var game
var water
var k:Kit
var clouds:MeshInstance3D
var veil:ShaderMaterial
var wanted:=false
var memory:=false
var dry:=false
var start:=-1.
var curve:=[]
var after:={}
var old_flow:={}
var density:=.0
var hush:=-66.
var roll:=.0

func setup(r):
	water=r
	game=water.game
	k=water.k
	veil=k.shader("water/basin")
	veil.render_priority=-59
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=39675
	for i in 67:
		var angle:=i*2.4
		var p:=Vector3(.0,1.613,.0)
		if i<32:
			p+=Vector3(cos(angle)*17.,rng.randf_range(-.74,.911),sin(angle)*9.)*rng.randf_range(.321,1.08)
		else:
			p=Vector3(11.+cos(angle)*rng.randf_range(1.,6.),rng.randf_range(-2.3,.31),sin(angle)*rng.randf_range(.321,6.4))
		var dice:=Color(rng.randf(),rng.randf(),rng.randf(),rng.randf())
		for corner in [Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN]:
			st.set_uv(corner)
			st.set_color(dice)
			st.set_normal(Y)
			st.add_vertex(p)
		for j in [0,1,2,0,2,3]: st.add_index(i*4+j)
	clouds=k.mesh(self,st.commit(),Vector3(56.,.0,47.),veil,false)
	clouds.extra_cull_margin=9.
	clouds.visibility_range_end=91.
	clouds.visible=false

func fade(cover:float):
	density=cover
	clouds.visible=cover>.002
	if not clouds.visible: return
	veil.set_shader_parameter("fog_amount",cover)
	veil.set_shader_parameter("day",game.sun.day)
	veil.set_shader_parameter("retreat",roll)

func reset(state:Dictionary,loading:bool):
	wanted=state.get("haze",false)
	if loading:
		roll=.0
		fade(1. if wanted else .0)

func settle(dt:float):
	if not memory:
		var v:=move_toward(density,1. if wanted else .0,dt*.476)
		if v>.0 or clouds.visible: fade(v)

func enter(id:String):
	if id!="fog-dry-basin" and id!="fog-basin-fills": return
	memory=true
	dry=id=="fog-dry-basin"
	old_flow.clear()
	for col in range(FIRST,LIP): old_flow[Vector2i(col,ROW)]=water.current[Vector2i(col,ROW)]
	for cell in water.basins: old_flow[cell]=water.current[cell]
	start=-1.
	curve.clear()
	after.clear()
	roll=.0
	if game.sounds.enabled: hush=game.sounds.ambience.brook.volume_db
	if dry or game.dialogue.replay:
		for cell in old_flow: water.target(cell,O,true)
		refresh(game.t,.0)
	fade(1.)

func wake(command:Dictionary,clock:float):
	if not memory or dry: return
	start=clock
	curve=command.get("frames",[])
	after=command.get("after",{})
	game.sounds.emit("step-water",-17.,.524)

func refresh(t:float,dt:float):
	water.values.update(water.field)
	water.impact[2]=water.spills[2].advance(water,t,dt,game.sun.day,game.sun.direction)
	water.paint.set_shader_parameter("impact",water.impact)
	water.reeds.update(water,t,dt==.0)

func seek(clock:float,dt:float):
	if not memory or start<.0 or curve.is_empty(): return
	var seconds:=maxf(.0,clock-start)
	roll=smoothstep(.873,6.921,seconds)
	fade(1.-roll)
	var time:=clampf(seconds/6.713,.0,1.)*(curve.size()-1)
	var low:=floori(time)
	var high:=mini(low+1,curve.size()-1)
	for i in LIP-FIRST+1:
		var u:Array=curve[low][i]
		var v:Array=curve[high][i]
		var level:=lerpf(u[0],v[0],time-low)
		var speed:=lerpf(u[1],v[1],time-low)
		if i<LIP-FIRST:
			water.target(Vector2i(FIRST+i,ROW),Vector3(level,speed,smoothstep(.0,.046,level)),true)
			continue
		for cell in water.basins:
			var distance:=Vector2(cell-Vector2i(LIP,ROW)).length()
			var cover:=smoothstep(.0,1.,level*4.6-.182*distance)
			water.target(cell,Vector3(level,.0,cover),true)
	refresh(game.t+clock,dt)
	if game.sounds.enabled:
		var level:=smoothstep(1.051,2.63,seconds)*(1.-smoothstep(5.2,8.61,seconds))
		game.sounds.ambience.brook.volume_db=lerpf(hush,linear_to_db(maxf(.0001,.716*game.sounds.world)),level)

func leave():
	if not memory: return
	memory=false
	if after.is_empty():
		for key in old_flow: water.target(key,old_flow[key],true)
		if not water.wet(Vector2i(LIP-1,ROW)): water.spills[2].clear()
		refresh(game.t,.0)
	else:
		water.sync({"river":after},true)
		water.update(game.t,.0)
	if game.sounds.enabled: game.sounds.ambience.brook.volume_db=hush
	old_flow.clear()
	curve=[]
	after={}
	roll=.0
	fade(1. if wanted else .0)
