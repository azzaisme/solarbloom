extends "res://ui/cards.gd"
## The viewfinder is a separate canvas. Its aperture guides never end up
## in a saved print or on a drawing.
const NOTE=preload("res://ui/fonts/caveat.ttf")
const FOREST=Color("183930")
const DARK=Color("172f2de8")
const PAPER=Color("fffaebfa")
const HONEY=Color("ffc669")
var desk
var hot:=[]
var frame:=Rect2()
var underlay:=Color("0a1f20d6")
var picture:=Rect2()
var btm:=.0

func _draw():
	hot.clear()
	if not desk or not desk.active: return
	gamepad=desk.game.keys.show_pad()
	btm=size.y-22.
	match desk.mode:
		"camera": camera()
		"trade","collection": gallery()
		"confirm","review","single","study": large()
	if desk.message!="":
		var width:=minf(size.x-44.,BODY.get_string_size(desk.message,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+56.)
		var y:=size.y-114. if desk.mode!="camera" else size.y-109.
		box((size.x-width)*.5,y-25,width,39,DARK,17)
		centered(desk.message,size.x*.5,y,17,LIGHT)
	if desk.busy!="":
		var p:=size*.5
		box(p.x-193,p.y-31,386,62,PAPER,29,true)
		sprout(p-Vector2(158.,.0),MOSS,1.)
		centered(desk.busy,p.x+11,p.y+6.,18,FOREST,true)
		var turn:float=desk.clock*4.
		draw_arc(p-Vector2(158.,0.),19.,turn,turn+4.45,36,GOLD,2.,true)

func icon_camera(at:Vector2,c:Color):
	box(at.x-13.,at.y-8.,26.,18.,c,4)
	box(at.x-6.,at.y-12.,12.,6.,c,3)
	draw_circle(at,6.,PAPER)
	draw_circle(at,3.3,c)
	draw_circle(at+Vector2(9.,-4.),1.36,PAPER)

func photo_border():
	var view=desk.view
	frame=Rect2(view.area(Vector2i(size)))
	var gutter:=Color("101b1ed9")
	if frame.position.x>0.:
		for x in [.0,frame.end.x]:
			draw_rect(Rect2(x,0.,frame.position.x,size.y),gutter)
	if frame.position.y>0.:
		for y in [.0,frame.end.y]:
			draw_rect(Rect2(.0,y,size.x,frame.position.y),gutter)
	if frame.size!=size: draw_rect(frame,Color("fff7da88"),false,1.)
	if desk.clean: return
	var mode:int=view.settings.grid
	var rule:=Color("fffae9a5")
	if mode in [1,2]:
		for p in ([.33333,.66667] if mode==1 else [.5]):
			var point:Vector2=frame.position+frame.size*p
			draw_line(Vector2(point.x,frame.position.y),Vector2(point.x,frame.end.y),rule,1.,true)
			draw_line(Vector2(frame.position.x,point.y),Vector2(frame.end.x,point.y),rule,1.,true)
	if mode==3:
		draw_line(frame.position,frame.end,rule,1.,true)
		draw_line(Vector2(frame.position.x,frame.end.y),Vector2(frame.end.x,frame.position.y),rule,1.,true)

func tag(id:String,caption:String,pos:Vector2,code:String,highlight:=false):
	var w:=maxf(0.,FACE.get_string_size(code,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+14.)
	if code!="": w=maxf(28.,w)
	else: w=.0
	var button_w:=BODY.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+w+39.
	var x:=pos.x-button_w*.5
	box(x,pos.y-20,button_w,40,HONEY if highlight else LIGHT,20,true)
	if w>0.: keycap(code,x+12,pos.y-11,w)
	text_at(caption,x+21+w,pos.y+6,17,INK)
	hot.append([Rect2(x,pos.y-20,button_w,40),id])

func camera():
	photo_border()
	var view=desk.view
	if desk.picking:
		var p:Vector2=desk.cursor
		draw_arc(p,23.,.0,TAU,64,Color("1a3a3094"),5.,true)
		draw_arc(p,23.,.0,TAU,64,HONEY,2.,true)
		draw_circle(p,2.,HONEY)
		box(size.x*.5-165.,btm-45,330,46,DARK,22)
		centered("Choose what should be sharp",size.x*.5,btm-16,18,LIGHT,true)
		return
	if desk.clean: return
	var x:=24.
	var y:=24.
	var width:=374.
	var mid:=size.x*.5
	if desk.lesson:
		var w:=minf(466.,size.x-48.)
		box(mid-w*.5,14.,w,44.,PAPER,21,true)
		centered("“Get in the picture with me. I want to draw this bit.”",mid,42.,17,FOREST,true)
	else:
		var height:float=120.+desk.ROWS[desk.tab].size()*53.
		box(x,y,width,height,PAPER,22,true)
		icon_camera(Vector2(x+31,y+29),FOREST)
		text_at("Island camera",x+58,y+36,23,FOREST,true)
		var state:="Still" if view.settings.freeze else "Live"
		box(x+281,y+15,74,28,MINT,12)
		centered(state,x+318,y+34,15,FOREST,true)
		y+=56.
		var buttons:=[61.,62.,58.,94.,71.]
		var u:=x+14.
		for j in 5:
			var w:float=buttons[j]
			var tab:bool=j==desk.tab
			if tab: box(u,y,w,34,FOREST,14)
			centered(desk.TABS[j],u+w*.5,y+23,16,LIGHT if tab else DIM,true)
			hot.append([Rect2(u,y,w,34),"tab",j])
			u+=w
		y+=46.
		for i in desk.ROWS[desk.tab].size():
			var id:String=desk.ROWS[desk.tab][i]
			var area:=Rect2(x+13,y,width-26,49.)
			var active:bool=desk.row==i
			var bounds:Array=desk.limits(id)
			if active: box(area.position.x,y,area.size.x,49.,Color("e3efcd"),13)
			var base:=y+(23. if bounds else 31.)
			var str_value:String=desk.text(id)
			if not str_value:
				centered(desk.WORDS[id],x+width*.5,base,17,GOLD,true)
			else:
				text_at(desk.WORDS[id],x+25.,base,17,INK)
				var right:=x+width-39.
				var scale:=17
				while FACE.get_string_size(str_value,HORIZONTAL_ALIGNMENT_LEFT,-1,scale).x>146 and scale>12: scale-=1
				var w:=FACE.get_string_size(str_value,HORIZONTAL_ALIGNMENT_LEFT,-1,scale).x
				text_at(str_value,right-w,base,scale,FOREST,true)
				if not bounds:
					for a in [-1,1]:
						var pointer:=Vector2(x+width-26. if a==1 else right-w-14.,base-5.)
						draw_polyline(PackedVector2Array([pointer+Vector2(-4*a,-5),pointer,pointer+Vector2(-4*a,5)]),MOSS,2.,true)
			var measure:=Rect2(x+27.,y+34.,width-54.,4.)
			if bounds:
				var amount:=clampf(inverse_lerp(bounds[0],bounds[1],desk.read_number(id)),.0,1.)
				box(measure.position.x,y+34,measure.size.x,4,Color("dddbc5"),2)
				if amount>.0: box(measure.position.x,y+34,amount*measure.size.x,4,FOREST,2)
				draw_circle(measure.position+Vector2(amount*measure.size.x,2.),6.,FOREST)
				draw_circle(measure.position+Vector2(amount*measure.size.x,2.),3.3,HONEY)
			hot.append([area,"row",i,measure])
			y+=53
		tag("show","Hide panel",Vector2(112.,btm-20.),desk.game.glyph("field") if not gamepad else "")
		var w:=327.
		box(size.x-w-20.,22.,w,38,DARK,18)
		centered("Sticks to pan, turn and zoom" if gamepad else "WASD to pan    •    Right drag to turn",size.x-w*.5-20.,47.,15,LIGHT)
	tag("shutter","Take photo",Vector2(mid,btm-20),desk.game.glyph("pulse"),true)
	tag("back","Back",Vector2(size.x-91.,btm-20.),"B" if gamepad else "Esc")

func options():
	var items:Array=desk.options()
	var widths:=[]
	var width:=-14.
	for choice in items:
		var w:=BODY.get_string_size(choice[1],HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+52.
		widths.append(w)
		width+=w+14.
	var x:=(size.x-width)*.5
	for j in items.size():
		var w:float=widths[j]
		var on:bool=desk.selected==j
		box(x,btm-45.,w,44.,HONEY if on else PAPER,21,true)
		centered(items[j][1],x+w*.5,btm-17.,17,INK)
		hot.append([Rect2(x,btm-45.,w,44.),"command",items[j][0]])
		x+=w+14.

func fit(tex:Texture2D,rect:Rect2)->Rect2:
	var dim:=tex.get_size()
	var scale:=minf(rect.size.x/dim.x,rect.size.y/dim.y)
	var area:=Rect2(rect.get_center()-dim*scale*.5,dim*scale)
	draw_texture_rect(tex,area,false)
	return area

func gallery():
	draw_rect(Rect2(Vector2.ZERO,size),underlay)
	var album=desk.album
	var list:Array=desk.pages()
	var header:="Tide’s sketchbook" if desk.sketches else "Photo album"
	if desk.mode=="trade": header="Choose a favourite to shrink"
	elif desk.in_frame: header="Choose a print for the wall"
	centered(header,size.x*.5,60.,32,LIGHT,true)
	var title:="The earlier favourite stays in your album as a small print." if desk.mode=="trade" else "%d of 120 pages"%list.size() if desk.sketches else "%d of 12 favourites   ·   %d small prints"%[album.best().size(),list.size()-album.best().size()]
	centered(title,size.x*.5,88.,17,MINT)
	if list.is_empty():
		centered("Once Tide wakes up, take a picture together." if desk.sketches else "Take a picture with the island camera to start an album.",size.x*.5,size.y*.5,21,LIGHT,true)
	else:
		var w:=minf(1137.,size.x-73.)
		var dim:=Vector2((w-60.)/4.,(size.y-237.)*.5)
		var corner:=Vector2((size.x-w)*.5,118.)
		var start:int=desk.index/8*8
		for i in range(start,mini(start+8,list.size())):
			var p:=corner+Vector2((i%4)*(dim.x+20.),((i%8)/4)*(dim.y+16.))
			var a:Dictionary=list[i]
			box(p.x,p.y,dim.x,dim.y,HONEY if i==desk.index else PAPER,12,true)
			var preview:Texture2D=album.thumbnail(a)
			if preview: fit(preview,Rect2(p+Vector2(9.,10.),dim-Vector2(18.,40.)))
			var cap:String="Our first picture" if a.get("first",false) else a.id.left(10)
			text_at(cap,p.x+13,p.y+dim.y-11.,14,DIM)
			if a.large: sprout(p+Vector2(dim.x-24,dim.y-17.),FOREST,.81)
			hot.append([Rect2(p,dim),"page",i])
		centered("%d   /   %d"%[desk.index+1,list.size()],size.x*.5,btm-66.,16,LIGHT)
	options()

func large():
	draw_rect(Rect2(Vector2.ZERO,size),Color("132625f8"))
	var review:bool=desk.mode=="review"
	var fresh:bool=review or desk.mode=="study"
	var item:Dictionary={} if fresh else desk.current()
	var img:Texture2D=desk.result if fresh else desk.album.thumbnail(item,true)
	var pencil:bool=not review and desk.sketches
	var title:="Keep this picture?" if review else ("Our first picture" if item.get("first",false) else "From Tide’s sketchbook") if pencil else "Photo album"
	if desk.mode=="confirm": title="Remove this copy?"
	centered(title,size.x*.5,48.,27,LIGHT,true)
	var low:=144. if not pencil else 181.
	if img:
		var space:=Rect2(49.,78.,size.x-98.,size.y-low-36.)
		var dimensions:=img.get_size()
		var factor:=minf(space.size.x/dimensions.x,space.size.y/dimensions.y)
		var region:=Rect2(space.get_center()-dimensions*factor*.5,dimensions*factor)
		var print_area:=region.grow(14. if pencil else 7.)
		box(print_area.position.x,print_area.position.y,print_area.size.x,print_area.size.y,Color("fcf7e9"),3,true)
		fit(img,region)
		if pencil:
			var line:="“My first page since waking. I’m glad you were there.”" if item.get("first",false) else "“I found room for another in the back.”"
			var note:String=desk.study_note(item)
			if note!="": line="“"+note+"”"
			var note_size:=25
			while note_size>16 and NOTE.get_string_size(line,HORIZONTAL_ALIGNMENT_LEFT,-1,note_size).x>size.x-65.: note_size-=1
			draw_string(NOTE,Vector2(15.,region.end.y+44.),line,HORIZONTAL_ALIGNMENT_CENTER,size.x-30.,note_size,PAPER)
	elif desk.busy=="": centered("This picture couldn’t be opened.",size.x*.5,size.y*.5,20,LIGHT)
	options()
