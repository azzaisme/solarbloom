extends Control
## The title screen that stands while the island goes up behind it. It opens on
## a picture of the bay taken from the island's own title view, with the same
## menu, so the real view can take its place without anyone noticing. Choosing a
## garden early brings the boat up until the island is ready.
const Crew:=preload("res://garden/crew.gd")
const PICTURE:="res://ui/morning.webp"
# The moment in the bay that the picture shows.
const MOMENT:=2.4
# The porch that is standing now, if there is one.
static var up=null
var boat:=preload("res://ui/arrival.gd").new()
var ledger:=preload("res://ui/ledger.gd").new()
var shelf:=preload("res://ui/shelf.gd").new()
var archive:=preload("res://sim/archive.gd").new()
var keys:=preload("res://play/actions.gd").new()
var config:=ConfigFile.new()
var picture:=TextureRect.new()
var shore:=AudioStreamPlayer.new()
# What the player chose before the island was ready: a method of the island and
# what to give it.
var wish:=[]
var building:=false
var playing:=false
var memo_left:=0.

func _ready():
	up=self
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	z_index=140
	add_child(boat)
	boat.z_index=0
	boat.hide()
	# The view keeps its height and shows more or less of the sides, as the
	# island's camera does.
	picture.texture=load(PICTURE)
	picture.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	picture.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	picture.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
	picture.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(picture)
	add_child(ledger)
	ledger.z_index=1
	ledger.world=self
	ledger.picked.connect(func(index:int,_version:int): shelf.select(index))
	ledger.back.connect(func(): shelf.back())
	ledger.tabbed.connect(func(amount:int): shelf.turn_page(amount))
	config.load("user://options.cfg")
	keys.bind(self)
	shelf.setup(self)
	add_child(shore)
	shore.stream=load("res://art/intro/shore.ogg")
	shore.stream.loop=true
	apply_options()
	shelf.start()
	if DisplayServer.get_name()!="headless": shore.play()

func _exit_tree():
	if up==self: up=null

func _process(dt:float):
	if not wish.is_empty(): return
	keys.process(dt)
	if ledger.gamepad!=keys.show_pad():
		ledger.gamepad=keys.show_pad()
		ledger.queue_redraw()
	if memo_left>0.:
		memo_left-=dt
		if memo_left<=0.:
			ledger.toast=""
			ledger.queue_redraw()

func _input(event:InputEvent):
	if up!=self or not wish.is_empty(): return
	if event is InputEventJoypadMotion:
		keys.controller=event.device
		if event.axis in [JOY_AXIS_TRIGGER_LEFT,JOY_AXIS_TRIGGER_RIGHT]:
			event=keys.trigger(event)
			if event==null: return
	if event is InputEventJoypadButton:
		keys.use_pad=true
		keys.controller=event.device
	if event is InputEventKey or event is InputEventMouseButton: keys.use_pad=false
	if keys.waiting!="":
		keys.capture(event)
		return
	if not keys.panel_event(event): ledger.event(event)

# What the menu and the button labels ask of a game.
func option(key:String,fallback): return config.get_value("Play",key,fallback)
func glyph(key:String)->String: return keys.glyph(key)
func caption(value:String)->String: return keys.caption(value)
func release_all(): pass
func frozen()->bool: return true
func orbit(_offset:Vector2,_zoom:=.0): pass

func save_config():
	if config.save("user://options.cfg")!=OK: notice("Couldn’t save options.")

func set_option(key:String,value):
	config.set_value("Play",key,value)
	save_config()
	apply_options()

# The rest of the options belong to the island, which reads them when it opens.
func apply_options():
	get_window().content_scale_factor=clampf(option("scale",1.),1.,1.5)
	ledger.set_contrast(option("contrast",false))
	ledger.leaf.set_contrast(option("contrast",false))
	shore.volume_db=linear_to_db(.239*maxf(.0001,option("world",.8)))
	if DisplayServer.get_name()=="headless": return
	AudioServer.set_bus_volume_db(0,linear_to_db(maxf(.00001,option("master",1.))))
	var full:=DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN
	if option("fullscreen",false) and DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_WINDOWED: DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	elif full and not option("fullscreen",false): DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)

func notice(value:String,span:=3.6):
	ledger.toast=caption(value)
	ledger.queue_redraw()
	memo_left=span*float(option("reading",1.))

func new_game(slot:int): ask("new_game",[slot])
func open_save(slot:int): ask("open_save",[slot])
func snow_day(): ask("snow_day")
func study(): ask("study")

func ask(what:String,with:=[]):
	wish=[what,with]
	ledger.close()
	picture.hide()
	boat.show()
	boat.queue_redraw()

func leave():
	var scene:=get_tree().current_scene
	if scene and scene.has_method("leave"): scene.leave()
	else: Crew.halt()

# Waits while the player is partway through the options. The 3D stays off, so
# the pages keep up with them.
func settled():
	while wish.is_empty() and ledger.book.get("id","")!="title":
		get_tree().root.disable_3d=true
		await get_tree().process_frame
	get_tree().root.disable_3d=false

# The island has opened its own title behind this one. The menu changes hands
# in a single picture, and the painted bay fades into the real one.
func hand_over(island):
	up=null
	ledger.close()
	# The waves carry on from where they were.
	if shore.playing and island.voyage.shore.playing: island.voyage.shore.seek(shore.get_playback_position())
	if not wish.is_empty():
		queue_free()
		island.callv(wish[0],wish[1])
		return
	z_index=0
	var fade:=create_tween()
	fade.tween_property(picture,"modulate:a",0.,.7)
	fade.tween_callback(queue_free)
