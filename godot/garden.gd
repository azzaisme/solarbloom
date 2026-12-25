extends Node3D
const Crew:=preload("res://garden/crew.gd")
## Standalone opening-park study. All game and photo views use the same world.
const Kit=preload("res://garden/kit.gd")
const Terrain=preload("res://garden/terrain.gd")
const Props=preload("res://garden/structures.gd")
const Planting=preload("res://garden/planting.gd")
const Light=preload("res://garden/light.gd")
const Fountain=preload("res://water/fountain.gd")
const Pond=preload("res://water/pond.gd")
const Gardener=preload("res://play/hero.gd")
const View=preload("res://play/view.gd")
const Pulse=preload("res://play/pulse.gd")
const Harvest=preload("res://play/harvest.gd")
const Cards=preload("res://ui/cards.gd")
const Sound=preload("res://play/sound.gd")
const UP=Vector3.UP
const NEED=30
const SCRAP=12
const SEEDS=4
const BASIN=Fountain.STATION
const NOTES=[
	"Someone marked the high water here in pencil.\nThere’s a tiny fish drawn just above the line.\nUnderneath it, in smaller writing, ‘Nearly.’",
	"Bring the long ladder back to the shed.\nThere’s a family of wrens above the door.\nLeave the top shelf for them."]
var k:=Kit.new()
var tour:=preload("res://play/tour.gd").new()
var cam:=View.new()
var terrain:=Terrain.new()
var sun:=Light.new()
var props:=Props.new()
var planting:=Planting.new()
var fountain:=Fountain.new()
var pond:=Pond.new()
var hero:=Gardener.new()
var vfx:=Pulse.new()
var harvest:=Harvest.new()
var hud:=Cards.new()
var sounds:=Sound.new()
var visitors:=preload("res://garden/visitors.gd").new()
var t:=0.
var charge:=1.
var awake:=false
var demo:=false
var subject:={}
var target:=-1
var memo_end:=-1.
var held_target:=-1
var blooming:=[]
var ready_count:=0
var hidden:=false
var use_pad:=false
var step_amount:=0.
var last_gather:=0
var last_reward:=0
var pad_id:=0
var earliest:=INF
var can_input:=true
var leaving:=false
var full_island:=false
var mouse_key:Key=KEY_NONE
var cover:Control
var trace_boot:=OS.has_environment("GARDEN_BOOT_PROFILE")
var load_started:=Time.get_ticks_msec()

# Announce actual work, including the section that prepares the first park.
# Headless tests and the editor never wait for a loading screen.
# While a shader is being mixed the picture has to wait its turn, so a step that
# comes close behind the last one is only drawn if it asks to be.
const BEAT:=300
const Porch:=preload("res://ui/porch.gd")
var drawn:=-BEAT
var reached:=0.
func loading(at:float,caption:String,always:=false):
	if trace_boot:print("Opening ",Time.get_ticks_msec()-load_started," ms ",caption)
	# Once the game is closing, nothing more is built.
	while leaving: await get_tree().process_frame
	if not cover:return
	reached=at
	cover.label=caption
	cover.stage=Crew.bar(at)
	var since:=Time.get_ticks_msec()
	# With the title up, the menu has to answer, so it is drawn at every chance.
	var menu:bool=Porch.up!=null and Porch.up.wish.is_empty()
	if not menu: cover.queue_redraw()
	if not always and since-drawn<(16 if menu else BEAT): return
	await RenderingServer.frame_post_draw
	drawn=Time.get_ticks_msec()
	if trace_boot and Time.get_ticks_msec()-since>150: print("Opening ... the picture took ",Time.get_ticks_msec()-since," ms")

# Lets the title draw and answer between two long steps.
func rest():
	if cover: await loading(reached,cover.label)

# The island plans its streets here, once the park is growing.
func begun(): pass

# Waits for the models that are still being read.
func models_ready():
	await Crew.finish(Crew.reading,func(part:float): await loading(.15+.25*part,"Finding the park"))

func park_row(completed:int):
	var extent:=.085 if full_island else .33
	await loading(.445+extent*completed/256.,"Tracing the vines" if completed<128 else "Sorting seeds")

var pace:=preload("res://garden/pace.gd").new()
var compact:=OS.has_feature("web") or "--compact" in OS.get_cmdline_user_args()

func _ready():
	if get_tree().current_scene==self:
		get_tree().auto_accept_quit=false
	var args:=OS.get_cmdline_user_args()
	if get_tree().current_scene==self and not full_island and not ("--test" in args or "--tour" in args) and DisplayServer.get_name()!="headless":
		can_input=false
		cover=preload("res://ui/arrival.gd").new()
		add_child(cover)
		await loading(.0,"Walking the old paths")
	for node in [pace,cam,sun,terrain,props,planting,fountain,pond,hero,vfx,harvest,sounds,visitors]:
		add_child(node)
	await rest()
	sun.island=full_island
	sun.setup(k,cam)
	quality(compact)
	if cover: cam.cull_mask=0
	await rest()
	terrain.build(k)
	await rest()
	# The plants grow on other cores from here, while this one sets out
	# everything that stands around them.
	planting.managed=full_island
	planting.begin(terrain,k)
	await rest()
	await begun()
	await loading((.15 if full_island else .0)+.25*Crew.read(),"Finding the park")
	await models_ready()
	await loading(.4,"Opening the garden gate")
	props.live_island=full_island
	await props.setup(terrain,k,rest)
	await loading(.445,"Tracing the vines")
	await planting.finish(park_row if cover or trace_boot else Callable())
	await loading(.53 if full_island else .78,"Finding the spring")
	await rest()
	fountain.build(k)
	await rest()
	pond.build(k,terrain)
	pond.surface.set_shader_parameter("reflect_bank",not compact)
	await loading(.565 if full_island else .84,"Checking Bloombot’s tools")
	hero.build(k,props,terrain)
	await rest()
	vfx.build(k,terrain,props)
	harvest.setup(k,terrain,props,vfx,planting)
	terrain.finish_ao()
	cam.world=props
	cam.garden=planting
	cam.follow(hero.position,0.,true)
	sounds.setup()
	await rest()
	visitors.setup(k,terrain,planting,props,vfx)
	await rest()
	add_child(hud)
	sync(0.)
	if full_island:return
	if cover:
		cam.cull_mask=1048575
		await loading(1.,"Waking Bloombot")
		cover.queue_free()
		cover=null
		can_input=true
	if "--tour" in OS.get_cmdline_user_args(): guided_view()
	if "--test" in OS.get_cmdline_user_args():
		can_input=false
		call_deferred("test")

func test():
	var runner=load("res://test/checks.gd").new()
	var success:bool=runner.run(self)
	get_tree().quit(0 if success else 1)

func quality(lightweight:bool):
	compact=lightweight
	pace.lite=compact
	pace.apply()
	sun.key.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if compact else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.env.ssil_enabled=not compact
	sun.casters=0 if compact else 3
	sun.key.directional_shadow_split_1=.31 if compact else .18
	sun.key.directional_shadow_blend_splits=not compact
	RenderingServer.directional_shadow_atlas_set_size(2048 if compact else 4096,true)
	if pond.surface: pond.surface.set_shader_parameter("reflect_bank",not compact)

func tell(s:String,span:=3.2):
	hud.memo=s
	memo_end=t+span

func can_wake()->bool:
	return not awake and ready_count>=NEED and harvest.bin.scrap>=SCRAP and harvest.bin.seeds>=SEEDS

func repair(at:float,source:Vector3):
	if props.clock<INF: return
	props.repair(at,source)
	sounds.arbor(at)

func restore(i:int,at:float,source:Vector3):
	if i<0 or i>=256: return
	if planting.blocked.has(i) or terrain.root_times[i]<=at: return
	planting.awaken(i,at,source)
	earliest=minf(earliest,at)
	var p:=terrain.center(i)
	# Fixtures cannot be aimed at. Roots reach the planters from neighbouring
	# ground without awarding a second patch or covering a salvage pile.
	if not demo and not terrain.cells[i][3]:
		for neighbour in vfx.neighbours(i):
			var cell=terrain.cells[neighbour]
			if not cell[3] or planting.blocked.has(neighbour): continue
			if cell[7] in ["shed","bandstand"] or cell[0]=="paving": continue
			var distance:=terrain.center(neighbour).distance_to(p)
			var clock:=at+.31+distance/Pulse.SPEED
			if terrain.root_times[neighbour]>clock:
				planting.awaken(neighbour,clock,p)
	# The first pulse at either end of the arbor repairs it from that side.
	if p.x>1.28 and p.x<6.72 and p.z>6.23 and p.z<9.77:
		repair(at,p)
	if p.distance_to(Pond.POND)<2. and awake: pond.splash(p,at)

func wake(at:float,preview:bool=false):
	if awake: return
	awake=true
	if not preview:
		harvest.bin.scrap-=SCRAP
		harvest.bin.seeds-=SEEDS
		hero.aim(BASIN)
		hero.act("cheer",at,1.86)
		tell("The spring is running again. You can sprint now.",4.)
	if full_island: props.briars.set_shader_parameter("planted",at+.597)
	fountain.start(at)
	sounds.concord(at)
	pond.start(at+Fountain.RIVER,at+Fountain.SECOND_LAND)
	vfx.wave(BASIN,at+.28,2.12,1.52)
	# The overflow reaches the pond and wakes the bed, leaving other
	# work for Bloombot. The full-park preview explicitly calls restore.
	for i in 256:
		var p:=terrain.center(i)
		var d:=p.distance_to(BASIN)
		if d<1.98: restore(i,at+.93+d*.29,BASIN)
		if terrain.cells[i][0]=="water": restore(i,at+Fountain.RIVER+.19*p.distance_to(Pond.POND),Pond.POND)
	if props.clock==INF: repair(at+1.4,BASIN)

func spring_flowing()->bool:
	return awake and not demo and t<pond.began+tour.LAST_PAD-1.1

func guided_view():
	if hud.note!="" or hud.show_guide: return
	if spring_flowing() or props.clock<INF:
		if vfx.held_since<INF or harvest.started<INF: return
		if spring_flowing():
			tour.follow_spring(fountain.began,pond.began)
		else:
			tour.join_live(props.trellis,t,hero.position)
		hud.memo=""
		hud.visible=false
		return
	if demo or not hero.bench.is_empty() or hero.position.distance_to(Gardener.START)>.73:
		cam.shot=-1
		hidden=false
		tell("Pulse the path beside the pergola to wake a vine.")
		return
	vfx.held_since=INF
	harvest.release()
	tour.start(t)
	hud.memo=""
	hud.visible=false

func watch():
	if demo: return
	if not hero.bench.is_empty(): hero.rest([],t)
	demo=true
	hud.saw_pulse=true
	harvest.release()
	vfx.held_since=INF
	var source:=hero.position
	var launch:=t+.32
	sounds.ping(t,true)
	hero.act("pulse",t,1.46)
	vfx.fired(t,source,source,1.17)
	vfx.wave(source,launch,16.,2.23)
	# Resolve by wave arrival, so the closest post is always first.
	var route:=[]
	for i in 256: route.append([terrain.center(i).distance_to(source),i])
	route.sort_custom(func(a,b): return a[0]<b[0])
	for tile in route:
		restore(tile[1],launch+tile[0]/2.23,source)
	wake(launch+source.distance_to(BASIN)/2.23,true)

func charge_up():
	if not hero.bench.is_empty() or t<vfx.next or vfx.held_since!=INF or not harvest.target.is_empty(): return
	held_target=vfx.choose(hero.position,hero.facing())
	vfx.held_since=t

func strength()->float:
	return clampf((t-vfx.held_since)/Pulse.HOLD,.0,1.)

func release_pulse():
	if vfx.held_since==INF: return
	var charged:=strength()>=.995
	vfx.held_since=INF
	var i:=held_target
	if i<0:
		tell("Try a patch inside the hedge.",1.73)
		return
	var center:=terrain.center(i)
	var plots:Array[int]=vfx.neighbours(i)
	if not charged: plots.resize(1)
	var cost:=.066 if charged else .017
	if charge<cost:
		tell("Give the solar cell a moment to recharge.",1.8)
		return
	var affected:=0
	plots.sort_custom(func(a,b): return terrain.center(a).distance_to(center)<terrain.center(b).distance_to(center))
	for j in plots:
		if terrain.cells[j][3] or terrain.root_times[j]<Terrain.NEVER or planting.blocked.has(j): continue
		var p:=terrain.center(j)
		var d:=center.distance_to(p)
		restore(j,t+.297+d/Pulse.SPEED,hero.position if j==i else center)
		affected+=1
	if affected==0:
		tell("Try a patch of dry soil nearby.",1.64)
		return
	charge-=cost
	hero.aim(center)
	hero.act("pulse",t,1.13 if charged else .82)
	vfx.fired(t,hero.position,center,2.32 if charged else 1.03)
	sounds.ping(t,charged)
	if not hud.saw_pulse and not charged: tell("Hold a pulse until the edges turn gold to reach more soil.",3.26)
	hud.saw_pulse=true

func nearby()->Dictionary:
	if not hero.bench.is_empty(): return {"id":"stand","label":"Stand up"}
	var p:=hero.position
	var pile:=harvest.closest(p)
	if not pile.is_empty():
		return {"id":"gather","label":"Gather "+pile.kind+"   ·   %d left"%pile.remaining,"pile":pile}
	if p.distance_to(BASIN)<2.22 and not awake:
		return {"id":"fountain","label":"Repair the fountain" if can_wake() else "Check the fountain"}
	for i in props.pages.size():
		if p.distance_to(props.pages[i].position)<1.05:
			return {"id":"read","label":"Read journal","page":i}
	for item in props.benches:
		if p.distance_to(item[1])<.97: return {"id":"sit","label":"Sit a while","bench":item}
	if awake and Terrain.pond_dist(Vector2(p.x,p.z))<.55 and t-pond.began>3.:
		return {"id":"water","label":"Ripple the water"}
	return {}

func interact():
	if not hud.note.is_empty():
		hud.note=""
		return
	if vfx.held_since<INF: return
	var context:=nearby()
	if context.is_empty(): return
	match context.id:
		"gather":
			harvest.press(context.pile,t,hero)
		"fountain":
			if can_wake(): wake(t)
			else: tell("The pump needs 12 scrap, 4 seeds and 30 green patches.")
		"sit": hero.rest(context.bench,t)
		"stand": hero.rest([],t)
		"read":
			hero.aim(props.pages[context.page].position)
			hud.note=NOTES[context.page]
		"water":
			var p:=hero.position.lerp(Pond.POND,.31)
			hero.aim(p)
			hero.act("interact",t,.89)
			pond.splash(p,t+.23,true)
			sounds.emit("seed",-18.,.762)

func sync(dt:float):
	cam.close_focus(tour.showing and not compact)
	RenderingServer.global_shader_parameter_set("garden_time",t)
	RenderingServer.global_shader_parameter_set("clear_view",cam.shot<0)
	var warmth:=maxf(strength(),1.-smoothstep(.0,.83,t-vfx.last))
	hero.update(t,dt,charge,warmth)
	sun.update(t,dt)
	sun.physical()
	planting.update(t)
	props.update(t,sun.day,sun.direction)
	fountain.seek(t,sun.day,sun.direction)
	pond.seek(t,sun.day,sun.direction)
	visitors.seek(t,dt,sun.day,pond)
	ready_count=0
	for i in 256:
		if terrain.root_times[i]+.47<t and not terrain.cells[i][3] and terrain.cells[i][4]==null:
			ready_count+=1
	subject=nearby()
	target=held_target if vfx.held_since!=INF else vfx.choose(hero.position,hero.facing())
	var observing:=cam.shot>=0 or hidden
	vfx.indicate(target,strength(),t,observing or not hero.bench.is_empty() or not hud.note.is_empty() or demo or (hero.pose=="pulse" and t<vfx.last+.36))
	vfx.seek(t,strength(),hero.position,hero.facing(),props)
	sounds.tick(t,dt,ready_count,hero.position,hero.walk_distance,t-fountain.began,sun.day,terrain)
	hud.visible=not observing or hud.show_guide or hud.note!=""
	hud.magic=strength()
	hud.task=subject.get("label","") if vfx.held_since==INF else ""
	hud.plot_count=ready_count
	hud.scrap=harvest.bin.scrap
	hud.seeds=harvest.bin.seeds
	hud.charge=charge*100.
	hud.awake=awake
	hud.available=can_wake()
	hud.gamepad=use_pad
	hud.can_follow=props.clock==INF and hero.position.distance_to(Gardener.START)<=.73
	hud.live_spring=spring_flowing() and harvest.started==INF
	hud.live_vine=not demo and props.clock<INF and t-props.clock<11.8 and harvest.started==INF
	hud.watch=demo and t-fountain.began<12.
	if memo_end<t: hud.memo=""
	if demo and hero.active: hud.watch=false
	hud.hint=""
	if can_wake() and not hero.active: hud.hint="The fountain is ready for its parts."
	hud.queue_redraw()

func advance(dt:float,move:=Vector2.ZERO,fast:=false):
	if hud.show_guide or hud.note!="": return
	t+=dt
	if tour.showing and move.length()>.16: tour.end(cam)
	if tour.playing and t-tour.at>=tour.CAST and not demo: watch()
	if move.length()>.16 and cam.shot>=0: cam.shot=-1
	var velocity:=Vector3(move.x,0,move.y).rotated(UP,cam.yaw)
	if vfx.held_since<INF or harvest.started<INF: velocity=Vector3.ZERO
	hero.move_by(velocity,t,dt,fast and awake)
	if t>vfx.last+1.21: charge=minf(1.,charge+dt*(.007+.018*sun.day))
	harvest.update(t,hero)
	if harvest.found>last_gather:
		sounds.emit("copper",-12.,.82)
		last_gather=harvest.found
	if harvest.taken>last_reward:
		sounds.emit("seed",-19.,[.75,.94,1.12][harvest.taken%3])
		last_reward=harvest.taken
	cam.follow(hero.position,dt)
	if tour.showing: tour.aim(cam,t-tour.at)
	sync(dt)

func joy(x:int,y:int)->Vector2:
	var stick:=Vector2(Input.get_joy_axis(pad_id,x),Input.get_joy_axis(pad_id,y))
	if stick.length()<.16: return Vector2.ZERO
	return stick.normalized()*minf(1.,(stick.length()-.16)/.84)

func _process(delta:float):
	if not can_input: return
	if hud.show_guide or hud.note!="":
		hud.queue_redraw()
		return
	var dt:=minf(.093,delta)
	var turn:=joy(JOY_AXIS_RIGHT_X,JOY_AXIS_RIGHT_Y)
	var path:=joy(JOY_AXIS_LEFT_X,JOY_AXIS_LEFT_Y)
	if path.length()>.1 or turn.length()>.1: use_pad=true
	if turn.length()>.1: tour.end(cam)
	cam.orbit(turn*Vector2(2.4,1.53)*dt)
	var keys:=Vector2(int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A)),int(Input.is_key_pressed(KEY_S))-int(Input.is_key_pressed(KEY_W)))
	advance(dt,(path+keys).limit_length(),Input.is_key_pressed(KEY_SHIFT) or Input.is_joy_button_pressed(pad_id,JOY_BUTTON_B))

func _input(e:InputEvent):
	if not can_input: return
	var pad:=e is InputEventJoypadButton
	var key:bool=e is InputEventKey and not e.echo
	var mouse:=e is InputEventMouseButton
	if not (key or pad or mouse):
		if e is InputEventJoypadMotion: pad_id=e.device
		if e is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT) and not hud.show_guide:
			tour.end(cam)
			cam.orbit(e.relative*Vector2(.006,.005))
		return
	use_pad=pad
	if pad: pad_id=e.device
	var code:int=e.keycode if key else KEY_NONE
	var button:int=e.button_index if pad else -1
	var click:int=e.button_index if mouse else -1
	if click==MOUSE_BUTTON_LEFT:
		if e.pressed: mouse_key=hud.button_at(e.position)
		if mouse_key!=KEY_NONE:
			code=mouse_key
			click=-1
		if not e.pressed: mouse_key=KEY_NONE
	var interact_key:=code==KEY_E or button==JOY_BUTTON_LEFT_SHOULDER
	var pulse_key:=code==KEY_SPACE or click==MOUSE_BUTTON_LEFT or button==JOY_BUTTON_A
	if not e.pressed:
		if interact_key: harvest.release()
		if pulse_key and not hud.show_guide: release_pulse()
		return
	if code==KEY_T or button==JOY_BUTTON_DPAD_LEFT:
		if not hud.show_guide and hud.note=="":
			if tour.showing: tour.end(cam)
			else: guided_view()
		return
	if tour.showing:
		tour.end(cam)
		if code==KEY_ESCAPE or button==JOY_BUTTON_B: return
	if code==KEY_ESCAPE or button==JOY_BUTTON_B:
		if not hud.note.is_empty(): hud.note=""
		elif hud.show_guide: hud.show_guide=false
		elif code==KEY_ESCAPE:
			if OS.has_feature("web"):
				hud.show_guide=true
				hud.visible=true
				harvest.release()
				vfx.held_since=INF
			else: leave()
		return
	if hud.note!="":
		if interact_key or button==JOY_BUTTON_A: hud.note=""
		return
	if code==KEY_F1 or button==JOY_BUTTON_START:
		hud.show_guide=not hud.show_guide
		hud.visible=true
		vfx.held_since=INF
		harvest.release()
		return
	if hud.show_guide: return
	if pulse_key: charge_up()
	if interact_key: interact()
	if code==KEY_N or button==JOY_BUTTON_Y: sun.target=1.-sun.target
	if code==KEY_F2 or button==JOY_BUTTON_DPAD_RIGHT:
		quality(not compact)
		tell("Lighter shadows and water" if compact else "Full shadows and reflections",1.8)
	if code==KEY_R or button==JOY_BUTTON_BACK: get_tree().reload_current_scene()
	if code==KEY_F or button==JOY_BUTTON_X: watch()
	if code==KEY_C or button==JOY_BUTTON_RIGHT_SHOULDER: cam.cycle()
	if code==KEY_H or button==JOY_BUTTON_RIGHT_STICK: hidden=not hidden
	if click==MOUSE_BUTTON_WHEEL_UP or button==JOY_BUTTON_DPAD_UP: cam.orbit(Vector2.ZERO,-.36)
	if click==MOUSE_BUTTON_WHEEL_DOWN or button==JOY_BUTTON_DPAD_DOWN: cam.orbit(Vector2.ZERO,.36)

func leave(status:int=0):
	if leaving: return
	leaving=true
	can_input=false
	if cover:
		Crew.halt()
		return
	# Four Ogg loops are owned by the mixer. Let the audio thread tick
	# between stopping those players and tearing down the scene tree.
	if is_instance_valid(sounds) and sounds.is_inside_tree() and not sounds.ambience.is_empty():
		sounds.enabled=false
		sounds.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
		await get_tree().process_frame
	# The garden is saved by now, so the game can simply stop.
	if status==0 and Crew.played(): Crew.halt()
	else: get_tree().quit(status)

func _notification(what:int):
	if what==NOTIFICATION_WM_CLOSE_REQUEST:
		leave()
		return
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and is_instance_valid(vfx) and is_instance_valid(harvest):
		harvest.release()
		vfx.held_since=INF
