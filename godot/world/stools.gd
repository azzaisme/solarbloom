extends "res://world/instruments.gd"
## Old coppice stools. Annual rings follow a crooked cut, the soft heart
## sinks in, and the grain fans out over the buttress of each root.
const Sap=preload("res://plants/meadow.gd")
const Cap=preload("res://plants/crops.gd")
const BARK=21
const RING=22
const COUNT=42
var plants:Sap
var fungi:Cap
var high:=.41
var radius:=.203
var phase:=.0
var split:=.0
var ash:=false

func log_model(code:int,grafted:bool)->ArrayMesh:
	ash=grafted
	plants=Sap.new(code*97+717+(330 if ash else 0))
	fungi=Cap.new(code*17+1166)
	phase=code*2.364
	high=plants.rand(.261,.497) if ash else plants.rand(.279,.532)
	radius=plants.rand(.168,.209) if ash else plants.rand(.185,.256)
	split=plants.rand(.093,.204)
	var lobes:=5+code%3
	var heart:=.45 if ash else plants.rand(.377,.697)
	# [height, mean radius, root flare, radial normal, vertical normal]
	var sections:=[
		[-.067,1.26,.819,1.,.0],[.047,1.206,.748,.82,.56],
		[.168,1.14,.52,.844,.50],[.341,1.034,.267,.937,.366],
		[.628,.94,.117,.978,.116],[.928,.931,.066,1.,.0],
		[.986,.916,.059,.894,.386],[1.,.85,.051,.056,.998],
		[.987,heart+.056,.017,-.011,1.],[.94,heart,.011,-.951,.258],
		[.686,heart*.91,.011,-.769,.587],[.672,.0,.0,.0,1.]]
	for i in sections.size():
		var section:Array=sections[i]
		var base:=n
		for j in COUNT+1:
			var a:=TAU*j/COUNT
			var d:=plants.radial(a)
			var s:float=section[0]
			var fork:=a*lobes+phase+s*.631+.31*sin(2.*a-phase)
			var root:=pow(maxf(.0,.5+.5*sin(fork)),2.71)
			var broken:=sin(a*3.+phase)*.057+.041*cos(a*7.-phase)+.027*cos(a*13.+s*1.7)
			var width:float=section[1]+section[2]*root+broken*minf(1.,section[1])
			var y:=high*s
			var cut:=cos(a+phase)*split+.066*broken+.012*cos(21.*a)
			if i<7:cut+=.057*pow(absf(sin(a*4.-phase)),6.)
			y+=high*cut*smoothstep(.337,.986,s)*minf(1.,width*1.95)
			var center:=plants.radial(phase)*s*.032
			var pos:=center+d*width*radius+Y*y
			var norm:Vector3=(d*section[3]+Y*section[4]).normalized()
			var grain:=.87+.137*cos(13.*a+phase+sin(a*7.+s))
			var c:=Color("9d5940" if ash else "744024")*grain
			c.a=1.
			if i==7 or i==8:c=Color("ebaf72" if ash else "cf8852")
			elif i>=9:c=Color("412519" if i==9 else "291712")
			paint(c,RING if i in [7,8] else BARK)
			put(pos,norm,Vector2(a,width))
			if j>0 and i>0:
				var p:=base+j-COUNT-2
				stitch(p,p+1,p+COUNT+1,p+COUNT+2)
	# A sawn-off fork preserves the rounded collar where it grew.
	var side:=plants.radial(phase+.768)
	var knot:=side*radius*.732+Y*high*.347
	var tip:=side*(radius+.114)+Y*high*.753
	var turn:=Basis(Quaternion(Y,knot.direction_to(tip)))
	pin(knot,tip,.103,"74402a",BARK,.062,15)
	disk(tip,.062,.009,"d69456",OAK,turn,15)
	for j in 4:rim(tip+turn.y*.0056,.014+j*.013,.0017,"9d542d",OAK,turn,16)
	if ash:
		tags(code)
		cuttings(code)
	else:
		understorey(code)
	for j in 9:
		var turn0:=j*2.399+phase
		var p:=plants.radial(turn0)*plants.rand(.301,.391)
		plants.grass(p,.082+.078*j,plants.rand(.071,.176),9)
		if j%3!=0:
			for i in 5:
				var dir:=plants.radial(turn0+1.257*i)
				plants.blade(p,(dir+Y*plants.rand(.248,1.113))*.119,.038,Color(plants.pick(plants.LEAF_COLORS)),.173+.056*j,.611,1,.211,.243,4)
		if j%4==1:plants.rose(p,.307+.127*j,plants.rand(.129,.191),Color("f9dc88" if ash else "d8dcfa"))
	return take()

func tags(code:int):
	# Copper binding, a pair of stakes and an old white plant label.
	var p:=Y*high*.746+plants.radial(phase)*.024
	for j in 2:rim(p+Y*j*.019,radius*1.073,.009,"af6235",BRASS,I,27)
	var q:=p+Z*radius*1.121-Y*.057
	var tilt:=Basis(X,-.24)*Basis(Z,-.132)
	pin(q+Y*.074,q,.005,BRONZE,BRASS)
	board(q,Vector3(.099,.071,.014),IVORY,PORCELAIN,tilt)
	for i in 3:
		board(q+tilt*(Z*.008+Y*(i-1)*.014),Vector3(.048+.008*((i+code)%3),.004,.001),"614536",OAK,tilt)
	for hand in [-1.,1.]:
		var base:=p+X*float(hand)*.049
		var tip:=base+(X*float(hand)*.089+Y*(.279+.046*float(hand)))
		pin(base,tip,.012,"a57445",OAK,.008)
		for i in 3:
			var a:=base.lerp(tip,.244+i*.293)
			rim(a,.013,.003,GOLD,BRASS,I,8)

func cuttings(code:int):
	var root:=Y*high*.737+plants.radial(phase)*.021
	for j in 4:
		var d:=plants.radial(j*2.4+phase)
		var tip:=root+d*plants.rand(.113,.249)+Y*plants.rand(.286,.586)
		var path:=plants.arc(root,root+d*.134+Y*.136,tip-d*.071-Y*.106,tip,10)
		var start:=.099+j*.068
		var end:=plants.stem(path,.011,.004,Color("607530"),start,.583,6,.0,.44)
		for i in range(2,11):
			var dir:=plants.radial(j*1.73+i*2.399+phase)
			var r:=plants.rand(.091,.166)*(1.13-i*.036)
			var ready:=start+plants.length_of(path.slice(0,i+1))/.583
			plants.leaflet(path[i],dir+Y*.39,ready,r,.244)
		for i in 4:
			var dir:=plants.radial(i*2.4+phase)
			var p:=tip+dir*.048+Y*plants.rand(.021,.093)
			plants.stem([tip,p],.004,.002,Color("679337"),end,.423,4,.44,.476)
			var tint:=Color(["ffd6ea","fa7f93","fff2c1","f3a2d1","f6bb84","dc98fa"][code%6])
			plants.daisy(p,end+.228,.047,tint,.476)
		if j==0:plants.spiral(path[7],Y,d,end,.153)

func understorey(code:int):
	for j in 5:
		var p:=plants.radial(j*2.39+phase)*radius*.562+Y*high*.778
		var d:=plants.radial(j*1.257+phase)
		var tip:=p+d*plants.rand(.153,.289)+Y*plants.rand(.176,.293)
		var path:=plants.arc(p,p+Y*.107,tip-d*.162+Y*.053,tip,11)
		plants.stem(path,.006,.002,Color("8f9e29"),.23+j*.057,.44,4,.0,.48)
		for i in range(2,11):
			var r:=.067*(1.19-.062*i)
			var ready:=.231+j*.057+plants.length_of(path.slice(0,i+1))/.44
			for signum in [-1.,1.]:
				var axis:Vector3=d.rotated(Y,1.16*signum)+Y*.274
				plants.blade(path[i],axis*r,r*.276,Color("779537" if i<7 else "b1c648"),ready,.539,1,.176,.12,3)
	for j in 8:
		var a:=j*2.399+phase
		var base:=plants.radial(a)*plants.rand(.238,.353)
		var h:=plants.rand(.079,.179)
		var up:=Y+plants.radial(a)*.232
		var top:=base+up*h
		var start:=.071+j*.062
		fungi.stem([base-Y*.01,top],.019,.009,Color("e8d4a6"),start,.225,7,.0,.064)
		var ready:=start+h/.225
		var radius0:=h*.411
		fungi.fruit(top-Y*.026,up*.071,radius0,Color("f2d199"),ready,.6,.046,.31)
		var tint:=Color(["bf4424","d26826","dd6f27","eb994a","d7512f","ae471c"][code%6])
		fungi.fruit(top-Y*.01,up*.064,radius0*1.054,tint,ready,.793,.046,.384)
		for i in 5:
			var pt:=top+up*.044+plants.radial(i*1.257)*radius0*.412
			fungi.fruit(pt-Y*.009,Y*.017,.007,Color("ffe4b5"),ready+.49,.231,.046)
