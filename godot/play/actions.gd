extends "res://play/bindings.gd"
## The visible keycap and the action fired by a physical input read
## the same table, including the context-specific actions in build mode.
const ALIASES={"interact":"use","showWhere":"guide","backpack":"field","buildMenu":"build","loadNext":"next","loadPrev":"prev","pinNext":"pin","menu":"pause"}
var use_pad:=false
var pointer:=false
var captured:=false
var turning:=false
var pending:={}
var active:={}
var axes_down:={LT:false,RT:false}
var controller:=-1
var game
var pattern:=RegEx.new()
var x_axis:=0.
var held_axis:=0.
var steer:=Vector2.ZERO
var turned:=Vector2.ZERO

func bind(to):
	game=to
	pattern.compile("\\{([A-Za-z0-9]+)\\}")
	read_bindings(game.config)
	var devices:=Input.get_connected_joypads()
	if devices.size(): controller=devices[0]

func show_pad()->bool:
	match game.option("glyphs","auto"):
		"controller":return true
		"keyboard":return false
		_:return use_pad

func glyph(raw:String)->String:
	var name_tag:String=ALIASES.get(raw,raw)
	if game.building and name_tag in ["use","pulse"]:name_tag="place"
	if show_pad():
		if name_tag=="cancel" and buttons.get("cancel",EMPTY)==EMPTY:return label(GAMEPAD,"pause")
		if name_tag=="snow" and not buttons.has("snow"):name_tag="zoom"
		return label(GAMEPAD,name_tag)
	if name_tag=="cancel":name_tag="pause"
	if map.get(name_tag,EMPTY)==EMPTY and mouse.get(name_tag,EMPTY)!=EMPTY:
		return label(MOUSE,name_tag)
	if not map.has(name_tag) and not NAMES.has(name_tag):return raw
	return label(KEYBOARD,name_tag)

func caption(value:String)->String:
	var result:=value
	for m in pattern.search_all(value): result=result.replace(m.get_string(),glyph(m.get_string(1)))
	return result.replace("<b>","").replace("</b>","").replace("<br>"," ").replace("  "," ").strip_edges()

func resolve(input_type:String,code:int)->String:
	var id:=lookup(input_type,code,BUILD if game.building else WALK)
	if input_type==GAMEPAD and id=="zoom" and not game.building and not buttons.has("snow") and game.climate.snow.pack.hint()!="":
		return "snow"
	if id!="" or input_type!=KEYBOARD:return id
	if game.building:
		# Space also places when the default E binding is in use.
		if code==KEY_SPACE and map.get("place")==KEY_E:return "place"
		return ""
	if code==KEY_I and map.field==KEY_TAB:return "field"
	return ""

func key_for(key:int)->String:return resolve(KEYBOARD,key)
func pad_for(code:int)->String:return resolve(GAMEPAD,code)

func release_mouse():
	if not captured: return
	captured=false
	Input.mouse_mode=Input.MOUSE_MODE_VISIBLE

func reset():
	release_mouse()
	turning=false
	steer=Vector2.ZERO
	pending.clear()
	active.clear()
	axes_down={LT:false,RT:false}
	pointer=false
	game.release_all()

func axis(which:int)->float:
	if controller<0: return .0
	return Input.get_joy_axis(controller,which)

func stick(raw:Vector2)->Vector2:
	var dead:float=game.option("deadzone",.193)
	return raw.normalized()*clampf((raw.length()-dead)/(1.-dead),0.,1.)

func down(code:String,second:int)->float:
	if active.has(code):return 1.
	var primary:int=map.get(code,EMPTY)
	var alternate:=Input.is_key_pressed(second) and key_for(second) in ["",code]
	return float((primary>0 and Input.is_physical_key_pressed(primary)) or alternate)

func move()->Vector2:
	var direction:=Vector2(down("right",KEY_RIGHT)-down("left",KEY_LEFT),down("down",KEY_DOWN)-down("up",KEY_UP)).limit_length()
	if steer!=Vector2.ZERO: return steer.limit_length()
	if controller<0: return direction
	var joy:=stick(Vector2(axis(JOY_AXIS_LEFT_X),axis(JOY_AXIS_LEFT_Y)))
	return direction if direction.length()>joy.length() else joy

func fast()->bool:
	return active.has("sprint") or (map.sprint>0 and Input.is_physical_key_pressed(map.sprint))

func process(dt:float):
	if controller<0: return
	if waiting!="":return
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

# Convert an analogue trigger once at each crossing, including when an
# input is being captured. A little hysteresis filters worn controllers.
func trigger(event:InputEventJoypadMotion)->InputEventJoypadButton:
	var code:=LT if event.axis==JOY_AXIS_TRIGGER_LEFT else RT
	var pressed:=event.axis_value>(.32 if axes_down[code] else .52)
	if axes_down[code]==pressed:return null
	axes_down[code]=pressed
	var button:=InputEventJoypadButton.new()
	button.device=event.device
	button.button_index=code
	button.pressed=pressed
	return button

func event_device(e:InputEvent)->String:
	if e is InputEventKey:return KEYBOARD
	if e is InputEventJoypadButton:return GAMEPAD
	if e is InputEventMouseButton:return MOUSE
	return ""

func event_code(e:InputEvent)->int:
	if e is InputEventKey:return e.physical_keycode if e.physical_keycode else e.keycode
	return e.button_index

func capture(e:InputEvent):
	var kind:=event_device(e)
	if kind.is_empty() or not e.is_pressed() or e.is_echo():return
	var code:=event_code(e)
	if code in FIXED.get(kind,[]):
		game.shelf.cancel_capture()
	elif kind==KEYBOARD and code in [KEY_DELETE,KEY_BACKSPACE]:
		game.shelf.assign(EMPTY)
	elif kind==device:
		game.shelf.assign(code)

func panel_event(e:InputEvent)->bool:
	var kind:=event_device(e)
	if kind=="" or not e.is_pressed():return false
	var code:=event_code(e)
	if game.ledger.book.has("tabs"):
		var id:=lookup(kind,code,PANEL)
		if id!="":
			game.ledger.tabbed.emit(1 if id=="nextTab" else -1)
			return true
		if kind==KEYBOARD and code in [KEY_Q,KEY_E]:return true
		if kind==GAMEPAD and code in [JOY_BUTTON_LEFT_SHOULDER,JOY_BUTTON_RIGHT_SHOULDER]:return true
	return false

func release(kind:String,code:int,blocked:bool):
	var source:=kind+str(code)
	var id:String=pending.get(source,"")
	if id.is_empty():return
	pending.erase(source)
	if pending.values().has(id):return
	active.erase(id)
	if id=="look":turning=false
	elif not blocked:game.control("use" if id=="place" else id,false)

func release_blocked(e:InputEvent):
	var kind:=event_device(e)
	if kind!="" and not e.is_pressed():release(kind,event_code(e),true)

func input(e:InputEvent):
	if e is InputEventMouseMotion:
		if turning or captured:
			game.orbit(e.relative*.00426)
		elif e.relative.length_squared()>1. and not game.frozen():
			if game.building:game.plan.aim(e.position)
			else:game.intent.mouse=game.intent.intersect(e.position)
			pointer=true
		return
	var kind:=event_device(e)
	if kind.is_empty() or e.is_echo():return
	var code:=event_code(e)
	if not e.is_pressed():
		release(kind,code,false)
		return
	use_pad=kind==GAMEPAD
	if use_pad:
		release_mouse()
		controller=e.device
	var id:=resolve(kind,code)
	if captured and id in ["cancel","pause"]:
		release_mouse()
		return
	if kind==MOUSE:
		if code==MOUSE_BUTTON_LEFT and not captured:
			var hud:String=game.field.region(e.position)
			if not hud.is_empty():id=hud
			elif not game.building and game.option("mouse_look",false) and not game.frozen():
				pointer=false
				captured=true
				Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
				return
		if game.building and id=="place":game.plan.aim(e.position)
	if id.is_empty():return
	if id in HOLD:
		pending[kind+str(code)]=id
		if active.has(id):return
		active[id]=true
	if id=="look":
		turning=true
		pointer=false
	elif id in ["zoomIn","zoomOut"]:
		game.orbit(Vector2.ZERO,.31 if id=="zoomOut" else -.31)
	else:
		game.control("use" if id=="place" else id,true)
