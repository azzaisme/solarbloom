extends Control
const FACE=preload("res://ui/fonts/fredoka.ttf")
const BODY=preload("res://ui/fonts/nunito.ttf")
const INK=Color("273728")
const DIM=Color("53604b")
const LIGHT=Color("fffbeb")
const STRAW=Color("f2ebd4")
const MOSS=Color("537425")
const GOLD=Color("b26614")
const LIME=Color("8bcf52")
const MINT=Color("dff2b9")
const WHEAT=Color("ffda81")
var gathered:=0
var plot_count:=0
var scrap:=0
var seeds:=0
var charge:=100.
var available:=false
var awake:=false
var magic:=0.
var memo:=""
var hint:=""
var task:=""
var note:=""
var show_guide:=false
var gamepad:=false
var saw_pulse:=false
var can_follow:=true
var live_vine:=false
var live_spring:=false
var watch:=false
var crumbs:=0.
var cache:={}
var contrast:=false

func set_contrast(on:bool):
	if on==contrast: return
	contrast=on
	cache.clear()
	queue_redraw()

func _ready():
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func button_at(p:Vector2)->Key:
	if not visible: return KEY_NONE
	var mid:=size.x*.5
	if show_guide:
		return KEY_F1 if Rect2(mid-248,size.y*.5+214,230,53).has_point(p) else KEY_NONE
	if note!="":
		return KEY_E if Rect2(mid-213,size.y-124,199,56).has_point(p) else KEY_NONE
	if watch: return KEY_NONE
	if (live_spring or live_vine or not saw_pulse) and magic<.01 and Rect2(19,size.y-68,256,46).has_point(p):
		return KEY_T if can_follow or live_vine or live_spring else KEY_F
	if Rect2(size.x-157,size.y-68,137,46).has_point(p): return KEY_F1
	if task!="":
		var width:=BODY.get_string_size(task,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+86
		if Rect2(mid-width*.5,size.y-71,width,48).has_point(p): return KEY_E
	return KEY_NONE

func box(x:float,y:float,w:float,h:float,c:Color,r:=14,shadow:=false):
	var key:=[c,r,shadow]
	if not cache.has(key):
		var style:=StyleBoxFlat.new()
		style.bg_color=c
		style.set_corner_radius_all(r)
		style.corner_detail=12
		if shadow:
			style.shadow_size=9
			style.shadow_color=Color("46271716")
			style.shadow_offset=Vector2(0,4)
			style.border_color=Color("fffef9")
			style.set_border_width_all(1)
		if contrast and shadow:
			style.shadow_color=Color("0c171d4a")
			style.border_color=Color("172918") if c.get_luminance()>.43 else LIGHT
			style.set_border_width_all(2)
		cache[key]=style
	draw_style_box(cache[key],Rect2(x,y,w,h))

func text_at(caption:String,x:float,y:float,sz:=17,color:=INK,display:=false):
	if contrast:
		color=Color("0d1c16") if color.get_luminance()<.45 else Color.WHITE
	draw_string(FACE if display else BODY,Vector2(x,y),caption,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,color)

func centered(caption:String,x:float,y:float,sz:int=16,c:=INK,display:=false):
	var font:Font=FACE if display else BODY
	text_at(caption,x-font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x*.5,y,sz,c,display)

func sprout(p:Vector2,c:=MOSS,s:=1.):
	draw_line(p+Vector2(.1,8)*s,p+Vector2(-1,-.5)*s,c,2.*s,true)
	for side in [-1.,1.]:
		var start:=p+Vector2(-.5,3.)*s
		var v:=Vector2(10.*side,-9.-side*3.)*s
		var offset:=v.orthogonal()*.37
		var points:=PackedVector2Array()
		for k in 14:
			var t:=k/13.
			points.append(start+t*v+offset*sin(PI*t)*.61)
		for k in range(13,-1,-1):
			var t:=k/13.
			points.append(start+t*v-offset*sin(PI*t)*.83)
		draw_colored_polygon(points,c)
		draw_line(start,start+v*.61,MINT,1.*s,true)

func gear(p:Vector2):
	draw_arc(p,5.,.0,TAU,22,GOLD,3.,true)
	for i in 7:
		var v:=Vector2.from_angle(i*TAU/7.)
		draw_line(p+v*5.,p+v*8.,GOLD,3.,true)

func keycap(key:String,x:float,y:float,w:float=31.):
	if gamepad and key.length()<3:
		var c:Color={"A":Color("469643"),"B":Color("cf4945"),"X":Color("316bba"),"Y":Color("cf8a27")}.get(key,DIM)
		if contrast:
			draw_circle(Vector2(x+w*.5,y+11.),13.,Color("111f19"))
			c=c.darkened(.41)
		draw_circle(Vector2(x+w*.5,y+11.),12.,c)
		centered(key,x+w*.5,y+16,14,LIGHT,true)
	else:
		if contrast: box(x-1,y-1,w+2.,26,INK,7)
		else: box(x,y+2,w,22,Color("c6bd9d"),6)
		box(x,y,w,22,Color("fffefd"),6)
		centered(key,x+w*.5,y+16,14,INK,true)

func _draw():
	if show_guide:
		guide()
		return
	if note!="":
		card()
		return
	var mid:=size.x*.5
	if not watch:
		if not awake:
			box(19,17,321,104,LIGHT,18,true)
			box(33,30,36,36,MINT,12)
			sprout(Vector2(51,48),MOSS,1.04)
			text_at("Wake the fountain",80,49,21,INK,true)
			text_at("Bring the parts to the basin." if available else "Pulse the soil and collect supplies.",80,69,14,DIM)
			box(35,82,94,25,STRAW,12)
			gear(Vector2(49,94))
			text_at("Scrap  %d/12"%scrap,61,99,13)
			box(135,82,89,25,STRAW,12)
			sprout(Vector2(149,94),MOSS,.71)
			text_at("Seeds  %d/4"%seeds,160,99,13)
			box(230,82,94,25,MINT,12)
			centered("Park  %d/30"%mini(plot_count,30),277,99,13,MOSS)
		else:
			box(19,17,258,62,LIGHT,16,true)
			box(32,30,36,36,MINT,12)
			sprout(Vector2(50,48))
			text_at("Fountain Garden",79,43,19,INK,true)
			text_at("%d patches restored"%plot_count,79,64,15,DIM)
		box(size.x-194,17,174,63,LIGHT,16,true)
		text_at("Charge",size.x-177,43,17,INK,true)
		text_at("%d%%"%roundi(charge),size.x-82,43,16,DIM)
		box(size.x-177,54,140,10,STRAW,6)
		box(size.x-177,54,maxf(10.,charge*1.4),10,Color("ffb337") if charge>27 else Color("ff784f"),6)
		if task!="":
			var width:=BODY.get_string_size(task,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+86
			box(mid-width*.5,size.y-71,width,48,LIGHT,17,true)
			keycap("LB" if gamepad else "E",mid-width*.5+11,size.y-59,38)
			text_at(task,mid-width*.5+59,size.y-41,17)
		else:
			var has_hold:=magic>.09
			var prompt:="Release to bloom" if magic>=1. else ("Charging pulse" if has_hold else "Pulse")
			var width:=BODY.get_string_size(prompt,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+105
			box(mid-width*.5,size.y-71,width,48,LIGHT,18,true)
			keycap("A" if gamepad else "Space",mid-width*.5+11,size.y-59,58)
			text_at(prompt,mid-width*.5+78,size.y-41,18,INK,true)
			if has_hold:
				box(mid-width*.5+16,size.y-32,(width-32)*magic,5,LIME,3)
		if (live_spring or live_vine or not saw_pulse) and magic<.01:
			box(19,size.y-68,256,46,LIGHT,16,true)
			if can_follow or live_vine or live_spring:
				var wide:=89. if gamepad else 34.
				keycap("D-pad left" if gamepad else "T",31,size.y-57,wide)
				var label:="Follow your vine" if live_vine else "Vine preview"
				text_at("Follow the water" if live_spring else label,45+wide,size.y-39,17,INK)
			else:
				keycap("X" if gamepad else "F",31,size.y-57)
				text_at("Watch the garden grow",74,size.y-39,16,INK)
		box(size.x-157,size.y-68,137,46,LIGHT,16,true)
		keycap("Start" if gamepad else "F1",size.x-146,size.y-57,41)
		text_at("Controls",size.x-95,size.y-39,15)
	if memo!="":
		var width:=BODY.get_string_size(memo,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+48
		box(mid-width*.5,size.y-132,width,43,Color("243623ed"),20,true)
		centered(memo,mid,size.y-104,17,LIGHT)
	if hint!="" and not watch:
		var w:=BODY.get_string_size(hint,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+34
		box(mid-w*.5,23,w,38,LIGHT,17,true)
		centered(hint,mid,48,16,DIM)

func card():
	var x:=size.x*.5-236.
	var y:=size.y-262.
	box(x,y,472,201,LIGHT,23,true)
	sprout(Vector2(x+38,y+37))
	text_at("A page in the park journal",x+59,y+43,22,INK,true)
	var i:=0
	for line in note.split("\n"):
		text_at(line,x+32,y+81+26*i,18,INK)
		i+=1
	keycap("LB" if gamepad else "E",x+33,y+154,41)
	text_at("Put it back",x+85,y+171,16,DIM)

func guide():
	draw_rect(Rect2(Vector2.ZERO,size),Color("1d291d85"))
	var x:=size.x*.5-274.
	var y:=size.y*.5-289.
	box(x,y,548,578,LIGHT,24,true)
	box(x+23,y+22,46,46,MINT,16)
	sprout(Vector2(x+46,y+45),MOSS,1.4)
	text_at("Fountain Garden",x+82,y+51,29,INK,true)
	text_at("Hold a pulse to reach neighbouring patches.",x+32,y+96,18,DIM)
	var controls=[
		["WASD","Left stick","Move Bloombot"],
		["Right drag","Right stick","Look around"],
		["Wheel","D-pad up / down","Zoom"],
		["Space / click","A","Pulse or hold to charge"],
		["E","LB","Gather, read, sit or repair"],
		["Shift","B","Sprint once water returns"],
		["F","X","Restore the whole garden"],
		["T","D-pad left","Follow vines or the spring"],
		["C","RB","Change view"],
		["N","Y","Day or dusk"],
		["H","Right stick click","Hide or show the HUD"],
		["F2","D-pad right","Lighter shadows and water"],
		["R","Back","Start again"]]
	for i in controls.size():
		var top:=y+112+i*30
		var item=controls[i]
		if i%2==0: box(x+26,top,496,30,STRAW,10)
		text_at(item[1] if gamepad else item[0],x+49,top+22,17,MOSS,true)
		text_at(item[2],x+219,top+22,17,INK)
	keycap("Start" if gamepad else "F1",x+41,y+521,56)
	text_at("Back to the garden",x+109,y+538,17,DIM)
	if not gamepad: text_at("Esc    Back",x+397,y+538,16,DIM)
