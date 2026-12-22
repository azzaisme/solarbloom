extends Node3D
## A wrapped pattern passes from its sender to the little green pack.
## The entry in Build is permanent even if the player skips the handoff.
const UP:=Vector3.UP
const X:=Vector3.RIGHT
const Z:=Vector3.BACK
const RIBBON:={"Tally":"bb483b","Tock":"ad5934","Moss":"507b39","the fountain":"167c89"}
var game
var waiting:=[]
var slip:Node3D
var sent:=Vector3.ZERO
var at:=-INF
var next:=.0
var sender:=""
var unpacked:=false

func setup(g):
	game=g

func reset():
	if slip: slip.queue_free()
	slip=null
	waiting.clear()
	sender=""
	next=.0
	at=-INF

func receive(pieces:Array):
	if not pieces: return
	waiting.append_array(pieces)
	next=maxf(next,game.t+.765)

func wrap_plan(colour:String):
	var k=game.k
	slip=k.group(self,"A little something")
	var gold:=Color("ffbd4a")
	var cream:=Color("ffe0ac")
	var edge:=Color("b47240")
	# Two tightly curled ends. The thin fold in the sheet peeks out between them.
	for side in [-1.,1.]:
		var y:Vector3=UP*(.056*side)
		k.rod(slip,y-X*.143,y+X*.143,.042,cream,false)
		for tip in [-1.,1.]:
			var start:Vector3=y+X*(.143*tip)
			k.rod(slip,start,start+X*(.002*tip),.037,edge,false)
			k.rod(slip,start,start+X*(.004*tip),.029,cream,false)
			k.rod(slip,start,start+X*(.005*tip),.018,edge,false)
		k.rod(slip,y-X*.018,y+X*.018,.043,colour,false)
		for sign_x in [-1.,1.]:
			var end:Vector3=y+X*(.123*sign_x)
			k.rod(slip,end-X*.003,end+X*.003,.0426,gold,false)
	k.box(slip,Vector3.ZERO,Vector3(.282,.126,.009),cream,false)
	k.box(slip,Z*.018,Vector3(.036,.151,.008),colour,false)
	k.ball(slip,Z*.046,Vector3(.086,.087,.031),colour,false)
	k.ball(slip,Z*.061,Vector3(.067,.064,.012),gold,false)
	for side in [-1.,1.]:
		k.ball(slip,Vector3(.009*side,.002,.069),Vector3(.012,.029,.008),colour,false).rotation.z=-.81*side
		var point:=UP*.084
		for j in 14:
			var f:float=(j+1)*TAU/14.
			var knot:=Vector3((1.-cos(f))*.038*side,.089+sin(f)*.024+.012*(1.-cos(f)),.027*sin(f)+.009)
			k.rod(slip,point,knot,.006,colour,false)
			point=knot
	k.instance_fittings(slip)

func deliver():
	var item:Dictionary=waiting.front()
	sender=item.from
	var who:Dictionary=game.towns.actors.get(sender.to_lower(),{})
	var near:bool=game.layer=="g" and who and who.model.position.distance_to(game.hero.position)<3.1
	var msg:String
	if waiting.size()>1: msg=str(waiting.size())+" gifts are waiting in {build} Build."
	elif near: msg=sender+" made you a "+item.name.to_lower()+".   {build}   Build"
	else: msg=item.name+" is waiting in {build} Build."
	waiting.clear()
	game.notice(msg,4.7)
	game.sounds.emit("seed",-14.,1.076)
	game.sounds.clocks.append([game.t+.195,"seed",-16.,1.432])
	next=game.t+6.
	if game.voyage.reduced or game.option("potter",false): return
	var bot=game.hero
	sent=bot.position+UP*.31+bot.facing()*.153
	if near:
		var centre:Vector3=who.model.position
		sent=centre+UP*.537+centre.direction_to(bot.position)*.23
		who.greet=game.t
		if not bot.active: bot.aim(centre)
	unpacked=false
	wrap_plan(RIBBON.get(sender,"4669a7"))
	at=game.t
	bot.smile_until=at+1.91
	if not bot.active: bot.act("interact",at,1.146)

func tick():
	if not slip:
		if waiting.is_empty() or game.t<next or game.field.memo!="" or game.field.speech or game.frozen() or game.flight.active or game.building or game.charging or game.tour.showing or game.info.has("sleeping") or game.repose.active or game.hidden: return
		deliver()
		if not slip:return
	var age:float=game.t-at
	if age>=1.842 or game.voyage.reduced:
		slip.queue_free()
		slip=null
		return
	var show_gift:=smoothstep(.0,.54,age)
	var f:=smoothstep(.642,1.225,age)
	var drift:=smoothstep(1.17,1.81,age)
	var pack:Vector3=game.hero.position-game.hero.facing()*.188+UP*.369
	# Pause between the two friends. When seen over Bloombot's shoulder
	# the midpoint is directly behind the sprout, so let the bow peek out.
	var side:Vector3=game.cam.basis.x
	var across:float=absf(side.dot(sent.direction_to(pack)))
	var mid:Vector3=sent.lerp(pack,.58)+UP*.471+side*(.387*(1.-across))
	var high:Vector3=game.hero.position+UP*1.134+side*.196
	slip.position=sent.lerp(mid,show_gift).lerp(high,f).lerp(pack,drift)+UP*(.106*sin(f*PI)+.021*sin(age*6.))
	slip.basis=game.cam.basis*Basis.from_euler(Vector3(-.15*sin(3.*age),.47*cos(age*3.7),.27*sin(age*4.1)))
	slip.scale=Vector3.ONE*(.052+smoothstep(.0,.252,age)*(1.-drift)*1.135)
	if age>1.31 and not unpacked:
		unpacked=true
		game.sounds.emit("copper",-18.,1.23)
		for i in 8:
			var dir:=Vector3(cos(i*2.311),.51+.17*(i%4),sin(i*2.311))
			game.vfx.spark(slip.position,game.t,.687,dir*.27,.064,i%3!=0)
