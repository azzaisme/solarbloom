extends RefCounted
## A through car. The gates at the front and back retract into the same
## pair of cheeks, with the street in front and the roof garden behind.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const TEAL="1a514e"
const GREEN="2f8c81"
const CREAM="ffebbf"
const COPPER="a45d35"
const CABLE="3a3c37"
var game
var k
var f
var mount:Node3D
var cab:Node3D
var axle:Node3D
var leaves:=[]
var counter:Node3D
var lights:StandardMaterial3D
var status:StandardMaterial3D
var floor_lamps:=[]
var height:=.0
var levels:=5
var u:=.0
var gate:=1.
var announced:=false
var finished:=false

func setup(parent:Node3D,root,h:float,n:int,mat:ShaderMaterial):
	game=root
	k=root.k
	f=root.factory
	height=h
	levels=n
	lights=k.bright("ffc66b",.0)
	status=k.bright("8eede6",.0)
	mount=k.group(parent,"Lift well",Z*2.47)
	var frame:Node3D=k.group(mount,"Pulley house")
	for s:float in [-1.,1.]:
		var anchor:=X*.621*s
		var high:=height+1.548
		f.rounded_box(frame,anchor+Y*high*.5-Z*.261,Vector3(.115,high,.159),TEAL)
		k.rod(frame,anchor-Z*.153,anchor-Z*.153+Y*high,.023,f.brass)
		f.rounded_box(frame,anchor+Y*.181-Z*.258,Vector3(.202,.451,.319),CREAM)
		f.rounded_box(frame,anchor+Y*.401-Z*.258,Vector3(.19,.071,.305),COPPER)
		for j in levels+1:
			var p:=anchor+Y*(height*j/levels+.065)-Z*.154
			k.box(frame,p,Vector3(.154,.064,.284),COPPER)
			var lamp:MeshInstance3D=k.ball(mount,p+Z*.157,Vector3(.091,.091,.063),lights,false)
			floor_lamps.append(lamp)
		for z:float in [.066,.157]:
			var root_p:=anchor+X*(.039*s)-Z*z
			k.rod(frame,root_p,root_p+Y*(high-.166),.011,CABLE)
	f.rounded_box(frame,Vector3(0,height+1.309,-.232),Vector3(1.426,.146,.479),CREAM)
	f.rounded_box(frame,Vector3(0,height+1.567,-.226),Vector3(1.45,.12,.51),TEAL)
	f.rounded_box(frame,Vector3(0,height+1.629,-.226),Vector3(1.518,.046,.544),f.brass,.018)
	for s:float in [-1.,1.]:
		k.rod(frame,Vector3(.163*s,height+1.326,-.07),Vector3(.596*s,height+.976,-.238),.032,COPPER)
		k.rod(frame,Vector3(.163*s,height+1.326,-.07),Vector3(.596*s,height+1.304,-.238),.032,COPPER)
	axle=k.group(mount,"Winding drum",Y*(height+1.451)-Z*.087)
	k.rod(axle,-X*.72,X*.72,.049,TEAL)
	for s:float in [-1.,1.]:
		var anchor:=X*.677*s
		k.rod(axle,anchor-X*.058,anchor+X*.058,.184,COPPER)
		for i in 6:
			k.rod(axle,anchor+X*s*.061,anchor+X*s*.061+Y.rotated(X,TAU*i/6)*.176,.019,f.brass)
		k.ball(axle,anchor+X*s*.061,Vector3(.071,.136,.136),CREAM)
	counter=k.group(mount,"Counterweight")
	f.rounded_box(counter,Vector3(-.722,.516,-.063),Vector3(.114,.698,.211),TEAL,.029)
	for i in 3:
		f.rounded_box(counter,Vector3(-.722,.432+i*.096,-.063),Vector3(.128,.046,.223),f.brass,.016)
	# The window rails leave a clear sightline at the height of Bloombot’s visor.
	cab=k.group(mount,"Glass car")
	f.rounded_box(cab,Y*(-.063),Vector3(1.126,.126,.934),CREAM,.047)
	f.rounded_box(cab,Y*(-.113),Vector3(1.16,.052,.966),COPPER)
	f.rounded_box(cab,Y*1.102,Vector3(1.179,.11,.99),TEAL,.049)
	f.rounded_box(cab,Y*1.166,Vector3(1.216,.045,1.014),f.brass,.021)
	f.rounded_box(cab,Y*1.046,Vector3(1.097,.041,.943),CREAM,.018)
	var glass:StandardMaterial3D=k.paint("489a972a").duplicate()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.roughness=.24
	for s:float in [-1.,1.]:
		for side:float in [-1.,1.]:
			var a:=X*.497*s+Z*.398*side
			k.rod(cab,a,a+Y*1.083,.042,CREAM)
			k.rod(cab,a+Y*.047,a+Y*.231,.054,TEAL)
			k.rod(cab,a+Y*.264,a+Y*.339,.049,f.brass)
		var x:=X*.491*s
		k.box(cab,x+Y*.669,Vector3(.012,.69,.743),glass,false)
		f.rounded_box(cab,x+Y*.151,Vector3(.077,.302,.858),GREEN)
		f.rounded_box(cab,x+Y*.31,Vector3(.113,.048,.936),f.brass)
		var door:Node3D=k.group(mount,"Sliding gate")
		for away:float in [-1.,1.]:
			var p:=Z*.417*away
			f.rounded_box(door,p+Y*.16,Vector3(.491,.261,.043),TEAL,.019)
			f.rounded_box(door,p+Y*.306,Vector3(.493,.045,.059),f.brass,.017)
			f.rounded_box(door,p+Y*.152+Z*.029*away,Vector3(.413,.197,.024),GREEN,.011)
			var left:=p-X*.226*s
			k.rod(door,left+Y*.037,left+Y*1.034,.021,f.brass)
			k.rod(door,left+Y*.767,left+Y*1.034+s*.211*X,.017,f.brass)
			k.box(door,p+Y*.675,Vector3(.421,.659,.007),glass,false)
		leaves.append([door,s])
		f.forge(door,mat,67.)
	f.forge(frame,mat,118.)
	f.forge(cab,mat,94.)
	f.forge(counter,mat,59.)
	f.forge(axle,mat,59.)
	var lit_panel:MeshInstance3D=k.box(cab,Y*1.014,Vector3(.92,.026,.691),lights,false)
	lit_panel.visibility_range_end=27.
	for v:float in [-1.,1.]:
		var bud:MeshInstance3D=k.ball(cab,Y*1.09+Z*.508+X*v*.044,Vector3(.064,.141,.038),status,false)
		bud.rotation.z=-v*.813
		bud.visibility_range_end=51.
	reset(false)

func reset(roof:bool):
	u=1. if roof else .0
	gate=1.
	announced=false
	finished=false
	place()

func place():
	cab.position.y=u*height
	for q in leaves: q[0].position=Vector3((.244+gate*.409)*q[1],cab.position.y,0.)
	counter.position.y=(1.-u)*height
	axle.rotation.x=u*height/.181

func service(power:float,idle:bool,t:float,offset:float,occupied:bool):
	lights.emission_energy_multiplier=power*1.816
	status.emission_energy_multiplier=power*2.2
	for j in floor_lamps.size():
		var on:=power>.29 and absf(float(j% (levels+1))-u*levels)<.529
		floor_lamps[j].material_override=status if on else lights
		floor_lamps[j].scale=Vector3.ONE*(.097 if on else .056)
	if occupied: return
	if idle:
		u=.0
		gate=0.
	else:
		var a:=.5-.5*cos(t*.466+offset)
		u=smoothstep(.148,.852,a)*power
		gate=(1.-smoothstep(.036,.186,a)+smoothstep(.814,.963,a))*power
	place()

func at(p:Dictionary,y:float)->Vector3: return Vector3(p.x,y,p.z)
func rider(trip:Dictionary,begin:bool)->Vector3:
	var route:Dictionary=trip.lift
	var stops:Array=route.ramp
	var distance:float=stops.back().distance
	var t:float=trip.seconds*trip.u
	var depart:float=route.board
	var dock:float=depart+route.ride
	var deck:float=mount.global_position.y
	var returning:bool=trip.back
	var progress:=smoothstep(depart,dock,t)
	u=1.-progress if returning else progress
	gate=1.-smoothstep(depart-.218,depart+.083,t)+smoothstep(dock-.126,dock+.119,t)
	place()
	if begin:
		announced=false
		finished=false
	if t>=depart and not announced:
		announced=true
		game.sounds.emit("copper",-13.,.79)
		game.sounds.emit("event",-16.,.64)
	if t>=dock-.312 and not finished:
		finished=true
		game.sounds.emit("seed",-11.,1.39)
		game.sounds.clocks.append([game.t+.176,"seed",-16.,1.82])
	var y:=deck+height*u
	var p:=at(stops.back(),y)
	var facing:float=-PI*.5 if returning else PI*.5
	var walking:=false
	if t<depart:
		var d:=minf(distance,t*2.94)
		for i in range(1,stops.size()):
			var end:Dictionary=stops[i]
			if end.distance<d: continue
			var a:Dictionary=stops[i-1]
			var w:float=clampf((d-a.distance)/maxf(.001,end.distance-a.distance),.0,1.)
			p=at(a,y).lerp(at(end,y),w)
			if not returning and i<stops.size()-1: p.y=game.land.foot(p.x,p.z)
			facing=atan2(end.x-a.x,end.z-a.z)
			walking=d<distance-.01
			break
	elif t>=dock:
		var w:=smoothstep(dock+.084,trip.seconds,t)
		var end:=at(route.exit,y)
		if returning: end.y=game.land.foot(end.x,end.z)
		facing=atan2(end.x-p.x,end.z-p.z)
		p=p.lerp(end,w)
		walking=w>.0
	var bot=game.hero
	bot.body.rotation.y=lerp_angle(bot.body.rotation.y,facing,.366)
	bot.play("walk" if walking else "idle",1.38 if walking else 1.)
	bot.idle_since=game.t
	bot.active=false
	return p
