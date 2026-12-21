extends Node
## Own the shutter, the review screen and Tide's book. Only confirmed
## photos go into the album. The artist works from the shutter image,
## independently of whether the player chooses to keep a print.
const Album=preload("res://camera/album.gd")
const Pencil=preload("res://camera/pencil.gd")
const Studies=preload("res://camera/studies.gd")
var drawings:=Studies.new()
const TABS=["View","Focus","Light","Bloombot","Frame"]
const ROWS=[["lens","roll","pitch","reset"],["dof","focus","pick","blur"],
	["time","weather","filter","ev","vignette"],["hide","pose","face","look","freeze"],["frame","grid","quality","clean"]]
const WORDS={"lens":"Lens","roll":"Roll","pitch":"Tilt","reset":"Centre the camera","dof":"Depth of field",
	"focus":"Distance","pick":"Choose a point","blur":"Blur","time":"Time","weather":"Weather",
	"filter":"Colour","ev":"Exposure","vignette":"Vignette","hide":"Hide Bloombot","pose":"Pose","face":"Expression",
	"look":"Face the camera","freeze":"Pause the world","frame":"Crop","grid":"Guides","quality":"Size","clean":"Hide controls"}
const CHOICES=["weather","filter","pose","face","frame","grid"]
const TOGGLES=["hide","dof","look","freeze","quality"]
var game
var view:=preload("res://camera/view.gd").new()
var ui
var album:=Album.new()
var active:=false
var mode:=""
var lesson:=false
var pending:=INF
var tab:=0
var row:=-1
var selected:=0
var in_frame:=false
var sketches:=false
var index:=0
var photo:Image
var result:Texture2D
var busy:=""
var saved:=false
var clean:=false
var picking:=false
var dragging:=false
var sliding:=""
var id:=""
var message:=""
var message_time:=.0
var job:Thread
var artist
var next_page:={}
var frame_ready:=false
var clock:=.0
var rt:=false
var cursor:=Vector2.ZERO
var in_shot:=false
var pressed:={}
var debug_relief:Image
var keep_relief:=false

func setup(root):
	game=root
	view.setup(game)
	ui=load("res://camera/panel.gd").new()
	ui.desk=self
	ui.z_index=53
	game.add_child(ui)
	ui.hide()

func receive(slot:int):
	pending=INF
	in_shot=false
	message=""
	album.open(slot)
	drawings=Studies.new()
	if album.pages.any(func(p): return p.id.contains("-study-")): drawings.subject="frog"
	if album.fault!="": game.notice(album.fault,5.)

func lesson_after(delay:float):
	pending=game.t+delay

func offer():
	if game.t<pending or game.frozen() or game.building or game.house.inside or game.tour.showing: return
	pending=INF
	if game.link.call_sim({"op":"camera"}).get("lesson",false): open_camera(true)

func change(next:String):
	mode=next
	row=-1
	selected=0
	ui.queue_redraw()
	dragging=false
	picking=false
	sliding=""

func tell(line:String,duration:=3.9):
	message=line
	message_time=duration
	ui.queue_redraw()

func show_panel():
	active=true
	RenderingServer.global_shader_parameter_set("clear_view",false)
	game.release_all()
	game.keys.reset()
	ui.show()
	clean=false
	pressed.clear()
	message=""
	clock=.0
	rt=game.keys.axis(JOY_AXIS_TRIGGER_RIGHT)>.49

func open_camera(tutorial:=false):
	if active or game.building: return
	show_panel()
	game.tour.end(game.cam)
	in_frame=false
	lesson=tutorial
	view.ready(lesson)
	in_shot=true
	change("camera")

func study(requested:=""):
	if busy!="" or (active and mode!="study"): return
	if not active:
		show_panel()
		lesson=false
		in_frame=false
		sketches=true
	saved=false
	change("study")
	message=""
	photo=null
	result=null
	if drawings.NOTES.has(requested):
		drawings.subject=requested
		drawings.order.erase(requested)
		drawings.line=drawings.rng.randi_range(0,drawings.NOTES[requested].size()-1)
	else: drawings.turn(drawings.subject=="")
	id=album.issue()+drawings.tag()
	if DisplayServer.get_name()=="headless":
		tell("The sketchbook needs a display.")
		selected=1
		return
	busy="Tide’s finding a page…"
	var pair:=await drawings.expose(game)
	if not pair[0] or pair[0].is_empty():
		busy=""
		tell("I’ve got that page wet. Another one?")
		return
	sketch(pair[0],pair[1],drawings.distance)

func study_note(item:Dictionary)->String:
	return Studies.caption(id if mode=="study" else str(item.get("id","")))

func browse(choose_mount:=false,drawings:=false):
	if active: return
	show_panel()
	lesson=false
	in_frame=choose_mount
	sketches=drawings
	index=0
	change("collection")

func end():
	if busy!="": return
	if in_shot:
		view.finish()
		in_shot=false
	if in_frame:
		if not frame_ready: game.request({"op":"mount"})
		frame_ready=false
		in_frame=false
	active=false
	RenderingServer.global_shader_parameter_set("clear_view",true)
	lesson=false
	game.release_all()
	game.keys.reset()
	game.house.refresh_view()
	photo=null
	result=null
	debug_relief=null
	pressed.clear()
	ui.hide()
	mode=""
	album.preview.clear()

func pages()->Array:
	if mode=="trade": return album.best()
	return album.pages if sketches else album.photos

func current()->Dictionary:
	var list:=pages()
	if list.is_empty(): return {}
	index=clampi(index,0,list.size()-1)
	return list[index]

func options()->Array:
	match mode:
		"review":
			var count:=album.best().size()
			return [["best","Keep as favourite" if count<Album.BEST else "Replace a favourite"],
				["small","Small copy"],["export","Open folder" if saved else "Save PNG"],["back","Back to camera"]]
		"collection","trade":
			var chip:=["open","Hang this" if in_frame else "Replace" if mode=="trade" else "View"]
			if mode=="trade": return [chip,["back","Cancel"]]
			var list:=[["swap","Photographs" if sketches else "Sketchbook"]]
			if current(): list.push_front(chip)
			list.append(["back","Back"])
			return list
		"single":
			if lesson: return [["back","Back to Tide"]]
			return [["print","Save PNG"],["remove","Remove"],["back","Back"]]
		"study":
			var out:=[["study","Another page"],["back","Back to Tide"]]
			if not saved and photo and album.pages.size()<Album.BOOK: out.push_front(["keep","Keep this sketch"])
			return out
		"confirm": return [["back","Keep this one"],["discard","Remove"]]
	return []

func text(id_:String)->String:
	var s:=view.settings
	match id_:
		"pitch": return "%d°"%roundi(rad_to_deg(view.pitch))
		"lens": return "%d mm"%roundi(12./tan(deg_to_rad(s.lens)*.5))
		"roll": return "%+.0f°"%s.roll
		"focus": return ("Auto  " if s.focus<=.0 else "")+"%.1f m"%view.focus_distance()
		"ev": return "%+.1f EV"%s.ev
		"blur","vignette": return "%d%%"%roundi(s[id_]*100.)
		"time": return "21:00" if s.weather==2 else "Now" if s.time<0 else "%02d:00"%s.time
		"quality": return "Double" if s.quality else "Screen"
		"pick": return "Tap subject" if picking else ""
	if id_ in CHOICES: return view.library[id_][s[id_]]
	if id_ in TOGGLES: return "On" if s[id_] else "Off"
	return ""

func limits(id_:String)->Array:
	var lens:Dictionary=view.library.lens
	match id_:
		"pitch": return [-.372,1.504,.0698]
		"roll": return [-lens.rollMax,lens.rollMax,2.]
		"lens": return [lens.fovMin,lens.fovMax,2.]
		"ev": return [-lens.evMax,lens.evMax,.1]
		"blur","vignette": return [.0,1.,.05]
		"focus": return [log(lens.focusMin),log(lens.focusMax),.071]
		"time": return [-1.,23.,1.]
	return []

func read_number(id_:String)->float:
	if id_=="pitch": return view.pitch
	if id_=="focus": return log(maxf(.6,view.focus_distance()))
	return view.settings.get(id_,.0)

func adjust(id_:String,delta:int,fraction:=-1.):
	if busy!="" or mode!="camera": return
	var s:=view.settings
	var scale:=limits(id_)
	if scale:
		var value:=clampf(read_number(id_)+scale[2]*delta,scale[0],scale[1]) if fraction<.0 else lerpf(scale[0],scale[1],fraction)
		match id_:
			"pitch": view.pitch=value
			"focus":
				s.focus=exp(value)
				s.dof=true
			"time":
				if s.weather==2: s.weather=0
				s.time=wrapi(int(s.time)+delta,-1,24) if fraction<.0 else roundi(value)
			_:
				s[id_]=value
				if id_=="blur": s.dof=true
	elif id_ in CHOICES:
		s[id_]=wrapi(s[id_]+delta,0,view.library[id_].size())
	elif id_ in TOGGLES:
		if id_=="quality": s.quality=1-int(s.quality)
		else: s[id_]=not s[id_]
	elif id_=="reset": view.reset()
	elif id_=="pick":
		picking=not picking
		cursor=ui.size*.5
	elif id_=="clean": clean=not clean
	if id_ in ["time","weather"]: view.override_sky()
	view.draw_view()
	ui.queue_redraw()

func record():
	if busy!="" or mode!="camera": return
	if DisplayServer.get_name()=="headless":
		tell("A picture needs a display.")
		return
	view.locked=true
	saved=false
	busy="Holding still…"
	id=album.issue()
	message=""
	view.draw_view()
	photo=await view.exposure(false)
	if not photo:
		busy=""
		view.locked=false
		tell("The shutter didn’t open. Try again.")
		return
	game.sounds.emit("copper",-14.,1.617)
	var choice:Dictionary=game.link.call_sim({"op":"shutter","on":album.pages.size()>=Album.BOOK})
	if choice.get("draw",false):
		busy="Tide’s putting pencil to paper…"
		var relief:=await view.exposure(true,681.)
		if keep_relief and relief: debug_relief=relief.duplicate()
		next_page=choice
		var image:=Album.fit(photo,932)
		if image==photo: image=photo.duplicate()
		sketch(image,relief,view.focus_distance())
		return
	if view.library.tide: game.save_game()
	review()

func sketch(image:Image,relief:Image,distance:float):
	artist=Pencil.new()
	job=Thread.new()
	if job.start(artist.study.bind(image,relief,id.hash(),distance))!=OK:
		job=null
		filed(artist.study(image,relief,id.hash(),distance))

func filed(image:Image):
	artist=null
	if mode=="study":
		busy=""
		photo=image
		if image:
			result=ImageTexture.create_from_image(image)
			game.sounds.emit("leaf-01",-16.,.97)
			if album.pages.size()>=Album.BOOK: tell("Your sketchbook is full. You can still look through Tide’s pages.")
		else: tell("Couldn’t find that drawing.")
		return
	var ok:bool=image and album.sketch(image,id,next_page.first)
	game.link.call_sim({"op":"filed","on":ok})
	game.save_game()
	if ok:
		if next_page.first and lesson:
			busy=""
			view.locked=false
			view.finish()
			in_shot=false
			index=0
			sketches=true
			change("single")
			return
		tell("Tide drew this one. It’s in your sketchbook.",5.4)
	else:
		tell("Tide couldn’t file this page. The next photo gets another try.",6.)
	review()

func review():
	busy=""
	view.locked=false
	change("review")
	result=ImageTexture.create_from_image(Album.fit(photo,1920))

func choose_focus(at:Vector2):
	if busy!="": return
	var border:=view.area(Vector2i(ui.size))
	var value:=(at-Vector2(border.position))/Vector2(border.size)
	if not Rect2(Vector2.ZERO,Vector2.ONE).has_point(value): return
	view.locked=true
	busy="Checking the distance…"
	view.settings.focus=await view.pick(value)
	view.settings.dof=true
	view.locked=false
	picking=false
	busy=""
	view.draw_view()

func album_pick(command:String):
	match command:
		"study": study()
		"keep":
			if mode!="study" or saved or not photo: return
			if album.sketch(photo,id,false):
				saved=true
				selected=0
				tell("Tucked into your sketchbook.")
			else: tell(album.fault)
		"swap":
			sketches=not sketches
			index=0
			selected=0
		"open":
			if not current(): return
			if mode=="trade":
				if album.keep(photo,id,true,current()):
					tell("Your earlier favourite is safe as a small print.")
					back_to_view()
				else: tell(album.fault)
			elif in_frame:
				var row_data:=current()
				var print_data:=album.print_for_wall(row_data)
				if print_data=="":
					tell("That print couldn’t be opened.")
					return
				frame_ready=true
				game.request({"op":"mount","id":row_data.id,"value":print_data})
				end()
			else: change("single")
		"best","small":
			if command=="best" and album.best().size()>=Album.BEST:
				index=0
				change("trade")
			elif album.keep(photo,id,command=="best"):
				back_to_view()
				tell("Kept in the album.")
			else: tell(album.fault)
		"export","print":
			if command=="export" and saved and not OS.has_feature("web"):
				OS.shell_open(ProjectSettings.globalize_path(album.last.get_base_dir()))
				return
			var shot:Image=photo if command=="export" else album.read(current())
			if shot and OS.has_feature("web"):
				JavaScriptBridge.download_buffer(shot.save_png_to_buffer(),"Solarbloom-"+str(id if command=="export" else current().id)+".png","image/png")
				tell("Check your browser downloads.")
			elif shot and album.export_png(shot,id if command=="export" else current().id):
				saved=true
				tell("Saved in the originals folder.")
			else: tell(album.fault)
		"remove": change("confirm")
		"discard":
			if album.discard(current()):
				change("collection")
				current()
			else: tell(album.fault)
		"back": back()
	ui.queue_redraw()

func back_to_view():
	photo=null
	result=null
	change("camera")

func back():
	if busy!="": return
	match mode:
		"camera":
			if picking: picking=false
			elif clean: clean=false
			else: end()
		"single":
			if lesson: end()
			else: change("collection")
		"trade": change("review")
		"confirm": change("single")
		"review": back_to_view()
		_: end()

func _exit_tree():
	if job and job.is_started(): job.wait_to_finish()

func nav(delta:Vector2i):
	if mode=="camera":
		if lesson: return
		clean=false
		if delta.y!=0: row=wrapi(row+delta.y,-1,ROWS[tab].size())
		elif row<0: tab=wrapi(tab+delta.x,0,TABS.size())
		else: adjust(ROWS[tab][row],delta.x)
	elif mode in ["collection","trade"]:
		var n:=pages().size()
		if n:
			if delta.y!=0:
				index=clampi(index+delta.y*4,0,n-1)
			elif delta.x!=0:
				index=wrapi(index+delta.x,0,n)
	elif mode=="single" and delta.y and not lesson: index=wrapi(index+delta.y,0,maxi(1,pages().size()))
	else:
		selected=wrapi(selected+delta.x+delta.y,0,maxi(1,options().size()))
	ui.queue_redraw()

func do_press(button:String):
	if busy!="": return
	if button=="back":
		back()
		return
	if mode=="camera":
		match button:
			"shutter":
				if picking: choose_focus(cursor)
				else: record()
			"accept":
				if picking: choose_focus(cursor)
				elif lesson or row<0: record()
				else: adjust(ROWS[tab][row],1)
			"closer": view.zoom(-1.)
			"further": view.zoom(1.)
			"tiltUp": adjust("pitch",1)
			"tiltDown": adjust("pitch",-1)
			"show":
				if not lesson: clean=not clean
			_: if not lesson: adjust(button,1)
	elif button=="accept":
		var choices:=options()
		if choices.size()>selected: album_pick(choices[selected][0])
	elif button=="swap" and mode=="collection": album_pick("swap")
	elif button=="before" or button=="after":
		if mode in ["collection","single","trade"] and not lesson:
			index=wrapi(index+(1 if button=="after" else -1),0,maxi(1,pages().size()))
	ui.queue_redraw()

func pointer_action(at:Vector2)->bool:
	for spot in ui.hot:
		var rect:Rect2=spot[0]
		if not rect.has_point(at): continue
		var click:String=spot[1]
		match click:
			"tab":
				tab=spot[2]
				row=-1
			"row":
				row=spot[2]
				var tag:String=ROWS[tab][row]
				if limits(tag):
					sliding=tag
					var h:Rect2=spot[3]
					adjust(tag,0,clampf((at.x-h.position.x)/h.size.x,.0,1.))
				else: adjust(tag,-1 if at.x<rect.position.x+.59*rect.size.x else 1)
			"page":
				index=spot[2]
				album_pick("open")
			"command": album_pick(spot[2])
			_: do_press(click)
		return true
	return false

func input(e:InputEvent):
	if busy!="": return
	if e is InputEventMouseMotion:
		if dragging and mode=="camera":
			view.turn(e.relative*Vector2(-.0047,.0047)*game.option("look",1.))
		elif sliding!="":
			for target in ui.hot:
				if target[1]=="row" and target[2]==row:
					var h:Rect2=target[3]
					adjust(sliding,0,clampf((e.position.x-h.position.x)/h.size.x,.0,1.))
		if picking: cursor=e.position
		return
	if e is InputEventMouseButton:
		game.keys.use_pad=false
		if not e.pressed:
			sliding=""
			dragging=false
			return
		match e.button_index:
			MOUSE_BUTTON_LEFT:
				if not pointer_action(e.position) and mode=="camera":
					if picking: choose_focus(e.position)
					else: record()
			MOUSE_BUTTON_RIGHT: dragging=true
			MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
				var sign_step:=-1 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1
				if mode=="camera": view.zoom(sign_step)
				else: nav(Vector2i(0,sign_step))
		return
	var key:int
	var tag:=""
	var dir:=Vector2i.ZERO
	if e is InputEventKey:
		game.keys.use_pad=false
		key=e.physical_keycode if e.physical_keycode else e.keycode
		if not e.pressed:
			pressed.erase(key)
			return
		pressed[key]=true
		dir={KEY_UP:Vector2i.UP,KEY_DOWN:Vector2i.DOWN,KEY_LEFT:Vector2i.LEFT,KEY_RIGHT:Vector2i.RIGHT}.get(key,Vector2i.ZERO)
		if not e.echo:
			if key in [KEY_ESCAPE,game.keys.map.photo]: tag="back"
			elif key in [KEY_ENTER,KEY_KP_ENTER]: tag="accept"
			elif mode!="camera":
				tag={KEY_TAB:"swap",KEY_SPACE:"accept",KEY_PAGEUP:"before",KEY_PAGEDOWN:"after"}.get(key,"")
			else:
				var action:String=game.keys.key_for(key)
				tag={"pulse":"shutter","field":"show","use":"hide","build":"freeze","eat":"dof","recentre":"reset",
					"pin":"time","map":"weather","sense":"tiltDown" if e.shift_pressed else "tiltUp","pause":"back"}.get(action,"")
				if key==game.keys.map.remove: tag="filter"
				if key in [KEY_PLUS,KEY_EQUAL,KEY_KP_ADD]: tag="closer"
				if key in [KEY_MINUS,KEY_KP_SUBTRACT]: tag="further"
	elif e is InputEventJoypadButton:
		game.keys.use_pad=true
		game.keys.controller=e.device
		if not e.pressed: return
		key=e.button_index
		dir={JOY_BUTTON_DPAD_UP:Vector2i.UP,JOY_BUTTON_DPAD_DOWN:Vector2i.DOWN,
			JOY_BUTTON_DPAD_LEFT:Vector2i.LEFT,JOY_BUTTON_DPAD_RIGHT:Vector2i.RIGHT}.get(key,Vector2i.ZERO)
		tag={JOY_BUTTON_B:"back",JOY_BUTTON_START:"back",JOY_BUTTON_A:"accept",JOY_BUTTON_X:"shutter",
			JOY_BUTTON_Y:"freeze",JOY_BUTTON_RIGHT_STICK:"reset",JOY_BUTTON_BACK:"weather",
			JOY_BUTTON_LEFT_SHOULDER:"tiltDown",JOY_BUTTON_RIGHT_SHOULDER:"tiltUp"}.get(key,"")
		if mode!="camera":
			tag={JOY_BUTTON_Y:"swap",JOY_BUTTON_LEFT_SHOULDER:"before",JOY_BUTTON_RIGHT_SHOULDER:"after"}.get(key,tag)
	elif e is InputEventJoypadMotion and absf(e.axis_value)>.33:
		game.keys.use_pad=true
		game.keys.controller=e.device
	if dir!=Vector2i.ZERO: nav(dir)
	elif tag!="": do_press(tag)

func tick(dt:float):
	clock+=dt
	message_time-=dt
	if message_time<=.0: message=""
	if job and not job.is_alive():
		var done=job.wait_to_finish()
		job=null
		filed(done)
	if busy=="" and mode=="camera":
		var k=game.keys
		var steer:=Vector2(float(pressed.has(k.map.right))-float(pressed.has(k.map.left)),float(pressed.has(k.map.down))-float(pressed.has(k.map.up)))
		var look:=Vector2.ZERO
		if k.use_pad:
			steer=k.stick(Vector2(k.axis(JOY_AXIS_LEFT_X),k.axis(JOY_AXIS_LEFT_Y)))
			look=k.stick(Vector2(k.axis(JOY_AXIS_RIGHT_X),k.axis(JOY_AXIS_RIGHT_Y)))
			if absf(look.y)>.0: view.zoom(look.y*dt*5.)
			if absf(look.x)>.0: view.turn(Vector2(look.x*dt*2.18,.0))
			var down:bool=k.axis(JOY_AXIS_TRIGGER_RIGHT)>.53
			if down and not rt: do_press("filter")
			rt=down
		if picking and k.use_pad: cursor=(cursor+steer*dt*427.).clamp(Vector2.ZERO,ui.size)
		elif steer!=Vector2.ZERO or pressed.has(KEY_PAGEUP) or pressed.has(KEY_PAGEDOWN):
			var up:=float(pressed.has(KEY_PAGEUP))-float(pressed.has(KEY_PAGEDOWN))
			var speed:=dt*(2.37 if k.fast() else 1.118)
			view.pan(steer*speed,up*speed)
		view.live(dt)
	ui.queue_redraw()
