extends RefCounted
## One performer in a memory. The skeleton, location and playing clip
## belong to the game. Return all three, including when a scene is skipped.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const TRAVEL=["walkUp","walkToward","hoverOut","glideHop","climbPost"]
const ARMS=["holdUp","hug","offerHand","holdOut","takeHands","pushAway","heave","lidOff","spin"]
const SOUNDS={"puff":"effort","warble":"worried","determined":"happy"}
var node:Node3D
var anim:AnimationPlayer
var rig:Skeleton3D
var bot:bool
var id:String
var brain
var town:Dictionary
var saved:Dictionary
var stance:Vector3
var yaw:float
var asleep:bool
var clock:=.0
var phase:=.0
var acting:=false
var sitting:=false
var seat_clip:="sit"
var origin_yaw:=.0
var speech:=.0
var motion:Dictionary={}
var at:=0
var play_time:=.0
var start:=Vector3.ZERO
var facing:=.0
var direction:=.0
var destination:=Vector3.ZERO
var held:=""
var carry:=.0
var look:=.0
var voice:=""
var repeats:=0
var chirp_time:=.0
var bended:={}
var base:Dictionary={}
var age:=.0

func init(scene,label:String,where:Vector3,dreaming:=false):
	brain=scene
	id=label
	asleep=dreaming
	bot=id=="bloombot"
	if bot:
		node=brain.game.hero.body
		anim=brain.game.hero.anim
	else:
		town=brain.game.towns.actors[id]
		node=town.model
		anim=town.anim
		town.held=true
	rig=node.find_child("*Skeleton*",true,false)
	saved={"pose":node.global_transform,"visible":node.visible,"anim":anim.assigned_animation,
		"time":anim.current_animation_position,"playing":anim.is_playing(),"speed":anim.speed_scale}
	if rig:
		for i in rig.get_bone_count(): base[i]=rig.get_bone_pose(i)
	stance=where
	phase=float(id.hash()%500)*.0145
	yaw=node.rotation.y
	node.global_position=where
	node.rotation=UP*yaw
	node.show()
	anim.stop(true)
	anim.speed_scale=1.
	clip("sleep" if asleep else "idle",.0)
	anim.advance(phase)

func end():
	undo()
	if not bot: town.held=false
	node.global_transform=saved.pose
	node.visible=saved.visible
	anim.stop(true)
	anim.speed_scale=saved.speed
	if saved.anim!="" and anim.has_animation(saved.anim):
		anim.play(saved.anim,.0)
		anim.seek(saved.time,true)
		if not saved.playing: anim.pause()
	for i in base: rig.set_bone_pose(i,base[i])
	brain=null
	town={}

func clip(which:String,over:=.144):
	if not anim.has_animation(which): which="idle"
	if anim.current_animation!=which: anim.play(which,over)

func face(point:Vector3,snap:=false):
	var q:=point-node.global_position
	if q.x*q.x+q.z*q.z<.0001: return
	yaw=atan2(q.x,q.z)
	if snap: node.rotation.y=yaw

func wave_hello():
	if anim.has_animation("wave"): clip("wave")

func say(words:String):
	speech=clampf(words.length()/28.,.94,5.81)

func act(cmd:Dictionary):
	motion=cmd
	acting=true
	at=-1
	play_time=.0
	voice=SOUNDS.get(cmd.get("chirp",""),cmd.get("chirp",""))
	repeats=int(cmd.times)
	chirp_time=clock
	if bot and cmd.has("eyes"):
		brain.game.hero.face.uv1_offset.x={"happy":.0,"sleepy":3./7.,"worried":1./7.}.get(cmd.eyes,.0)
	next()

func step()->Dictionary:
	if not acting or at<0: return {}
	return motion.gestures[at]

func moving()->bool:
	return step().get("name","") in TRAVEL

func next():
	at+=1
	if at>=motion.gestures.size():
		acting=false
		clip("sleep" if asleep else seat_clip if sitting else "idle")
		return
	var m:=step()
	var name:String=m.name
	start=stance
	facing=node.rotation.y
	var target:Vector3=brain.place(m.get("at",brain.partner(id)))
	destination=target
	if name=="hop" and bot and brain.id=="great-bloom":
		destination=Vector3(8.,.389,8.853)
	elif m.has("stand") and name!="sit": destination=brain.place(m.stand)
	elif name in ["walkUp","hug","pat","takeHands","climbPost"]:
		var v:Vector3=(start-target)*Vector3(1,0,1)
		if v.length()<.01: v=Z
		destination=target+v.normalized()*(.983 if name=="walkUp" else .405 if name=="climbPost" else .694)
	elif name=="walkToward":
		destination=start.move_toward(target,2.17)
	elif name=="glideHop":
		destination=start.move_toward(target,1.96)
	elif name=="stepBack": destination=start-Z.rotated(UP,yaw)*.238
	elif name=="sit":
		seat_clip="meditate" if bot else "sit"
		if m.has("seat") or m.get("at",{}) is Dictionary and m.get("at",{}).get("spot","")=="benchAtlasSeat":
			seat_clip="sit"
			destination=target+UP*(float(m.get("seat",.27))-.157)
		else: destination=start
	elif name=="turn" and not m.has("at"): direction=TAU
	origin_yaw=yaw
	if m.has("at") or name in ["walkToward","pat","hug","takeHands"]:
		face(target)
	direction=TAU if name=="turn" and not m.has("at") else angle_difference(facing,yaw)
	if name=="look": yaw=lerp_angle(origin_yaw,yaw,.415)
	if name=="sit" and brain.id in ["friends-atlas","meet-atlas"]:
		yaw=PI*.5+(.119 if bot else -.238)
		destination.x+=.094
		destination.y+=.011 if bot else -.067
	if name=="sit" and bot and m.get("at") is String and m.at=="tide":
		# The boardwalk is a raised deck to the west. There is a
		# sheltered strip of sand just east of Tide, facing the sea.
		var side:=1.
		destination=brain.contact(target+X*side*.887+Z*.364)+UP*.014
		yaw=-side*.477
		brain.players.tide.yaw=side*.391
		brain.lens.sit_by_sea(side)
	if m.has("item") and m.item!="":
		if held!=m.item:
			held=m.item
			brain.hand_over(held,id)
		carry=1.
	if name=="sit": clip("sit-down")
	elif name=="wave" and not bot: wave_hello()
	elif name in ["float","glideHop","hoverOut"]: clip("hover")
	elif name=="climbPost":clip("idle")
	elif name in ["walkUp","walkToward","stepBack"]: clip("walk")
	elif name=="hop" and bot and not brain.reduced: clip("cheer")
	else: clip(seat_clip if sitting else "sleep" if asleep else "idle")

func joint_position(label:String)->Vector3:
	var n:=rig.find_bone(label) if rig else -1
	if n<0: return node.global_position+UP*.4
	return rig.global_transform*rig.get_bone_global_pose(n).origin

func undo():
	if bot and brain.stage_fx and brain.stage_fx.post:brain.stage_fx.post.grip.reset()
	for i in bended: rig.set_bone_pose_rotation(i,bended[i])
	bended.clear()

func bend(joint:String,turn:Basis):
	if not rig: return
	var i:=rig.find_bone(joint)
	if i<0: return
	if not bended.has(i): bended[i]=rig.get_bone_pose_rotation(i)
	var p:=rig.get_bone_parent(i)
	var parent:=rig.get_bone_global_pose(p).basis.orthonormalized() if p>=0 else Basis.IDENTITY
	var q:=parent.inverse()*turn*parent*Basis(rig.get_bone_pose_rotation(i))
	rig.set_bone_pose_rotation(i,q.orthonormalized().get_rotation_quaternion().normalized())

func arms(lift:float,out:float,curl:float,both:=true):
	for side in [1.,-1.] if both else [1.]:
		var arm:="Left" if side>0. else "Right"
		bend(arm+"Arm",Basis(Z,side*out)*Basis(X,-lift))
		bend(arm+"ForeArm",Basis(X,-curl)*Basis(UP,-side*.218*lift))

func play(dt:float):
	clock+=dt
	age+=dt
	undo()
	if repeats>0 and voice!="" and clock>=chirp_time:
		brain.game.sounds.speak(voice,brain.game.t+clock,-12.,true)
		chirp_time=clock+.394
		repeats-=1
	speech=maxf(.0,speech-dt)
	play_time+=dt
	var m:=step()
	while acting and play_time>m.time:
		play_time-=m.time
		if m.name=="look": yaw=origin_yaw
		if m.name=="hop" and bot and brain.id=="great-bloom": stance=destination
		if m.name in ["walkUp","walkToward","stepBack","sit"]:
			stance=destination
			if m.name=="sit": sitting=true
			else: stance.y=brain.floor_at(stance)
		next()
		m=step()
	var name:String=m.get("name","")
	var u:=clampf(play_time/maxf(.01,m.get("time",1.)),.0,1.)
	var weight:=smoothstep(.0,.236,u)*(1.-smoothstep(.746,1.,u))
	var transition:=smoothstep(.0,1.,u)
	var arc:=sin(PI*u)
	var swing:=sin(TAU*u)
	var v:=stance
	var tip:=.0
	var twist:=.0
	var roll:=.0
	var bow:=.0
	var lean:=.0
	var glance:=.0
	var size:=.42 if brain.reduced else 1.
	var chatter:=minf(.17,speech)*size
	var partner:Vector3=brain.place(brain.partner(id))
	var head:=joint_position("Head")
	var direction_to_friend:=partner+UP*(.564 if not bot else .68)-head
	if direction_to_friend.length_squared()>.01:
		glance=-clampf(direction_to_friend.normalized().y*.622,-.244,.311)
	var d:=1.-exp(-dt*7.5)
	anim.advance(dt*(1. if name!="walkUp" else lerpf(1.1,1.89,arc)))
	if not asleep:
		tip=sin(4.58*clock+phase)*.027*size+(.22*sin(9.*clock+phase)+.061*sin(clock*18.))*chatter
		roll=cos(2.414*clock+phase)*.031*size
		twist=.032*size*sin(3.11*clock+phase)
		look=lerpf(look,glance,d)
		tip+=look
	if held!="":
		carry=lerpf(carry,1.,d)
		if name not in ARMS: arms(.984*carry,.12,.559*carry)
	match name:
		"wave":
			if bot:
				bend("LeftArm",Basis(Z,1.46*weight))
				bend("LeftForeArm",Basis(Z,(.932+.317*sin(TAU*2.*u))*weight)*Basis(X,.23*weight))
			roll-=.12*arc
		"nod": tip+=.36*sin(u*TAU*1.41)*weight
		"shake": twist+=.51*sin(TAU*u*1.73)*weight
		"tilt": roll+=.226*weight
		"look","lookSelf":
			tip+=(.394 if name=="lookSelf" else -.163)*weight
			if name=="lookSelf": arms(.5*weight,.248*weight,.66*weight)
			twist+=direction*.24*weight
		"point","tap","pat":
			arms((1.421 if name=="point" else .98+.2*sin(u*TAU*2.))*weight,.086,.26*weight,false)
			bow+=.173*weight
		"hop":
			if brain.id=="great-bloom" and bot: v=stance.lerp(destination,transition)
			v.y+=.279*size*maxf(.0,4.*u*(1.-u))
			arms(.14,1.053*arc,.19)
		"shrug": arms(.26*arc,.734*weight,1.08*weight);roll+=.177*arc
		"leanIn","peek","bow","droop":
			bow+=(.473 if name=="bow" else .268)*weight
			tip+=(.208 if name=="droop" else -.125)*weight
			lean+=.174*weight if name=="peek" else .0
		"freeze","still":
			tip=look
			roll=.0
			twist=.0
		"sit":
			v=start.lerp(destination,transition)
			if m.has("stand") and brain.id!="friends-atlas":
				var toward:Vector3=brain.place(m.stand)
				v=start.lerp(toward,smoothstep(.0,.341,u)).lerp(destination,smoothstep(.336,.944,u))
				v.y+=.071*sin(PI*smoothstep(.271,.934,u))
			if u>.411: clip(seat_clip,.524)
		"stepBack","walkUp","walkToward":
			v=start.lerp(destination,transition)
			v.y=brain.floor_at(v)+.018*absf(sin(u*TAU*2.))
		"turn":
			node.rotation.y=facing+direction*transition
			arms(.18*arc,.372*arc,.25*arc)
		"offerHand","takeHands","hug","holdOut","holdUp","pushAway","heave","lidOff","spin":
			var offer:float=weight if held=="" else .77+.23*weight
			var lift:=.832+.456*weight
			if name=="holdUp": lift+=(.246 if held=="starLens" else .646)*weight
			if name=="heave": lift+=.434*swing
			if name=="holdOut" and held=="ks-spire":lift-=.331
			var curl:=.72 if name=="hug" else .35+(1.-weight)*.23
			arms(lift*offer,.115*offer,curl*offer,name!="offerHand")
			if name in ["hug","takeHands"] and m.has("at"):
				v=start.lerp(destination,weight)
			if name in ["heave","pushAway","hug"]: bow+=.211*weight
			if name=="lidOff" and held!="heartSeed": bend("LeftArm",Basis(X,-.888*weight))
			if name=="spin": bend("RightForeArm",Basis(UP,.619*swing))
			if held!="": brain.prop_motion(id,name,u)
		"crouch":
			v.y-=.085*arc
			bow+=.263*weight
			for leg in ["Left","Right"]:
				bend(leg+"UpLeg",Basis(X,-.875*weight))
				bend(leg+"Leg",Basis(X,1.44*weight))
				bend(leg+"Foot",Basis(X,-.565*weight))
		"float","hoverOut","glideHop","climbPost":
			var out:=smoothstep(.0,.42,u)*(1.-smoothstep(.636,1.,u))
			var height:=.0
			match name:
				"float": height=.675*out+.049*sin(TAU*2.*u)*arc;lean=.086*sin(TAU*2.*u)*arc
				"hoverOut": v=start.lerp(destination,out);height=1.027*out+.044*sin(TAU*3.*u)*arc
				"glideHop": v=start.lerp(destination,out);height=arc*.924;arms(.17,1.341*arc,.13)
				"climbPost":
					if brain.stage_fx.post and brain.stage_fx.post.grip.hero:
						v=brain.stage_fx.post.reach(brain,self,u)
						var see:=smoothstep(.432,.626,u)*(1.-smoothstep(.68,.849,u))
						twist-=1.124*see
						tip-=.227*weight
						roll-=.137*see
			v.y+=height
	var soft:=size if brain.reduced else 1.
	node.global_position=v
	if name!="turn": node.rotation.y=lerp_angle(node.rotation.y,yaw,d)
	# Tilt the head and upper casing around the rigid coupling only.
	if not asleep:
		bend("Head",Basis(UP,twist*soft)*Basis(X,tip*soft)*Basis(Z,roll*soft))
		if bow!=.0 or lean!=.0: bend("Spine02",Basis(X,bow*soft)*Basis(Z,lean*soft))
