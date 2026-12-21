extends Node3D
## The remains of the public utilities. Each has its own gearing or water
## path. Nothing moves until the simulation has supplied this specific unit.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const DARK="27373c"
const JADE="237368"
const SEA="355b72"
const BONE="f5e4c7"
const RED="b8492e"
const BRASS="e0aa48"
const COPPER="ba6836"
const WOOD="743f28"
const STONE="c2a388"
const COLOUR={"junction":"ffca46","fountain":"92f6e4","winch":"f6ae3b","valve":"85eee3",
	"clockwork":"ffbe48","feed":"53dcc8","channel":"85ebad","motor":"e4adff","liftgear":"8eedbb"}
var game
var k
var f
var pieces:={}

func setup(root):
	game=root
	k=game.k
	f=game.factory
	for w in game.land.data.works: install(w)

func install(w:Dictionary):
	var p:Vector3=game.land.midpoint(w.x,w.z)
	var base:=k.group(self,w.name,p) as Node3D
	var cage:Node3D=k.group(base,"Stationary")
	var lamp:StandardMaterial3D=k.bright(COLOUR[w.look],.0)
	var row:={"def":w,"base":base,"cage":cage,"lamp":lamp,"lenses":[],"drives":[],"coats":{},
		"running":false,"since":INF,"lights":[],"clock":.0,"drops":[],"base_water":.0,"age":-1.}
	pieces[w.region]=row
	game.towns.things["works:"+w.region]=base
	match w.look:
		"junction": junction(row)
		"fountain": basin(row)
		"winch": windlass(row)
		"valve": spring(row)
		"clockwork": clockwork(row)
		"feed": feed(row)
		"channel": channel(row)
		"motor": motor(row)
		"liftgear": hoist(row)
	# Batch only stationary fittings. Every turning shaft, winding drum
	# and indicator needle keeps its own pivot, including behind a dial.
	k.instance_fittings(cage,true,true)
	for item in row.drives: k.instance_fittings(item[0],true,true)
	for obj in base.find_children("*","GeometryInstance3D",true,false):
		obj.visibility_range_end=42.
		obj.visibility_range_end_margin=1.7
		obj.set_layer_mask_value(4,true)
	pose(row,.0,true)

func finish(row:Dictionary,c:String):
	if not row.coats.has(c):
		row.coats[c]=k.shader("world/patina",{"paint":Color(c),"brass":1. if c in [BRASS,COPPER] else .0})
	return row.coats[c]

func block(row:Dictionary,p:Vector3,span:Vector3,c,bevel:=.023)->MeshInstance3D:
	return f.rounded_box(row.cage,p,span,finish(row,c) if c is String else c,bevel)

func tube(parent,a:Vector3,b:Vector3,w:float,m):
	# The kit cylinder has a unit diameter. These profiles are in radii.
	return k.rod(parent,a,b,w*2.,m)

func lip(parent,p:Vector3,r:float,width:float,normal:Vector3,m)->MeshInstance3D:
	var section:=[]
	for j in 11:
		var t:=TAU*j/10.
		section.append_array([r+width*cos(t),width*sin(t)])
	var rim:MeshInstance3D=k.lathe(parent,p,section,m,36)
	rim.quaternion=Quaternion(Y,normal)
	return rim

func collar(row:Dictionary,y:float,r:float,height:float,metal):
	return f.disc(row.cage,y,r,height,finish(row,metal) if metal is String else metal)

func conduit(row:Dictionary,path:Array,thick:float,c:String):
	var metal=finish(row,c)
	var prev:Vector3=path[0]
	for i in range(1,path.size()):
		var point:Vector3=path[i]
		tube(row.cage,prev,point,thick,metal)
		if i<path.size()-1: k.ball(row.cage,point,Vector3.ONE*(thick*2.05),metal)
		prev=point

func bolts(row:Dictionary,p:Vector3,r:float,normal:Vector3,n:int):
	var axis:=X if absf(normal.x)<.8 else Y
	var mat=finish(row,BRASS)
	for j in n:
		var at:=p+axis.rotated(normal,TAU*j/n)*r
		tube(row.cage,at,at+normal*.014,.016,mat)

func ground(row:Dictionary,sx:float,sz:float):
	block(row,Y*.036,Vector3(sx,.103,sz),STONE,.041)
	block(row,Y*.106,Vector3(sx*.921,.074,sz*.907),DARK,.025)
	for side in [-1,1]:
		for front in [-1,1]:
			var a:=Vector3(side*(sx*.461-.056),.143,front*(sz*.454-.058))
			tube(row.cage,a,a+Y*.022,.025,finish(row,BRASS))

func drive(row:Dictionary,p:Vector3,axis:Vector3,speed:float,phase:=.0)->Node3D:
	var link:Node3D=k.group(row.base,"Driven",p)
	row.drives.append([link,axis,speed,phase])
	return link

# A spoked wheel with a rim turned on both sides. The teeth are tangent
# to the pitch circle, so mating wheels turn in opposite directions.
func gear(row:Dictionary,p:Vector3,r:float,count:int,rate:float,metal:String,angle:=.0,axis:=Z)->Node3D:
	var hub:=drive(row,p,axis,rate,angle)
	var material=finish(row,metal)
	var spoke:=.018 if r<.17 else .023
	lip(hub,O,r*.864,spoke,axis,material)
	tube(hub,-axis*.028,axis*.028,.047,material)
	tube(hub,axis*.026,axis*.052,.026,finish(row,DARK))
	var v:=X if axis==Z else Y
	for j in 5:
		var edge:=v.rotated(axis,TAU*j/5.)
		tube(hub,edge*.032,edge*r*.873,spoke*.692,material)
	for j in count:
		var d:=v.rotated(axis,TAU*j/count)
		var tooth:Node3D=f.rounded_box(hub,d*r*.97,Vector3(.048,.048,3.06*r/count) if axis==X else Vector3(.048,3.06*r/count,.048),material,.006)
		tooth.quaternion=Quaternion(axis,TAU*j/count)
	return hub

func gauge(row:Dictionary,p:Vector3,r:float):
	var shell=finish(row,BRASS)
	tube(row.cage,p-Z*.047,p,r,shell)
	tube(row.cage,p,p+Z*.013,r*.876,DARK)
	lip(row.cage,p+Z*.009,r*.916,.009,Z,shell)
	for j in 13:
		var a:=Y.rotated(Z,-1.999+j*.333)
		tube(row.cage,p+Z*.015+a*r*(.522 if j%3==0 else .602),p+Z*.015+a*r*.769,.0047,RED if j<3 else row.lamp)
	var needle:=k.group(row.base,"Needle",p+Z*.023) as Node3D
	row.lenses.append(needle)
	tube(needle,-Y*r*.204,Y*r*.655,.008,BONE)
	tube(needle,O,Z*.013,.019,shell)

func beacon(row:Dictionary,p:Vector3):
	var m=finish(row,BRASS)
	tube(row.cage,p,p+.045*Y,.073,finish(row,DARK))
	lip(row.cage,p+.044*Y,.064,.008,Y,m)
	k.ball(row.cage,p+.106*Y,Vector3(.118,.173,.118),row.lamp)
	for j in 4:
		var d:Vector3=Z.rotated(Y,PI*.5*j)*.063
		tube(row.cage,p+d+.05*Y,p+d+.167*Y,.006,m)
	tube(row.cage,p+.158*Y,p+.176*Y,.063,m)
	k.ball(row.cage,p+.184*Y,Vector3(.073,.043,.073),m)
	var flare:Node3D=k.mesh(row.base,game.vfx.quad,p+Y*.102,k.shader("play/dew",{"tint":Color(COLOUR[row.def.look]),"soft":.923,"strength":1.38}),false)
	row.lights.append(flare)

func junction(row:Dictionary):
	ground(row,.704,.581)
	var m=finish(row,BRASS)
	block(row,Vector3(0,.455,0),Vector3(.56,.631,.407),JADE,.076)
	block(row,Vector3(0,.493,.196),Vector3(.502,.514,.095),BRASS,.039)
	block(row,Vector3(0,.493,.22),Vector3(.469,.482,.09),BONE,.046)
	for side in [-1,1]:
		for y in [.315,.658]:
			tube(row.cage,Vector3(.193*side,y,.26),Vector3(.193*side,y,.274),.013,m)
		var x:float=side*.225
		conduit(row,[Vector3(x,.04,-.17),Vector3(x*1.524,.197,-.17),Vector3(x*1.52,.491,-.17),Vector3(x,.491,-.17)],.036,COPPER)
		tube(row.cage,Vector3(x*.865,.758,-.075),Vector3(x*.865,.928,-.075),.014,m)
		for j in 3:
			k.ball(row.cage,Vector3(x*.865,.792+j*.044,-.075),Vector3(.112,.048,.112),finish(row,BONE))
	gauge(row,Vector3(.0,.552,.283),.129)
	for j in 5: block(row,Vector3((j-2)*.055,.338,.273),Vector3(.027,.061,.022),row.lamp,.01)
	for side in [-1.,1.]:
		var p:Vector3=X*(.277*side)
		for i in 5:
			block(row,p+Vector3(.0,.332+i*.055,.022),Vector3(.022,.023,.14),DARK,.007)
	beacon(row,Vector3(0,.763,.062))

func basin(row:Dictionary):
	collar(row,.0,.414,.071,STONE)
	collar(row,.05,.333,.08,BONE)
	k.lathe(row.cage,O,[.293,.113,.262,.172,.201,.191,.148,.242,.138,.379,.171,.409,.215,.416,.3,.48,.344,.543,.33,.576,.288,.568,.257,.486,.163,.459,.0,.445],finish(row,JADE),48)
	lip(row.cage,Y*.161,.26,.019,Y,finish(row,BRASS))
	lip(row.cage,Y*.56,.331,.025,Y,finish(row,BONE))
	for j in 10:
		var v:=Z.rotated(Y,TAU*j/10.)
		tube(row.cage,v*.139+Y*.228,v*.146+Y*.399,.017,finish(row,BONE))
	conduit(row,[Vector3(.0,.495,-.29),Vector3(.0,.816,-.29),Vector3(.0,.874,-.241),Vector3(.0,.874,-.074),Vector3(.0,.821,-.04)],.037,BRASS)
	tube(row.cage,Vector3(.0,.842,-.04),Vector3(.0,.779,-.04),.05,finish(row,COPPER))
	tube(row.cage,Vector3(.0,.704,-.321),Vector3(.0,.704,-.23),.081,finish(row,BRASS))
	k.ball(row.cage,Vector3(.0,.704,-.223),Vector3(.069,.069,.029),row.lamp)
	for side in [-1,1]: f.flower(row.cage,Vector3(.072*side,.696,-.254),.043,"f9d272")
	row.pool=f.disc(row.base,.457,.273,.014,water(row))
	row.base_water=.457
	row.high=.526
	row.impact=Vector3(.0,.533,.017)
	flow(row,Vector3(0,.781,-.04),Z*.062,Vector3(.0,-.24,.0),.022,12)

func water(row:Dictionary):
	if not row.has("water"):
		var w:=k.bright("60c9be",.13) as StandardMaterial3D
		w.metallic=.136
		w.roughness=.137
		row.water=w
	return row.water

func flow(row:Dictionary,start:Vector3,outward:Vector3,drop:Vector3,r:float,n:int):
	for j in n:
		var d:Node3D=k.ball(row.base,start,Vector3(r*1.716,r*2.938,r*1.733),water(row) if j%4!=2 else "a1ebdf",false)
		row.drops.append([d,start,outward,drop,j/float(n)])
	row.rings=[]
	for i in 3: row.rings.append(lip(row.base,row.impact,.072,.004,Y,"bcffeb"))

func windlass(row:Dictionary):
	ground(row,.918,.696)
	for side in [-1,1]:
		var x:=.269*float(side)
		for z in [-.181,.181]:
			conduit(row,[Vector3(x,.138,z),Vector3(x,.508,.0)],.044,JADE)
			tube(row.cage,Vector3(x,.131,z),Vector3(x,.214,z*.833),.061,finish(row,BRASS))
		tube(row.cage,Vector3(x*.88,.488,0),Vector3(x*1.203,.488,0),.092,finish(row,JADE))
	var drum:=drive(row,Y*.488,X,.67)
	tube(drum,-X*.377,X*.377,.073,finish(row,COPPER))
	tube(drum,-X*.191,X*.191,.14,finish(row,WOOD))
	for j in 2:
		var d:=X*(2.*j-1.)
		tube(drum,d*.185,d*.221,.224,finish(row,RED))
		lip(drum,d*.201,.214,.02,X,finish(row,BRASS))
	# The cable travels up the spindle with each wind.
	var prev:=Vector3.ZERO
	for j in 181:
		var at:=Vector3(-.168+j*.0018667,.153*cos(j*PI/10.),.153*sin(j*PI/10.))
		if j: tube(drum,prev,at,.02,finish(row,"957146"))
		prev=at
	gear(row,Vector3(.375,.488,0),.205,15,.67,BRASS,.0,X)
	gear(row,Vector3(.375,.235,.165),.108,8,-1.25625,JADE,.26,X)
	block(row,Vector3(-.276,.18,-.241),Vector3(.158,.111,.155),JADE)
	beacon(row,Vector3(-.276,.227,-.241))
	conduit(row,[Vector3(-.15,.61,.105),Vector3(-.15,.416,.31),Vector3(-.15,.215,.347)],.021,"97704a")
	block(row,Vector3(-.15,.217,.326),Vector3(.137,.074,.112),BRASS)

func spring(row:Dictionary):
	ground(row,.778,.671)
	for side in [-1,1]:
		var outward:Vector3=X*side
		conduit(row,[outward*.37-Y*.009,outward*.37+Y*.386,outward*.302+Y*.457,outward*.086+Y*.457],.068,JADE)
		tube(row.cage,outward*.37+Y*.194,outward*.37+Y*.249,.091,finish(row,COPPER))
		tube(row.cage,outward*.221+Y*.457,outward*.263+Y*.457,.091,finish(row,BRASS))
	collar(row,.129,.228,.51,SEA)
	for j in 4: collar(row,.161+.139*j,.25,.026,BRASS)
	k.ball(row.cage,Y*.648,Vector3(.447,.237,.447),finish(row,SEA))
	gauge(row,Vector3(.0,.43,.249),.125)
	tube(row.cage,Y*.707,Y*.833,.063,finish(row,COPPER))
	var tap:=drive(row,Y*.826,Y,.0)
	row.valve=tap
	lip(tap,O,.16,.026,Y,finish(row,RED))
	for i in 4: tube(tap,O,X.rotated(Y,i*PI*.5)*.159,.014,finish(row,RED))
	tube(tap,-Y*.022,Y*.032,.038,finish(row,BRASS))
	for i in 2:
		var p:=X*(.314 if i==0 else -.314)+Z*.217
		tube(row.cage,p+Y*.127,p+Y*.418,.032,finish(row,DARK))
		beacon(row,p+Y*.414)

func clockwork(row:Dictionary):
	ground(row,.868,.512)
	block(row,Vector3(.0,.453,-.093),Vector3(.755,.59,.194),SEA,.095)
	block(row,Vector3(.0,.42,-.008),Vector3(.71,.511,.112),DARK,.071)
	for i in [-1,1]:
		var p:Vector3=X*(i*.365)
		tube(row.cage,p+Y*.142,p+Y*.724,.041,finish(row,JADE))
		for h in [.171,.633,.686]:
			tube(row.cage,p+Y*h,p+Y*(h+.023),.055,finish(row,BRASS))
		k.ball(row.cage,p+Y*.734,Vector3.ONE*.098,finish(row,BRASS))
	# 18 / 12 / 8. A second escapement turns the pendulum.
	gear(row,Vector3(-.139,.398,.103),.199,18,.469,BRASS)
	gear(row,Vector3(.158,.525,.103),.134,12,-.7035,COPPER,.253)
	gear(row,Vector3(.194,.311,.103),.089,8,1.05525,BRASS,.193)
	var swing:Node3D=k.group(row.base,"Escapement",Vector3(.0,.762,.195))
	row.swing=swing
	tube(swing,O,-Y*.47,.014,finish(row,BRASS))
	k.ball(swing,-Y*.462,Vector3(.145,.145,.053),finish(row,BRASS))
	k.ball(swing,-Y*.462+Z*.023,Vector3(.088,.088,.019),row.lamp)
	tube(row.cage,Vector3(0,.762,-.089),Vector3(0,.762,.218),.037,finish(row,COPPER))
	gauge(row,Vector3(.0,.804,.229),.098)

func feed(row:Dictionary):
	ground(row,.808,.647)
	for i in 3:
		var y:=.29+.201*i
		var p:=X*(i-1)*.224+Z*(.09 if i==0 else -.055)
		tube(row.cage,p+Y*.14,p+Y*(y+.029),.079,finish(row,JADE))
		for j in 4:
			tube(row.cage,p+Y*(y-.139+j*.041),p+Y*(y-.116+j*.041),.112,finish(row,COPPER))
		tube(row.cage,p+Y*y,p+Y*(y+.176),.063,row.lamp)
		for j in 3:
			var d:=Z.rotated(Y,j*TAU/3.)*.073
			tube(row.cage,p+Y*y+d,p+Y*(y+.172)+d,.011,finish(row,BRASS))
		tube(row.cage,p+Y*(y+.174),p+Y*(y+.205),.088,finish(row,BRASS))
		k.ball(row.cage,p+Y*(y+.218),Vector3(.095,.07,.095),finish(row,BONE))
		conduit(row,[p+Y*.21,p+Y*.231+Z*.151,p+Y*.231+Z*.217,p+Z*.233+Y*.129],.019,COPPER)
	block(row,Vector3(.057,.271,.238),Vector3(.38,.282,.102),JADE,.045)
	gauge(row,Vector3(.057,.29,.298),.093)

func channel(row:Dictionary):
	for side in [-1,1]:
		var x:float=side*.314
		block(row,Vector3(x,.144,.0),Vector3(.112,.269,.95),STONE)
		block(row,Vector3(x,.285,.0),Vector3(.132,.041,.958),BONE,.014)
		for j in 6:
			block(row,Vector3(x,.246,-.382+.151*j),Vector3(.115,.058,.145),JADE if j%2 else SEA,.007)
		var hinge:=Vector3(x*.845,.334,-.153)
		tube(row.cage,hinge-Y*.22,hinge+Y*.25,.04,finish(row,COPPER))
		for i in [-1,1]: lip(row.cage,hinge+Y*(i*.198),.045,.009,Y,finish(row,BRASS))
	block(row,Vector3(.0,.043,.0),Vector3(.537,.1,.947),"837059")
	var wheel:=drive(row,Vector3(.0,.358,-.105),X,1.38)
	tube(row.cage,Vector3(-.307,.358,-.105),Vector3(.307,.358,-.105),.038,finish(row,BRASS))
	for side in [-1,1]:
		var p:Vector3=X*(.19*side)
		lip(wheel,p,.204,.014,X,finish(row,JADE))
		for j in 5: tube(wheel,p,p+Y.rotated(X,j*TAU/5.)*.204,.014,finish(row,BRASS))
	for j in 9:
		var blade:Node3D=f.rounded_box(wheel,Y.rotated(X,j*TAU/9.)*.193,Vector3(.353,.102,.031),finish(row,WOOD),.009)
		blade.rotation.x=j*TAU/9.-.19
	block(row,Vector3(.0,.331,-.394),Vector3(.494,.106,.156),JADE)
	block(row,Vector3(.0,.374,-.316),Vector3(.314,.046,.039),BRASS)
	block(row,Vector3(.0,.122,.444),Vector3(.574,.15,.076),STONE)
	block(row,Vector3(.0,.132,-.431),Vector3(.574,.194,.089),STONE)
	row.pool=f.rounded_box(row.base,Y*.089,Vector3(.519,.022,.917),water(row))
	row.base_water=.09
	row.high=.174
	row.impact=Vector3(0,.187,.13)
	flow(row,Vector3(0,.402,-.371),Z*.387,-Y*.215,.027,15)
	beacon(row,Vector3(-.31,.291,.324))

func motor(row:Dictionary):
	ground(row,.886,.679)
	for side in [-1,1]:
		var x:Vector3=X*(side*.223)
		for j in 2:
			var foot:=x+Z*(j-.5)*.271+Y*.164
			tube(row.cage,foot,x+Y*.462,.047,finish(row,BRASS))
	var centre:=Y*.479
	tube(row.cage,centre-X*.29,centre+X*.28,.223,finish(row,SEA))
	for i in 14:
		var p:=centre+Z.rotated(X,TAU*i/14.)*.217
		tube(row.cage,p-X*.218,p+X*.217,.022,finish(row,JADE))
	for side in [-1,1]:
		lip(row.cage,centre+X*(side*.24),.223,.022,X,finish(row,COPPER))
		tube(row.cage,centre+X*(side*.259),centre+X*(side*.301),.233,finish(row,BRASS))
	var fan:=drive(row,centre+X*.319,X,2.82)
	for j in 8:
		var d:=Y.rotated(X,j*TAU/8.)
		var blade:Node3D=k.ball(fan,d*.116,Vector3(.047,.152,.084),finish(row,SEA))
		blade.rotation.x=j*TAU/8.+.209
	tube(fan,-X*.019,X*.046,.056,finish(row,BRASS))
	lip(row.cage,centre+X*.349,.195,.012,X,finish(row,COPPER))
	# A hand-polished orbital indicator rides above the motor.
	var ring:=drive(row,Y*.798,Y,1.64)
	tube(row.cage,Y*.658,Y*.831,.047,finish(row,BRASS))
	lip(ring,O,.168,.013,Y,finish(row,COPPER))
	k.ball(ring,X*.17,Vector3.ONE*.071,row.lamp)
	k.ball(row.cage,Y*.849,Vector3.ONE*.144,row.lamp)
	block(row,Vector3(-.022,.46,.204),Vector3(.233,.234,.125),SEA,.038)
	gauge(row,Vector3(-.022,.46,.282),.111)

func hoist(row:Dictionary):
	ground(row,.75,.713)
	for side in [-1,1]:
		var p:Vector3=X*(side*.278)
		block(row,p+Y*.46-Z*.134,Vector3(.106,.624,.155),JADE)
		tube(row.cage,p+Y*.139+Z*.209,p+Y*.544-Z*.121,.026,finish(row,COPPER))
		block(row,p+Y*.727-Z*.134,Vector3(.149,.068,.174),BRASS)
	var spool:=drive(row,Y*.602,X,-.802)
	tube(spool,-X*.359,X*.356,.09,finish(row,BRASS))
	for i in 11: lip(spool,X*(i-5)*.035,.09,.018,X,finish(row,WOOD))
	for side in [-1,1]:
		block(row,Vector3(.277*side,.606,-.048),Vector3(.096,.198,.239),JADE,.045)
	for side in [-1,1]: tube(spool,X*(side*.189),X*(side*.213),.141,finish(row,BONE))
	gear(row,X*.355+Y*.606,.17,13,-.802,COPPER,.0,X)
	gear(row,X*.355+Y*.333,.114,9,1.159,BRASS,.261,X)
	for i in [-1,1]: tube(row.cage,Vector3(.11*i,.214,.094),Vector3(.11*i,.647,.094),.016,finish(row,WOOD))
	var weight:Node3D=k.group(row.base,"Counterweight")
	row.weight=weight
	f.rounded_box(weight,O,Vector3(.322,.157,.188),finish(row,RED),.038)
	f.flower(weight,Z*.104,.055,"fff3b8")
	beacon(row,Vector3(-.284,.759,-.143))
	tube(row.cage,Vector3(.278,.333,-.117),Vector3(.278,.333,.0),.058,finish(row,JADE))
	tube(row.cage,Vector3(.277,.333,0),Vector3(.382,.333,.0),.03,finish(row,BRASS))

func sync(rows:Array,loading:bool):
	for state in rows:
		if not pieces.has(state.id): continue
		var row:Dictionary=pieces[state.id]
		if loading or row.running!=state.active:
			row.running=state.active
			row.since=(game.t-4. if loading else game.t) if row.running else INF
			pose(row,game.t,true)

func start(event:Dictionary):
	if not pieces.has(event.region): return
	var row:Dictionary=pieces[event.region]
	var def:Dictionary=row.def
	game.notice(def.running+" "+def.then,5.7)
	if game.hero.position.distance_to(row.base.position)>16.: return
	var sounds=game.sounds
	sounds.emit("copper",-8.,.686)
	sounds.clocks.append([game.t+.24,"copper",-13.,1.25])
	sounds.clocks.append([game.t+.62,"event",-15.,1.338])
	for j in 18:
		var d:=X.rotated(Y,j*2.4)
		game.vfx.spark(row.base.position+d*.236+Y*.463,game.t+.031*j,.677,d*.236+Y*(.143+.021*j),.131,j%3==0)

func pose(row:Dictionary,t:float,force:=false):
	var a:float=maxf(.0,t-row.since)
	var power:=smoothstep(.0,1.224,a)
	var drive_time:=maxf(.0,a-.717+.717*exp(-a*1.395))
	var clock:float=drive_time
	if t>0. and game.option("motion",false): clock*=.572
	row.clock=clock
	if force or power!=row.age:
		for m in row.coats.values(): m.set_shader_parameter("running",power)
		row.age=power
		row.lamp.albedo_color=Color("49342d").lerp(Color(COLOUR[row.def.look]),power)
		if row.has("pool"):
			row.pool.visible=power>.017
			row.pool.position.y=lerpf(row.base_water,row.high,power)
		if row.has("valve"): row.valve.rotation.y=power*PI*1.45
	row.lamp.emission_energy_multiplier=power*(.954+.093*sin(t*4.1))
	for obj in row.lights:
		obj.visible=power>.02
		obj.scale=Vector3.ONE*maxf(.01,.535*power)
	for needle in row.lenses:
		needle.rotation.z=1.791-power*(2.656+.046*sin(clock*5.14))
	for d in row.drives: d[0].quaternion=Quaternion(d[1],clock*d[2]+d[3])
	if row.has("swing"): row.swing.rotation.z=power*.45*sin(clock*4.32)
	if row.has("weight"): row.weight.position=Y*(.294-.054*cos(clock*2.14))+Z*.096
	spout(row,a,power)

func spout(row:Dictionary,a:float,power:float):
	for drop in row.drops:
		var u:=fposmod(a*1.713+drop[4],1.)
		drop[0].visible=power>.016 and u<power*2.
		drop[0].position=drop[1]+drop[2]*u+drop[3]*(u*u)
		var look:Vector3=drop[2]+drop[3]*2.*u
		drop[0].quaternion=Quaternion(Y,look.normalized())
	if not row.drops.is_empty():
		for j in row.rings.size():
			var u:=fposmod(a*.982+j*.333,1.)
			var ripple:Node3D=row.rings[j]
			ripple.visible=power>.467 and u<.973
			ripple.scale=Vector3(.019+1.347*u,1.-u,.019+1.347*u)
			ripple.position.y=row.impact.y-(1.-power)*.054+.003*u

func update(t:float):
	for row in pieces.values():
		if row.running and row.base.position.distance_squared_to(game.cam.global_position)<2050.:
			pose(row,t)
