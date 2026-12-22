extends "res://ui/cards.gd"
## Text wraps with the complete line, so revealing a word never shifts
## the ones already on the paper. Pointer regions follow the actual ink.
const SEA=Color("154741")
const PARCHMENT=Color("fff8e9fb")
const BRASS=Color("f8cc76")
const GLASS=Color("112d2be4")
const MARKS={"tide":"205568","moss":"4e622b","fern":"23715d","tally":"5f415f","pylon":"923e25","tock":"813f28",
	"gable":"943634","atlas":"843650","vega":"293669","sluice":"164f56","maker":"474136"}
var room
var hot:=[]
var focus_choice:=-1
var hover:=-1
var rendered:=[]
var overflow:=false
var type_size:=21

func lines_of(line:String,width:float)->Array:
	var rows:=[]
	var row:=""
	for piece in line.split(" ",false):
		var s:=piece if row=="" else row+" "+piece
		if row!="" and BODY.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,type_size).x>width:
			rows.append(row)
			row=piece
		else: row=s
	rows.append(row)
	return rows

func hints():
	var right:=size.x-24.
	box(right-162,20,162,37,GLASS,18)
	keycap(room.game.glyph("cancel"),right-153,26,37)
	text_at("Skip scene",right-105,45,16,LIGHT)
	hot.append([Rect2(right-162,20,162,37),-2])
	if room.replay:
		box(21.,20.,170,37,GLASS,18)
		sprout(Vector2(45,39),BRASS,.824)
		text_at("Remembering",66,45,16,LIGHT,true)

func speaker(label:String,who:String,x:float,y:float,manner:String):
	var title:=label
	if manner!="": title+="   ·   "+manner
	var w:=FACE.get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,20).x+62.
	box(x,y,w,44,Color(MARKS.get(who,"2a4a41")),21)
	sprout(Vector2(x+23,y+22),BRASS,.789)
	text_at(title,x+42,y+29,20,LIGHT,true)

func words(v:Dictionary):
	var who:String=v.get("speaker","maker")
	var is_maker:=who=="maker"
	var len_max:=minf(982. if is_maker else 852.,size.x-84.)
	var text:String=room.game.caption(v.text)
	var shown:int=v.get("shown",text.length())
	if v.get("done",true): shown=text.length()
	else: shown=roundi(text.length()*float(shown)/maxi(1,v.text.length()))
	type_size=22 if room.game.option("larger",false) else 21
	var lines:=lines_of(text,len_max-70.)
	var height:float=79.+lines.size()*29.
	var x:float=(size.x-len_max)*.5
	var y:=size.y-height-26.
	var by:String=room.names.get(who,"The maker")
	if is_maker: by=v.get("title","The maker")
	if y<size.y*.504: overflow=true
	box(x-1.5,y-1.5,len_max+3,height+3,Color("c6a15a"),27,true)
	box(x,y,len_max,height,PARCHMENT,26)
	speaker(by,who,x+16.,y-25.,v.get("manner",""))
	rendered=lines
	for i in lines.size():
		var part:String=lines[i]
		var step:=part.left(maxi(0,shown))
		text_at(step,x+34.,y+52.+29.*i,type_size,INK)
		shown-=part.length()+1
	var pad:String=room.game.keys.glyph("use")
	var mark:=x+len_max-150.
	var base:=y+height-37.
	keycap(pad,mark,base,35.)
	var message:="Read on" if v.get("done",true) else "Show line"
	if v.get("more",false): message="Next page"
	text_at(message,mark+46.,base+18,16,SEA,true)
	hot.append([Rect2(x,y,len_max,height),-3])

func choices(v:Dictionary):
	var n:int=v.choices.size()
	var w:=minf(606.,size.x-72.)
	var x:float=(size.x-w)*.5
	var y:=size.y-28.-float(n)*57.
	var label:="What does Bloombot do?"
	var title:=FACE.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+57.
	box(x+(w-title)*.5,y-45.,title,38.,GLASS,19)
	centered(label,size.x*.5,y-20.,18,LIGHT,true)
	for i in n:
		var item:Dictionary=v.choices[i]
		var lit:=int(v.focus)==i
		var rect:=Rect2(x,y+57.*i,w,49.)
		box(rect.position.x,rect.position.y,w,49.,BRASS if lit else PARCHMENT,23,true)
		keycap(("A" if lit else "") if gamepad else str(i+1),x+17.,rect.position.y+13.,30.)
		var text:String=room.game.caption(item.label)
		var pt:=20
		while pt>14 and FACE.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,pt).x>w-126.: pt-=1
		text_at(text,x+65.,rect.position.y+32.,pt,INK,true)
		if lit: sprout(rect.end-Vector2(30.,24.),SEA,.869)
		hot.append([rect,i])

func _draw():
	hot.clear()
	if not room or not room.active: return
	gamepad=room.game.keys.show_pad()
	var v:Dictionary=room.view
	hints()
	if room.page.visible:
		var right:=size.x-24.
		box(right-162,size.y-63.,162,37,GLASS,18)
		keycap(room.game.keys.glyph("use"),right-153,size.y-57.,37)
		text_at("Read on",right-105,size.y-38.,16,LIGHT)
		return
	match v.get("kind",""):
		"line","narration": words(v)
		"reply": choices(v)
		"act":
			if not v.get("place",false):
				var x:=size.x*.5
				box(x-86.,size.y-63.,172.,40.,GLASS,19)
				keycap(room.game.keys.glyph("use"),x-73.,size.y-55.,36.)
				text_at("Continue",x-23.,size.y-37.,17,LIGHT,true)

func pick(at:Vector2)->int:
	for zone in hot:
		if zone[0].has_point(at): return zone[1]
	return -1
