extends "res://test/arrange.gd"
## Send the same event types as an attached controller, including analogue
## triggers. Native preferences live in memory for this run.
const Bindings=preload("res://play/bindings.gd")
var input_map

func pad(code:int,press:=true):
	var e:=InputEventJoypadButton.new()
	e.device=0
	e.button_index=code
	e.pressed=press
	game._input(e)

func click(code:int,press:=true):
	var e:=InputEventMouseButton.new()
	e.button_index=code
	e.pressed=press
	e.position=Vector2(602,338)
	game._input(e)

func squeeze(amount:float):
	var e:=InputEventJoypadMotion.new()
	e.axis=JOY_AXIS_TRIGGER_RIGHT
	e.axis_value=amount
	game._input(e)

func contexts():
	# Exercise every legal one-step edit. No choice should leave an input
	# assigned to two actions that listen at the same time.
	for kind in Bindings.PRESETS:
		var original:Dictionary=input_map.codes(kind).duplicate()
		var options:=original.values()
		options.append(Bindings.EMPTY)
		for id in Bindings.NAMES:
			for code in options:
				var change:Dictionary=input_map.proposal(kind,id,code)
				if change.is_empty():continue
				var changed:=original.merged(change,true)
				for scope in [Bindings.WALK,Bindings.BUILD,Bindings.PANEL]:
					var used:={}
					for action in changed:
						if changed[action]==Bindings.EMPTY or not (scope&Bindings.context(action)):continue
						var before:String=used.get(changed[action],"")
						if before!="":
							expect(false,"A conflict between %s and %s after rebinding %s on %s"%[before,action,id,kind])
						used[changed[action]]=action
				expect(changed[id]==code,"Binding applied")
	expect(not Bindings.valid("Pad","use",JOY_BUTTON_START),"Menu stays available")
	expect(not Bindings.valid("Keys","eat",KEY_ESCAPE),"Esc stays available")
	expect(not Bindings.valid("Mouse","use",MOUSE_BUTTON_WHEEL_UP),"No one-frame hold bindings")

func begin():
	await arrive("green-homing")
	game.config=ConfigFile.new()
	input_map=game.keys
	input_map.read_bindings(game.config)
	contexts()
	key(KEY_F1)
	expect(game.ledger.book.get("id")=="keys","Open help")
	await photo("devices")
	choose("Controller")
	expect(game.ledger.book.get("id")=="bindings-Pad","Choose a controller")
	await photo("pad")
	choose("Interact")
	expect(input_map.waiting=="use","Listen for the next button")
	pad(JOY_BUTTON_X)
	expect(game.ledger.book.get("id")=="confirm-binding","Preview the change")
	await photo("check")
	choose("Keep the old controls")
	expect(input_map.buttons.use==JOY_BUTTON_A,"Cancel a swap")
	choose("Interact")
	pad(JOY_BUTTON_X)
	choose("Apply changes")
	expect(input_map.pad_for(JOY_BUTTON_X)=="use","Action follows the new button")
	expect(input_map.pad_for(JOY_BUTTON_A)=="pulse","Swap preserves pulse")
	game.building=true
	expect(input_map.pad_for(JOY_BUTTON_A)=="place","Build keeps its own binding")
	game.building=false
	choose("Next tab")
	pad(JOY_BUTTON_Y)
	expect(input_map.buttons.nextTab==JOY_BUTTON_Y and input_map.buttons.build==JOY_BUTTON_Y,"Same button in different contexts")
	pad(JOY_BUTTON_Y)
	expect(game.ledger.book.get("id")=="bindings-Mouse","Switch devices with the new button")
	choose("Pulse or hold for a mega pulse")
	click(MOUSE_BUTTON_XBUTTON1)
	expect(input_map.mouse.pulse==MOUSE_BUTTON_XBUTTON1 and input_map.mouse.place==MOUSE_BUTTON_LEFT,"Mouse and build contexts")
	choose("Turn the camera")
	click(MOUSE_BUTTON_WHEEL_DOWN)
	expect(input_map.waiting=="look" and game.ledger.book.get("id")=="bind-Mouse","Explain the unsupported wheel binding")
	key(KEY_ESCAPE)
	expect(input_map.mouse.look==MOUSE_BUTTON_RIGHT,"Cancel capture")
	key(KEY_E)
	expect(game.ledger.book.get("id")=="bindings-Keys","Keyboard tab")
	choose("Interact")
	key(KEY_W)
	choose("Apply changes")
	expect(input_map.map.use==KEY_W and input_map.map.up==Bindings.EMPTY,"Never steal Place when changing Walk")
	game.building=true
	expect(input_map.key_for(KEY_E)=="place","Placement independent from interaction")
	game.building=false
	var copy:=Bindings.new()
	var options:=ConfigFile.new()
	expect(options.parse(game.config.encode_to_text())==OK,"Read back native options")
	copy.read_bindings(options)
	expect(copy.map==input_map.map and copy.buttons==input_map.buttons and copy.mouse==input_map.mouse,"All devices survive a reload")
	choose("Restore defaults")
	expect(input_map.map==Bindings.KEYS and input_map.buttons.use==JOY_BUTTON_X,"Device-only reset")
	game.ledger.close()
	pad(JOY_BUTTON_X)
	expect(input_map.glyph("use")=="X","Matching prompt")
	pad(JOY_BUTTON_X,false)
	expect(game.info.get("trail",[]).size()>2,"Directions from the bird")
	click(MOUSE_BUTTON_XBUTTON1)
	expect(game.charging,"Begin pulse from mouse side button")
	click(MOUSE_BUTTON_XBUTTON1,false)
	expect(not game.charging,"Release the same button")
	key(KEY_Q)
	var tabs:Array=game.ledger.book.get("tabs",[])
	expect(tabs.size()>=3,"The catalogue has sections")
	if tabs.size()>=3:
		pad(JOY_BUTTON_Y)
		var first:String=game.ledger.book.name
		expect(first==tabs[0] and game.ledger.book.depth==2,"Open a build section")
		var v:int=game.ledger.book.version
		key(KEY_E)
		expect(game.ledger.book.name==tabs[1] and game.ledger.book.depth==2,"Advance in place")
		game.request({"op":"browse","version":v,"on":true})
		expect(game.ledger.book.name==tabs[1],"Ignore a delayed tab switch")
		key(KEY_Q)
		expect(game.ledger.book.name==first,"Previous page")
		key(KEY_ESCAPE)
		expect(game.ledger.book.depth==1,"One step back after switching pages")
	key(KEY_ESCAPE)
	game.shelf.bindings("Pad")
	choose("Interact")
	squeeze(.71)
	expect(game.ledger.book.get("id")=="confirm-binding","Squeeze RT to bind")
	squeeze(.63)
	squeeze(.25)
	choose("Apply changes")
	expect(input_map.buttons.use==Bindings.RT and input_map.buttons.remove==Bindings.RT,"Triggers have their own build context")
	game.ledger.close()
	squeeze(.95)
	expect(input_map.active.has("use") and input_map.glyph("use")=="RT","Analogue press")
	squeeze(.42)
	expect(input_map.active.has("use"),"Do not double-trigger in the middle")
	squeeze(.08)
	expect(not input_map.active.has("use"),"Analogue release")
	game.shelf.bindings("Pad")
	choose("Restore defaults")
	expect(input_map.buttons==Bindings.PAD,"Restore controller")
	finish("Controls")
