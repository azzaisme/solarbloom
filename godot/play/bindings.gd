extends RefCounted
## Logical actions, shared by input, prompts and the controls pages. A
## switch in the workbench bindings never displaces a menu binding.
const KEYBOARD="Keys"
const GAMEPAD="Pad"
const MOUSE="Mouse"
const LT=80
const RT=81
const EMPTY=-1
const WALK=1
const BUILD=2
const PANEL=4
const FIXED={
	KEYBOARD:[KEY_ESCAPE],
	GAMEPAD:[JOY_BUTTON_START]
}
const COMMON=["up","down","left","right","sprint","look","map","zoom","build","help","pause","cancel"]
const TOOLS=["place","rotate","rotateBack","remove","fill","water","power","view","slotPrev","slotNext"]
const TABS=["prevTab","nextTab"]
const HOLD=["up","down","left","right","sprint","look","use","pulse","place"]
const KEYS={
	"up":KEY_W,"down":KEY_S,"left":KEY_A,"right":KEY_D,"sprint":KEY_SHIFT,
	"recentre":KEY_C,"use":KEY_E,"pulse":KEY_SPACE,"place":KEY_E,
	"build":KEY_Q,"rotate":KEY_R,"remove":KEY_X,"fill":KEY_F,"water":KEY_V,"power":KEY_O,
	"field":KEY_TAB,"map":KEY_M,"eat":KEY_F,"next":KEY_V,"prev":KEY_Z,"pin":KEY_G,"guide":KEY_H,
	"sense":KEY_R,"pause":KEY_ESCAPE,"snow":KEY_B,"photo":KEY_P,"journal":KEY_J,"watch":KEY_T,
	"hide":KEY_F2,"help":KEY_F1,"prevTab":KEY_Q,"nextTab":KEY_E}
const PAD={
	"use":JOY_BUTTON_A,"pulse":JOY_BUTTON_X,"cancel":JOY_BUTTON_B,"build":JOY_BUTTON_Y,
	"next":JOY_BUTTON_RIGHT_SHOULDER,"prev":JOY_BUTTON_LEFT_SHOULDER,
	"field":JOY_BUTTON_DPAD_UP,"map":JOY_BUTTON_BACK,"pause":JOY_BUTTON_START,"eat":JOY_BUTTON_DPAD_LEFT,
	"pin":JOY_BUTTON_DPAD_RIGHT,"sprintToggle":JOY_BUTTON_LEFT_STICK,"sense":JOY_BUTTON_RIGHT_STICK,
	"zoom":JOY_BUTTON_DPAD_DOWN,"sprint":LT,"guide":RT,
	"place":JOY_BUTTON_A,"rotate":JOY_BUTTON_RIGHT_SHOULDER,"rotateBack":JOY_BUTTON_LEFT_SHOULDER,
	"remove":RT,"fill":JOY_BUTTON_RIGHT_STICK,"view":JOY_BUTTON_DPAD_UP,
	"slotPrev":JOY_BUTTON_DPAD_LEFT,"slotNext":JOY_BUTTON_DPAD_RIGHT,
	"prevTab":JOY_BUTTON_LEFT_SHOULDER,"nextTab":JOY_BUTTON_RIGHT_SHOULDER}
const POINTER={
	"pulse":MOUSE_BUTTON_LEFT,"place":MOUSE_BUTTON_LEFT,"look":MOUSE_BUTTON_RIGHT,
	"zoomIn":MOUSE_BUTTON_WHEEL_UP,"zoomOut":MOUSE_BUTTON_WHEEL_DOWN,
	"rotate":MOUSE_BUTTON_WHEEL_DOWN,"rotateBack":MOUSE_BUTTON_WHEEL_UP}
const PRESETS={KEYBOARD:KEYS,GAMEPAD:PAD,MOUSE:POINTER}
const BUTTONS={
	JOY_BUTTON_A:"A",JOY_BUTTON_X:"X",JOY_BUTTON_Y:"Y",JOY_BUTTON_B:"B",JOY_BUTTON_LEFT_STICK:"LS",
	JOY_BUTTON_RIGHT_STICK:"RS",JOY_BUTTON_LEFT_SHOULDER:"LB",JOY_BUTTON_RIGHT_SHOULDER:"RB",
	JOY_BUTTON_DPAD_UP:"Up",JOY_BUTTON_DPAD_DOWN:"Down",JOY_BUTTON_DPAD_RIGHT:"Right",
	JOY_BUTTON_DPAD_LEFT:"Left",JOY_BUTTON_BACK:"View",JOY_BUTTON_START:"Menu",LT:"LT",RT:"RT",
	JOY_BUTTON_MISC1:"Extra",JOY_BUTTON_PADDLE1:"P1",JOY_BUTTON_PADDLE2:"P2",
	JOY_BUTTON_PADDLE3:"P3",JOY_BUTTON_PADDLE4:"P4",JOY_BUTTON_TOUCHPAD:"Touch"}
const MICE={
	MOUSE_BUTTON_LEFT:"Left click",MOUSE_BUTTON_RIGHT:"Right click",MOUSE_BUTTON_MIDDLE:"Middle",
	MOUSE_BUTTON_XBUTTON1:"Mouse 4",MOUSE_BUTTON_XBUTTON2:"Mouse 5",
	MOUSE_BUTTON_WHEEL_DOWN:"Wheel down",MOUSE_BUTTON_WHEEL_UP:"Wheel up",
	MOUSE_BUTTON_WHEEL_LEFT:"Wheel left",MOUSE_BUTTON_WHEEL_RIGHT:"Wheel right"}
const LABELS={KEY_ESCAPE:"Esc",KEY_SPACE:"Space",KEY_SHIFT:"Shift",KEY_TAB:"Tab",KEY_ENTER:"Enter"}
const NAMES={
	"up":"Walk forward","down":"Walk back","left":"Walk left","right":"Walk right",
	"sprint":"Sprint while held","sprintToggle":"Toggle sprint","recentre":"Face forward","look":"Turn the camera",
	"zoom":"Cycle zoom","zoomIn":"Zoom in","zoomOut":"Zoom out",
	"use":"Interact","pulse":"Pulse or hold for a mega pulse","build":"Build",
	"field":"Field book","journal":"Read the maker’s pages","map":"Map","guide":"Show me where","sense":"Sense nearby finds",
	"next":"Next load","prev":"Previous load","eat":"Eat","pin":"Next request","photo":"Photo mode",
	"snow":"Roll, throw or sculpt snow","watch":"Follow growth or the spring","hide":"Hide the HUD",
	"cancel":"Back","help":"Controls","place":"Place or drag","rotate":"Turn clockwise","rotateBack":"Turn back",
	"remove":"Take down","fill":"Fill a patch","water":"Water overlay","power":"Power overlay","view":"Cycle overlays",
	"slotPrev":"Previous piece","slotNext":"Next piece","prevTab":"Previous tab","nextTab":"Next tab"}
var map:=KEYS.duplicate()
var buttons:=PAD.duplicate()
var mouse:=POINTER.duplicate()
var waiting:=""
var device:=KEYBOARD

static func context(id:String)->int:
	if id in TABS:return PANEL
	if id in TOOLS:return BUILD
	if id in COMMON:return WALK|BUILD
	return WALK

static func turns_wheel(code:int)->bool:
	return code>=MOUSE_BUTTON_WHEEL_UP and code<=MOUSE_BUTTON_WHEEL_RIGHT

static func possible(input_type:String,id:String)->bool:
	if id=="cancel" and input_type==KEYBOARD:return false
	if input_type==GAMEPAD and id in ["up","down","left","right","look"]:return false
	return NAMES.has(id)

static func valid(input_type:String,id:String,code:int)->bool:
	if not possible(input_type,id):return false
	if code==EMPTY:return true
	if code in FIXED.get(input_type,[]):return false
	if input_type==MOUSE:
		if not MICE.has(code) or (id in HOLD and turns_wheel(code)):return false
		if id in TABS and code in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT,MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:return false
	if input_type==GAMEPAD:
		if not BUTTONS.has(code):return false
		if id in TABS and code in [JOY_BUTTON_A,JOY_BUTTON_B,JOY_BUTTON_DPAD_UP,JOY_BUTTON_DPAD_DOWN]:return false
	if input_type==KEYBOARD:
		if code<=0 or code in [KEY_DELETE,KEY_BACKSPACE]:return false
		if id in TABS and code in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE,KEY_UP,KEY_DOWN]:return false
	return true

func codes(input_type:String)->Dictionary:
	match input_type:
		GAMEPAD:return buttons
		MOUSE:return mouse
		_:return map

func restore(input_type:String,config:ConfigFile):
	var table:=codes(input_type)
	table.clear()
	table.merge(PRESETS[input_type])
	if config.has_section(input_type):config.erase_section(input_type)

func read_bindings(config:ConfigFile):
	for input_type in PRESETS:
		var table:=codes(input_type)
		table.clear()
		table.merge(PRESETS[input_type])
		if not config.has_section(input_type):continue
		for action in config.get_section_keys(input_type):
			var value=config.get_value(input_type,action)
			if value is int and valid(input_type,action,value):table[action]=value

func label(input_type:String,id:String)->String:
	return code_name(input_type,codes(input_type).get(id,EMPTY))

static func code_name(input_type:String,code:int)->String:
	if code==EMPTY:return "—"
	if input_type==GAMEPAD:return BUTTONS.get(code,"—")
	if input_type==MOUSE:return MICE.get(code,"—")
	return LABELS.get(code,OS.get_keycode_string(code))

func lookup(input_type:String,code:int,scope:int)->String:
	if code<0:return ""
	var table:=codes(input_type)
	for id in table:
		if code==table[id] and (context(id)&scope):return id
	return ""

# Describe the whole change before applying it. Swapping must also be
# safe in the other context of a control shared between walking and building.
func proposal(input_type:String,slot:String,code:int)->Dictionary:
	if not valid(input_type,slot,code):return {}
	var table:=codes(input_type)
	var old:int=table.get(slot,EMPTY)
	var result:={slot:code}
	if code==EMPTY:return result
	for id in table:
		if id==slot or table[id]!=code or not (context(id)&context(slot)):continue
		var replacement:=old if valid(input_type,id,old) else EMPTY
		for other in table:
			if other==slot or not (context(other)&context(id)):continue
			if table[other]==old:replacement=EMPTY
		result[id]=replacement
	return result

func store_changes(input_type:String,changes:Dictionary,config:ConfigFile):
	var table:=codes(input_type)
	for id in changes:
		var value:int=changes[id]
		table[id]=value
		if value==PRESETS[input_type].get(id,EMPTY):
			if config.has_section_key(input_type,id):config.erase_section_key(input_type,id)
		else:config.set_value(input_type,id,value)
