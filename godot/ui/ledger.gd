extends "res://ui/cards.gd"
## A page of the field book, driven by current simulation choices. Keyboard,
## gamepad, and pointer all activate the same versioned row.
const Paper=preload("res://story/paper.gd")
const FOREST=Color("20483d")
const COPPER=Color("ab552a")
const CREAM=Color("fff7df")
const LIGHTER=Color("fffdf2")
const FERN=Color("42704a")
const PALE=Color("e5efcf")
const RULE=Color("e5dcbd")
var book:Dictionary={}
var regions:=[]
var layout:=[]
var sel:=-1
var scroll:=0.
var maximum:=.0
var area:=Rect2()
var scaled:=1.
var dragging:=false
var edge:=-1
var under:=-2
var toast:=""
var title_screen:=false
var world
var positions:={}
var paper_scale:=1.
var _last_size:=Vector2.ZERO
var detail:=""
var status:=""
var native:=false
var has_more:=false
var frame:=Rect2()
var footer_movie:=""
signal picked(index:int,revision:int)
signal back
signal tabbed(amount:int)

var clip:=Control.new()
var leaf:=preload("res://ui/ledger_rows.gd").new()

func _ready():
	super._ready()
	clip.mouse_filter=Control.MOUSE_FILTER_IGNORE
	clip.clip_contents=true
	add_child(clip)
	leaf.host=self
	clip.add_child(leaf)

func content()->bool:
	return visible and not book.is_empty()

func open(data:Dictionary,is_local:=false):
	var previous:String=book.get("id","")
	if previous!="": positions[previous]=[sel,scroll]
	native=is_local
	book=data
	title_screen=str(book.id).begins_with("title")
	var saved:Array=positions.get(data.id,[-1,.0])
	if not is_local and int(data.get("depth",1))<=1 and previous!=data.id: saved=[-1,.0]
	sel=saved[0]
	scroll=saved[1]
	under=-2
	show()
	rebuild()
	if sel<0 or sel>=book.rows.size() or not focusable(sel): move_select(1)
	else: ensure_shown()
	queue_redraw()

func close():
	if not book.is_empty(): positions[book.id]=[sel,scroll]
	book={}
	native=false
	dragging=false
	hide()

func focusable(i:int)->bool:
	return i>=0 and i<book.rows.size() and book.rows[i].get("button",false)

func move_select(direction:int):
	var n:int=book.rows.size()
	if n==0: return
	for j in n:
		var index:=posmod(sel+(j+1)*direction,n)
		if not focusable(index): continue
		sel=index
		ensure_shown()
		queue_redraw()
		return
	pan(direction*65.)

func ensure_shown():
	if sel<0 or sel>=layout.size(): return
	var r:Rect2=layout[sel][0]
	scroll=clampf(scroll,r.end.y-area.size.y,r.position.y)
	scroll=clampf(scroll,0.,maximum)

func pan(amount:float):
	scroll=clampf(scroll+amount,.0,maximum)
	queue_redraw()

func activate(i:int):
	if not focusable(i): return
	sel=i
	if book.rows[i].has("why") and not str(book.rows[i].why).is_empty():
		if world: world.notice(book.rows[i].why)
		return
	picked.emit(i,int(book.get("version",0)))

func key(keycode:int):
	match keycode:
		KEY_ESCAPE,KEY_BACKSPACE: back.emit()
		KEY_W,KEY_UP: move_select(-1)
		KEY_S,KEY_DOWN: move_select(1)
		KEY_ENTER,KEY_KP_ENTER,KEY_SPACE: activate(sel)
		KEY_E:
			if book.has("tabs"): tabbed.emit(1)
			else: activate(sel)
		KEY_Q,KEY_LEFT,KEY_A: tabbed.emit(-1)
		KEY_TAB,KEY_RIGHT,KEY_D: tabbed.emit(1)
		KEY_PAGEUP: pan(-area.size.y*.74)
		KEY_PAGEDOWN: pan(area.size.y*.74)
		KEY_HOME: sel=-1;move_select(1)
		KEY_END: sel=0;move_select(-1)

func point(p:Vector2)->int:
	for r in regions:
		if r[0].has_point(p): return r[1]
	if not area.has_point(p): return -2
	var at:=p-area.position+Vector2.DOWN*scroll
	for i in layout.size():
		if layout[i][0].has_point(at): return i
	return -2

func event(e:InputEvent):
	if not content(): return
	if e is InputEventKey and e.pressed:
		key(e.keycode)
	if e is InputEventJoypadButton and e.pressed:
		match e.button_index:
			JOY_BUTTON_DPAD_UP: key(KEY_UP)
			JOY_BUTTON_DPAD_DOWN: key(KEY_DOWN)
			JOY_BUTTON_A: key(KEY_ENTER)
			JOY_BUTTON_B,JOY_BUTTON_START: key(KEY_ESCAPE)
			JOY_BUTTON_LEFT_SHOULDER,JOY_BUTTON_DPAD_LEFT: key(KEY_LEFT)
			JOY_BUTTON_RIGHT_SHOULDER,JOY_BUTTON_DPAD_RIGHT: key(KEY_RIGHT)
	if e is InputEventMouseMotion:
		if dragging:
			var u:=clampf((e.position.y-area.position.y)/area.size.y,.0,1.)
			scroll=maximum*u
			queue_redraw()
			return
		var index:=point(e.position)
		if index!=under:
			under=index
			if focusable(index): sel=index
			queue_redraw()
	if e is InputEventMouseButton:
		if not e.pressed:
			dragging=false
			return
		match e.button_index:
			MOUSE_BUTTON_WHEEL_DOWN: pan(82.*e.factor)
			MOUSE_BUTTON_WHEEL_UP: pan(-82.*e.factor)
			MOUSE_BUTTON_RIGHT: back.emit()
			MOUSE_BUTTON_LEFT:
				var i:=point(e.position)
				if i==-3: back.emit()
				elif i==-4:
					scroll=maximum*clampf((e.position.y-area.position.y)/area.size.y,.0,1.)
					dragging=true
					queue_redraw()
				elif i>=0: activate(i)

func clean(s:String)->String:
	return world.caption(s) if world else s

func rebuild():
	_last_size=size
	if book.is_empty(): return
	var width:=minf(size.x-50.,518. if title_screen else 745.)
	var height:=minf(size.y-65.,739.)
	var left:=maxf(26.,size.x*.065) if title_screen else (size.x-width)*.5
	frame=Rect2(left,(size.y-height)*.5,width,height)
	var lead:Array=Paper.wrap_text(clean(book.get("info","")),BODY,17,width-73.)
	area=Rect2(frame.position+Vector2(24.,94.+maxi(0,lead.size()-1)*22.),Vector2(width-48.,0.))
	area.size.y=frame.end.y-area.position.y-65.
	layout.clear()
	var y:=.0
	for row in book.rows:
		var badge:=str(row.get("badge",""))
		var reserved:float=0. if badge=="" else minf(234.,BODY.get_string_size(badge,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+32.)
		if row.get("button",false): reserved+=25.
		var span:=area.size.x-48.-reserved
		var chapter:bool=row.get("section",false)
		var label:=Paper.wrap_text(clean(str(row.get("name",""))),FACE,16 if chapter else 21,span)
		var info:Array=[]
		if row.get("info","")!="": info=Paper.wrap_text(clean(str(row.info)),BODY,16,span)
		var why:Array=[]
		if row.get("why","")!="": why=Paper.wrap_text(clean(str(row.why)),BODY,15,span)
		var high:=18.+label.size()*25.+(6. if info.size() else .0)+info.size()*20.+why.size()*20.+(12. if row.has("bar") else .0)
		if chapter: high=34.
		layout.append([Rect2(0,y,area.size.x,high),label,info,why,badge,reserved])
		y+=high+(0. if chapter else 7.)
	maximum=maxf(0.,y-area.size.y)
	scroll=clampf(scroll,.0,maximum)

func _draw():
	if book.is_empty(): return
	if size!=_last_size: rebuild()
	regions.clear()
	draw_rect(Rect2(Vector2.ZERO,size),Color(.073,.064,.127,.21 if title_screen else .48))
	var x:=frame.position.x
	var y:=frame.position.y
	var w:=frame.size.x
	var h:=frame.size.y
	box(x-3,y-3,w+6,h+6,Color("82592f"),28,true)
	box(x,y,w,h,CREAM,25)
	box(x+23,y+21,41,41,PALE,15)
	sprout(Vector2(x+43,y+43),FERN,1.12)
	var heading:=clean(book.name)
	var font_size:=32
	while font_size>20 and FACE.get_string_size(heading,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size).x>w-142: font_size-=1
	text_at(heading,x+76.,y+46.,font_size,FOREST,true)
	var at:=y+71.
	for line in Paper.wrap_text(clean(book.get("info","")),BODY,17,w-73.):
		text_at(line,x+34,at,17,DIM)
		at+=22.
	if not title_screen or book.id!="title":
		var r:=Rect2(frame.end.x-57.,y+19.,34.,34.)
		box(r.position.x,r.position.y,34.,34.,WHEAT if under==-3 else STRAW,17)
		var c:=r.get_center()
		draw_line(c-Vector2(6,6),c+Vector2(6,6),INK,2.,true)
		draw_line(c-Vector2(6,-6),c+Vector2(6,-6),INK,2.,true)
		regions.append([r,-3])
	clip.position=area.position-Vector2(3,1)
	clip.size=area.size+Vector2(6,2)
	leaf.queue_redraw()
	var bottom:=frame.end.y-54.
	if maximum>.01:
		var side:=area.end.x+9.
		var track:=area.size.y-8.
		var thumb:=maxf(31.,track*area.size.y/(maximum+area.size.y))
		box(side,area.position.y,5.,track,RULE,3)
		box(side,area.position.y+(track-thumb)*scroll/maximum,5.,thumb,FERN,3)
		regions.append([Rect2(side-7,area.position.y,18,area.size.y),-4])
	box(x+12,bottom-9,w-24.,60.,CREAM,12)
	draw_line(Vector2(x+31,bottom),Vector2(x+w-31,bottom),RULE,1.5)
	keycap("A" if gamepad else "Enter",x+30,bottom+14,31 if gamepad else 56)
	text_at("Choose",x+69 if gamepad else x+96,bottom+31,16,DIM)
	if not title_screen or book.id!="title":
		keycap("B" if gamepad else "Esc",x+w-121,bottom+14,31 if gamepad else 41)
		text_at("Back",x+w-70,bottom+31,16,DIM)
	if book.has("tabs"):
		var tabs:String=world.glyph("prevTab")+" / "+world.glyph("nextTab")+"    Switch" if world else "← / →    Switch"
		if BODY.get_string_size(tabs,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x>w-259.:tabs="← / →    Switch"
		centered(tabs,x+w*.5,bottom+31,15,FERN,true)
	if toast!="":
		var wide:=minf(size.x-50.,BODY.get_string_size(toast,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+36.)
		box(size.x*.5-wide*.5,size.y-58.,wide,42.,FOREST,16,true)
		centered(toast,size.x*.5,size.y-31.,18,LIGHT)
