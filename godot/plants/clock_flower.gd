extends Node3D
## Tock's flower is a single perennial. The opening winds down from
## the sepals to the centre, where the last row of pollen is exposed.
const Garden=preload("res://plants/garland.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const TOP=Vector3(.021,.721,.038)
const LENGTH=16.
var game
var k
var heart:Node3D
var pollen:Node3D
var petals:=[]
var spread:=.0
var since:=INF
var flowering:=false
var reading:=false
var next:=-INF

func petal(kind:int)->Mesh:
	# Curled underside, a raised midrib and two fluted edges. The outer
	# tier has a shallow notch which opens into two little lobes.
	var builder:=SurfaceTool.new()
	builder.begin(Mesh.PRIMITIVE_TRIANGLES)
	var size:float=[.217,.254,.193][kind]
	var tone:=Color(["386025","c13a09","d55909"][kind])
	var tip:=Color(["92b73a","ffac1e","ffcc4b"][kind])
	for i in 19:
		var t:=.5-.5*cos(PI*i/18.)
		var v:=size*(t+.083*sin(t*PI))
		var w:=.058*pow(maxf(.0,sin(PI*t)),.478 if kind else .75)
		w*=.803+.496*t if kind>0 else 1.217-.31*t
		for j in 11:
			var s:=(j-5.)/5.
			var b:=absf(s)
			var vein:=maxf(.0,1.-b*4.)*(1.-t)
			var cup:=maxf(.0,sin(PI*t))
			var fold:=.029*cup-.011*t+.003*vein*cup
			var depth:=fold-.016*cup*b*b
			var point:=Vector3(w*s,v,depth)
			if kind>0:
				point.y-=.022*pow(1.-b,3.)*pow(t,5.)*cup
				point.z+=.004*sin(s*10.+t*3.)*b*cup
			var shade:=tone.lerp(tip,smoothstep(.053,.831,t))
			var stripe:=.061*cos(13.*s+t*2.)*(1.-t)
			builder.set_color(shade.lightened(clampf(.142*b*b+.226*vein+stripe,.0,.33)))
			builder.add_vertex(point)
			if i and j:
				var a:=i*11+j
				for l in [a-12,a-11,a,a-12,a,a-1]:builder.add_index(l)
	builder.generate_normals()
	return builder.commit()

func setup(owner):
	game=owner
	k=game.k
	var stalk:=Garden.new(8623)
	var stem:=stalk.arc(-Y*.023,Vector3(.102,.377,.003),Vector3(-.136,.625,.044),TOP,26)
	stalk.stem(stem,.021,.013,Color("6c9232"),-51.,1.,10,.0,.0)
	for i in 14:
		var j:=mini(21,1+i+i/2)
		var v:=Z.rotated(Y,i*2.3997)
		var dir:=v+Y*(.41-.58*sin(i*1.573))
		stalk.leaflet(stem[j],dir,-50.,.268-.102*j/21.,.005,.017)
	for i in 13:
		var d:=X.rotated(Y,i*2.3997)
		var p:=d*.023
		stalk.blade(p,d*(.17+.046*sin(i))+Y*.079,.063,Color("7ca43d"),-52.,1.,1,.123,.068,8)
	stalk.bake(self,"Lanceolate leaves",Garden.growth(-49.))
	heart=k.group(self,"The clock flower",TOP)
	k.lathe(heart,Vector3.ZERO,[.011,-.029,.044,-.004,.047,.017,.0,.017],"537729",24)
	var mat:=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mat.roughness=.733
	var sizes:=[6,9,7]
	for band in 3:
		var shape:=petal(band)
		var count:int=sizes[band]
		for i in count:
			var angle:=TAU*i/count+.517*band
			var axis:Node3D=k.group(heart,"Fold")
			var off:float=.061-.014*band
			var blade:MeshInstance3D=k.mesh(axis,shape,Y*(.012*band-.006)+Z*off,mat)
			petals.append([axis,blade,band,angle,.463+.523*sin(1.47*i+band*.76)])
	pollen=k.group(heart,"Pollen",Y*.026)
	var powder:Node3D=k.group(pollen,"Spirals")
	k.ball(powder,Y*.012,Vector3(.141,.063,.141),"9a4817")
	# Clockwise and anticlockwise seed spirals surround a tiny clock.
	for i in 98:
		var d:=sqrt((i+.5)/98.)
		var outward:=Z.rotated(Y,2.39996*i)
		var here:=Y*(.056-.028*d*d)+outward*d*.067
		k.rod(powder,here-Y*.021,here,.0049,"c6710c")
		k.ball(powder,here,Vector3(.011,.012,.011),["ffe578","f6a622","ffba29"][i%3])
	for j in 12:
		var v:=Z.rotated(Y,TAU*j/12.)
		var point:=v*.067+Y*(.067 if j%3 else .077)
		k.rod(powder,v*.052+Y*.018,point,.0037,"ffbf53")
		k.ball(powder,point,Vector3(.016,.021,.016),"fff6af")
	game.factory.forge(powder,k.shader("world/cast",{"age":.0}),26.)
	pose(.0,.0)

func pose(q:float,t:float):
	spread=clampf(q,.0,1.)
	var day:float=game.sun.day
	var open:=smoothstep(.0,.843,spread)
	var lift:float=lerpf(1.312,.343,open)
	heart.rotation=Vector3(lift+.174*(1.-day),.269+.05*sin(t*.719),.037*sin(t*1.617))
	heart.scale=Vector3.ONE*(.806+.194*open)
	pollen.scale=Vector3.ONE*(.841+.159*smoothstep(.23,.767,spread))
	for row in petals:
		var kind:int=row[2]
		var phase:float=row[4]
		var delay:float=[.021,.119,.329][kind]
		var end:float=[.318,.69,.847][kind]
		var f:=smoothstep(delay+.077*phase,end+.063*phase,spread)
		var angle:float=lerpf(-.128+.016*kind,[2.443,1.776,1.368][kind]+phase*.113,f)
		var loosen:=.29*(1.-f)
		row[0].rotation.y=row[3]+loosen+.005*sin(t+phase*7.)
		row[1].rotation=Vector3(angle+.029*sin(row[3]+t*1.84)*f,.0,.026+loosen*(.576+.179*phase))

func enter():
	visible=true
	reading=true
	since=INF
	pose(.0,game.t)

func open(clock:float):
	since=clock
	game.sounds.emit("seed",-19.,1.11)

func read(clock:float):
	pose((clock-since)/LENGTH,game.t+clock)

func set_bloom(on:bool):
	flowering=on
	if not reading:pose(1. if flowering else .0,game.t)

func leave(did_open:bool):
	reading=false
	since=INF
	set_bloom(did_open or flowering)

func tick(t:float):
	if reading or t<next:return
	var distance:=global_position.distance_squared_to(game.cam.position)
	next=t+(.509 if distance>90. else .0)
	visible=distance<2116.
	if visible:pose(1. if flowering else .0,t)
