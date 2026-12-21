extends RefCounted
## Native title, preferences and help. Inventory choices stay in the simulation.
const Actions=preload("res://play/actions.gd")
var game
var routes:={}
var previous:Dictionary={}
const INPUT_NAMES={"Keys":"Keyboard","Pad":"Controller","Mouse":"Mouse"}
var binding_device:=Actions.KEYBOARD

func setup(parent):
	game=parent

func item(label:String,detail:String,cmd:Callable,badge:="")->Dictionary:
	var key:=str(routes.size())
	routes[key]=cmd
	return {"name":label,"info":detail,"badge":badge,"button":true,"cmd":key}

func open(id:String,heading:String,summary:String,rows:Array):
	game.ledger.open({"id":id,"name":heading,"info":summary,"rows":rows},true)

func start():
	routes.clear()
	var rows:=[]
	var any:=false
	for slot in range(1,4):
		var meta:Dictionary=game.archive.preview(slot)
		if meta.is_empty(): continue
		any=true
		var unavailable:bool=meta.get("damaged",false)
		var label:String=meta.get("region","Garden "+str(slot))
		var description:="%s   ·   Day %d   ·   %d%% charge"%[meta.get("step",""),meta.get("day",1),roundi(meta.get("charge",1.)*100.)]
		if unavailable:
			label="Garden "+str(slot)
			description="The save file needs attention. Try the previous copy."
		var badge:="Recover" if unavailable or meta.get("backup",false) else "Continue"
		rows.append(item(label,description,game.open_save.bind(slot),badge))
	rows.append(item("New garden","Arrive at Saltwind Beach with the morning tide.",slots if any else game.new_game.bind(1),"Start" if not any else ""))
	rows.append(item("Options","Sound, picture, controls and accessibility",settings))
	rows.append(item("A snow day","Visit a snowy park and build a snowbot. This visit won’t save.",game.snow_day))
	rows.append(item("The park study","Visit the original restoration experiment.",game.study))
	if OS.has_feature("web"):
		rows.append(item("Test graphics","Compare the four picture settings at the jetty. Your gardens stay untouched.",test_graphics))
	else:rows.append(item("Quit","",game.leave))
	open("title","Solarbloom","A little gardener and an island to mend",rows)

func test_graphics():
	var browser=JavaScriptBridge.get_interface("SolarIsland")
	if browser:browser.run_test()

func slots():
	routes.clear()
	var rows:=[]
	for i in range(1,4):
		var m:Dictionary=game.archive.preview(i)
		rows.append(item("Garden "+str(i),"Empty" if m.is_empty() else m.get("region","Stored garden"),game.new_game.bind(i) if m.is_empty() else confirm.bind(i)))
	open("title_slots","Where shall we start?","Each garden has a separate story.",rows)

func confirm(slot:int):
	routes.clear()
	open("title_confirm","Start garden "+str(slot)+" again?","The previous garden will be moved into the saved gardens folder.",[
		item("Go back","Leave this garden as it is",slots),
		item("Start a new garden","Keep the previous file in the archive",put_away.bind(slot))])

func put_away(slot:int):
	if game.archive.put_away(slot): game.new_game(slot)
	else: game.notice("The old garden could not be put away. Its files have been kept.")

func refresh():
	match game.ledger.book.get("id",""):
		"garden-options": garden_options()
		"read-options": read_options()
		"view-options": view_options()
		"art-options": art_options()
		"sound-options": sound_options()
		_: settings()

func cycle(key:String,values:Array,base):
	var was=game.option(key,base)
	var next=values[(values.find(was)+1)%values.size()]
	game.set_option(key,next)
	refresh()

func toggle(key:String,base:bool):
	game.set_option(key,not game.option(key,base))
	refresh()

func opt(key:String,base:bool,label:String,detail:String)->Dictionary:
	return item(label,detail,toggle.bind(key,base),"On" if game.option(key,base) else "Off")

func slider(key:String,base:float,label:String,detail:String)->Dictionary:
	var v:float=game.option(key,base)
	var row:=item(label,detail,cycle.bind(key,[.0,.2,.4,.6,.8,1.],base),str(roundi(v*100.))+"%")
	row.bar=v
	return row

func settings():
	if game.ledger.content() and not game.ledger.native:
		previous=game.ledger.book
	routes.clear()
	open("settings","Options","Your choices are saved as you go.",[
		item("The garden","Cozy mode, island time and how much guidance you’d like",garden_options),
		item("Reading and buttons","Interface size, contrast, captions and button labels",read_options),
		item("Camera and movement","Sensitivity, tap or hold, gentle camera and following blooms",view_options),
		item("Controls","Change keyboard, mouse or controller bindings",controls),
		item("Picture","Light, mist, fireflies, effects and performance",art_options),
		item("Sound","Music, voices, actions and the sounds of the island",sound_options),
		item("Back","",back)])

func garden_options():
	routes.clear()
	open("garden-options","The garden","Change any of these as often as you like.",[
		opt("cozy",false,"Cozy mode","Leave a garden for as long as you like. Your plants will keep growing and never die."),
		opt("real",false,"Follow my clock","Sunrise and sunset follow your local time. The island still grows while you play."),
		opt("potter",false,"Potter about","Hide the task card and quieten bloom chains. You can still ask the leaves for directions."),
		opt("hints",true,"Helpful hints","Show the next step and tips about the things you find."),
		opt("numbers",false,"Show readings","Count pulses left and show stored power and water when following a line."),
		opt("chains",false,"Count linked blooms","Show how far a pulse travelled below the charge gauge."),
		opt("pause_blur",true,"Pause when I switch windows","Keep the island just as you left it while you’re away."),
		item("Back","",settings)])

func read_options():
	routes.clear()
	open("read-options","Reading and buttons","Try the new size here before returning to the garden.",[
		item("Interface size","Enlarge menus, dialogue and controls.",cycle.bind("scale",[1.,1.25,1.5],1.),str(roundi(game.option("scale",1.)*100.))+"%"),
		opt("contrast",false,"High contrast","Darken lettering and outline the controls."),
		item("Message time","Keep messages and remarks on screen for longer.",cycle.bind("reading",[1.,1.6,2.5],1.),str(game.option("reading",1.))+"×"),
		item("Conversation speed","How quickly the words appear.",cycle.bind("text_speed",["normal","fast","instant","slow"],"normal"),str(game.option("text_speed","normal")).capitalize()),
		opt("print",false,"Plain lettering","Print the maker’s notes in a larger, regular hand."),
		opt("captions",true,"Narration subtitles","Show the maker’s words as he speaks."),
		item("Button labels","Auto follows the device in your hands.",cycle.bind("glyphs",["auto","keyboard","controller"],"auto"),str(game.option("glyphs","auto")).capitalize()),
		item("Back","",settings)])

func view_options():
	routes.clear()
	open("view-options","Camera and movement","You can always turn the camera yourself.",[
		opt("motion",false,"Gentle camera","Reduce movement and flashes. Keep the camera with Bloombot during bloom chains."),
		opt("vistas",true,"Island views","Look out over a new district when a crossing opens. Telescopes work either way."),
		opt("follow",false,"Follow bloom chains","Turn towards the garden when a pulse reaches twenty linked blooms. Move or turn to stop."),
		opt("press",false,"Tap to interact","A single press completes a held action such as digging."),
		opt("mouse_look",false,"Free look","Click in the world to steer with the mouse. Esc releases it. Menus and building always use a pointer."),
		opt("invert_x",false,"Invert horizontal look","Reverse left and right when turning the camera."),
		opt("invert",false,"Invert vertical look","Reverse up and down when turning the camera."),
		item("Look speed","Right stick or mouse",cycle.bind("look",[.55,.78,1.,1.32,1.76],1.),str(roundi(game.option("look",1.)*100.))+"%"),
		item("Stick dead zone","Ignore small movements from the centre.",cycle.bind("deadzone",[.12,.193,.25,.31],.193),str(roundi(game.option("deadzone",.193)*100.))+"%"),
		item("Back","",settings)])

func art_options():
	routes.clear()
	var rows:=[
		item("Graphics",game.DETAILS[game.picture_level()],cycle.bind("picture",[0,1,2,3],game.default_level()),game.PRESETS[game.picture_level()]),
		opt("still",false,"Fewer effects","Soften sparkles and hide the paths of pollen, water and sunlight."),
		item("Light bloom","Adjust the glow around lanterns and windows.",cycle.bind("glow",[.0,.5,1.,1.6],1.),["Off","Soft","Normal","Strong"][[.0,.5,1.,1.6].find(game.option("glow",1.))]),
		opt("clear",false,"Less mist","See further on hazy days."),
		opt("fireflies",true,"Fireflies","Watch their lights come out over the flowers at dusk."),
		item("Back","",settings)]
	if not OS.has_feature("web"):rows.push_front(opt("fullscreen",false,"Full screen","Use the whole display."))
	open("art-options","Picture","Changes take effect straight away.",rows)

func sound_options():
	routes.clear()
	open("sound-options","Sound","Each press moves the level up, then back to silence.",[
		slider("master",1.,"All sound",""),
		slider("music",.8,"Music",""),
		slider("voice",1.,"The maker",""),
		slider("world",.8,"Island sounds",""),
		slider("fx",1.,"Actions and voices",""),
		opt("quiet",false,"Fewer repeated sounds","Give Bloombot and the birds longer quiet spells."),
		item("Back","",settings)])

func controls():
	routes.clear()
	var rows:=[
		item("Keyboard","Walk with WASD or the arrows. Hold the pulse key for a bigger bloom.",bindings.bind(Actions.KEYBOARD)),
		item("Mouse","Turn the camera, zoom and place pieces.",bindings.bind(Actions.MOUSE)),
		item("Controller","Use the two sticks to walk and look. The right stick also moves your build cursor.",bindings.bind(Actions.GAMEPAD)),
		item("Back","",settings)]
	open("keys","Controls","Bindings are shared across your gardens. Esc and Menu always lead back.",rows)

func bindings(kind:String):
	routes.clear()
	binding_device=kind
	var rows:=[]
	var keys=game.keys
	for section in ["Around the island","While building","In the field book"]:
		var group:int={"Around the island":Actions.WALK,"While building":Actions.BUILD,"In the field book":Actions.PANEL}[section]
		rows.append({"name":section,"section":true})
		for id in Actions.NAMES:
			if not Actions.possible(kind,id):continue
			var area:=Actions.context(id)
			if group==Actions.WALK:
				if not (area&Actions.WALK):continue
			elif group!=area:continue
			var caption:String=keys.label(kind,id)
			if kind==Actions.GAMEPAD and id=="snow" and not keys.buttons.has("snow"):caption=keys.label(kind,"zoom")
			rows.append(item(Actions.NAMES[id],"",wait_for.bind(id),caption))
	rows.append(item("Restore defaults","Only for this device.",defaults))
	rows.append(item("Back","",controls))
	var detail:="Choose an action and press its new key. Arrow keys also move Bloombot."
	if kind==Actions.GAMEPAD:detail="Press a button or a trigger. In snow the zoom button rolls a snowball unless you choose another."
	if kind==Actions.MOUSE:detail="Choose an action and click a mouse button or turn the wheel. Left click always selects menu items."
	game.ledger.open({"id":"bindings-"+kind,"name":INPUT_NAMES[kind],"info":detail,
		"rows":rows,"tabs":INPUT_NAMES.values()},true)

func turn_page(amount:int):
	if not game.ledger.book.has("tabs"):return
	var choices:=INPUT_NAMES.keys()
	bindings(choices[posmod(choices.find(binding_device)+amount,choices.size())])

func wait_for(id:String,message:=""):
	game.keys.reset()
	game.keys.device=binding_device
	game.keys.waiting=id
	var call_to_action:String={
		Actions.KEYBOARD:"Press a key.",Actions.GAMEPAD:"Press a button or squeeze a trigger.",
		Actions.MOUSE:"Click a mouse button or turn the wheel."}[binding_device]
	var note:String="Esc or Menu cancels. Delete clears this binding."
	var rows:=[{"name":"Current binding","badge":game.keys.label(binding_device,id),"info":note}]
	if message!="":rows.append({"name":message})
	open("bind-"+binding_device,Actions.NAMES[id],call_to_action,rows)

func cancel_capture():
	game.keys.waiting=""
	bindings(binding_device)

func assign(code:int):
	var slot:String=game.keys.waiting
	var changes:Dictionary=game.keys.proposal(binding_device,slot,code)
	if changes.is_empty():
		wait_for(slot,"That control is reserved or can’t be held. Try a different one.")
		return
	game.keys.waiting=""
	if changes.size()==1:
		apply_changes(changes)
		return
	routes.clear()
	var rows:=[]
	for id in changes:
		var was:String=game.keys.label(binding_device,id)
		var after:String=Actions.code_name(binding_device,changes[id])
		rows.append({"name":Actions.NAMES[id],"badge":was+"  →  "+after})
	rows.append(item("Keep the old controls","",bindings.bind(binding_device)))
	rows.append(item("Apply changes","",apply_changes.bind(changes)))
	open("confirm-binding","That control is in use","Check what will change on this device.",rows)

func apply_changes(changes:Dictionary):
	game.keys.store_changes(binding_device,changes,game.config)
	game.save_config()
	bindings(binding_device)

func defaults():
	game.keys.restore(binding_device,game.config)
	game.save_config()
	bindings(binding_device)

func select(index:int):
	if index<0 or index>=game.ledger.book.rows.size(): return
	var row:Dictionary=game.ledger.book.rows[index]
	if not row.has("cmd"): return
	var action:Callable=routes[row.cmd]
	action.call()

func back():
	if game.keys.waiting!="": cancel_capture();return
	match game.ledger.book.id:
		"title": return
		"title_confirm": slots()
		"title_slots": start()
		"keys","garden-options","read-options","view-options","art-options","sound-options": settings()
		"bindings-Keys","bindings-Mouse","bindings-Pad": controls()
		"confirm-binding","bind-Keys","bind-Pad","bind-Mouse":bindings(binding_device)
		_:
			if not game.playing: start()
			elif not previous.is_empty():
				game.ledger.open(previous)
				previous={}
			else: game.ledger.close()
