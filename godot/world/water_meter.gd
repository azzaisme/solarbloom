extends "res://world/instruments.gd"
## Service stops along the two watercourses. Axles and dial hands turn
## in the one mesh, driven by the same samples as the water surface.
const SEAS=["184863","176e78","83423c"]
const CLAYS=["287c79","277991","85462c"]
const RIND=["956235","a87941","794a2e"]
const LAGOON=36
const HAND=38
const Plant=preload("res://plants/meadow.gd")
var plants:Plant

func works(sea:bool,style:int)->ArrayMesh:
	var code:=style%3
	plants=Plant.new(49044+style)
	if sea:shipping(code)
	else:inlet(code)
	for j in 5:
		var theta:=.57+1.22*j+.19*style
		var d:=Z.rotated(Y,theta)
		var p:=d*(.344 if sea else .422)
		plants.grass(p,.177+j*.094,.157 if sea else .219,11)
		for l in 4:
			var v:=d.rotated(Y,.628*(l-2))
			var h:=plants.rand(.073,.114) if sea else plants.rand(.119,.267)
			plants.blade(p,v*.113+Y*h,.033 if sea else .022,Color("498974" if sea else "65913e"),.153+.415*plants.rand(.0,1.),.447,1,.16,.476)
		if j%2==0:
			var c:=Color("fc99aa") if sea else Color("b695ff")
			for i in 3:
				plants.rose(p+d*.027*i,.177*j+.063*i,.105+i*.044,c if i!=2 else Color("ffefdc"))
	return take()

func gauge(at:Vector3,sea:bool):
	disk(at,.209,.055,BRONZE,BRASS,FACE,28)
	disk(at+Z*.031,.189,.017,GOLD,BRASS,FACE,28)
	disk(at+Z*.044,.166,.011,JET,ENAMEL,FACE,28)
	rim(at+Z*.051,.174,.012,GOLD,BRASS,FACE,28)
	rim(at+Z*.043,.195,.005,IVORY,BRASS,FACE,28)
	var p:=at+Z*.054
	for j in 17:
		var theta:=1.942*(1.-j/8.)
		var axes:=Basis(Z,theta)
		var f:=axes.y
		var major:=j%4==0
		var col:String="f48548" if j<3 else "76ead5" if j>9 else IVORY
		board(p+f*(.127 if major else .137),Vector3(.013 if major else .008,.047 if major else .023,.007),col,HAND,axes)
	for i in 2:
		var a:=p-Y*(.083+.026*i)
		for j in range(-2,2):
			var v:=a+X*(j+.5*i)*.026
			pin(v+Y*(.011 if j%2 else .0),v+X*.026+Y*(.0 if j%2 else .011),.006,"77f3ee",HAND,.006,5)
	delay=17. if sea else 18.
	p+=Z*.012
	pin(p-Y*.053,p+Y*.144,.023,"ffa442",HAND,.003,9)
	bead(p-Y*.047,Vector3.ONE*.037,GOLD,BRASS)
	delay=.0
	disk(p,.027,.053,GOLD,BRASS,FACE,12)
	disk(p+Z*.031,.017,.012,IVORY,PORCELAIN,FACE,10)

func shipping(code:int):
	var hull:String=SEAS[code]
	var timber:String=RIND[code]
	# Anchors biting into the stone footing and eight weathered barrel staves.
	turn(O,[.298,-.044,.337,.031,.307,.056,.0,.056],"dac39c",LIME,14)
	disk(Y*.068,.262,.044,DARK,IRON,I,16)
	bolts(Y*.092,.236,8,.021)
	turn(O,[.196,.08,.211,.119,.176,.397,.181,.471,.0,.479],timber,OAK,16)
	for j in 8:
		var b:=Basis(Y,TAU*j/8.)
		board(b.z*.188+Y*.241,Vector3(.132,.301,.017),timber if j%2 else "7b4d31",OAK,b*Basis(X,-.09))
	rim(Y*.109,.21,.02,BRONZE,BRASS)
	rim(Y*.371,.18,.019,DARK,IRON)
	for j in 4:
		var b:=Basis(Z,.036*j-.062)
		rim(Y*(.178+.043*j),.221-.004*j,.023,"cb9861" if j%2 else "ecbf81",OAK,b,24)
	# A line of knots, then a loose bight resting on the quay.
	var prev:=Vector3(.132,.291,.18)
	for i in range(1,26):
		var u:=i/25.
		var end:=Vector3(.152+.17*sin(PI*u),.272-.22*sin(PI*u),.183-.291*u+.116*sin(TAU*u))
		pin(prev,end,.019,"e7b577",OAK,.022,7)
		prev=end
	turn(O,[.17,.346,.211,.418,.225,.501,.203,.698,.224,.761,.0,.775],hull,ENAMEL,22)
	rim(Y*.416,.211,.017,GOLD,BRASS,I,24)
	turn(O,[.227,.484,.225,.539,.0,.539],IVORY,PORCELAIN,24)
	turn(O,[.224,.543,.219,.603,.0,.603],"cf532f",ENAMEL,24)
	gauge(Vector3(.0,.607,.192),true)
	for d in [-1.,1.]:
		var a:Vector3=Y*.562+X*.161*d
		pin(a,a+X*.124*d,.066,BRONZE,BRASS,.037,12)
		bead(a+X*.13*d,Vector3(.066,.113,.113),GOLD,BRASS,I,12)
	# A Fresnel lamp in a copper cage. The curved cap sheds rain.
	turn(O,[.196,.728,.263,.798,.267,.824,.228,.842,.169,.863,.0,.863],hull,ENAMEL,22)
	rim(Y*.824,.259,.013,GOLD,BRASS,I,22)
	for j in 6:
		var p:=Z.rotated(Y,(.5+j)*TAU/6.)*.139
		pin(p+Y*.852,p+Y*1.106,.012,BRONZE,BRASS,.011,8)
		disk(Y*(.879+j*.038),.115+.006*sin(.731*j),.038,"ffe695",LAMP,I,18)
	turn(O,[.125,1.076,.196,1.113,.198,1.141,.161,1.15,.134,1.189,.069,1.216,.0,1.268],hull,ENAMEL,22)
	rim(Y*1.122,.201,.011,GOLD,BRASS,I,22)
	bead(Y*1.246,Vector3.ONE*.089,GOLD,BRASS)
	rim(Y*1.324,.052,.011,BRONZE,BRASS,FACE,14)

func inlet(code:int):
	var clay:String=CLAYS[code]
	turn(O,[.369,-.079,.428,.058,.421,.102,.385,.137,.308,.131,.0,.072],"d2b592",LIME,22)
	rim(Y*.119,.377,.021,BRONZE,BRASS,I,24)
	bolts(Y*.139,.364,10)
	disk(Y*.101,.344,.022,JET,IRON,I,28)
	disk(Y*.116,.333,.012,"3394af",LAGOON,I,32)
	# The tangentially set paddles sit above a real drain and under its
	# fixed protective grate. No channel water means no movement.
	delay=19.
	disk(Y*.176,.083,.074,BRONZE,BRASS,I,18)
	disk(Y*.217,.067,.018,GOLD,BRASS,I,16)
	for j in 9:
		var b:=Basis(Y,j*TAU/9.)
		board(b.z*.178+Y*.171,Vector3(.023,.068,.252),clay,ENAMEL,b*Basis(Y,.343))
		board(b.z*.178+Y*.206,Vector3(.028,.014,.256),GOLD,BRASS,b*Basis(Y,.343))
	delay=.0
	rim(Y*.222,.318,.021,clay,ENAMEL,I,26)
	rim(Y*.223,.224,.009,DARK,IRON,I,24)
	rim(Y*.224,.109,.009,DARK,IRON,I,18)
	for j in 6:
		var v:=Z.rotated(Y,(j+.47)*TAU/6.)
		pin(v*.046+Y*.225,v*.319+Y*.225,.013,DARK,IRON)
	disk(Y*.225,.057,.019,IVORY,PORCELAIN,I,12)
	for d in [-1.,1.]:
		var p:Vector3=X*.214*d-Z*.224
		disk(p+Y*.164,.073,.128,BRONZE,BRASS,I,14)
		pin(p+Y*.218,p+Y*.481,.046,clay,ENAMEL,.046,12)
		rim(p+Y*.276,.046,.009,GOLD,BRASS)
		var prev:=p+Y*.477
		for j in range(1,8):
			var a:=j*PI/14.
			var q:Vector3=p+Y*(.477+.08*sin(a))-X*(d*.08*(1.-cos(a)))
			pin(prev,q,.046,BRONZE,BRASS,.046,10)
			prev=q
	# A shallow domed back leaves the dial proud of the casting.
	var hub:=Vector3(.0,.544,-.201)
	turn(hub,[.0,-.217,.083,-.209,.153,-.171,.196,-.119,.216,-.061,.217,-.01,.209,.009,.0,.013],clay,ENAMEL,28,FACE)
	rim(hub-Z*.042,.216,.012,BRONZE,BRASS,FACE,24)
	rim(hub-Z*.172,.146,.008,GOLD,BRASS,FACE,24)
	disk(hub-Z*.209,.089,.038,BRONZE,BRASS,FACE,16)
	for i in 4:
		var p:=hub-Z*.231+Y*(i-1.5)*.033
		board(p,Vector3(.094 if i in [0,3] else .129,.012,.011),DARK,IRON)
	gauge(hub+Z*.031,false)
	rim(Y*.776-Z*.241,.054,.012,GOLD,BRASS,FACE,16)
