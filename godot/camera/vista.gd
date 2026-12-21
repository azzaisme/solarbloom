extends "res://ui/cards.gd"
## Look through a survey telescope, catch a glimpse beyond a new crossing,
## or see the beacons from the newly running fountain. The garden keeps
## ticking while the camera travels. Visitors wait their turn to speak.
const Y=Vector3.UP
const FLAT=Vector3(1.,.0,1.)
const OBSERVED={"mast":4.9,"hall":1.96,"sealock":2.71,"clock":4.8,"elder":4.38,"greenhouse":2.92,
	"crystal":3.021,"observatory":4.123,"spire":7.19,"cistern":2.37}
var game
var cam
var active:=false
var queued:={}
var saved:={}
var kind:=""
var region:=""
var marks:=[]
var seen:={}
var points:={}
var age:=.0
var span:=.0
var still:=false
var heading:=.0
var angle:=.0
var start:Vector3
var subject:Vector3
var gaze:Vector3
var eye_height:=.0
var distance:=.0
var space:Rect2

func setup(g):
	game=g
	cam=g.cam
	z_index=43
	hide()
	for area in game.land.data.regions:
		var peak:float=OBSERVED[area.landmark.kind]
		var p:Vector3=game.towns.landmarks[area.id].position+Y*peak
		points[area.id]={"p":p,"area":area,"name":area.landmark.name}

func reset():
	queued.clear()
	if active:finish(false)

func offer(id:String,gate:="",delay:=.0):
	if game.option("motion",false) or not game.option("vistas",true) or game.visiting:return
	if gate!="":
		if not game.link.call_sim({"op":"survey","mode":"gate","id":id}).get("show",false):return
		if gate=="g-glasshouse":delay+=9.136
	queued={"id":id,"at":game.t+delay,"from":game.hero.position}

func ready_for_view()->bool:
	if queued.is_empty():return false
	if game.option("motion",false) or not game.option("vistas",true) or game.hero.position.distance_to(queued.from)>1.38 or game.layer!="g":
		queued.clear()
		return false
	if game.frozen() or game.building or game.flight.active or game.charging or game.use_started>=.0 or game.tour.showing:return false
	if game.t<queued.at:return queued.id=="park"
	if game.t-queued.at>2.44:
		queued.clear()
		return false
	start_view(queued.id,game.hero.position,"spring" if queued.id=="park" else "gate")
	return true

func start_view(id:String,anchor:Vector3,source:String):
	if active or (id!="park" and not points.has(id)):return
	queued.clear()
	if game.tour.showing:game.tour.end(cam)
	game.keys.reset()
	game.release_all()
	kind=source
	region=id
	still=game.option("motion",false)
	saved={"transform":cam.transform,"focus":cam.focus,"fov":cam.fov,"macro":cam.macro_lens.visible,
		"hidden":game.hidden,"field":game.field.visible,"intent":game.intent.visible,"guide":game.guide.visible}
	start=cam.position
	gaze=cam.focus
	var before:=start-gaze
	heading=atan2(before.x,before.z)
	var over:=kind=="spring"
	subject=Vector3(8.,1.453,8.) if over else points[id].p
	var line:Vector3=(anchor-subject)*FLAT
	angle=heading if over else atan2(line.x,line.z)
	distance=9.23 if over else clampf(line.length()*.524+4.617,8.11,15.918)
	eye_height=(7.194 if over else 3.17+distance*.411)
	age=.0
	span=5.72 if source=="scope" else 4.85 if over else 3.39
	seen.clear()
	marks.clear()
	active=true
	game.hidden=true
	game.field.hide()
	game.guide.hide()
	game.intent.hide()
	cam.close_focus(false)
	RenderingServer.global_shader_parameter_set("clear_view",false)
	if source=="scope":game.sounds.emit("copper",-13.,1.398)
	show()
	aim()

func approach()->float:
	if still:return 1.
	var seconds:=minf(1.537,span*.302)
	return smoothstep(.0,seconds,age)*(1.-smoothstep(span-seconds*.872,span,age))

func aim():
	var share:=approach()
	var spring:=kind=="spring"
	var phase:=.5 if still else clampf((age/span-.12)/.76,.0,1.)
	var spin:=angle+lerpf(-.244,.241,phase)
	if spring:spin=heading+(.737 if still else (phase-.03)*TAU*.837)
	var target:=subject
	if spring:
		target-=Vector3.BACK.rotated(Y,spin)*3.183
		target.y+=1.09
	else:
		target.y-=minf(1.556,OBSERVED[points[region].area.landmark.kind]*.41)
	# Swing the boom around the subject. A straight line between opposite
	# viewpoints would pass directly above it and flip the horizon.
	var turn:=wrapf(angle-heading,-PI,PI)+(spin-angle)
	if spring:turn=spin-heading-(TAU if age>span*.65 else .0)
	var v:=Vector3.BACK.rotated(Y,heading+turn*share)
	var to:=gaze.lerp(target,share)
	var arm:=lerpf(maxf(.08,((start-gaze)*FLAT).length()),distance,share)
	var position3:=to+v*arm+Y*lerpf(start.y-gaze.y,eye_height,share)
	if not still:position3.y+=sin(share*PI)*4.238
	# Avoid hitting a tall tower halfway through a gate shot. Test the
	# intervening roof line as well as the height immediately below us.
	position3.y=maxf(position3.y,floor_height(position3)+.272)
	if share>.18:
		var lift:=.0
		for i in range(1,12):
			var u:=i/15.
			var sample:=position3.lerp(to,u)
			lift=maxf(lift,(floor_height(sample)+.338-sample.y)/(1.-u))
		position3.y+=minf(lift,5.81)*smoothstep(.18,.73,share)
	if position3.distance_squared_to(to)<.116:position3.z+=.51
	cam.place(position3,to,lerpf(saved.fov,56. if spring else 49.,share))
	marks.clear()
	if share>.919:locate()
	queue_redraw()

func floor_height(p:Vector3)->float:
	var ground:float=game.land.foot(p.x,p.z)
	var deck=game.towns.homes
	var block=deck.occupied.get(Vector2i(floori(p.x),floori(p.z)))
	if block!=null:ground+=deck.homes[block].high+.781
	return ground

func clear(p:Vector3)->bool:
	var eye:Vector3=cam.position
	if cam.is_position_behind(p):return false
	var count:=clampi(ceili(eye.distance_to(p)),4,94)
	for i in range(1,count):
		var q:=eye.lerp(p,float(i)/count)
		if q.y<floor_height(q)-.04:return false
	return true

func locate():
	space=Rect2(Vector2.ZERO,size).grow(-13.)
	var order:=points.keys()
	if points.has(region):
		order.erase(region)
		order.push_front(region)
	var taken:=[]
	for id in order:
		var p:Vector3=points[id].p
		if cam.is_position_behind(p):continue
		var q:Vector2=cam.unproject_position(p)
		if not space.has_point(q) or not clear(p):continue
		seen[id]=true
		var word:String=points[id].name
		var width:=BODY.get_string_size(word,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+31.
		var r:=Rect2(q-Vector2(width*.5,57.),Vector2(width,29.))
		if r.position.y<14. or r.end.y>size.y-86. or not space.encloses(r):continue
		var clash:=false
		for box0 in taken:
			if r.intersects(box0):clash=true
		if not clash:
			taken.append(r.grow(12.))
			marks.append([q,word,r,id])

func advance(dt:float):
	age+=dt
	if age>=span:
		finish()
		return
	aim()

func finish(remember:=true):
	if not active:return
	active=false
	hide()
	game.hidden=saved.hidden
	game.field.visible=saved.field
	game.guide.visible=saved.guide
	game.intent.visible=saved.intent
	cam.transform=saved.transform
	cam.focus=saved.focus
	cam.fov=saved.fov
	cam.close_focus(saved.macro)
	game.keys.reset()
	RenderingServer.global_shader_parameter_set("clear_view",true)
	if not remember:return
	if not seen.is_empty():
		game.link.call_sim({"op":"survey","value":",".join(seen.keys())})
	saved.clear()

func keep():
	var here:Vector3=cam.position
	var at:Vector3=cam.focus
	var lens:float=cam.fov
	finish()
	game.studio.open_camera()
	game.studio.view.frame_outlook(here,at,lens)

func event(e:InputEvent):
	var photo:=false
	if e is InputEventMouseButton:
		if not e.pressed:return
		photo=e.button_index==MOUSE_BUTTON_LEFT and e.position.x>size.x*.5
	elif e is InputEventKey:
		if not e.pressed or e.echo:return
		var code:String=game.keys.key_for(e.keycode)
		photo=code in ["use","photo"]
		if not photo and code not in ["pause","left","up","down","right","pulse"] and e.keycode!=KEY_ESCAPE:return
	elif e is InputEventJoypadButton:
		if not e.pressed:return
		photo=e.button_index==JOY_BUTTON_A
	else:return
	if photo and age>.466:keep()
	elif not photo:finish()

func _draw():
	if not active:return
	var middle:=size.x*.5
	for m in marks:
		var p:Vector2=m[0]
		var r:Rect2=m[2]
		var center:=r.get_center()
		var highlight:bool=m[3]==region
		var c:=WHEAT if highlight else LIGHT
		draw_line(center+Vector2.DOWN*10.,p,c,1.7,true)
		draw_circle(p,5.2,INK)
		draw_circle(p,3.2,c)
		box(r.position.x,r.position.y,r.size.x,r.size.y,c,14,true)
		centered(m[1],center.x,center.y+5.,15,INK,true)
	var y:=size.y-47.
	var cancel:String="B" if game.keys.use_pad else game.glyph("pause")
	box(middle-158.,y-5.,316.,39.,Color("243734ea"),18,true)
	centered(cancel+"   Return",middle-78.,y+20,15,LIGHT)
	centered(game.glyph("use")+"   Photo mode",middle+69.,y+20,15,WHEAT)
	draw_line(Vector2(middle-141.,y+30.),Vector2(middle-141.+282.*clampf(age/span,.0,1.),y+30.),WHEAT,2.,true)
