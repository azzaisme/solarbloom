extends Node3D
## A rest has three spaces. The simulation keeps Bloombot within reach of
## the bench, the seated pose belongs on the slats, and a visitor needs the
## place left free at the other end. Only the simulation grants charge.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
var game
var book:={}
var mounts:=preload("res://world/perches.gd").new()
var guests:=preload("res://world/visits.gd").new()
var active:=false
var start:=.0
var standing:={}
var last_seat:=Vector3.ZERO
var retreat:=.0
var last:=.0
var clock:=.0
var table:={}
var seat:=Vector3.ZERO
var facing:=.0
var kind:=""
var still_for:=.0
var keep:={}
var mate:={}
var walking_home:=false
var together:=false
var hinges:={}
var repairs:={}
var rail:={}
var answer:=""

func setup(root):
	game=root
	mounts.setup(game.hero)
	add_child(guests)
	guests.setup(game)
	for row in game.props.benches:
		var p:Vector3=row[1]
		var id:="bench:%d:%d"%[floori(p.x),floori(p.z)]
		# One old slat drops out of its socket. Keep the replacement
		# slightly lighter than the others and band the two cracks.
		var brace:Node3D=game.k.group(self,"A little repair",p)
		for d in [-1.,1.]:
			game.k.box(brace,Vector3(d*.309,.259,.038),Vector3(.044,.012,.259),"b9773b")
			game.k.box(brace,Vector3(d*.309,.241,.163),Vector3(.044,.045,.014),"c08b48")
			for e in [-1.,1.]:
				game.k.ball(brace,Vector3(d*.309,.265,.035+.102*e),Vector3(.017,.012,.017),"4f6963")
		rail[id]={"metal":brace,"model":row[0],"home":p}
		brace.hide()

func repair(next:Array,loading:bool):
	for key in rail:
		if not key in next:
			repairs.erase(key)
			rail[key].metal.hide()
		elif loading or not key in repairs: repairs[key]=game.t-(6. if loading else 0.)

func repair_pose():
	for id in rail:
		var piece:Dictionary=rail[id]
		var when:float=game.t-repairs.get(id,INF)
		var f:=smoothstep(.0,.676,when)
		var roll:float=(1.-f)*.064
		piece.model.position=piece.home-UP*(.035*(1.-f)-sin(PI*f)*.018)
		piece.model.rotation=Vector3(.0,(1.-f)*.117,roll)
		piece.metal.visible=f>.32
		if f>.32: piece.metal.position=piece.home+UP*.205*(1.-smoothstep(.32,.86,f))

func restore_friend():
	if mate.is_empty(): return
	var row:Dictionary=mate.who
	row.gait.restart()
	row.held=false
	row.model.global_transform=mate.pose
	row.model.visible=mate.visible
	if row.anim:
		row.anim.speed_scale=mate.speed
		row.anim.play(mate.anim if mate.anim!="" else "idle",.0)
		row.anim.seek(mate.at,true)
		row.anim.advance(.0)
	mate={}
	together=false
	walking_home=false

func release(unseat:=false):
	if active:
		game.cam.yaw=keep.yaw if not keep.framed else game.cam.yaw
		game.cam.arm=keep.arm
		game.cam.pitch=keep.pitch
		active=false
		game.hero.body.position=Vector3.ZERO
	if unseat and mate and mate.who.model.visible:
		walking_home=true
		mate.up=game.t
		mate.was=mate.who.model.position
		mate.angle=mate.who.model.rotation.y
		mate.stood=together or game.t-start>1.83
		together=false
		if mate.who.anim:
			var anim:AnimationPlayer=mate.who.anim
			anim.play("stand-up" if mate.stood else "idle",.11)
			anim.speed_scale=anim.current_animation_length/.844 if mate.stood else 1.
	else: restore_friend()
	undo()
	kind=""
	guests.bank={}

func undo():
	for key in hinges: mounts.rig.set_bone_pose_rotation(key,hinges[key])
	hinges.clear()

func register(data:Dictionary,loading:bool):
	if loading:
		release()
		guests.clear()
		book=data.get("wildlife",{})
		guests.book=book
		standing={}
		clock=data.time
		last=clock
	if not data.has("time"): return
	clock=data.time
	table=data.get("company",{})
	guests.plan(table.get("visitors",[]))
	var resting:Dictionary=game.info.get("sleeping",{})
	if active and (not resting or resting.kind!=kind):
		standing={"p":last_seat,"at":game.t,"turn":game.hero.body.rotation.y}
		release(true)
	if not active and book and resting and resting.kind!="fire": sit(resting)

func sit(resting:Dictionary):
	restore_friend()
	active=true
	start=game.t
	kind=resting.kind
	standing={}
	retreat=.0
	still_for=.0
	var hero=game.hero
	var cam=game.cam
	keep={"p":hero.position,"look":hero.body.rotation.y,"arm":cam.arm,"pitch":cam.pitch,"yaw":cam.yaw,"framed":false}
	var rest:Dictionary=book.rest
	if kind=="bench":
		var b:Dictionary=resting.bench
		var centre:Vector3=game.land.midpoint(b.x,b.z)
		facing=float(b.facing)
		var side:=X.rotated(UP,facing)
		var out:=Z.rotated(UP,facing)
		var has_friend:bool=table.has("friend") and game.towns.actors.has(table.friend)
		var width:=.246 if has_friend else float(rest.seat.along) if table.get("reserve",false) else .0
		var top:float=rest.benchSeat
		seat=centre+out*.146-side*(width+.042)+UP*(top-.144)
		var guest:Vector3=centre+out*.105+side*.233+UP*top
		if has_friend:
			var who:Dictionary=game.towns.actors[table.friend]
			var person:Node3D=who.model
			var anim:AnimationPlayer=who.anim
			var wait_at:=guest+out*1.269+side*1.433
			wait_at.y=game.surface(wait_at.x,wait_at.z)
			mate={"who":who,"pose":person.global_transform,"visible":person.visible,
				"at":anim.current_animation_position if anim else .0,"anim":anim.current_animation if anim else "","speed":anim.speed_scale if anim else 1.,
				"from":person.position if person.position.distance_to(guest)<2.58 else wait_at,
				"seat":guest-side*.068+UP*(-.17)+out*.051,"look":facing,"id":table.friend}
			mate.to=mate.seat+out*.237
			mate.to.y=game.surface(mate.to.x,mate.to.z)
			mate.in_town=person.visible and mate.from==person.position
			who.gait.restart()
			who.held=true
			person.visible=mate.in_town
		elif table.get("reserve",false): guests.bank={"spare":guest}
	else:
		var from:Dictionary=table.get("seat",{})
		if from:
			seat=Vector3(from.x,game.surface(from.x,from.z)+rest.padTop,from.z)
			facing=atan2(hero.position.x-seat.x,hero.position.z-seat.z)
			guests.bank={"radius":float(table.get("pad",1.))*.5}
		else:
			seat=hero.position
			facing=hero.body.rotation.y
	answer=""
	if mate: answer=next_line(mate.id)

func next_line(person:String)->String:
	var lines:Dictionary={
		"tide":"If you sit here a while, you can pick out the sound of each wave.",
		"atlas":"I saved you the side with the good view.",
		"fern":"I think that robin’s been following us.",
		"pylon":"Do your feet swing too?",
		"tally":"I’ve put the closed sign up. We’ve got time.",
		"moss":"That patch over there was all dust when we got here.",
		"sluice":"I can hear the water all the way out here.",
		"gable":"The wind’s quieter down here.",
		"tock":"I’ll let you know when it’s late.",
		"vega":"I like this spot. We should come back after dark."}
	return lines.get(person,"")

func move_friend(pos:Vector3,turn:float,walking:bool,glance:=.0):
	var who:Dictionary=mate.who
	var actor:Node3D=who.model
	var dt:float=maxf(.0,game.t-mate.get("updated",game.t))
	mate.updated=game.t
	who.gait.reset()
	if who.anim: who.anim.advance(dt)
	actor.position=pos
	actor.rotation=UP*turn
	var field=game.climate.snow
	if walking and field.active: actor.position.y+=field.at(pos)*.422
	who.gait.walk(actor,dt,walking,field)
	who.gait.turn("Head",UP,glance)
	who.gait.turn("Head",X,.13*glance)

func companion(age:float):
	if not mate: return
	var who:Dictionary=mate.who
	var actor:Node3D=who.model
	var lo:=.0 if mate.in_town else .397
	if age<lo: return
	if not actor.visible:
		actor.show()
		if who.anim:
			who.anim.play("idle",.0)
			who.anim.speed_scale=1.
	var u:=clampf((age-lo)/(1.749-lo),.0,1.)
	var move:Vector3=mate.to-mate.from
	var turn:=atan2(move.x,move.z)
	var pt:Vector3=mate.from.lerp(mate.to,u*.71+smoothstep(0.,1.,u)*.29)
	pt.y=game.surface(pt.x,pt.z)
	turn=lerp_angle(turn,facing-.106,smoothstep(.741,1.,u))
	if age>1.676 and not mate.has("down"):
		mate.down=true
		if who.anim:
			who.anim.play("sit-down",.143)
			who.anim.speed_scale=who.anim.current_animation_length/1.149
	var dip:=smoothstep(2.134,2.679,age)
	pt=pt.lerp(mate.seat,dip)+UP*.026*sin(dip*PI)
	if age>2.784 and not together:
		together=true
		if who.anim:
			who.anim.speed_scale=1.
			who.anim.play("sit",.172)
	if answer!="" and age>3.137:
		game.field.reply({"keeperId":mate.id,"lines":[answer]})
		answer=""
	var glance:=smoothstep(2.83,3.451,age)*(1.-smoothstep(5.216,6.388,age))
	var attention:=.062*sin(age*1.744)-.367*glance if age>2.83 else .0
	move_friend(pt,turn,age<1.952,attention)

func leave_seat():
	var age:float=game.t-mate.up
	var shift:=smoothstep(.237,.646,age) if mate.stood else .0
	var start_pt:Vector3=mate.was.lerp(mate.to,shift)
	var elapsed:=age-(.747 if mate.stood else .0)
	var leave:=clampf(elapsed/.964,.0,1.)
	var to:Vector3=mate.from-start_pt
	var angle:=lerp_angle(mate.angle,atan2(to.x,to.z),smoothstep(-.126,.261,elapsed))
	var p:Vector3=start_pt.lerp(mate.from,leave)
	if elapsed>=0.:
		if not mate.has("walk"):
			mate.walk=true
			if mate.who.anim:
				mate.who.anim.speed_scale=1.
				mate.who.anim.play("idle",.135)
		p.y=game.surface(p.x,p.z)
	move_friend(p,angle,elapsed>0.)
	if leave>=1.: restore_friend()

func position_bot():
	var hero=game.hero
	if walking_home: leave_seat()
	if active:
		var age:float=game.t-start
		var f:=smoothstep(.0,.757,age)
		var to:=seat+Z.rotated(UP,facing)*.246*(1.-smoothstep(.341,.773,age))
		hero.body.rotation.y=lerp_angle(keep.look,facing,smoothstep(.0,.471,age))
		hero.position=keep.p.lerp(to,f)+UP*.039*sin(f*PI)
		last_seat=hero.position
		companion(age)
	elif standing:
		var f:=smoothstep(.163,.58,game.t-standing.at)
		var p:Vector3=game.hero.position
		game.hero.position=standing.p.lerp(p,f)+UP*.034*sin(f*PI)
		if f>=1. or p.distance_to(standing.p)>2.4: standing={}

func lens(dt:float):
	if not active or game.option("motion",false): return
	var age:float=game.t-start
	var cam=game.cam
	if still_for>.0:
		still_for-=dt
		return
	if keep.framed:
		cam.yaw+=dt*deg_to_rad(book.rest.orbitDegPerSecond)
		return
	var f:=smoothstep(.043,2.38,age)
	var aim:=facing+.357+deg_to_rad(book.rest.orbitDegPerSecond)*maxf(.0,age-2.38)
	cam.yaw=lerp_angle(keep.yaw,aim,f)
	var on_ground:=false
	for row in guests.people.values():
		if row.model.visible and row.data.perch in ["perchNear","sniff"]:
			on_ground=true
			break
	retreat=move_toward(retreat,1. if on_ground else .0,dt*.726)
	cam.pitch=lerpf(keep.pitch,.193+.127*retreat,f)
	cam.arm=lerpf(keep.arm,(2.142 if mate else 1.832)+.811*retreat,f)

func subject()->Vector3:
	var point:Vector3=game.hero.position
	if not active: return point
	var f:=smoothstep(.713,1.957,game.t-start)
	var shift:=.222 if mate else .124 if table.get("reserve",false) else .0
	return point+Vector3(shift,.0-.084*retreat,.116*retreat).rotated(UP,facing)*f

func manual():
	if not active: return
	keep.framed=true
	still_for=5.73

func settle(dt:float):
	if active and kind=="bench":
		var age:float=game.t-start
		var share:=smoothstep(.816,1.296,age)
		if share>0.:
			var rule:Dictionary=book.rest.legSwing
			var occupied:=false
			for row in guests.people.values():
				if row.data.perch=="lap" and row.model.visible and row.landed:
					occupied=true
					break
			if game.option("motion",false): share=.0
			if occupied and not keep.has("lap"): keep.lap=game.t
			if not occupied: keep.erase("lap")
			share*=1.-smoothstep(.0,.573,game.t-keep.get("lap",game.t))
			var strength:float=share*lerpf(1.,rule.calmest,smoothstep(1.,rule.driftSeconds,age))
			var down:float=deg_to_rad(rule.degrees)*sin(age*TAU*rule.perSecond)*strength
			var skel:Skeleton3D=mounts.rig
			for side in [-1.,1.]:
				var idx:=skel.find_bone("LeftLeg" if side>0 else "RightLeg")
				if idx<0: continue
				hinges[idx]=skel.get_bone_pose_rotation(idx)
				var basis:=skel.get_bone_global_pose(skel.get_bone_parent(idx)).basis.orthonormalized()
				var delta:=basis.inverse()*Basis(X,side*down)*basis
				skel.set_bone_pose_rotation(idx,(delta*Basis(hinges[idx])).orthonormalized().get_rotation_quaternion())
	if not guests.people.is_empty():
		guests.tick(clock,minf(.16,maxf(.0,clock-last)))
	last=clock
