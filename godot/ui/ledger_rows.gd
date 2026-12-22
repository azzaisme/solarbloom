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
var host
var layout:Array
var sel:int
var book:Dictionary
func focusable(i:int)->bool: return host.focusable(i)
func _draw():
	if not host or host.book.is_empty(): return
	layout=host.layout
	sel=host.sel
	book=host.book
	for i in layout.size():
		var p:Vector2=Vector2(3,1)+layout[i][0].position-Vector2.DOWN*host.scroll
		if p.y>size.y: break
		if p.y+layout[i][0].size.y<.0: continue
		row_draw(i,p)

func row_draw(i:int,p:Vector2):
	var row:Dictionary=book.rows[i]
	var data:Array=layout[i]
	var w:float=data[0].size.x
	var h:float=data[0].size.y
	var left:=p.x+18.
	var at:=p.y+27.
	if row.get("section",false):
		text_at(data[1][0],p.x+7.,p.y+23.,16,COPPER,true)
		return
	var selected:=sel==i
	var disabled:bool=row.get("why","")!=""
	if selected: box(p.x-2,p.y-2,w+4,h+4,Color("a58443") if disabled else FERN,15)
	var bg:=PALE if selected and not disabled else LIGHTER if focusable(i) else Color("f1ecd9")
	box(p.x,p.y,w,h,bg,13)
	for line in data[1]:
		text_at(line,left,at,21,FOREST if not disabled else DIM,true)
		at+=25.
	if data[2].size(): at-=1.
	for line in data[2]:
		text_at(line,left,at,16,DIM)
		at+=20.
	if data[3].size() and not data[2].size(): at-=2.
	for line in data[3]:
		text_at(line,left,at,15,COPPER)
		at+=20.
	if data[4]!="":
		var reserved:float=data[5]-(25. if focusable(i) else 0.)
		var x:float=p.x+w-data[5]-9.
		box(x,p.y+h*.5-13.,reserved,26.,MINT if not selected else LIGHT,13)
		centered(data[4],x+reserved*.5,p.y+h*.5+5.,15,FOREST,true)
	if row.has("bar"):
		var span:float=w-data[5]-43.
		var ratio:=clampf(row.bar,0.,1.)
		box(left,p.y+h-12.,span,6.,RULE,3)
		if ratio>.0: box(left,p.y+h-12.,maxf(4.,span*ratio),6.,LIME if ratio>=1. else WHEAT,3)
	if focusable(i):
		var pos:=p+Vector2(w-21,h*.5)
		if disabled:
			draw_arc(pos+Vector2(0,-3),4.,PI,TAU,16,GOLD,2.,true)
			box(pos.x-5,pos.y-3,10,9,GOLD,2)
		else:
			draw_polyline(PackedVector2Array([pos-Vector2(3.,5.),pos+Vector2(2.,0.),pos+Vector2(-3.,5.)]),FERN,2.4,true)
