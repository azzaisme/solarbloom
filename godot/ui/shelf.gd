extends RefCounted
## Native title, preferences and help. Inventory choices stay in the simulation.
const Actions=preload("res://play/actions.gd")
var game
var routes:={}
var previous:Dictionary={}
var prior_mode:=""
var key_page:=false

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
	rows.append(item("Quit","",game.leave))
	open("title","Solarbloom","A little gardener and an island to mend",rows)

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

func cycle(key:String,values:Array,base):
	var was=game.option(key,base)
	var next=values[(values.find(was)+1)%values.size()]
	game.set_option(key,next)
	settings()

func toggle(key:String,base:bool):
	game.set_option(key,not game.option(key,base))
	settings()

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
	var rows:=[
		item("Controls","See the keys and change the bindings",controls),
		opt("cozy",false,"Cozy mode","Leave a garden for as long as you like. Your plants will keep growing and never die."),
		opt("real",false,"Follow my clock","Sunrise and sunset follow your local time. The island still grows while you play."),
		opt("press",false,"Tap to interact","A single press completes a held action such as digging."),
		item("Conversation speed","How quickly the words appear.",cycle.bind("text_speed",["normal","fast","instant","slow"],"normal"),str(game.option("text_speed","normal")).capitalize()),
		opt("vistas",true,"Island views","Look out over a new district when a crossing opens. Telescopes work either way."),
		opt("motion",false,"Gentle camera","Reduce camera moves and flashes."),
		opt("print",false,"Plain lettering","Print the maker’s notes in a larger, regular hand."),
		opt("captions",true,"Narration subtitles","Show the maker’s words as he speaks."),
		opt("lite",false,"Lightweight rendering","Simpler reflections, shadows and anti-aliasing."),
		opt("fullscreen",false,"Full screen","Use the whole display."),
		opt("invert",false,"Invert vertical look","Reverse the vertical direction of the camera."),
		item("Look speed","Right stick or mouse",cycle.bind("look",[.55,.78,1.,1.32,1.76],1.),str(roundi(game.option("look",1.)*100.))+"%"),
		item("Stick dead zone","Ignore small movements from the centre.",cycle.bind("deadzone",[.12,.193,.25,.31],.193),str(roundi(game.option("deadzone",.193)*100.))+"%"),
		opt("quiet",false,"Fewer repeated sounds","Give Bloombot and the birds longer quiet spells."),
		slider("master",1.,"All sound",""),
		slider("music",.8,"Music",""),
		slider("voice",1.,"The maker",""),
		slider("world",.8,"Island sounds",""),
		slider("fx",1.,"Actions and voices",""),
		item("Back","",back)]
	open("settings","Options","Choose a setting to change it. It is saved straight away.",rows)

func controls():
	routes.clear()
	var rows:=[]
	var old:bool=game.keys.use_pad
	game.keys.use_pad=false
	var names:Dictionary={
		"up":"Walk forward","down":"Walk back","left":"Walk left","right":"Walk right",
		"sprint":"Sprint after the first repair","use":"Interact","pulse":"Pulse or hold for a mega pulse",
		"recentre":"Face the camera forward","build":"Build","rotate":"Rotate while building","remove":"Take down","fill":"Fill a patch","water":"Water overlay","power":"Power overlay",
		"field":"Field book","journal":"Read the maker’s pages","map":"Map","guide":"Show me where","sense":"Sense nearby finds",
		"next":"Next load","prev":"Previous load","eat":"Eat","pin":"Next request","photo":"Photo mode","snow":"Roll, throw or sculpt snow","watch":"Follow growing plants or the spring","hide":"Hide the HUD"}
	rows.append({"name":"Right drag to orbit. Roll the wheel to zoom.","info":"Left click sends a pulse. Hold it to see the area a mega pulse will reach."})
	for id in names:
		rows.append(item(names[id],Actions.PRINT.get(id,""),wait_for.bind(id),game.keys.glyph(id)))
	rows.append(item("Restore keys","Use the original bindings again",defaults))
	rows.append(item("Back","",settings))
	game.keys.use_pad=old
	open("keys","Controls","Choose an action and press its new key. Esc cancels.",rows)

func wait_for(key:String):
	game.keys.waiting=key
	game.notice("Press a key for "+key+". Esc cancels.",20.)

func assign(code:int):
	var slot:String=game.keys.waiting
	game.keys.waiting=""
	if code!=KEY_ESCAPE and code!=KEY_NONE:
		var build:=["rotate","remove","fill","water","power"]
		for key in game.keys.map.keys():
			if key==slot or game.keys.map[key]!=code: continue
			if build.has(slot)!=build.has(key) and (slot in ["sense","next","eat"] or key in ["sense","next","eat"]): continue
			game.keys.map[key]=game.keys.map[slot]
			game.config.set_value("Keys",key,int(game.keys.map[key]))
		game.keys.map[slot]=code
		game.config.set_value("Keys",slot,code)
		game.save_config()
	game.notice("",.01)
	controls()

func defaults():
	game.keys.map=Actions.KEYS.duplicate()
	if game.config.has_section("Keys"): game.config.erase_section("Keys")
	game.save_config()
	controls()

func select(index:int):
	if index<0 or index>=game.ledger.book.rows.size(): return
	var row:Dictionary=game.ledger.book.rows[index]
	if not row.has("cmd"): return
	var action:Callable=routes[row.cmd]
	action.call()

func back():
	if game.keys.waiting!="": assign(KEY_ESCAPE);return
	match game.ledger.book.id:
		"title": return
		"title_confirm": slots()
		"title_slots": start()
		"keys": settings()
		_:
			if not game.playing: start()
			elif not previous.is_empty():
				game.ledger.open(previous)
				previous={}
			else: game.ledger.close()
