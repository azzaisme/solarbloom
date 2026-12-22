extends Control
## The same paper, ruled in pencil, carries the maker's later pages.
const INK=Color("3f3328")
const COPPER=Color("a85b32")
const PAGE=Color("fff0cc")
const SCRIPT=preload("res://ui/fonts/caveat.ttf")
const BODY=preload("res://ui/fonts/nunito.ttf")
const MARK=preload("res://ui/mark.svg")
var heading:="Start with the park"
var words:=""
var action:="E"
var picture:=""
var pencil:=preload("res://story/margins.gd").new()
var drawing_height:=.0
var amount:=1.
var highlight:=-1
var print_text:=false
var reduced:=false
var holds:=.0
var scroll:=.0
var max_scroll:=.0
var left_over:=false
var _cached:=""
var _rows:=[]
var _type:=31
var _width:=808.
var _height:=600.
var _face:Font
var _line:=34.
var _motes:=PackedVector2Array()

func _ready():
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var r:=RandomNumberGenerator.new()
	r.seed=91475
	for i in 525: _motes.append(Vector2(r.randf(),r.randf()))

static func wrap_text(line:String,face:Font,pixels:int,span:float)->Array:
	var result:=[]
	for part in line.split("\n"):
		var row:=""
		for word in part.split(" ",false):
			var more:=word if row.is_empty() else row+" "+word
			if not row.is_empty() and face.get_string_size(more,HORIZONTAL_ALIGNMENT_LEFT,-1,pixels).x>span:
				result.append(row)
				row=word
			else: row=more
		result.append(row)
	return result

func layout():
	var text:=words.replace("{interact}",action)
	var key:=heading+text+picture+str(print_text)+"-"+str(size)
	if key==_cached: return
	_cached=key
	_face=BODY if print_text else SCRIPT
	_width=clampf(size.aspect()*675.,618.,958.)
	var margin:=120.
	drawing_height=(_width-margin)*.304 if picture!="" else .0
	_type=25 if print_text else 36
	while true:
		_line=_type*(1.22 if print_text else 1.07)
		_rows=wrap_text(text,_face,_type,_width-margin)
		_height=maxf(326.,_line*_rows.size()+148.+drawing_height)
		if _height<=666. or _type<=(23 if print_text else 26): break
		_type-=1
	_height=minf(666.,_height)
	max_scroll=maxf(0.,_line*_rows.size()+148.+drawing_height-_height)
	scroll=clampf(scroll,.0,max_scroll)
	left_over=max_scroll>0.

func _draw():
	if amount<=.001 or words=="": return
	layout()
	var ink:=INK
	var s:=minf(size.y/720.,size.x/(_width+38.))
	var fraction:=clampf(amount,0.,1.)
	draw_rect(Rect2(Vector2.ZERO,size),Color(.075,.059,.108,.54*fraction))
	var center:=size*.5
	var radius:=-.007
	var xy:=Vector2.ONE*s
	if not reduced:
		var a:=1.-fraction
		radius+=.118*a
		xy*=Vector2(1.-.764*a,1.-.91*a*a)*(1.+.035*sin(fraction*PI))
		center.y+=size.y*.316*a
	draw_set_transform(center,radius,xy)
	var p:=Rect2(-_width/2.,-_height/2.,_width,_height)
	var cr:=p.end-Vector2(0,29.)
	var fold:=p.end-Vector2(31.,0.)
	for i in 6:
		var shadow:=p.grow(3.*i)
		shadow.position.y+=5.
		draw_rect(shadow,Color(.078,.02,.01,.07))
	draw_colored_polygon(PackedVector2Array([p.position,Vector2(p.end.x,p.position.y),cr,fold,Vector2(p.position.x,p.end.y)]),PAGE)
	draw_colored_polygon(PackedVector2Array([cr,fold,p.end-Vector2(26,33)]),Color("e1bc80"))
	for pt in _motes:
		draw_circle(p.position+pt*p.size,.45+pt.x*.75,Color(.44,.24,.07,.061))
	for y in [p.position.y+_height/3.,p.end.y-_height/3.]:
		draw_line(Vector2(p.position.x,y),Vector2(p.end.x,y),Color(.68,.37,.14,.076),3.)
		draw_line(Vector2(p.position.x,y-1.),Vector2(p.end.x,y-1.),Color(1.,1.,1.,.53),1.)
	var left:=p.position.x+60.
	var top:=p.position.y+63.
	draw_texture_rect(MARK,Rect2(p.end.x-97.,top-44.,48.,48.),false,Color(1.,1.,1.,.78))
	draw_string(SCRIPT,Vector2(left,top),heading,HORIZONTAL_ALIGNMENT_LEFT,_width-178.,44,COPPER)
	draw_line(Vector2(left,top+15.),Vector2(p.end.x-58.,top+12.),Color("dcb782"),1.55,true)
	if drawing_height>0.:
		var origin:=center+(Vector2(left,top+28.)*xy).rotated(radius)
		pencil.render(self,picture,origin,radius,xy*(_width-120.)/800.)
		draw_set_transform(center,radius,xy)
		top+=drawing_height
	var bottom:=_height-131.-drawing_height
	var cursor:=0
	for i in _rows.size():
		var row:String=_rows[i]
		var next:=cursor+row.split(" ",false).size()
		var y:=_line*i-scroll+_line
		if y>_line*.54 and y<=bottom:
			var pos:=Vector2(left,top+23.+y)
			draw_line(pos+Vector2(-5,5),pos+Vector2(_width-117.,4.),Color(.62,.4,.24,.113),1.,true)
			if highlight>=cursor and highlight<next:
				draw_circle(pos+Vector2(-23,-_type*.25),4.,COPPER)
			draw_string(_face,pos,row,HORIZONTAL_ALIGNMENT_LEFT,_width-94.,_type,ink)
		cursor=next
	if left_over:
		var track:=p.size.y-179.-drawing_height
		draw_line(Vector2(p.end.x-31,top+39.),Vector2(p.end.x-31,top+39.+track),Color("e2cb97"),3.)
		draw_circle(Vector2(p.end.x-31,top+39.+track*scroll/max_scroll),6.,COPPER)
	if holds>.02:
		draw_line(Vector2(left,p.end.y-23.),Vector2(left+(_width-120.)*holds,p.end.y-23.),COPPER,2.)
	draw_set_transform(Vector2.ZERO,0.,Vector2.ONE)
