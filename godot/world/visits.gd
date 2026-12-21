extends Node3D
## Both the story director and the island's wildlife planner can invite a
## visitor. Only the planner can record a sighting in the player's field book.
const Studies=preload("res://camera/studies.gd")
const Perches=preload("res://world/perches.gd")
const UP=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
var game
var book:Dictionary
var mounts:Perches
var people:={}
var cameo:=false
var bank:={}
var anchor:=Vector3.ZERO
var time:=.0
var latest:=""

func setup(root,stage:=false):
	game=root
	cameo=stage
	mounts=game.repose.mounts
	book=game.repose.book

func clear():
	for row in people.values(): release(row)
	people.clear()
	latest=""

func release(row:Dictionary):
	row.model.queue_free()
	if row.has("nest"): row.nest.queue_free()

func make_nest()->Node3D:
	var k=game.k
	var holder:Node3D=k.group(self,"A thimble of twigs")
	for n in 3:
		var t:=float(n)*.494
		var prev:=Z.rotated(UP,t)*(.047+.006*n)+UP*(.01*n)
		for j in range(1,14):
			var a:=t+TAU*j/13.
			var p:=Z.rotated(UP,a)*(.048+.006*n+.005*cos(n*4.+j*9.43))+UP*(.01*n+.006*sin(2.9*j))
			k.rod(holder,prev,(p-prev)*1.36+prev,.0037,"a16a3b" if n%2 else "764832")
			prev=p
	var soft:MeshInstance3D=k.ball(holder,Vector3.ZERO,Vector3(.099,.014,.096),"978447")
	soft.position.y=.011
	for n in 5:
		var a:=float(n)*2.4
		var leaf:MeshInstance3D=k.ball(holder,Z.rotated(UP,a)*.059+UP*.011,Vector3(.024,.037,.011),"9aaa49")
		leaf.rotation=Vector3(.746,a,.377)
	k.instance_fittings(holder)
	holder.hide()
	return holder

func create(data:Dictionary,key:String):
	if not book or not book.visitors.has(data.id) or not book.points.has(data.perch): return
	var kind:String=data.id
	var traits:Dictionary=book.visitors[kind]
	var scale_to:float=traits.length/Studies.SIZE[kind][0]
	var path:=("visitors/" if kind in Studies.PATHS else "island/")+kind
	var obj:Node3D=game.k.model(self,path,Vector3.ZERO,scale_to)
	obj.hide()
	var anim:AnimationPlayer=obj.find_child("AnimationPlayer",true,false)
	if anim:
		anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		for id in ["sit","idle","follow","fly"]:
			if anim.has_animation(id): anim.get_animation(id).loop_mode=Animation.LOOP_LINEAR
	var row:={"model":obj,"anim":anim,"data":data,"traits":traits,"clip":"","phase":float(key.hash()%100)/14.,
		"instinct":obj.get_meta("instinct"),"on_body":book.points[data.perch].has("bone"),"landed":false,"start":Vector3.ZERO}
	if data.perch=="nest" and kind=="songbird":
		row.nest=make_nest()
	people[key]=row
	latest=key

func cue(v:Dictionary,now:float):
	var side:float=1. if people.size()%2==0 else -1.
	var angle:float=game.hero.body.global_rotation.y+(.979*side if v.get("from")!="behind" else 2.59)
	var arrive:float=now+(1.79 if v.has("beat") else 1.428)
	for i in int(v.get("count",1)):
		create({"id":v.kind,"perch":v.perch,"from":angle+.393*i,"start":now+.126*i,
			"arrive":arrive+.126*i,"leave":arrive+v.seconds,"slot":i},str(people.size())+"-"+v.kind+"-"+str(now))

func plan(rows:Array):
	var keep:={}
	for data in rows:
		var key:String=data.id+"-"+str(data.start)
		if not people.has(key): create(data,key)
		else: people[key].data=data
		keep[key]=true
	for key in people.keys():
		if keep.has(key): continue
		release(people[key])
		people.erase(key)

func floor_at(p:Vector3)->float:
	var y:float=game.surface(p.x,p.z)
	if game.climate.snow.active: y+=game.climate.snow.at(p)*.924
	return y

func destination(row:Dictionary,clock:float)->Vector3:
	var d:Dictionary=row.data
	var turn:float=game.hero.body.global_rotation.y
	var tag:String=d.perch
	var point:Dictionary=book.points[tag]
	var place:=mounts.seat(row,point)
	var phase:float=row.phase
	match tag:
		"passBy","airNear","airFar":
			place+=X.rotated(UP,turn)*.114*sin(clock*2.9+phase)+UP*.084*cos(clock*4.313+phase)
		"beside","perchNear","sniff":
			if tag=="beside" and bank.has("spare") and row.traits.length<=.389:
				row.on_seat=true
				return bank.spare
			var behind:float=bank.get("radius",.0)
			if tag=="beside":
				place+=X.rotated(UP,turn)*(-.334-behind)+Z.rotated(UP,turn)*.19
			else:
				var scale_to:float=book.timing.spacing
				var shift:=Vector3(scale_to*d.slot,.0,.143*sin(phase)+behind+.174)
				place+=shift.rotated(UP,turn)
			place.y=floor_at(place)
	if row.has("nest"): place.y+=.021
	return place

func act(row:Dictionary,id:String,dt:float,rate:=1.):
	var anim:AnimationPlayer=row.anim
	if not anim: return
	row.instinct.rewind()
	if not anim.has_animation(id): id="idle"
	if row.clip!=id:
		row.clip=id
		anim.play(id,.128)
		if id!="climb": anim.seek(fposmod(row.phase,anim.current_animation_length),true)
	anim.advance(dt*rate)

func advance(row:Dictionary,now:float,dt:float):
	var d:Dictionary=row.data
	var model:Node3D=row.model
	var flies:bool=row.traits.flies
	var remaining:float=d.arrive-now
	var out:float=now-d.get("leave",INF)
	var span:float=book.timing.leave
	if now<d.start or d.get("leave",INF)<=d.start or out>=span:
		model.hide()
		if row.has("nest"): row.nest.hide()
		return
	var phase:float=row.phase
	var age:float=now-d.start
	var heading:Vector3=Z.rotated(UP,d.from)
	var turn:float=game.hero.body.global_rotation.y
	var here:Vector3=model.position
	var at:=here
	var speed:=1.
	var goal:=destination(row,now) if out<.0 else here
	var body:bool=row.on_body or row.get("on_seat",false)
	var fly_clip:="fly" if row.anim and row.anim.has_animation("fly") else "follow"
	var clip:="sit"
	var look:=turn+sin(phase)*.68
	if not model.visible:
		var dist:float=2.33 if cameo else book.timing.from
		var start:Vector3=goal+heading*dist
		start.y=maxf(goal.y+.853,floor_at(start)+.81) if flies else floor_at(start)
		row.start=start
		here=start
		model.show()
	if out>=.0:
		# Standing during the approach sends the animal back from that
		# exact point. Don't reattach to the moving arm on the way out.
		if not row.has("left"): row.left=here
		var u:=clampf(out/span,0.,1.)
		at=row.left.lerp(row.start,smoothstep(.0,1.,u))
		if flies: at.y+=sin(u*PI)*.941
		else:
			at.y=lerpf(row.left.y,floor_at(at),smoothstep(.0,.19,u))+.158*sin(PI*minf(1.,u*5.3)) if body else floor_at(at)
		clip=fly_clip
		look=d.from
		model.scale=Vector3.ONE*float(row.traits.length/Studies.SIZE[d.id][0])*(1.-.999*smoothstep(.814,1.,u))
	elif remaining>.0:
		var u:=clampf(age/maxf(.01,d.arrive-d.start),.0,1.)
		var f:=1.-(1.-u)**1.472
		if flies:
			var bend:=heading.cross(UP)*(.552+.167*sin(phase))
			at=row.start.bezier_interpolate(row.start-heading*.419+UP*.651+bend,goal+bend+UP*.904,goal,f)
			if d.id in ["butterfly","swallowtail","bumblebee"]:
				at+=UP*.136*sin(age*6.17+phase)*(1.-f)
			clip=fly_clip if remaining>.176 else "climb"
			speed=1.13
		else:
			# A low bench needs a short bound. Keep paws down through the
			# approach instead of floating the last metre onto the seat.
			var ascent:float=book.timing.climbMax
			if row.get("on_seat",false): ascent*=.546
			var climb:bool=body and remaining<ascent
			at=row.start.lerp(goal,f)
			var y:=floor_at(at)
			if climb:
				var lift:=1.-clampf(remaining/ascent,.0,1.)
				# Hop from the ground, with a longer arc onto the shoulder.
				at.y=lerpf(y,goal.y,smoothstep(.073,.82,lift))+.286*sin(PI*lift)
			else: at.y=y
			clip="climb" if climb else "follow"
			speed=1.11
		if at.distance_squared_to(here)>.000001: look=atan2(at.x-here.x,at.z-here.z)
	else:
		at=goal
		if not row.landed:
			row.landed=true
			if flies: game.sounds.emit("leaf-02",-22.,1.07+.14*sin(phase))
		if d.perch in ["passBy","airNear","airFar"]:
			clip=fly_clip
			look=turn+PI+.46*sin(now*2.144)
		elif d.perch in ["perchNear","sniff","beside"]:
			clip="idle" if d.perch!="beside" else "sit"
			var toward:Vector3=game.hero.body.global_position-at
			look=atan2(toward.x,toward.z)+.125*sin(now*1.13+phase)
			if d.perch=="sniff": at+=toward.normalized()*.038*cos(phase+now*2.8)
		else:
			look+=.131*sin(now*1.51+phase)
			if d.perch=="lap": look+=.397
		speed=.81+.135*cos(phase)
	if row.has("nest"):
		row.nest.visible=out<.0 and remaining<.294
		row.nest.position=goal-UP*.023
	if not cameo and not flies and clip=="follow" and absf(at.y-floor_at(at))<.067:
		game.climate.snow.trail(row,at,d.id)
	model.position=at
	var steer:=wrapf(look-model.rotation.y,-PI,PI)
	model.rotation.y+=steer*(1.-exp(-dt*(11. if remaining>.0 else 3.87)))
	var wing:bool=flies and clip==fly_clip
	var tilt:=clampf((at.y-here.y)/maxf(.016,dt),-1.,1.)
	model.rotation.z=lerpf(model.rotation.z,-clampf(steer,-1.,1.)*.416 if wing else .0,1.-exp(-dt*8.1))
	model.rotation.x=lerpf(model.rotation.x,-.24*tilt if wing else .0,1.-exp(-dt*8.1))
	act(row,clip,dt,speed)
	row.instinct.sample(model,now+phase,clip,game.hero.body.global_position+UP*.897,steer,tilt)

func tick(now:float,dt:float):
	time=now
	for row in people.values(): advance(row,now,dt)
	if people.has(latest): anchor=people[latest].model.global_position
