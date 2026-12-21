extends RefCounted
## Action names match app/Bindings. Save logical remaps separately from progress.
const KEYS={
	"up":KEY_W,"down":KEY_S,"left":KEY_A,"right":KEY_D,
	"sprint":KEY_SHIFT,"recentre":KEY_C,"use":KEY_E,"pulse":KEY_SPACE,
	"build":KEY_Q,"rotate":KEY_R,"remove":KEY_X,"fill":KEY_F,"water":KEY_V,"power":KEY_O,
	"field":KEY_TAB,"map":KEY_M,"eat":KEY_F,"next":KEY_V,"prev":KEY_Z,"pin":KEY_G,"guide":KEY_H,
	"sense":KEY_R,"pause":KEY_ESCAPE,"snow":KEY_B,"photo":KEY_P,"journal":KEY_J,"watch":KEY_T,"hide":KEY_F2,"help":KEY_F1}
const PAD={
	"use":JOY_BUTTON_A,"pulse":JOY_BUTTON_X,"cancel":JOY_BUTTON_B,"build":JOY_BUTTON_Y,
	"next":JOY_BUTTON_RIGHT_SHOULDER,"prev":JOY_BUTTON_LEFT_SHOULDER,
	"field":JOY_BUTTON_DPAD_UP,"map":JOY_BUTTON_BACK,"pause":JOY_BUTTON_START,"eat":JOY_BUTTON_DPAD_LEFT,
	"pin":JOY_BUTTON_DPAD_RIGHT,"sprintToggle":JOY_BUTTON_LEFT_STICK,"sense":JOY_BUTTON_RIGHT_STICK,
	"zoom":JOY_BUTTON_DPAD_DOWN}
const PRINT={
	"up":"↑","down":"↓","left":"←","right":"→","sprint":"LT","use":"A","pulse":"X","cancel":"B","build":"Y",
	"next":"RB","prev":"LB","field":"Up","map":"View","eat":"Left","pin":"Right","guide":"RT","sense":"RS",
	"pause":"Menu","rotate":"RB","fill":"RS","remove":"RT","water":"Up","power":"Up","zoom":"Down","snow":"Down"}
const ALIASES={"interact":"use","showWhere":"guide","backpack":"field","buildMenu":"build","loadNext":"next","loadPrev":"prev","pinNext":"pin","menu":"pause","cancel":"pause"}
const LABELS={KEY_ESCAPE:"Esc",KEY_SPACE:"Space",KEY_SHIFT:"Shift",KEY_TAB:"Tab",KEY_ENTER:"Enter"}
var map:=KEYS.duplicate()
var buttons:=PAD.duplicate()
var use_pad:=false
var pointer:=false
var turning:=false
var pending:=""
var controller:=-1
var rt_down:=false
var game
var pattern:=RegEx.new()
var waiting:=""
var x_axis:=0.
var held_axis:=0.
var steer:=Vector2.ZERO
var turned:=Vector2.ZERO

func bind(to):
	game=to
	pattern.compile("\\{([A-Za-z0-9]+)\\}")
	for pair in game.config.get_section_keys("Keys") if game.config.has_section("Keys") else []:
		if KEYS.has(pair): map[pair]=int(game.config.get_value("Keys",pair,KEYS[pair]))
	var devices:=Input.get_connected_joypads()
	if devices.size(): controller=devices[0]

func glyph(raw:String)->String:
	var name_tag:String=ALIASES.get(raw,raw)
	if use_pad: return PRINT.get(name_tag,"")
	var key:int=map.get(name_tag,KEY_NONE)
	if key==KEY_NONE: return raw
	return LABELS.get(key,OS.get_keycode_string(key))

func caption(value:String)->String:
	var result:=value
	for m in pattern.search_all(value): result=result.replace(m.get_string(),glyph(m.get_string(1)))
	return result.replace("<b>","").replace("</b>","").replace("<br>"," ").replace("  "," ").strip_edges()

func key_for(key:int)->String:
	if game.building:
		for cmd in ["rotate","remove","fill","water","power"]:
			if map[cmd]==key: return cmd
	if key==KEY_I and map.field==KEY_TAB: return "field"
	for cmd in map:
		if cmd not in ["rotate","remove","fill","water","power"] and int(map[cmd])==key: return cmd
	return ""

func pad_for(code:int)->String:
	if code==JOY_BUTTON_DPAD_DOWN and not game.building and game.climate.snow.pack.hint()!="": return "snow"
	if game.building:
		var extra:={"use":JOY_BUTTON_A,"rotate":JOY_BUTTON_RIGHT_SHOULDER,"rotateBack":JOY_BUTTON_LEFT_SHOULDER,
			"fill":JOY_BUTTON_RIGHT_STICK,"view":JOY_BUTTON_DPAD_UP,"slotPrev":JOY_BUTTON_DPAD_LEFT,"slotNext":JOY_BUTTON_DPAD_RIGHT}
		for key in extra:
			if code==extra[key]: return key
	return str(buttons.find_key(code)) if buttons.values().has(code) else ""

func reset():
	turning=false
	steer=Vector2.ZERO
	pending=""
	pointer=false
	game.release_all()

func axis(which:int)->float:
	if controller<0: return .0
	return Input.get_joy_axis(controller,which)

func stick(raw:Vector2)->Vector2:
	var dead:float=game.option("deadzone",.193)
	return raw.normalized()*clampf((raw.length()-dead)/(1.-dead),0.,1.)

func down(code:String,second:int)->float:
	return float(Input.is_physical_key_pressed(map[code]) or Input.is_key_pressed(second))

func move()->Vector2:
	var direction:=Vector2(down("right",KEY_RIGHT)-down("left",KEY_LEFT),down("down",KEY_DOWN)-down("up",KEY_UP)).limit_length()
	if steer!=Vector2.ZERO: return steer.limit_length()
	if controller<0: return direction
	var joy:=stick(Vector2(axis(JOY_AXIS_LEFT_X),axis(JOY_AXIS_LEFT_Y)))
	return direction if direction.length()>joy.length() else joy

func fast()->bool:
	return Input.is_key_pressed(map.sprint) or axis(JOY_AXIS_TRIGGER_LEFT)>.4

func process(dt:float):
	if controller<0: return
	if game.ledger.content():
		var v:=axis(JOY_AXIS_LEFT_Y)
		if absf(v)<.35:
			x_axis=0.
			held_axis=.0
		elif absf(v)>.69:
			held_axis-=dt
			if v*x_axis<=0. or held_axis<=0.:
				game.ledger.move_select(signi(int(signf(v))))
				held_axis=.132 if x_axis!=0. else .337
				x_axis=v
		return
	if game.frozen(): return
	var angle:=stick(Vector2(axis(JOY_AXIS_RIGHT_X),axis(JOY_AXIS_RIGHT_Y)))
	if angle.length()>.0 and not game.building:
		use_pad=true
		game.orbit(angle*dt*2.611)
	var trigger:=axis(JOY_AXIS_TRIGGER_RIGHT)>.53
	if trigger!=rt_down:
		use_pad=true
		rt_down=trigger
		game.control("remove" if game.building else "guide",trigger)

func input(e:InputEvent):
	var id:=""
	var pressed:=false
	if e is InputEventKey:
		if e.echo: return
		use_pad=false
		var code:int=e.physical_keycode if e.physical_keycode else e.keycode
		if waiting!="" and e.pressed:
			game.rebind(code)
			return
		id=key_for(code)
		pressed=e.pressed
	elif e is InputEventJoypadButton:
		controller=e.device
		use_pad=true
		id=pad_for(e.button_index)
		pressed=e.pressed
	elif e is InputEventMouseButton:
		use_pad=false
		pressed=e.pressed
		if e.button_index==MOUSE_BUTTON_RIGHT:
			turning=pressed
			if turning: pointer=false
			return
		if pressed and e.button_index in [MOUSE_BUTTON_WHEEL_DOWN,MOUSE_BUTTON_WHEEL_UP]:
			if game.building: game.control("rotate" if e.button_index==MOUSE_BUTTON_WHEEL_DOWN else "rotateBack",true)
			else: game.orbit(Vector2.ZERO,.31 if e.button_index==MOUSE_BUTTON_WHEEL_DOWN else -.31)
			return
		if e.button_index!=MOUSE_BUTTON_LEFT: return
		if pressed:
			pending=game.field.region(e.position)
			if pending=="":
				if game.building: game.plan.aim(e.position)
				pending="use" if game.building else "pulse"
		id=pending
		if not pressed: pending=""
	elif e is InputEventMouseMotion:
		if turning:
			game.orbit(e.relative*.00426)
		elif e.relative.length_squared()>1. and not game.frozen():
			if game.building: game.plan.aim(e.position)
			else: game.intent.mouse=game.intent.intersect(e.position)
			pointer=true
	if id!="": game.control(id,pressed)
