extends "res://ui/cards.gd"
## A north-up survey made from the walker's terrain. The chart and wrist compass
## share a texture. Only changed patches and new clearings touch its pixels.
const Paper=preload("res://story/paper.gd")
const DEEP=Color("225a61")
const BAY=Color("91d5ca")
const WATER=Color("3dabb3")
const PINE=Color("1a4a3b")
const CREAM=Color("fff8db")
const CLAY=Color("bd592d")
const SAND=Color("ebc786")
const COAST=Color("d3a571")
const SALMON=Color("f38243")
const PATH=Color("fce9ba")
const FOG=Color("c4cbbd")
const PARK=Vector2(8.5,8.5)
var world
var land
var survey:Image
var copy:ImageTexture
var dirty:=false
var bounds:=Rect2()
var mini_center:=Vector2.ZERO
var side:=Rect2()
var visible_range:=Rect2()
var center:=PARK
var cursor:=PARK
var magnification:=1.
var places:=[]
var paths:=[]
var finds:=[]
var stops:=[]
var lookup:={}
var shut:={}
var hovering:=""
var hits:=[]
var grabbing:=false
var dragging:=false
var picked_point:=Vector2.ZERO
var latest:=""
var active:=""
var pan:=Vector2.ZERO
var focus_player:=false
var glow:=.0
var hovering_row:=-1
var colours:=[Color("e4bd8a"),Color("cd9a63"),PATH,SAND,Color("c2936c"),Color("cfac72"),Color("8b755e"),Color("956357"),Color("dd9660"),WATER,WATER,WATER,BAY]

func setup(g):
	world=g
	land=g.land
	survey=Image.create_empty(land.span,land.span,false,Image.FORMAT_RGB8)
	copy=ImageTexture.create_from_image(survey)
	texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	hide()

func reveals(status:Dictionary):
	var gate:={}
	for site in status.get("sites",[]):
		if not site.open: gate[site.id]=site.fog
	if gate==shut and not lookup.is_empty(): return
	shut=gate
	lookup={"park":"park","saltwind":"saltwind"}
	for place in land.data.regions: lookup[place.id]=place.name
	for z in range(land.lo,land.hi):
		for x in range(land.lo,land.hi): pixel(Vector2i(x,z))
	dirty=true

func pixel(k:Vector2i):
	if k.x<land.lo or k.y<land.lo or k.x>=land.hi or k.y>=land.hi: return
	var p:Array=land.at(k.x,k.y)
	var kind:int=p[1]
	var key:String=land.data.areas[p[2]]
	var base:Color=colours[kind]
	if kind==land.OCEAN and not (int(p[3])&2):
		base=BAY.lerp(WATER,.068+.055*sin(.326*k.x+.185*k.y))
	elif shut.has(key) and key!="saltwind":
		base=base.lerp(FOG,.89 if posmod(k.x+k.y,4)<3 else .59)
	else:
		var cell:Dictionary=world.live.beds.get(k,{})
		if cell.has("path"): base=Color("8bbb63") if cell.path=="grass" else PATH
		elif cell.has("ground"):
			if cell.ground in ["restored","growing"] and kind<9:
				base=Color("629950") if cell.has("tree") else Color("9bc45d")
				if cell.get("wilt",false): base=Color("b4843c")
				elif cell.get("thirsty",false): base=Color("d3bd5d")
		var height:float=p[0]*.001
		if absf(land.base(k.x,k.y-1)-height)>.362: base=base.darkened(.156)
		if p.size()>4: base=base.lerp(Color("f9d998"),.51)
		if not cell.has("path") and kind!=2: base=base.lightened(clampf(.035+height*.024,.0,.21))
	survey.set_pixel(k.x-land.lo,k.y-land.lo,base)
	dirty=true

func upload():
	if dirty: copy.update(survey)
	dirty=false

func player()->Vector2:
	return Vector2(world.pose.x,world.pose.z)

func focus_at(p:Vector2):
	cursor=p.clamp(Vector2.ONE*land.lo,Vector2.ONE*(land.hi-.001))
	active=land.region(cursor.x,cursor.y)
	if active=="sea" or not lookup.has(active): active=""

func show_map(data:Dictionary):
	world.keys.reset()
	world.modal=true
	world.field.hide()
	places=data.places
	paths=data.routes
	finds=data.get("finds",[])
	stops=data.get("stops",[])
	magnification=1.
	center=Vector2(2.,-12.)
	focus_at(player())
	if not lookup.has(active): active="park"
	show()
	queue_redraw()

func fold():
	hide()
	grabbing=false
	dragging=false
	pan=Vector2.ZERO
	world.modal=false
	world.field.show()
	world.keys.reset()

func mark(pt:Vector2,label:String):
	fold()
	world.request({"op":"guide","x":floorf(pt.x)+.5,"z":floorf(pt.y)+.5,"name":label})

func area()->Dictionary:
	for a in places:
		if a.id==active: return a
	return {}

func next(d:int):
	var i:=0
	for j in places.size():
		if places[j].id==active: i=j;break
	var a:Dictionary=places[posmod(i+d,places.size())]
	active=a.id
	cursor=Vector2(a.landmark.x+.5,a.landmark.z+.5) if a.has("landmark") else PARK
	if not visible_range.has_point(cursor): center=cursor

func pos(p:Vector2)->Vector2:
	return bounds.position+((p-visible_range.position)/visible_range.size)*bounds.size
func coords(p:Vector2)->Vector2:
	return visible_range.position+((p-bounds.position)/bounds.size)*visible_range.size
func scale_by(steps:float):
	magnification=clampf(magnification*pow(1.38,steps),1.,8.)
	center=cursor if magnification>1.08 else Vector2(2.,-12.)

func find_near(p:Vector2)->Dictionary:
	var best:Dictionary={}
	var reach:float=9.0
	for entry in finds:
		if entry.type=="soil" and magnification<1.13: continue
		var d:=pos(p).distance_to(pos(Vector2(entry.x,entry.z)))
		if d<reach:
			best=entry
			reach=d
	return best

func station(p:Vector2)->Dictionary:
	for stop in stops:
		var d:=Vector2(stop.x,stop.z).distance_to(p)
		if d<maxf(1.65,11./maxf(.1,bounds.size.x)*visible_range.size.x): return stop
	return {}

func choose(id:String):
	if id.begins_with("stop:"):
		var stop:Dictionary=stops[int(id.trim_prefix("stop:"))]
		focus_at(Vector2(stop.x,stop.z))
		queue_redraw()
		return
	if id.begins_with("find:"):
		var pick:Dictionary=finds[int(id.trim_prefix("find:"))]
		focus_at(Vector2(pick.x,pick.z))
		queue_redraw()
		return
	match id:
		"close": fold()
		"walk":
			var stop:=station(cursor)
			if stop:
				fold()
				world.request({"op":"travel","id":stop.id})
				return
			var find:=find_near(cursor)
			if find: mark(Vector2(find.x,find.z),find.name)
			else: mark(cursor,area().get("name","My pin"))
		"details":
			var name_of_area:=active
			fold()
			world.request({"op":"district","id":name_of_area})
		"plus": scale_by(1.)
		"minus": scale_by(-1.)
		"locate":
			center=player()
			magnification=4.
			focus_at(center)
		"goal":
			fold()
			if world.info.has("pin"): world.request({"op":"guide"})
			world.request({"op":"guide"})
		"prev": next(-1)
		"next": next(1)
		_:
			for place in places:
				if place.id!=id: continue
				active=id
				cursor=Vector2(place.landmark.x+.5,place.landmark.z+.5) if place.has("landmark") else PARK
				break
	queue_redraw()

func event(e:InputEvent):
	if e is InputEventMouseButton:
		if not e.pressed:
			if grabbing and not dragging and bounds.has_point(e.position): focus_at(coords(e.position))
			grabbing=false
			dragging=false
			queue_redraw()
			return
		if e.button_index==MOUSE_BUTTON_RIGHT: fold();return
		if e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			if bounds.has_point(e.position): focus_at(coords(e.position))
			scale_by(1. if e.button_index==MOUSE_BUTTON_WHEEL_UP else -1.)
		elif e.button_index==MOUSE_BUTTON_LEFT:
			for slot in hits:
				if slot[0].has_point(e.position): choose(slot[1]);return
			if bounds.has_point(e.position):
				focus_at(coords(e.position))
				if e.double_click: choose("walk");return
				picked_point=e.position
				grabbing=true
				dragging=false
			else: fold()
	elif e is InputEventMouseMotion:
		if grabbing:
			if e.position.distance_to(picked_point)>4.: dragging=true
			if dragging: center-=e.relative*visible_range.size/bounds.size
		var item:=""
		for slot in hits:
			if slot[0].has_point(e.position): item=slot[1];break
		hovering=item
	elif e is InputEventJoypadButton and e.pressed:
		var cmd:String={JOY_BUTTON_A:"walk",JOY_BUTTON_B:"close",JOY_BUTTON_X:"details",JOY_BUTTON_Y:"goal",JOY_BUTTON_BACK:"close",
			JOY_BUTTON_LEFT_SHOULDER:"prev",JOY_BUTTON_RIGHT_SHOULDER:"next",JOY_BUTTON_DPAD_UP:"plus",JOY_BUTTON_DPAD_DOWN:"minus",
			JOY_BUTTON_LEFT_STICK:"locate",JOY_BUTTON_START:"close"}.get(e.button_index,"")
		if cmd!="": choose(cmd)
	elif e is InputEventKey and e.pressed:
		var code:int=e.physical_keycode if e.physical_keycode else e.keycode
		match code:
			KEY_ESCAPE: fold()
			KEY_ENTER,KEY_KP_ENTER: choose("walk")
			KEY_TAB: choose("details")
			KEY_MINUS,KEY_KP_SUBTRACT: scale_by(-1.)
			KEY_EQUAL,KEY_PLUS,KEY_KP_ADD: scale_by(1.)
			KEY_HOME: choose("locate")
			KEY_BRACKETLEFT: next(-1)
			KEY_BRACKETRIGHT: next(1)
			_:
				match world.keys.key_for(code):
					"map": fold()
					"use": choose("walk")
					"guide": choose("goal")
	queue_redraw()

func tick(dt:float):
	var move:Vector2=world.keys.move()
	if move.length_squared()>.0:
		var delta:=move*dt*59./sqrt(magnification)
		focus_at(cursor+delta)
		if not visible_range.grow(-.143*visible_range.size.y).has_point(cursor): center+=delta
	var kt=world.keys
	var offset:Vector2=kt.stick(Vector2(kt.axis(JOY_AXIS_RIGHT_X),kt.axis(JOY_AXIS_RIGHT_Y)))
	if offset.length_squared()>.0: center+=offset*dt*121./magnification
	glow+=dt
	queue_redraw()

func arrow(canvas,p:Vector2,facing:float,w:float):
	var dir:=Vector2(sin(facing),cos(facing))
	var normal:=dir.orthogonal()
	for value in [1.38,1.]:
		var r:float=w*value
		var points:=PackedVector2Array([p+dir*r*1.18,p+normal*.76*r-dir*r*.87,p-dir*r*.45,p-normal*.76*r-dir*r*.87])
		canvas.draw_colored_polygon(points,INK if value>1. else SALMON)
		if value>1.: canvas.draw_polyline(points+PackedVector2Array([points[0]]),LIGHT,2.,true)

func mini(canvas,avoid_y:=.0):
	if world.layer!="g" or world.pose.is_empty(): return
	upload()
	var p:=player()
	var fit:=clampf((canvas.size.y-108.-avoid_y)/169.,.0,1.)
	if fit<.47: return
	var c:=Vector2(99,canvas.size.y-178.)
	var r:=73.
	var z:=7.54
	mini_center=Vector2(20.+79.*fit,canvas.size.y-97.-81.*fit)
	canvas.hit.append([Rect2(mini_center-Vector2.ONE*r*fit,Vector2.ONE*r*2.*fit),"map"])
	canvas.draw_set_transform(mini_center-c*fit,.0,Vector2.ONE*fit)
	canvas.draw_circle(c+Vector2(0,4),r+6.,Color("20130955"))
	canvas.draw_circle(c,r+5.,LIGHT,true,-1.,true)
	# Clip the tiny square survey to the compass with horizontal strips.
	var src:Vector2=p-Vector2.ONE*land.lo
	for y in range(-73,73,2):
		var reach:=sqrt(maxf(.0,r*r-(y+1.)*(y+1.)))
		var from:=Vector2(-reach,y)
		var span:=Vector2(reach*2.,2.05)
		canvas.draw_texture_rect_region(copy,Rect2(c+from,span),Rect2(src+from/z,span/z))
	for place in world.live.piles.values():
		if place.remaining<1: continue
		var v:=Vector2(place.p.x,place.p.z)-p
		if v.length()>8.63: continue
		canvas.draw_circle(c+v*z,4.8,Color("7d441b"))
		canvas.draw_circle(c+v*z,2.5,WHEAT)
	for obj in world.live.known.get("machines",[]):
		if obj.roofId!=world.layer: continue
		var v:=Vector2(obj.x+.5,obj.z+.5)-p
		if v.length()>8.69: continue
		canvas.draw_rect(Rect2(c+v*z-Vector2(3,3),Vector2(7,7)),DEEP)
	if world.live.known.get("beacons",false):
		for district in land.data.regions:
			var landmark:Dictionary=district.landmark
			var q:Vector2=Vector2(landmark.x+1.,landmark.z+1.)-p
			var beacon:=c+(q*z).limit_length(r-2.)
			var extent:=3.618 if q.length()<10. else 2.76
			canvas.draw_circle(beacon,extent+1.4,DEEP)
			canvas.draw_circle(beacon,extent,Color("9bdb89") if district.id not in shut else WHEAT)
	var route:PackedVector2Array=[]
	for node in world.info.get("trail",[]):
		var v:=Vector2(node.x,node.z)-p
		if v.length()<=9.: route.append(c+v*z)
	if route.size()>1: canvas.draw_polyline(route,Color("ffcf53"),3.,true)
	var goal:Dictionary=world.info.get("pin",{} if world.option("potter",false) else world.info.get("goal",{}))
	if not goal.is_empty():
		var dir:=(Vector2(goal.x,goal.z)-p)*z
		var q:=c+dir.limit_length(r-5.)
		canvas.draw_circle(q,8.,LIGHT)
		canvas.draw_circle(q,6.,CLAY)
		canvas.draw_circle(q,2.,WHEAT)
	arrow(canvas,c,world.pose.facing,9.)
	canvas.draw_circle(c-Vector2(0,r),12.,LIGHT)
	canvas.centered("N",c.x,c.y-r+6.,15,PINE,true)
	var season:String=world.info.season
	var w:=FACE.get_string_size(season,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+23.
	canvas.box(c.x+15.,c.y-r-14.,w,26.,LIGHT,13)
	canvas.centered(season,c.x+15.+w*.5,c.y-r+4.,14,PINE,true)
	canvas.draw_set_transform(Vector2.ZERO,.0,Vector2.ONE)

func chip(id:String,label:String,r:Rect2,solid:=false):
	var hi:=id==hovering
	var bg:=PINE if solid else Color("e5ebcd")
	if hi: bg=Color("41634e") if solid else WHEAT
	box(r.position.x,r.position.y,r.size.x,r.size.y,bg,12)
	centered(label,r.get_center().x,r.get_center().y+6.,17,CREAM if solid else PINE,true)
	hits.append([r,id])

func trail_line(path:Array):
	for i in range(1,path.size()):
		var a:=pos(Vector2(path[i-1].x,path[i-1].z))
		var b:=pos(Vector2(path[i].x,path[i].z))
		if not bounds.has_point(a) or not bounds.has_point(b): continue
		draw_line(a,b,Color("d78924"),4.,true)
		draw_line(a,b,Color("ffeb87"),2.,true)

func world_markers():
	trail_line(world.info.get("trail",[]))
	var clear:=bounds.grow(-6.)
	for a in places:
		if a.get("sealed",false):
			for cell in a.track:
				var q:=pos(Vector2(cell[0]+.5,cell[1]+.5))
				if clear.has_point(q): draw_rect(Rect2(q-Vector2(3,3),Vector2(6,6)),Color("854130"))
	if magnification>1.13:
		for stack in world.live.piles.values():
			if stack.remaining<=0 or stack.p==null: continue
			var p:=pos(Vector2(stack.p.x,stack.p.z))
			if not clear.has_point(p): continue
			var zone:String=land.region(stack.p.x,stack.p.z)
			if shut.has(zone) and zone!="saltwind": continue
			draw_circle(p,4.7,Color("7d441b"))
			draw_circle(p,2.5,WHEAT)
		for machine in world.live.known.get("machines",[]):
			var q:=pos(Vector2(machine.x+.5,machine.z+.5))
			if clear.has_point(q) and machine.roofId=="g": draw_rect(Rect2(q-Vector2(3,3),Vector2(7,7)),DEEP)
	if magnification>=1.69:
		for signpost in paths:
			var p:=pos(Vector2(signpost.x,signpost.z))
			if not bounds.grow(-47.).has_point(p): continue
			var label:String=signpost.text
			var w:=BODY.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,13).x+15.
			if p.x-w*.5<bounds.position.x or p.x+w*.5>bounds.end.x: continue
			box(p.x-w*.5,p.y+7.,w,19.,Color("ffffedd3"),8)
			centered(label,p.x,p.y+21,13,DEEP)
	var occupied:=[]
	var selected:=area()
	for a in ([selected]+places if selected else places):
		if a==selected and not occupied.is_empty(): continue
		var p:=PARK if not a.has("landmark") else Vector2(a.landmark.x+.5,a.landmark.z+.5)
		var xy:=pos(p)
		if not clear.has_point(xy): continue
		var gate:bool=a.get("sealed",false)
		var high:bool=a.id==active or hovering==a.id
		var label:String=a.name
		var h:=16 if high else 14
		var w:=FACE.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,h).x+19.
		var at:=clampf(xy.x-w*.5,bounds.position.x+3.,bounds.end.x-w-3.)
		var r:=Rect2(at,xy.y-34.,w,24.)
		if r.position.y<bounds.position.y: r.position.y=xy.y+14.
		var s:=0
		while s<4 and occupied.any(func(other):return other.intersects(r)):
			r.position.y=xy.y+14.+25.*s
			s+=1
		var ink:=PINE if not gate else Color("71513c")
		draw_circle(xy,7. if high else 5.,LIGHT)
		draw_circle(xy,5. if high else 3.5,WHEAT if high else ink)
		if s==4 or r.end.y>bounds.end.y: continue
		occupied.append(r.grow(1.))
		draw_line(xy,r.get_center(),ink,1.4,true)
		box(r.position.x,r.position.y,w,24.,ink if high else Color("fff9e6e6"),12)
		centered(label,r.get_center().x,r.get_center().y+5.,h,LIGHT if high else ink,true)
		hits.append([r,a.id])
	var pin=world.info.get("pin",world.info.get("goal",{}))
	if pin:
		var q:=pos(Vector2(pin.x,pin.z))
		if clear.has_point(q):
			draw_circle(q,9.,LIGHT)
			draw_circle(q,7.,CLAY)
			draw_circle(q,3.,WHEAT)
	for index in stops.size():
		var stop:Dictionary=stops[index]
		var p:=pos(Vector2(stop.x,stop.z))
		if not clear.grow(-10.).has_point(p): continue
		var rect:=Rect2(p-Vector2(10.,10.),Vector2(20.,20.))
		hits.push_front([rect,"stop:"+str(index)])
		draw_circle(p,9.7,PINE)
		draw_circle(p,8.4,CREAM)
		draw_circle(p,7.,WHEAT)
		var s:=PackedVector2Array([p+Vector2(-3.6,1.6),p+Vector2(.0,-2.2),p+Vector2(3.6,1.6)])
		draw_polyline(s,PINE,2.1,true)
		draw_line(p+Vector2(.0,-1.9),p+Vector2(.0,4.),PINE,1.6,true)
	for index in finds.size():
		var marker:Dictionary=finds[index]
		if marker.type=="soil" and magnification<1.13: continue
		var p:=pos(Vector2(marker.x,marker.z))
		if not clear.grow(-7.).has_point(p): continue
		var rect:=Rect2(p-Vector2(8.,8.),Vector2(16.,16.))
		hits.push_front([rect,"find:"+str(index)])
		draw_circle(p,7.1,PINE)
		draw_circle(p,5.8,CREAM)
		if marker.type=="box":
			draw_rect(Rect2(p-Vector2(4.,2.6),Vector2(8.,5.7)),CLAY)
			draw_line(p-Vector2(3.7,.8),p+Vector2(3.7,-.8),SAND,1.25)
			draw_circle(p,1.01,WHEAT)
		else:
			draw_circle(p,3.54,COAST)
			draw_arc(p,2.35,.32,3.71,12,CREAM,1.5,true)
	var bot:=pos(player())
	if clear.has_point(bot): arrow(self,bot,world.pose.facing,10.)
	var target:=pos(cursor)
	if bounds.grow(-9.).has_point(target):
		for j in 4:
			draw_arc(target,12.+sin(glow*3.),j*PI*.5+.17,(j+1)*PI*.5-.17,14,PINE,3.,true)
			draw_arc(target,14.+sin(glow*3.),j*PI*.5+.17,(j+1)*PI*.5-.17,14,CREAM,1.7,true)
	var x:=bounds.position.x+12.
	var y:=bounds.position.y+12.
	var n:=Vector2(bounds.end.x-28.,y+14.)
	draw_circle(n,16.,PINE)
	centered("N",n.x,n.y+6.,17,LIGHT,true)
	chip("plus","+",Rect2(x,y,34,33))
	chip("minus","−",Rect2(x,y+37.,34,33))
	chip("locate","Find me",Rect2(x,bounds.end.y-48.,89.,36.))

func _draw():
	if not world or not visible: return
	upload()
	gamepad=world.keys.show_pad()
	hits=[]
	draw_rect(Rect2(Vector2.ZERO,size),Color("131e19bb"))
	var big:=Rect2(size*.045,size*.91)
	box(big.position.x-4.,big.position.y-4.,big.size.x+8.,big.size.y+8.,Color("b69558"),25,true)
	box(big.position.x,big.position.y,big.size.x,big.size.y,CREAM,22)
	side=Rect2(big.end.x-clampf(size.x*.26,300.,421.)-23.,big.position.y+17.,clampf(size.x*.26,300.,421.),big.size.y-34.)
	bounds=Rect2(big.position+Vector2(17.,17.),Vector2(side.position.x-big.position.x-37.,side.size.y))
	var span:=Vector2(bounds.size.x/bounds.size.y,1.)*174./magnification
	center=center.clamp(Vector2.ONE*(land.lo+20.),Vector2.ONE*(land.hi-20.))
	visible_range=Rect2(center-span*.5,span)
	var portion:=visible_range.intersection(Rect2(land.lo,land.lo,land.span,land.span))
	var uv:=Rect2(portion.position-Vector2.ONE*land.lo,portion.size)
	draw_rect(bounds.grow(2.),PINE)
	draw_rect(bounds,BAY)
	draw_texture_rect_region(copy,Rect2(pos(portion.position),portion.size/span*bounds.size),uv)
	for j in 5:
		var x:=bounds.position.x+float(j+1)*bounds.size.x/6.
		draw_line(Vector2(x,bounds.position.y),Vector2(x,bounds.end.y),Color("6c775027"),1.)
	world_markers()
	var a:=area()
	var left:=side.position.x
	var top:=side.position.y
	var end:=side.end.y
	var w:=side.size.x
	var low:=side.size.y<534.
	chip("close","×",Rect2(side.end.x-34,top,34,34))
	text_at("The island",left,top+28,30,PINE,true)
	text_at("North is up. Follow the gold trail.",left,top+50,16,DIM)
	draw_line(Vector2(left,top+66.),Vector2(left+w,top+66.),Color("d2c39e"),1.)
	var heading:String=a.get("name","Open water")
	var fs:=25
	while FACE.get_string_size(heading,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x>w-10.: fs-=1
	text_at(heading,left,top+102.,fs,PINE,true)
	var y:=top+132.
	if a:
		var green:float=a.green/float(maxi(1,a.target))
		text_at(str(int(a.restored))+" patches green   ·   Goal "+str(int(a.target)),left,y,17,DIM)
		y+=12.
		box(left,y,w,9.,Color("e5dbc2"),5)
		if green>.0: box(left,y,maxf(8.,green*w),9.,LIME,5)
		y+=39.
		if a.get("sealed",false):
			text_at("The way is closed",left,y,17,CLAY,true)
			y+=23.
		for line in Paper.wrap_text(world.caption(a.get("note","")),BODY,16,w-4.):
			if y>end-212.: break
			text_at(line,left,y,16,INK)
			y+=21.
	else: text_at("Only the gulls know the way here.",left,y,16,DIM)
	if not low and y<end-239.:
		text_at("Arrows to move   ·   + and − to zoom" if not gamepad else "Left stick moves   ·   D-pad zooms",left,end-232.,15,DIM)
	var pad:=["LB","RB","A","X","Y"] if gamepad else ["[","]","Enter","Tab",world.glyph("guide")]
	chip("prev",pad[0]+"   Previous",Rect2(left,end-199.,w*.49,36.))
	chip("next","Next   "+pad[1],Rect2(left+w*.51,end-199.,w*.49,36.))
	var selected_find:=find_near(cursor)
	var stop:=station(cursor)
	var action:String="Ride to the roof" if stop and stop.id==world.spires.ID else "Travel here" if stop else "Find "+str(selected_find.name).to_lower() if selected_find else "Set a pin here"
	chip("walk",pad[2]+"    "+action,Rect2(left,end-151.,w,44.),true)
	if a: chip("details",pad[3]+"    District & helpers",Rect2(left,end-100.,w,44.))
	chip("goal",pad[4]+"    Guide me to my goal",Rect2(left,end-49.,w,44.))
