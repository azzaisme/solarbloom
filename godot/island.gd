extends "res://garden.gd"
const Seed:=preload("res://plants/sprout.gd")
const Coast=preload("res://coast/tide.gd")
const Land=preload("res://world/land.gd")
const Districts=preload("res://world/districts.gd")
var land:=Land.new()
var river:=preload("res://water/river.gd").new()
var coast:=Coast.new()
var causeway:=preload("res://coast/causeway.gd").new()
var towns:=Districts.new()
var margins:=preload("res://world/margins.gd").new()
var life:=preload("res://coast/life.gd").new()
var voyage:=preload("res://story/voyage.gd").new()
var link:=preload("res://sim/engine.gd").new()
var archive:=preload("res://sim/archive.gd").new()
var shelf:=preload("res://ui/shelf.gd").new()
var ledger:=preload("res://ui/ledger.gd").new()
var vista:=preload("res://camera/vista.gd").new()
var field:=preload("res://ui/field.gd").new()
var bloom:=preload("res://world/bloom.gd").new()
var estate:=preload("res://world/estate.gd").new()
var plan:=preload("res://play/blueprint.gd").new()
var climate:=preload("res://world/climate.gd").new()
var house:=preload("res://world/homestead.gd").new()
var growing:=preload("res://world/kitchen_garden.gd").new()
var fleet:=preload("res://world/fleet.gd").new()
var places:=preload("res://world/keeper_places.gd").new()
var plaza:=preload("res://world/plaza.gd").new()
var gridview:=preload("res://world/utilities.gd").new()
var factory:=preload("res://world/fabricate.gd").new()
var chart:=preload("res://ui/chart.gd").new()
var parcel:=preload("res://play/parcel.gd").new()
var pollen:=preload("res://play/pollen.gd").new()
var guide:=preload("res://play/guide.gd").new()
var intent:=preload("res://play/intent.gd").new()
var forage:=preload("res://world/forage.gd").new()
var veil:=preload("res://world/veil.gd").new()
var crossings:=preload("res://world/crossings.gd").new()
var spires:=preload("res://world/spires.gd").new()
var roofs:=preload("res://world/roofs.gd").new()
var flight:=preload("res://play/flight.gd").new()
var landmarks:=preload("res://world/landmarks.gd").new()
var works:=preload("res://world/works.gd").new()
var habitat:=preload("res://world/habitat.gd").new()
var woods:=preload("res://world/woods.gd").new()
var whiskers:=preload("res://world/whiskers.gd").new()
var repose:=preload("res://world/repose.gd").new()
var live:=preload("res://world/response.gd").new()
var dialogue:=preload("res://story/dialogue.gd").new()
var studio:=preload("res://camera/studio.gd").new()
var paper:=preload("res://story/paper.gd").new()
var keys:=preload("res://play/actions.gd").new()
var config:=ConfigFile.new()
var save_slot:=0
var visiting:=false
var playing:=false
var building:=false
var presses:=false
var running:=false
var charging:=false
var wading:=false
var initial:=false
var modal:=false
var tool_label:=""
var layer:="g"
var pose:={}
var info:={}
var action:={}
var focus_cell:={}
var use_started:=-1.
var pulse_started:=-1.
var use_id:=""
var release_duration:=.0
var aiming:={}
var hold_ended:=false
var last_save:=.0
var no_auto:=false
var page_clock:=.0
var page_pause:=.0
var paused_by_blur:=false
var page_watch:=[]
var memo:=""
var memo_until:=-1.
var wall_time:=.0
var on_title:=false
var cutscene:={}
var built:=false
signal island_ready

func _ready():
	full_island=true
	can_input=false
	if get_tree().current_scene==self and DisplayServer.get_name()!="headless":
		if Porch.up:
			cover=Porch.up.boat
			config=Porch.up.config
		else:
			cover=preload("res://ui/arrival.gd").new()
			add_child(cover)
	if cover:
		get_tree().root.disable_3d=not Crew.fresh
		await Crew.peep()
		Crew.mix()
	Crew.fetch()
	Seed.opening=cover!=null
	if cover: cover.stage=Crew.bar(.25*Crew.read())
	if land.k==null: land.load_plan(k)
	for district in land.data.regions:
		for cell in district.gate.cells:
			props.passages[Vector2i(cell[0],cell[1])]=district.gate.id
	reached=.25*Crew.read()
	await super._ready()
	await loading(.58,"Joining the footpaths")
	cam.far=259.
	await loading(.585,"Following the tide")
	add_child(coast)
	coast.setup(k,cam,compact)
	await loading(.59,"Setting out the stalls")
	add_child(towns)
	await towns.setup(self)
	landmarks.sow(self)
	await rest()
	await loading(.645,"Combing the shore")
	add_child(margins)
	margins.setup(land,k)
	await rest()
	coast.reflect(hero)
	cam.island=land
	cam.grove=bloom
	await loading(.68,"Watching for gulls")
	add_child(life)
	life.setup(k,coast)
	await rest()
	add_child(voyage)
	voyage.setup(self)
	await rest()
	voyage.finished.connect(moor)
	voyage.maker.finished.connect(read_next)
	vfx.island=self
	harvest.island=self
	if Porch.up==null: config.load("user://options.cfg")
	keys.bind(self)
	shelf.setup(self)
	ledger.world=self
	add_child(field)
	add_child(chart)
	chart.setup(self)
	await rest()
	add_child(ledger)
	add_child(paper)
	add_child(intent)
	add_child(guide)
	guide.setup(self)
	add_child(pollen)
	pollen.setup(self)
	add_child(parcel)
	parcel.setup(self)
	add_child(bloom)
	bloom.setup(self)
	await rest()
	add_child(estate)
	estate.setup()
	await rest()
	add_child(causeway)
	causeway.setup(self)
	await rest()
	add_child(works)
	works.setup(self)
	await rest()
	flight.setup(self)
	await rest()
	await loading(.76,"Looking over the rooftops")
	add_child(roofs)
	roofs.setup(self)
	await rest()
	add_child(crossings)
	crossings.setup(self)
	await rest()
	add_child(veil)
	veil.setup(self)
	await rest()
	cam.banks=veil
	await loading(.785,"Following the riverbed")
	add_child(river)
	await river.setup(self)
	await rest()
	add_child(landmarks)
	await landmarks.setup(self)
	await loading(.85,"Finding the little house")
	add_child(house)
	house.setup(self)
	await rest()
	add_child(places)
	places.setup(self)
	add_child(plaza)
	plaza.setup(self)
	await rest()
	add_child(gridview)
	gridview.setup(self)
	cam.utilities=gridview
	add_child(fleet)
	fleet.setup(self)
	await rest()
	add_child(growing)
	growing.setup(self)
	await rest()
	add_child(plan)
	plan.setup(self)
	field.world=self
	field.hide()
	paper.hide()
	paper.z_index=42
	ledger.hide()
	ledger.z_index=27
	ledger.picked.connect(picked)
	ledger.back.connect(go_back)
	ledger.tabbed.connect(turn_page)
	intent.setup(self)
	intent.hide()
	live.setup(self)
	sounds.island(self)
	await loading(.855,"Checking the weather")
	add_child(climate)
	climate.setup(self)
	await rest()
	add_child(repose)
	repose.setup(self)
	towns.powder=climate.snow
	add_child(habitat)
	habitat.setup(self)
	await rest()
	add_child(woods)
	woods.setup(self)
	await rest()
	add_child(whiskers)
	whiskers.setup(self)
	add_child(forage)
	forage.setup(self)
	await rest()
	# Restore the play layers before the photo camera reserves its relief pass.
	if cover:cam.cull_mask=1048575
	add_child(studio)
	studio.setup(self)
	await rest()
	add_child(dialogue)
	dialogue.setup(self)
	add_child(vista)
	vista.setup(self)
	apply_options()
	cam.yaw=-.365
	hero.position=Coast.ARRIVAL
	hud.visible=false
	vfx.hide()
	sun.dawn=1.
	Seed.settle()
	await Crew.mixed(func(part:float): await loading(.855+.015*part,"Checking the weather"))
	if cover: get_tree().root.disable_3d=false
	await rehearse()
	Crew.reading={}
	await loading(1.,"Coming ashore",true)
	var porch=Porch.up if cover else null
	if porch:
		await porch.settled()
		if leaving: return
		# The options and controls may have changed since the island read them.
		keys.bind(self)
		apply_options()
		cover=null
	elif cover:
		cover.queue_free()
		cover=null
	if trace_boot: print("READY built at ",Time.get_ticks_msec())
	built=true
	can_input=true
	island_ready.emit()
	if OS.get_environment("GARDEN_BOOT_PROFILE")=="quit": get_tree().create_timer(1.).timeout.connect(get_tree().quit)
	if get_tree().current_scene==self:
		var args=OS.get_cmdline_user_args()
		if "--test" in args or "--park" in args or "--tour" in args:
			study()
		elif "--island-test" in args:
			no_auto=true
			call_deferred("test_island")
		elif "--start" in args:
			no_auto=true
			new_game(0)
		else:
			if porch:
				ledger.positions=porch.ledger.positions
				porch.ledger.close()
			title()
			if porch:
				same_moment()
				porch.hand_over(self)

func stage(age:float):
	t=age
	sun.update(t,.0)
	towns.update(t,cam.position)
	coast.update_reflections(sun.dawn,sun.day,sun.direction)
	RenderingServer.global_shader_parameter_set("garden_time",age)
	RenderingServer.global_shader_parameter_set("gardener",hero.position)


func option(key:String,fallback):
	return config.get_value("Play",key,fallback)

func set_option(key:String,value):
	config.set_value("Play",key,value)
	save_config()
	apply_options()
	if playing and key in ["press","cozy","real"]:
		var settings:=link.call_sim({"op":"holds" if key=="press" else key,"on":value})
		if settings.has("info"): info=settings.info

func save_config():
	if not no_auto and config.save("user://options.cfg")!=OK: notice("Couldn’t save options.")

func apply_options():
	presses=option("press",false)
	get_window().content_scale_factor=clampf(option("scale",1.),1.,1.5)
	for card in [ledger,ledger.leaf,field,chart,dialogue.screen,studio.ui]:
		card.set_contrast(option("contrast",false))
	props.glow_scale=clampf(option("glow",1.),.0,1.6)
	sun.env.glow_enabled=props.glow_scale>.0
	sun.env.glow_intensity=.43*props.glow_scale
	climate.clearer=option("clear",false)
	vfx.sparser=option("still",false)
	if not option("mouse_look",false): keys.release_mouse()
	voyage.reduced=option("motion",false)
	voyage.video.visible_subs=option("captions",true)
	voyage.volume=option("fx",1.)
	sounds.fx=voyage.volume
	sounds.world=option("world",.8)
	sounds.score.volume=option("music",.8)
	voyage.sea_volume=option("world",.8)
	voyage.narrator=option("voice",1.)
	voyage.music=option("music",.8)
	voyage.video.paper.print_text=option("print",false)
	paper.print_text=option("print",false)
	paper.reduced=voyage.reduced
	# Start at the sharpness this computer settled on last time.
	if pace.settled.get_connections().is_empty():
		pace.step=clampi(option("sharpness",pace.step),0,pace.STEPS.size()-1)
		pace.apply()
		pace.settled.connect(func(step:int): config.set_value("Play","sharpness",step); save_config())
	var low:bool=option("lite",false) or "--compact" in OS.get_cmdline_user_args()
	if low!=compact: quality(low)
	coast.lite=low
	if DisplayServer.get_name()=="headless": return
	AudioServer.set_bus_volume_db(0,linear_to_db(maxf(.00001,option("master",1.))))
	var window_mode:=DisplayServer.window_get_mode()
	if option("fullscreen",false) and window_mode==DisplayServer.WINDOW_MODE_WINDOWED: DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	elif not option("fullscreen",false) and window_mode==DisplayServer.WINDOW_MODE_FULLSCREEN: DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)

func glyph(key:String)->String: return keys.glyph(key)
func caption(value:String)->String: return keys.caption(value)

func title():
	climate.clear()
	habitat.clear()
	woods.clear()
	sounds.mute(true)
	house.layer(false)
	playing=false
	on_title=true
	intent.hide()
	vfx.hide()
	ledger.open({"id":"title","name":"Solarbloom","info":"","rows":[]},true)
	shelf.start()
	if not voyage.shore.playing and DisplayServer.get_name()!="headless":
		voyage.shore.volume_db=linear_to_db(.239*maxf(.0001,voyage.sea_volume))
		voyage.shore.play()
	if not link.instance and not link.boot(): notice(link.problem,60.)

func title_scene(dt:float):
	coast.sail(t,1.,.736)
	sun.dawn=.86
	sun.distance_fog=.942
	life.sea_life(t,-1.,-1.,true)
	var warm:=.0 if voyage.reduced else sin(t*.173)
	hero.position=coast.keel+UP*.111+coast.bow*.088
	hero.body.rotation.y=PI+.057
	hero.play("doze",.6)
	hero.update(t,dt,1.,.0)
	hero.face.emission_energy_multiplier=.135
	cam.place(Vector3(5.934+.086*warm,-2.99,44.222),Vector3(6.766,-3.174,46.923),31.)
	stage(t+dt)

# The bay as the opening picture shows it, with Bloombot already asleep.
func same_moment():
	for i in 60:
		t=Porch.MOMENT
		title_scene(.05)
	t=Porch.MOMENT
	title_scene(0.)

func study():
	if playing and not save_game(): return
	playing=false
	can_input=false
	call_deferred("change_garden")

func change_garden():
	get_tree().change_scene_to_file("res://garden.tscn")

func new_game(slot:int):
	if not link.instance and not link.boot():
		notice(link.problem,12.)
		return
	enter(slot,link.call_sim({"op":"new"}))

func snow_day():
	if not link.instance and not link.boot():
		notice(link.problem,12.)
		return
	var state:=link.call_sim({"op":"snowDay"})
	if state.has("error"):
		notice(state.error,6.)
		return
	visiting=true
	enter(0,state)
	cam.yaw=.0
	cam.follow(hero.position,.0,true)
	notice("Press "+glyph("snow")+" in fresh snow and start walking.",4.3)

func open_save(slot:int):
	if not link.instance and not link.boot():
		notice(link.problem,12.)
		return
	enter(slot,archive.reopen(slot,link))

func enter(slot:int,state:Dictionary):
	vista.reset()
	climate.clear()
	habitat.clear()
	woods.clear()
	if state.has("error"): notice(state.error,9.);return
	ledger.close()
	ledger.toast=""
	memo=""
	memo_until=-1.
	field.flash("",.0)
	field.speech.clear()
	on_title=false
	playing=true
	save_slot=slot
	t=1.
	climate.snow.restore(state.get("snowfield",{}))
	studio.receive(slot)
	dialogue.check=.0
	last_save=t
	hero.face.emission_energy_multiplier=hero.LIT
	hero.idle_since=t
	hero.smile_until=-1.
	hero.listening_until=-1.
	hero.play("idle",1.,true)
	apply_reply(state,true,.0)
	link.call_sim({"op":"holds","on":presses})
	for flag in ["cozy","real"]:
		if option(flag,false)!=info.get(flag,false):
			var settings:=link.call_sim({"op":flag,"on":option(flag,false)})
			if settings.has("info"): info=settings.info
	if not house.inside:
		cam.yaw=.184 if layer==spires.ID else voyage.FOLLOW_YAW
		cam.pitch=.614 if layer==spires.ID else .414
		if layer=="g" and not state.get("intro",false): cam.doorstep(hero.position)
	cam.follow(hero.position,.0,true)
	if state.get("intro",false):
		begin_voyage(false)
	else:
		sun.dawn=dawn()
		control_ready()
		if archive.recovered: notice("I opened the last good copy of this garden.",5.)

func begin_voyage(replay:bool):
	climate.clear()
	habitat.clear()
	woods.clear()
	sounds.mute(true)
	release_all()
	cutscene={"pos":hero.position,"body":hero.body.rotation,"clock":t,"arm":cam.arm,"pitch":cam.pitch,"yaw":cam.yaw,"dawn":sun.dawn,"day":sun.day}
	field.hide()
	vfx.hide()
	intent.hide()
	ledger.close()
	tour.end(cam)
	sun.day=1.
	voyage.video.interact=glyph("use")
	voyage.begin(replay)

func moor():
	if not playing: return
	if voyage.replay and not cutscene.is_empty():
		hero.position=cutscene.pos
		hero.body.rotation=cutscene.body
		t=cutscene.clock
		hero.idle_since=t
		cam.arm=cutscene.arm
		cam.pitch=cutscene.pitch
		cam.yaw=cutscene.yaw
		sun.dawn=cutscene.dawn
		sun.day=cutscene.day
	else:
		request({"op":"intro"})
		save_game()
	cutscene={}
	cam.follow(hero.position,0.,true)
	control_ready()

func control_ready():
	sounds.mute(false)
	playing=true
	initial=true
	hero.active=false
	intent.show()
	# The island has its own slope-conforming focus mesh. Retire the
	# park study's last hover left over from its initial sync.
	for mark in vfx.focus: mark.hide()
	vfx.show()
	field.open_info(self)
	ledger.close()
	last_save=t
	RenderingServer.global_shader_parameter_set("clear_view",true)

func save_game()->bool:
	if not playing or not initial and voyage.active or no_auto or save_slot<=0: return true
	var data:=link.call_sim({"op":"save"})
	if data.has("error"):
		notice(data.error,6.8)
		return false
	data.snowfield=climate.snow.state()
	if not archive.write(save_slot,data):
		notice(archive.fault,6.8)
		return false
	last_save=t
	return true

func leave(status:int=0):
	if leaving: return
	if dialogue.active: dialogue.send("abort")
	if built and playing and status==0 and not save_game(): return
	# Release the shore loop with the other ambience. The audio mixer
	# must have a chance to retire the final voice before teardown.
	if is_instance_valid(voyage): voyage.stop_sound()
	sounds.score.stop()
	super.leave(status)

func notice(value:String,span:=3.6):
	span*=option("reading",1.)
	memo=caption(value)
	memo_until=wall_time+span
	if ledger.content():
		ledger.toast=memo
		ledger.queue_redraw()
	elif field.active: field.flash(memo,span)

func picked(index:int,version:int):
	if ledger.native: shelf.select(index)
	else: request({"op":"pick","row":index,"version":version})

func turn_page(amount:int):
	if ledger.native:shelf.turn_page(amount)
	elif ledger.book.has("tabs"):request({"op":"browse","on":amount>0,"version":ledger.book.get("version",-1)})

func go_back():
	if ledger.native: shelf.back()
	else: request({"op":"back"})

func layer_changed():
	layer=pose.roofId
	house.layer(layer=="house")
	cam.shot=-1

func arrive_petals(label:String):
	release_all()
	hero.body.rotation.y=pose.facing
	hero.act("cheer",t,1.21)
	cam.yaw=.176 if layer==spires.ID else 2.681
	cam.pitch=.579
	cam.follow(hero.position,.0,true)
	sounds.emit("event",-10.,.976)
	sounds.clocks.append([t+.291,"seed",-13.,1.246])
	for i in 33:
		var d:=Vector3.RIGHT.rotated(Vector3.UP,i*2.396)
		var angle:=.286+.118*cos(4.36*i)
		vfx.spark(hero.position+d*angle+Vector3.UP*.093,t+i*.017,.9,d*.238+Vector3.UP*(.509+.213*sin(i)),.143,i%3==0)
	notice(label,2.76)

func native_command(cmd:Dictionary):
	match cmd.id:
		"save":
			if visiting: notice("You’re visiting the snow park. Your gardens are safe at home.",3.)
			elif save_game(): notice("Garden saved.",2.)
		"quit": leave()
		"title":
			if save_game():
				playing=false
				can_input=false
				get_tree().call_deferred("change_scene_to_file","res://gate.tscn")
		"settings": shelf.settings()
		"replay": begin_voyage(true)
		"letter": read_letter(cmd.data)
		"arrival": arrive_petals(cmd.data.name)
		"vista":
			var p:=Vector3(cmd.data.x,surface(cmd.data.x,cmd.data.z),cmd.data.z)
			vista.start_view(cmd.data.region,p,"scope")
		"door","morning":
			var sleep:=str(cmd.id)=="morning"
			house.transition(sleep)
			if sleep:
				sun.day=info.sun
				hero.act("doze",t,.935)
				sounds.emit("event",-11.,.76)
				sounds.clocks.append([t+.759,"bird-01",-12.,1.])
			else:
				hero.body.rotation.y=pose.facing
				sounds.emit("copper",-11.,.7)
				sounds.clocks.append([t+.1,"seed",-15.,1.34])
			if not no_auto: save_game()
		"trip":
			use_started=-1.
			sounds.emit("event",-12.,.79)
			if cmd.data.kind=="glide": sounds.emit("leaf-03",-10.,.738)
		"tool":
			gridview.view("")
			plan.equip(cmd.data)
		"network": gridview.view(cmd.data.type,cmd.data.get("hub",""))
		"stowed": plan.end(false)
		"map": control("map",true)
		"chart": chart.show_map(cmd.data)
		"waypoint":
			if cmd.data.has("homing"):towns.fittings.sing(Vector2i(cmd.data.homing[0],cmd.data.homing[1]))
			request({"op":"guide","x":cmd.data.x+.5,"z":cmd.data.z+.5,"name":cmd.data.name})
		"photo": studio.open_camera()
		"album": studio.browse()
		"sketchbook": studio.browse(false,true)
		"study": studio.study(cmd.get("data",{}).get("id",""))
		"frame": studio.browse(true)
		"lesson": studio.lesson_after(.23)
		"memory": dialogue.replay_scene(cmd.data.id)

func read_letter(data:Dictionary):
	paper.heading=data.name
	paper.picture=data.get("picture","")
	paper.words=caption(data.text)
	paper.highlight=-1
	paper.amount=.06
	paper.scroll=0.
	paper.show()
	page_clock=.0
	page_watch=[]
	page_pause=.0
	if data.has("reading"):
		page_watch=data.reading.clips.duplicate()
		page_pause=data.reading.gap
		read_next()

func read_next():
	if not paper.visible or page_watch.is_empty(): return
	if not voyage.audible:
		page_watch=[]
		return
	var id:String=page_watch.pop_front()
	var path:="res://art/intro/"+id+".ogg"
	if not ResourceLoader.exists(path): path="res://art/island/"+id+".ogg"
	if not ResourceLoader.exists(path): return
	voyage.maker.stream=load(path)
	voyage.maker.volume_db=linear_to_db(maxf(.00001,voyage.narrator))
	voyage.maker.play()

func close_letter():
	paper.hide()
	page_watch=[]
	voyage.maker.stop()
	release_all()

func request(command:Dictionary,dt:=.0):
	if not playing: return
	var data:=link.call_sim(command)
	if data.has("error"):
		notice(data.error,6.)
		release_all()
		return
	apply_reply(data,false,dt)

func apply_reply(data:Dictionary,loading:bool,dt:float):
	running=data.get("sprint",false)
	wading=data.get("wade",false)
	live.take(data,loading,dt)
	if data.has("menu") and not ledger.native:
		if data.menu is Dictionary:
			release_all()
			ledger.gamepad=keys.show_pad()
			ledger.open(data.menu)
		elif ledger.content(): ledger.close()
	if data.has("native"): native_command(data.native)

func surface(x:float,z:float)->float:
	if layer=="house": return 400.022
	if layer==spires.ID and spires.tiles.has(Vector2i(floori(x),floori(z))): return spires.top
	return land.foot(x,z)

func indicator_lift(x:int,z:int)->float:
	var above:=climate.snow.level*.222 if climate.snow.active else .0
	if x>=0 and x<16 and z>=0 and z<16: return .058+above
	var a:=land.at(x,z)
	return above+(.073 if a.size()>4 else .038)

func dawn()->float:
	var hour:=float(info.get("hour",7))+float(info.get("minute",0))*.016667
	return clampf(1.-absf(6.8-hour)*.39,.0,1.)*.691

func frozen()->bool:
	return not playing or vista.active or studio.active or dialogue.active or voyage.active or paper.visible or ledger.content() or modal or not built

func orbit(offset:Vector2,zoom:=.0):
	if frozen(): return
	tour.end(cam)
	if offset.length_squared()>.0000001 or zoom!=.0:
		repose.manual()
		pollen.manual()
	cam.orbit(offset*Vector2(-1. if option("invert_x",false) else 1.,-1. if option("invert",false) else 1.)*float(option("look",1.)),zoom)

func release_all():
	use_started=-1.
	pulse_started=-1.
	charging=false
	field.magic=.0
	use_id=""
	aiming={}
	hold_ended=false

func hold_progress()->float:
	if use_started<0. or action.is_empty(): return .0
	return clampf((t-use_started)/maxf(.001,action.get("hold",1.)),.0,1.)

func selected()->Dictionary:
	if keys.pointer:
		var p:=keys_mouse()
		if Vector2(p.x+.5,p.y+.5).distance_to(Vector2(hero.position.x,hero.position.z))<=1.87:
			return {"x":p.x,"z":p.y}
	return {}

func keys_mouse()->Vector2i: return intent.mouse

func control(id:String,down:bool):
	if id=="": return
	if frozen(): return
	if flight.active and id not in ["pause","cancel","hide"]: return
	if down and tour.showing:
		tour.end(cam)
		cam.close_focus(false)
		if id in ["pause","cancel","watch"]: return
	if building:
		plan.control(id,down)
		return
	if down and gridview.current!="" and id in ["pause","cancel","view"]:
		gridview.view("")
		return
	if id=="use":
		if down:
			if use_started>=0.: return
			if action.get("hold",.0)>.0 and not presses and action.get("refused","")=="":
				use_started=t
				use_id=action.id
				hero.act("interact",t,action.hold)
			else:
				request({"op":"use","id":action.get("id","")})
		else:
			if use_started>=0. and (t-use_started)<action.get("hold",.0): notice("Hold "+glyph("use")+" to finish.",1.45)
			use_started=-1.
		return
	if id=="pulse":
		if info.has("sleeping"):
			if down: request({"op":"fast"})
			return
		if down and not charging:
			charging=true
			pulse_started=t
			aiming=selected()
		elif not down and charging:
			var command:={"op":"pulse","held":maxf(.0,t-pulse_started)}
			command.merge(aiming)
			release_all()
			request(command)
		return
	if not down: return
	match id:
		"pause","cancel": request({"op":"pause"})
		"field": request({"op":"field"})
		"watch":
			if spring_flowing(): tour.follow_spring(fountain.began,pond.began)
			elif props.clock<INF: tour.join_live(props.trellis,t,hero.position)
			else: notice("Wake a vine by the pergola to follow its growth.")
		"next","prev": request({"op":"nextLoad","on":id=="next"})
		"sense": request({"op":"sniff"})
		"snow": climate.snow.pack.press()
		"hide": hidden=not hidden
		"recentre": cam.yaw=hero.body.rotation.y-PI
		"help": shelf.controls()
		"zoom": orbit(Vector2.ZERO,.49 if cam.arm<6.88 else -5.)
		"sprintToggle": request({"op":"sprint"})
		"build": request({"op":"build"})
		"photo": studio.open_camera()
		"map": request({"op":"chart"})
		"eat","journal","guide","pin": request({"op":id})

func step_controls(dt:float):
	var axes:=keys.move()
	var move:=Vector3(axes.x,.0,axes.y).rotated(UP,cam.yaw)
	if axes.length_squared()>.0:
		pollen.manual()
		tour.end(cam)
		keys.pointer=false
		use_started=-1.
	var command:={"op":"step","seconds":dt,"dx":move.x,"dz":move.z,"fast":keys.fast()}
	command.sight=whiskers.sight()
	command.merge(aiming if charging else selected())
	if charging:
		var held_for:=t-pulse_started
		field.magic=clampf(held_for/1.6,.0,1.)
		command.held=held_for
	request(command,dt)
	if use_started>=0.:
		if action.is_empty() or action.get("id","")!=use_id:
			use_started=-1.
		elif hold_progress()>=1.:
			var cmd:={"op":"use","id":use_id,"held":t-use_started}
			use_started=-1.
			request(cmd)

func world_frame(dt:float,framing:=false):
	t+=dt
	if framing or vista.active: request({"op":"step","seconds":dt,"dx":.0,"dz":.0},dt)
	else: step_controls(dt)
	repose.undo()
	flight.joints.reset()
	live.act(dt)
	flight.animate(t)
	repose.settle(dt)
	coast.sail(t,1.,.0)
	life.sea_life(t,-1.,12.,hero.position.distance_to(Coast.ARRIVAL)<38.)
	voyage.sea_sound(hero.position)
	if vista.active:
		vista.advance(dt)
	elif tour.showing:
		tour.aim(cam,t-tour.at)
		cam.close_focus(not compact)
	else:
		cam.close_focus(false)
		repose.lens(dt)
		cam.follow(repose.subject()+pollen.settle(dt),dt,false,repose.active)
		spires.camera(dt)
	if playing: pace.watch(dt)
	parcel.tick()
	sun.target=clampf(float(info.get("sun",1.)),.0,1.)
	sun.dawn=move_toward(sun.dawn,dawn(),dt*.118)
	sun.update(t,dt)
	stage(t)
	climate.tick(dt,t)
	land.sync()
	planting.update(t)
	bloom.update(t,hero.position)
	props.update(t,sun.day,sun.direction)
	plaza.tick(dt)
	places.tick(t,dt)
	repose.repair_pose()
	works.update(t)
	landmarks.tick(t)
	spires.tick(t)
	causeway.nearby()
	crossings.update(t)
	veil.update(t)
	river.update(t,dt)
	habitat.update(t,dt)
	woods.update(t,dt)
	visitors.frost=climate.snow.level>.04
	whiskers.update(t,dt)
	forage.tick(t)
	fountain.seek(t,sun.day,sun.direction)
	pond.audience=hero.position+Vector3.UP*.814
	pond.seek(t,sun.day,sun.direction)
	visitors.seek(t,dt,sun.day,pond)
	harvest.update(t,hero)
	guide.update(t,hidden or tour.showing)
	pollen.update(t,tour.showing or vista.active)
	vfx.seek(t,field.magic,hero.position,hero.facing(),props)
	sounds.tick(t,dt,ready_count,hero.position,hero.walk_distance,t-fountain.began,sun.day,terrain)
	gridview.tick(t,dt)
	fleet.tick(t,dt)
	gridview.watch.tick(t)
	growing.tick(t,dt)
	house.tick(t,dt)
	plan.tick(dt)
	intent.update(focus_cell,field.magic,t,flight.active or building or house.inside or hidden or tour.showing or info.has("sleeping") or (not action.is_empty() and not charging) or (t-vfx.last<.31))
	field.quiet=hidden or tour.showing
	field.gamepad=keys.show_pad()
	field.tick(dt)
	if t-last_save>45. and not charging and use_started<0.:
		if not save_game(): last_save=t-30.
		elif no_auto: last_save=t

# The graphics driver prepares each material the first time it is drawn, which
# can take more than a second in all. That wait belongs behind the cover and not
# in the middle of a walk, so this draws the island from above with one small
# sample of every material held up to the lens.
const LATER:=["play/dew","play/contact","play/macro","play/ripple","play/focus","world/thicket","world/oak","world/room_shadow","world/embers","world/twill","water/surface","water/froth","water/cascade","water/basin","wildlife/dusk","coast/road"]
func recipe(paint:Material):
	if paint is ShaderMaterial: return paint.shader
	if paint is BaseMaterial3D: return hash([paint.transparency,paint.shading_mode,paint.cull_mode,paint.blend_mode,paint.billboard_mode,paint.emission_enabled,paint.normal_enabled,paint.vertex_color_use_as_albedo,paint.vertex_color_is_srgb,paint.no_depth_test,paint.rim_enabled,paint.clearcoat_enabled])
	return null

func rehearse():
	if not cover: return
	var above:=Camera3D.new()
	above.projection=Camera3D.PROJECTION_ORTHOGONAL
	above.size=260.
	above.far=240.
	above.environment=cam.environment
	above.attributes=cam.attributes
	add_child(above)
	above.look_at_from_position(Vector3(8.,160.,8.),Vector3(8.,0.,8.),Vector3.FORWARD)
	# One of each kind of shape in each kind of paint. The graphics chip needs a
	# recipe for every pair, so these have to be the garden's own shapes.
	var samples:={}
	var known:={}
	for node in find_children("*","GeometryInstance3D",true,false):
		var crowd:=node is MultiMeshInstance3D
		if not crowd and not node is MeshInstance3D: continue
		var mesh:Mesh=node.mesh if not crowd else (node.multimesh.mesh if node.multimesh else null)
		if mesh==null: continue
		var kind:=[node.multimesh.use_colors,node.multimesh.use_custom_data] if crowd else [node.skin!=null]
		for j in mesh.get_surface_count():
			var paint:Material=node.material_override if node.material_override else mesh.surface_get_material(j)
			if not crowd and node.material_override==null and node.get_surface_override_material(j): paint=node.get_surface_override_material(j)
			if paint is ShaderMaterial and paint.shader: known[paint.shader]=true
			kind.append(mesh.surface_get_format(j) if mesh is ArrayMesh else 0)
			kind.append(recipe(paint))
		kind.append(recipe(node.material_overlay))
		if not samples.has(kind): samples[kind]=[mesh,node]
	var chip:=BoxMesh.new()
	for path in LATER:
		var shader:Shader=load("res://%s.gdshader"%path)
		if known.has(shader): continue
		var paint:=ShaderMaterial.new()
		paint.shader=shader
		samples[shader]=[chip,paint]
	var spot:=Vector3(-60.,-60.,-8.)
	var done:=0
	above.cull_mask=1<<19
	above.make_current()
	for sample in samples.values():
		var node=sample[1]
		var piece:GeometryInstance3D
		if node is MultiMeshInstance3D:
			var row:=MultiMesh.new()
			row.transform_format=MultiMesh.TRANSFORM_3D
			row.use_colors=node.multimesh.use_colors
			row.use_custom_data=node.multimesh.use_custom_data
			row.mesh=sample[0]
			row.instance_count=1
			piece=MultiMeshInstance3D.new()
			piece.multimesh=row
		else:
			piece=MeshInstance3D.new()
			piece.mesh=sample[0]
		if node is Material: piece.material_override=node
		else:
			piece.material_override=node.material_override
			piece.material_overlay=node.material_overlay
			if node is MeshInstance3D:
				for j in sample[0].get_surface_count(): piece.set_surface_override_material(j,node.get_surface_override_material(j))
		piece.layers=1<<19
		piece.position=spot
		above.add_child(piece)
		spot.x+=3.
		if spot.x>60.: spot=Vector3(-60.,spot.y+3.,-8.)
		done+=1
		if done%4==0 or Crew.fresh: await loading(lerpf(.87,.99,done/float(samples.size())),"Mixing the paints. This is only slow the first time",true)
	if trace_boot:
		var counts:=[]
		for k in [RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_CANVAS,RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_MESH,RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE,RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW,RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SPECIALIZATION]: counts.append(RenderingServer.get_rendering_info(k))
		print("READY ",samples.size()," kinds of paint and shape, recipes made ",counts)
	coast.rehearse()
	above.cull_mask=1048575
	for j in 2: await RenderingServer.frame_post_draw
	cam.make_current()
	above.queue_free()

var working_seconds:=.0
func _process(dt:float):
	if not built or leaving: return
	if keys.captured and (frozen() or building): keys.release_mouse()
	wall_time+=dt
	house.veil(wall_time)
	if ledger.toast!="" and wall_time>memo_until:
		ledger.toast=""
		ledger.queue_redraw()
	if studio.active:
		studio.tick(minf(.12,dt))
		return
	if voyage.active:
		voyage.advance(dt)
		return
	if paper.visible:
		page_clock+=dt
		paper.amount=smoothstep(.0,.37,page_clock)
		paper.queue_redraw()
		return
	if chart.visible:
		chart.tick(dt)
		return
	if dialogue.active:
		dialogue.tick(minf(.14,dt))
		return
	if vista.active:
		world_frame(minf(.16,dt))
		return
	if playing and vista.ready_for_view():
		world_frame(minf(.16,dt))
		return
	if playing and not flight.active and layer=="g":
		dialogue.offer()
		if dialogue.active: return
		studio.offer()
	if studio.active: return
	keys.process(dt)
	if on_title: title_scene(dt)
	elif not frozen(): world_frame(minf(.16,dt))
	elif ledger.content():
		ledger.gamepad=keys.show_pad()
		if ledger.book.get("working",false):
			working_seconds+=dt
			if working_seconds>.192:
				request({"op":"work","seconds":working_seconds})
				working_seconds=.0
		else: working_seconds=.0

func _input(event:InputEvent):
	if not built or leaving or not can_input: return
	if event is InputEventJoypadMotion:
		keys.controller=event.device
		if not studio.active and event.axis in [JOY_AXIS_TRIGGER_LEFT,JOY_AXIS_TRIGGER_RIGHT]:
			event=keys.trigger(event)
			if event==null:return
	var key:=event is InputEventKey
	var button:=event is InputEventJoypadButton
	var press:bool=key or button or event is InputEventMouseButton
	if button:
		keys.use_pad=true
		keys.controller=event.device
	if key or event is InputEventMouseButton:keys.use_pad=false
	if keys.waiting!="":
		keys.capture(event)
		return
	if press and frozen():keys.release_blocked(event)
	if vista.active:
		vista.event(event)
		return
	if dialogue.active:
		dialogue.input(event)
		return
	if studio.active:
		studio.input(event)
		return
	if voyage.active:
		if press and not (key and event.echo):
			if (key and event.keycode==KEY_ESCAPE) or (button and event.button_index==JOY_BUTTON_START):
				if event.pressed: voyage.toggle_pause(not voyage.paused)
			elif event is InputEventMouseButton and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
				if event.pressed and voyage.video.paper.visible: voyage.video.paper.scroll=clampf(voyage.video.paper.scroll+(62. if event.button_index==MOUSE_BUTTON_WHEEL_DOWN else -62.),.0,voyage.video.paper.max_scroll)
			else: voyage.press(event.pressed)
		return
	if paper.visible:
		if press and event.pressed and not (key and event.echo):
			if event is InputEventMouseButton and event.button_index in [MOUSE_BUTTON_WHEEL_DOWN,MOUSE_BUTTON_WHEEL_UP]:
				paper.scroll=clampf(paper.scroll+(58. if event.button_index==MOUSE_BUTTON_WHEEL_DOWN else -58.),.0,paper.max_scroll)
			elif key and event.keycode in [KEY_UP,KEY_DOWN]:
				paper.scroll=clampf(paper.scroll+(58. if event.keycode==KEY_DOWN else -58.),.0,paper.max_scroll)
			elif key and event.keycode==KEY_ESCAPE: close_letter()
			elif paper.scroll<paper.max_scroll-.5: paper.scroll=minf(paper.max_scroll,paper.scroll+291.)
			else: close_letter()
		return
	if chart.visible:
		chart.event(event)
		return
	if ledger.content():
		if not keys.panel_event(event):ledger.event(event)
		return
	keys.input(event)

func _exit_tree():
	keys.release_mouse()
	factory.dispose()

func _notification(what:int):
	if not built: return
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT:
		keys.reset()
		if not option("pause_blur",true): return
		if studio.active:
			studio.pressed.clear()
			studio.view.settings.freeze=true
			return
		if voyage.active:
			if not voyage.paused:
				paused_by_blur=true
				voyage.toggle_pause(true)
		elif not frozen(): control("pause",true)
	elif what==NOTIFICATION_APPLICATION_FOCUS_IN:
		if paused_by_blur and voyage.active: voyage.toggle_pause(false)
		paused_by_blur=false

func test_island():
	if not link.boot(): leave(1);return
	new_game(0)
	voyage.finish()
	if not initial or action.get("id","")!="pile:sw-s1": leave(1);return
	var saved:=link.call_sim({"op":"save"})
	if not saved.has("text"): leave(1);return
	var restored:=link.call_sim({"op":"load","save":saved.text})
	if restored.get("action",{}).get("id","")!="pile:sw-s1": leave(1);return
	print("Island ready at ",pose,"   ",action.id)
	leave()

func begun():
	# The models reach the graphics chip between pictures, so one is drawn often.
	var rows:=ceili(land.span/16.)
	var steps:=float(rows*rows+rows+land.data.towers.size()+4)
	var taken:=[0.]
	var beat:=func():
		taken[0]+=1.
		await loading(.15*minf(1.,taken[0]/steps)+.25*Crew.read(),"Finding the park",Time.get_ticks_msec()-drawn>120)
	await estate.draw_up(self,beat)
	await beat.call()
	towns.draw_up(self)
	await beat.call()
	# The ground and the towers need no models, so they go up while those are
	# still being read. The towers have to stand before the town hangs its
	# climbing plants on them.
	add_child(land)
	await land.build(beat)
	factory.setup(self)
	add_child(spires)
	await spires.setup(self,beat)
