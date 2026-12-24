extends RefCounted
## Three lanes are too steep for a road, so people built steps there: solid
## stone treads between low side walls, laid along the street's own curve.
## Each flight runs from its foot to its head. The same lines shape the hill
## under them in the island's height plan.
const FLIGHTS:=[
	{"line":[Vector2(-23.3,-40.1),Vector2(-24.1,-41.),Vector2(-24.5,-42.),Vector2(-24.5,-43.),Vector2(-24.2,-44.),Vector2(-23.9,-45.)],"foot":7.2,"head":10.8},
	{"line":[Vector2(-75.7,-73.),Vector2(-75.7,-72.1),Vector2(-75.6,-71.2),Vector2(-75.8,-70.4),Vector2(-76.3,-69.5),Vector2(-76.6,-69.)],"foot":8.4,"head":12.},
	{"line":[Vector2(-49.,-73.8),Vector2(-48.,-73.6),Vector2(-47.25,-73.2),Vector2(-46.5,-72.8),Vector2(-46.,-72.4)],"foot":8.4,"head":10.8}]
const HALF:=1.3
const WALL:=.26
const RISE:=.18
const STONE:="cdb695"
const TREAD:="dcc7a6"

var cells:={}
var land

func start(ground):
	land=ground
	cells.clear()
	for flight in FLIGHTS:
		var curve:=Curve2D.new()
		curve.bake_interval=.05
		var line:Array=flight.line
		for i in line.size():
			var lean:Vector2=(line[mini(i+1,line.size()-1)]-line[maxi(i-1,0)])/6.
			curve.add_point(line[i],-lean if i>0 else Vector2.ZERO,lean if i<line.size()-1 else Vector2.ZERO)
		var row:={"curve":curve,"long":curve.get_baked_length(),"foot":flight.foot,"head":flight.head}
		var low:Vector2=line[0]
		var high:Vector2=line[0]
		for p in line:
			low=low.min(p)
			high=high.max(p)
		for z in range(floori(low.y-2.),ceili(high.y+2.)):
			for x in range(floori(low.x-2.),ceili(high.x+2.)):
				if reach(row,Vector2(x+.5,z+.5)).y<HALF+.7: cells[Vector2i(x,z)]=row
	# Tuck the hill under the treads.
	for key in cells:
		var level_top:float=land.at(key.x,key.y)[0]*.001
		var q:PackedFloat32Array=land.hills.get(key,PackedFloat32Array([level_top,level_top,level_top,level_top]))
		var before:=q.duplicate()
		for i in 4:
			var at:=Vector2(key+land.TURN[i])
			var r:=reach(cells[key],at)
			if r.y<HALF+WALL: q[i]=minf(q[i],height(cells[key],r.x)-(.05 if r.x>.01 and r.x<cells[key].long-.01 else .0))
		if q!=before: land.hills[key]=q

# Nothing grows on the treads.
func covers(key:Vector2i)->bool:
	return cells.has(key) and reach(cells[key],Vector2(key)+Vector2(.5,.5)).y<HALF+.35

# How far along a flight a place is, and how far from its middle.
func reach(row:Dictionary,at:Vector2)->Vector2:
	var s:float=row.curve.get_closest_offset(at)
	return Vector2(s,row.curve.sample_baked(s).distance_to(at))

func height(row:Dictionary,s:float)->float:
	return lerpf(row.foot,row.head,clampf(s/row.long,.0,1.))

# Bloombot's feet ride up the middle of the treads. INF is open ground.
func level(x:float,z:float)->float:
	var row=cells.get(Vector2i(floori(x),floori(z)))
	if row==null: return INF
	var r:=reach(row,Vector2(x,z))
	if r.y>HALF or r.x<=.02 or r.x>=row.long-.02: return INF
	return minf(height(row,r.x)+RISE*.5,row.head)

func build(k):
	var root:Node3D=k.group(land,"Steps")
	for row in cells.values():
		if row.has("stone"): continue
		# Soot and rust dust until the ground around the flight is restored.
		row.stone=k.finish(k.paint(STONE)).duplicate()
		row.tread=k.finish(k.paint(TREAD)).duplicate()
		row.green=0
		clean(row,0.)
		var n:=roundi((row.head-row.foot)/RISE)
		var rise:float=(row.head-row.foot)/n
		var going:float=row.long/n
		for i in n:
			var s:float=(i+.5)*going
			var at:Vector2=row.curve.sample_baked(s)
			var way:=heading(row,s)
			# A course of rough stone with a paler worn slab lying on it.
			var top:float=row.foot+(i+1)*rise
			var turn:=atan2(-way.y,way.x)
			var body:MeshInstance3D=k.box(root,Vector3(at.x,top-.3,at.y),Vector3(going+.12,.5,HALF*2.+.1),row.stone)
			body.rotation.y=turn
			var nose:=at-way*.03
			var slab:MeshInstance3D=k.box(root,Vector3(nose.x,top-.03,nose.y),Vector3(going+.1,.06,HALF*2.+.04),row.tread)
			slab.rotation.y=turn
		for side in [-1.,1.]:
			var m:=ceili(row.long/.62)
			for i in m:
				var a:=edge(row,i*row.long/m,side)
				var b:=edge(row,(i+1)*row.long/m,side)
				var v:=b-a
				var face:=Basis(v.normalized(),v.cross(Vector3.UP).cross(v).normalized(),v.cross(Vector3.UP).normalized())
				var wall:MeshInstance3D=k.box(root,(a+b)*.5-Vector3.UP*.2,Vector3(v.length()+.05,.92,WALL),row.stone)
				wall.basis=face.scaled_local(wall.scale)
				var cap:MeshInstance3D=k.box(root,(a+b)*.5+Vector3.UP*.31,Vector3(v.length()+.02,.08,WALL+.1),row.tread)
				cap.basis=face.scaled_local(cap.scale)
			for s in [.0,row.long]:
				var p:=edge(row,s,side)
				k.box(root,p+Vector3.UP*.05,Vector3(.4,1.3,.4),row.stone)
				k.box(root,p+Vector3.UP*.74,Vector3(.5,.1,.5),row.tread)
				k.ball(root,p+Vector3.UP*.85,Vector3.ONE*.17,row.tread)
	k.instance_fittings(root,true,true)

func clean(row:Dictionary,part:float):
	row.stone.set_shader_parameter("tint",Color("6b5644").lerp(Color(STONE),part))
	row.tread.set_shader_parameter("tint",Color("7d6752").lerp(Color(TREAD),part))

# A square beside the flight was restored, or faded again.
func freshen(key:Vector2i,was:float,now:float):
	var row=cells.get(key)
	if row==null or not row.has("stone") or (was>0.)==(now>0.): return
	row.green+=1 if now>0. else -1
	clean(row,clampf(row.green/5.,0.,1.))

func heading(row:Dictionary,s:float)->Vector2:
	return (row.curve.sample_baked(minf(s+.1,row.long))-row.curve.sample_baked(maxf(s-.1,.0))).normalized()

func edge(row:Dictionary,s:float,side:float)->Vector3:
	var way:=heading(row,s)
	var p:Vector2=row.curve.sample_baked(s)+Vector2(-way.y,way.x)*side*(HALF+WALL*.5)
	return Vector3(p.x,height(row,s)+.16,p.y)
