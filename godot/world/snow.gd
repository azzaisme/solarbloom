extends Node3D
## One physical depth field for walking, rolling, the visible blanket and
## the soil below. Nothing rebuilds as the weather changes the base height.
const Land=preload("res://world/land.gd")
const Garden=preload("res://garden/terrain.gd")
const SIZE:=24
const HALF:=SIZE/2
const DENSITY:=54
const PIXELS:=SIZE*DENSITY
const NONE=Vector2i(-999,-999)
const UP=Vector3.UP
var game
var land:Land
var start:=NONE
var level:=.0
var time:=.0
var film:Image
var map:ImageTexture
var strikes:=[]
var pack:=preload("res://world/snow_play.gd").new()
var refresh:=true
var changed:=false
var surfaces:=[]
var drifts:ShaderMaterial
var grids:=[]
var next:=.0
var blocked:={}
var low:=false
var covered:=0
var fall:=false
var previous_day:=0
var active:=false

func setup(root):
	game=root
	land=game.land
	add_child(pack)
	pack.setup(game,self)
	drifts=game.k.shader("world/drift")
	surfaces=[game.terrain.paint,land.pigment,drifts]
	hide()

func scatter(sub:int,slots:int)->MultiMesh:
	var plane:=PlaneMesh.new()
	plane.size=Vector2.ONE
	plane.subdivide_width=sub-1
	plane.subdivide_depth=sub-1
	var group:=MultiMesh.new()
	group.transform_format=MultiMesh.TRANSFORM_3D
	group.use_custom_data=true
	group.mesh=plane
	group.instance_count=slots
	var node:=MultiMeshInstance3D.new()
	node.multimesh=group
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.material_override=drifts
	node.custom_aabb=AABB(Vector3(-147,-7,-147),Vector3(296,128,296))
	add_child(node)
	return group

func initialize():
	if not film:
		film=Image.create_empty(PIXELS,PIXELS,false,Image.FORMAT_RG8)
		map=ImageTexture.create_from_image(film)
		for mat in surfaces: mat.set_shader_parameter("hollows",map)
	if grids.is_empty() or low!=game.compact:
		low=game.compact
		for child in get_children():
			if child is MultiMeshInstance3D: child.queue_free()
		grids=[scatter(10 if low else 20,144),scatter(4 if low else 8,SIZE*SIZE)]
		drifts.set_shader_parameter("reach",8. if low else 11.9)
		refresh=true

func clear():
	hide()
	active=false
	level=.0
	start=NONE
	strikes.clear()
	blocked.clear()
	next=.0
	previous_day=0
	pack.clear()
	for mat in surfaces: mat.set_shader_parameter("sheet",Vector3.ZERO)

func state()->Dictionary:
	if level<.001: return {}
	# Save the tracks as strokes, never as a texture or a reference to
	# the current viewport. A player can walk back to them after loading.
	return {"marks":strikes.slice(-220),"figures":pack.state(),"day":previous_day}

func restore(data:Dictionary):
	clear()
	if not data.is_empty():
		strikes=data.get("marks",[])
		previous_day=data.get("day",0)
		pack.restore(data.get("figures",[]))

func surroundings():
	var updated:={}
	for collection in ["machines","rooms"]:
		for obj in game.live.known.get(collection,[]):
			if obj.get("roofId","g")!="g": continue
			var k:=Vector2i(obj.x,obj.z)
			var extent:=int(obj.get("size",1))
			var span:Array=obj.get("span",[extent,extent])
			for x in int(span[0]):
				for z in int(span[1]): updated[k+Vector2i(x,z)]=true
	if updated!=blocked:
		blocked=updated
		refresh=true

func available(x:int,z:int)->bool:
	var cell:=land.at(x,z)
	var id:=int(cell[1])
	if id>=Land.FRESH or id==7: return false
	var key:=Vector2i(x,z)
	if blocked.has(key): return false
	if x>=0 and x<16 and z>=0 and z<16:
		if (x==7 or x==8) and (z==7 or z==8): return false
		if Garden.pond_dist(Vector2(x+.5,z+.5))<.084: return false
	return true

func check_corner(x:int,z:int)->bool:
	var low_h:=INF
	var high_h:=-INF
	for a in 2:
		for b in 2:
			if not available(x+a-1,z+b-1): return false
			var h:=land.level(x+(a-.5)*.004,z+(b-.5)*.004)
			low_h=minf(low_h,h)
			high_h=maxf(high_h,h)
	return high_h-low_h<.06

func blanket():
	var close:=0
	var far:=0
	var edge:=PackedByteArray()
	edge.resize((SIZE+1)*(SIZE+1))
	for b in SIZE+1:
		for a in SIZE+1:
			edge[b*(SIZE+1)+a]=int(check_corner(start.x+a,start.y+b))
	for b in SIZE:
		for a in SIZE:
			var x:=a+start.x
			var z:=b+start.y
			if not available(x,z): continue
			var dist:=maxi(absi(a*2-SIZE+1),absi(b*2-SIZE+1))
			var lod:=int(dist>11)
			if low and dist>15: continue
			var q:=land.midpoint(x,z)
			var dx:=land.level(x+.999,z+.5)-land.level(x+.001,z+.5)
			var dz:=land.level(x+.5,z+.999)-land.level(x+.5,z+.001)
			var base:=Basis(Vector3(1.,dx,0.),UP,Vector3(0.,dz,1.))
			var st:MultiMesh=grids[lod]
			var index:=close if lod==0 else far
			var i:=b*(SIZE+1)+a
			st.set_instance_transform(index,Transform3D(base,q))
			st.set_instance_custom_data(index,Color(edge[i],edge[i+1],edge[i+SIZE+2],edge[i+SIZE+1]))
			if lod==0: close+=1
			else: far+=1
	grids[0].visible_instance_count=close
	grids[1].visible_instance_count=far
	covered=close+far
	refresh=false

func draw_dent(hit:Array):
	var x:float=(hit[0]-start.x)*DENSITY-.5
	var z:float=(hit[1]-start.y)*DENSITY-.5
	var u:float=hit[2]*DENSITY
	var v:float=hit[3]*DENSITY
	var radius:=maxf(u,v)*1.49
	if x< -radius or z< -radius or x>=PIXELS+radius or z>=PIXELS+radius: return
	var ca:=cos(hit[4])
	var sa:=sin(hit[4])
	var force:float=hit[5]
	var life:=weight(hit)
	var style:int=hit[8] if hit.size()>=9 else 0
	for j in range(maxi(0,floori(z-radius)),mini(PIXELS,ceili(z+radius)+1)):
		for i in range(maxi(0,floori(x-radius)),mini(PIXELS,ceili(x+radius)+1)):
			var a:float=((i-x)*ca-(j-z)*sa)/u
			var b:float=((i-x)*sa+(j-z)*ca)/v
			var d:=sqrt(a*a+b*b) if force>.8 else pow(pow(absf(a),2.698)+pow(absf(b),2.698),.371)
			if style==4:
				# The long hind feet land ahead of the two smaller forefeet.
				var rear:=Vector2((absf(a)-.51)*2.96,(b-.31)*1.91)
				var fore:=Vector2((absf(a)-.292)*4.28,(b+.534+.122*signf(a))*3.75)
				d=minf(rear.length(),fore.length())
			elif style==1:
				# A heart-shaped pad with two pairs of little toes.
				var inside:=absf(a)
				d=2.05*Vector2(a*.736,b+.328).length()
				d=minf(d,3.43*Vector2(inside-.293,b-.586).length())
				d=minf(d,3.94*Vector2(inside-.758,b-.23).length())
			elif style==2:
				d=Vector2((absf(a)-.472)*2.45,b+.134*absf(a)).length()
			elif style==3:
				# The central toe and splayed side toes of a wading bird.
				d=minf(Vector2(a*6.,b).length(),Vector2((absf(a)-b*.879)*5.,b*1.3).length() if b>.0 else 2.)
			if d>1.45: continue
			# Narrow ridges across the sole remain as raised treads.
			var sole:float=1. if force>.8 or style!=0 else .804+.196*smoothstep(-.29,.61,cos(b*12.36))
			var sink:=life*force*sole*(1.-smoothstep(.54,1.,d))
			var bank:=life*force*(1.-smoothstep(.0,.387,absf(d-1.027)))*(.34 if style!=0 else 1.)
			var old:=film.get_pixel(i,j)
			old.r=maxf(old.r,sink)
			old.g=maxf(old.g,bank*.779)*(1.-old.r)
			film.set_pixel(i,j,old)
	changed=true

func weight(hit:Array)->float:
	# Flurries fill a hollow faster than the wind on a dry winter day.
	var age:float=maxf(.0,time-hit[6])
	return 1.-smoothstep(.0,1.,maxf(maxf(.0,level-hit[7])*8.,age/(157. if fall else 743.)))

func rebuild():
	film.fill(Color.BLACK)
	var sheet:=Vector3(start.x,start.y,1./SIZE)
	for mat in surfaces: mat.set_shader_parameter("sheet",sheet)
	strikes=strikes.filter(func(hit): return weight(hit)>.008)
	for hit in strikes: draw_dent(hit)
	changed=true
	next=time+5.

func stamp(point:Vector3,width:float,length:float,turn:float,power:float,style:=0):
	if not active: return
	var hit:=[point.x,point.z,width,length,turn,power,time,level]
	if style!=0: hit.append(style)
	strikes.append(hit)
	if strikes.size()>380: strikes.pop_front()
	draw_dent(hit)

# Share the depth field between visitors, the animal trails and the player's
# boots. Measure distance along the route so stride spacing is independent
# of the frame rate. Lifts, jumps and offscreen teleports leave no tracks.
func trail(row:Dictionary,p:Vector3,id:String):
	if not active or level<.087: return
	var here:=Vector3(p.x,.0,p.z)
	var prev:Vector3=row.get("paw",here)
	var travel:=here-prev
	var dist:=travel.length()
	if not row.has("paw") or dist>1.383:
		row.paw=here
		return
	var hoof:=id in ["fawn","deer"]
	var wings:=id in ["owl","heron","songbird","magpie","kingfisher","pigeon"]
	var stride:=.322 if hoof else .196 if id in ["squirrel","frog","hedgehog","rabbit"] else .235
	if dist<stride: return
	var turn:=atan2(travel.x,travel.z)
	var dir:=travel.normalized()
	var mode:=2 if hoof else 3 if wings else 1
	var reach:=.069 if stride<.2 else .092
	while dist>=stride:
		prev+=dir*stride
		dist-=stride
		var step:float=-row.get("step_side",1.)
		row.step_side=step
		row.paw=prev
		var point:=prev+Vector3.RIGHT.rotated(UP,turn)*step*reach*.714
		var depth:=at(point)
		if depth<.014: continue
		stamp(point,reach,reach*1.168,turn+step*.117,.555 if hoof else .437,mode)
		if step>.0 and depth>.082:
			point.y=game.surface(point.x,point.z)+depth
			pack.burst(point,3,.108,-dir*.089)

func landing(p:Vector3,dir:Vector3,id:String):
	if not active or level<.057: return
	var depth:=at(p)
	if depth<.013: return
	var turn:=atan2(dir.x,dir.z)
	var big:=id=="rabbit"
	var size:=.102 if big else .064
	stamp(p,size,size*1.18,turn,.217 if big else .161,4 if big or id=="squirrel" else 3 if id=="songbird" else 1)
	if depth>.08 and big and not game.option("motion",false):
		p.y=game.surface(p.x,p.z)+depth
		pack.burst(p,4,.092,-dir*.09)

func hole(p:Vector3)->float:
	if not film or not active: return 0.
	var x:=floori((p.x-start.x)*DENSITY)
	var z:=floori((p.z-start.y)*DENSITY)
	if x<0 or z<0 or x>=PIXELS or z>=PIXELS: return .0
	return film.get_pixel(x,z).r

func at(p:Vector3)->float:
	if not active or not available(floori(p.x),floori(p.z)): return .0
	var h:=.574+.19*sin(p.x*2.36+p.z*.83+sin(p.z*2.21))+.119*cos(4.33*p.z-1.97*p.x)+.061*sin(11.4*p.x+8.61*p.z)+.046*cos(16.2*p.z-5.9*p.x)
	return level*smoothstep(.573-level*.92,.98-level,h+.035)*(.123+.103*h)*(1.-hole(p))

func pulse(p:Vector3,strong:bool):
	if not active or level<.026: return
	pack.sweep(p,strong)

func update(dt:float,t:float,cold:float):
	level=cold
	fall=game.info.weather.kind=="snow"
	var day:=int(game.info.day)
	if level<.006 or day-previous_day>4 and previous_day>0:
		if active or previous_day>0: clear()
		if cold<.006: return
		level=cold
	previous_day=day
	visible=not game.house.inside
	active=visible and game.layer=="g" and not game.wading
	if not visible:
		pack.unroll()
		return
	initialize()
	var eye:Vector3=game.hero.position
	var anchor:=Vector2i(roundi(eye.x/3.)*3-HALF,roundi(eye.z/3.)*3-HALF)
	var moved:=anchor!=start
	if moved:
		start=anchor
		refresh=true
	if refresh: blanket()
	if moved or (time>=next and not strikes.is_empty()): rebuild()
	pack.update(dt,t)
	if changed:
		map.update(film)
		changed=false
