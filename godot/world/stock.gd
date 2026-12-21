extends "res://world/instruments.gd"
## Reclaimed materials. Height in the pile and amount still available
## are separate, so a heavy piece never hovers over an empty space.
const COPPER="e2743c"
const TEAL="23847c"
const STEEL="526471"
const TIN="8ba1a3"
const CLAY="c35b36"
const WOOD=["aa5d32","cb833d","804125","d79751"]
const LOAM=["683929","7e4431","663520","954d29"]
const COBBLE=["786456","997355","bea084","af8671"]
var variation:int

func build_pile(style:String,v:int)->ArrayMesh:
	variation=v
	match style:
		"rubble-pile":cable_drum()
		"crate":packing_case()
		"stone-block":motor()
		"broken-pot":flowerpot()
		"stump":cache()
		"salvage-copper":coppersmith()
		"salvage-gears":timekeeper()
		"salvage-clay":kiln()
		"salvage-glass":glazier()
		"salvage-sunstone":geode()
		"salvage-driftwood":flotsam()
		_:push_error("No design for "+style)
	return take()

func put(p:Vector3,normal:Vector3,_st:=Vector2.ZERO):
	super(p,normal,Vector2(frame.origin.x,frame.origin.z))

func section(at:Vector3,axes:=I,layer:=.0):
	frame=Transform3D(axes,at)
	delay=layer

func ray(a:float)->Vector3:
	return Z.rotated(Y,a)

func stone(at:Vector3,dims:Vector3,c,seed:int,kind:=LIME):
	# Rounded, broken shoulders with mineral bands across the chipped sides.
	paint(c,kind)
	var sides:=9
	var skew:=sin(seed*3.079+2.61*variation)*.12
	for j in 5:
		var f:float=[.76,1.,.956,.684,.0][j]
		var fy:float=[-.497,-.283,.18,.412,.494][j]
		var start:=n
		for k in sides:
			var a:=TAU*k/sides+seed*.378
			var dir:=ray(-a)
			var r:=f*(1.+.161*sin(5.*a+seed)+.085*cos(3.*a+1.47))
			var point:=at+dims*(dir*r*.5+X*(fy*skew)+Y*(fy+.094*f*sin(2.*a+seed)))
			var norm:Vector3=(dir*f+Y*float([-.7,-.182,.28,.945,1.][j])).normalized()
			put(point,norm)
			if j:
				var a0:=start+k
				var a1:=start+(k+1)%sides
				stitch(a0-sides,a1-sides,a0,a1)

func scatter_bits(palette:Array,extent:float,count:int,kind:=LIME):
	for i in count:
		var a:=2.413*i+variation*.711
		var h:=.038+.041*absf(sin(i*18.72+1.))
		delay=.125*(i%7)
		stone(ray(a)*extent*(.814+.171*cos(4.*a))+Y*h*.25,Vector3(h*1.656,h,h*.984),palette[(i+variation)%palette.size()],i,kind)

func nut(at:Vector3,r:float,axes:=I,c=GOLD):
	turn(at,[r,.0,r,r*.494,r*.885,r*.591,r*.531,r*.591,r*.436,r*.5,r*.436,.0,r,.0],c,BRASS,6,axes)

func gear(at:Vector3,r:float,axes:Basis,c=GOLD,spokes:=5):
	var thick:=r*.126
	var teeth:=spokes*3
	turn(at,[r*.883,-thick,r*.883,thick,r*.842,thick*1.16,r*.652,thick*1.16,r*.619,thick,r*.619,-thick,r*.883,-thick],c,BRASS,24,axes)
	for i in teeth:
		var basis:=axes*Basis(Y,TAU*i/teeth)
		board(at+basis.z*r*.906,Vector3(r*.199,thick*1.731,r*.221),c,BRASS,basis)
		if i%3==0:board(at+basis.z*r*.428,Vector3(r*.133,thick*1.384,r*.5),c,BRASS,basis)
	turn(at,[r*.314,-thick,r*.314,thick,r*.282,thick*1.521,r*.151,thick*1.521,r*.151,-thick,r*.314,-thick],c,BRASS,14,axes)
	rim(at+axes.y*thick*1.21,.754*r,.021*r,BRONZE,BRASS,axes,20)

func flange(at:Vector3,r:float,axes:Basis,c=BRONZE):
	turn(at,[r*1.46,-r*.354,r*1.52,-r*.276,r*1.52,.0,r*1.41,r*.081,r*.833,r*.081,r*.777,-r*.356,r*1.46,-r*.354],c,BRASS,18,axes)
	for j in 6:
		var p:=at+axes*ray(j*TAU/6.)*r*1.221+axes.y*r*.098
		disk(p,r*.136,.011,GOLD,BRASS,axes,6)

func pipe(at:Vector3,r:float,length:float,axes:Basis,c=COPPER):
	turn(at,[r,-length,r,.0,r*.749,.0,r*.749,-length,r,-length],c,BRASS,16,axes)
	disk(at-axes.y*length*.71,r*.778,.01,JET,IRON,axes)
	rim(at-axes.y*length*.795,r*1.042,r*.079,TEAL,ENAMEL,axes,14)
	flange(at,r,axes)

func cable_drum():
	for i in 6:
		var p:=ray(2.387*i+.67*variation)*(.319+.063*cos(i*1.878))
		section(p+Y*.012,Basis(Y,i*2.1),i*.125)
		if i%2==0:nut(O,.049,I,STEEL if i else COPPER)
		else:
			board(Y*.013,Vector3(.067,.034,.165),TEAL if i%3 else CLAY,ENAMEL)
			nut(Y*.032+Z*.05,.022)
	section(Vector3(.205,.091,-.107),Basis(Y,2.413-.181*variation),.875)
	pipe(Z*.208,.057,.443,FACE)
	section(Vector3(-.254,.054,.183),Basis(Y,.49),.75)
	gear(O,.108,Basis(X,.223),COPPER,4)

func packing_case():
	var c:String=CERAMIC[variation]
	for i in 4:
		board(Z*(i-1.5)*.132+Y*.043,Vector3(.624,.063,.128),WOOD[(i+variation)%4])
	for s in [-1.,1.]:
		for j in 4:
			var h:float=.128+j*.106
			delay=.0
			board(X*s*.298+Y*h,Vector3(.048,.098,.532),WOOD[(j+1+variation)%4])
			delay=.125 if j>1 else .0
			if j==3 and s>0.:continue
			board(Z*s*.245+Y*h,Vector3(.538,.098,.043),WOOD[(j+variation)%4])
			for side in [-1.,1.]:
				disk(Vector3(.236*side,h,s*.267),.01,.007,DARK,IRON,Basis(X,s*PI*.5),7)
		delay=.0
		for side in [-1.,1.]:
			var p:Vector3=X*.297*side+Z*s*.248
			board(p+Y*.241,Vector3(.069,.461,.06),DARK,IRON)
			for h in [.061,.431]:
				board(p+Y*h,Vector3(.083,.073,.073),c,ENAMEL)
				disk(p+Z*s*.039+Y*h,.015,.011,GOLD,BRASS,Basis(X,s*PI*.5),7)
		board(X*s*.322+Y*.321,Vector3(.025,.082,.221),DARK,IRON)
		rim(X*s*.351+Y*.294,.062,.011,BRONZE,BRASS,Basis(Z,PI*.5),14)
	# The broken end is low enough to see the stripped motor inside.
	board(Y*.178+Z*.28,Vector3(.264,.108,.024),c,ENAMEL,Basis(Z,.04))
	for i in 3:
		board(Y*.176+Z*.296+X*(i-1)*.044,Vector3(.021,.068,.008),IVORY,CANVAS,Basis(Z,-.47))
	for i in 3:
		var x:float=(i-1)*.152
		section(Vector3(x,.129,-.037+.022*i),Basis(Y,.23*i)*Basis(X,.09)*Basis(Z,.217*cos(i*4.)),.25+.125*i)
		pipe(Y*(.395+.073*(i%2)),.066,.416,I,STEEL if i==1 else COPPER)
	section(Vector3(.034,.423,.161),Basis(Y,-.21)*Basis(X,1.29),.625)
	gear(O,.149,I,GOLD)
	section(Vector3(-.033,.579,-.193),Basis(Y,.165)*Basis(Z,-.257),.875)
	board(O,Vector3(.767,.043,.141),WOOD[1])
	for s in [-1.,1.]:disk(X*s*.276+Y*.022,.016,.012,STEEL,IRON,I,6)
	section(Vector3(-.121,.072,.284),Basis(Y,-.59),.75)
	nut(X*.128-Y*.049,.052)

func motor():
	# Broken limestone mount with a wind generator still bolted to it.
	for i in 4:
		var v:=ray(i*PI*.5+.481)
		stone(v*.181+Y*.094,Vector3(.401,.181+.043*cos(i*1.47),.385),COBBLE[(i+2)%4],i)
	scatter_bits(COBBLE,.411,8)
	section(Vector3(.014,.157,-.045),Basis(Y,-.603+variation*.265)*Basis(X,-.11),.0)
	board(O,Vector3(.469,.062,.407),DARK,IRON)
	for s in [-1.,1.]:
		board(X*.141*s+Y*.078,Vector3(.059,.152,.338),TEAL,ENAMEL)
	var centre:=Y*.186
	delay=.125
	turn(centre,[.0,-.213,.132,-.213,.179,-.188,.179,-.074,.154,-.062,.154,.079,.181,.087,.181,.18,.157,.198,.0,.198],CERAMIC[variation],ENAMEL,24,FACE)
	delay=.25
	for j in 6:
		rim(centre+Z*(j-2.5)*.026,.159,.014,COPPER,BRASS,FACE,21)
	delay=.375
	for j in 11:
		var b:=Basis(Z,TAU*j/11.)
		board(centre+b.y*.18+Z*.138,Vector3(.023,.019,.069),DARK,IRON,b)
	rim(centre+Z*.19,.141,.019,GOLD,BRASS,FACE,24)
	disk(centre+Z*.199,.122,.014,JET,IRON,FACE)
	delay=.75
	gear(centre+Z*.226,.107,FACE,GOLD,4)
	nut(centre+Z*.245,.036,FACE,TIN)
	delay=.875
	pipe(Vector3(.018,.437,-.124),.041,.163,Basis(Z,-.251))
	section(Vector3(-.289,.119,.129),Basis(Z,-.482),.625)
	gear(O,.122,I,BRONZE,4)

func acorn(at:Vector3,s:float,axes:Basis):
	bead(at,Vector3(.076,.107,.076)*s,"e6892d",STOCK,axes,9,5)
	turn(at,[.033*s,.013*s,.045*s,.021*s,.039*s,.045*s,.0,.059*s],"743c26",OAK,9,axes)
	rim(at+axes.y*.024*s,.04*s,.005*s,"bf7732",OAK,axes,9)
	pin(at+axes.y*.044*s,at+axes.y*.083*s+axes.x*.009*s,.007*s,BRONZE,OAK,.004*s,5)

func seeds(at:Vector3,count:int,extent:float,bottom:float):
	for i in count:
		var f:=sqrt((i+.47)/count)
		var dir:=ray(i*2.39+.47*variation)
		var point:=at+dir*f*extent+Y*(1.-f)*.061
		delay=bottom+floori(4.-4.*f)*.125
		var b:=Basis(Y,2.411*i)*Basis(X,1.6*cos(i+variation))
		bead(point,Vector3(.043,.082,.055),["f9c552","fbd085","e89e39"][i%3],STOCK,b,8,5)
		bead(point+b.y*.03,Vector3(.029,.019,.031),"8a4930",OAK,b,7,3)

func petal(at:Vector3,axes:Basis,s:float,c):
	var p:=at+axes.y*.055*s
	bead(p,Vector3(.054,.126,.024)*s,c,LEAF,axes,8,4)
	pin(at+axes.z*.011*s,at+(axes.y*.106+axes.z*.012)*s,.004*s,IVORY,CANVAS,.0,5)

func pot_piece(at:Vector3,axes:Basis,start:float,end:float,h:float):
	# An actual gap through the rim. Outer glaze wraps onto the exposed
	# edge, then breaks off to reveal a rough red clay cross section.
	var steps:=ceili(3.19*(end-start))
	for i in steps:
		var a:=lerpf(start,end,i/float(steps))
		var b:=lerpf(start,end,(i+1.)/steps)
		var r1:=axes*ray(a)
		var r2:=axes*ray(b)
		var u:=axes.y
		var last:=[at+r1*.144,at+r2*.144]
		for j in 9:
			var y:float=[.033,h-.058,h-.051,h-.044,h-.018,h,h,h-.039,.034][j]
			var r:float=[.153,.188,.193,.212,.211,.199,.171,.17,.132][j]
			var f1:=at+u*y+r1*r
			var f2:=at+u*y+r2*r
			var c:String=[CLAY,"dd7946",IVORY,"a54929",CERAMIC[variation],IVORY,"ef9d63","a34a2f","90402a"][j]
			paint(c,TILE if j<3 or j>=7 else ENAMEL)
			quad(last[0],f1,last[1],f2)
			if i==0 or i==steps-1:
				var s:=0 if i==0 else 1
				var inner:=r1 if s==0 else r2
				var outer:=f1 if s==0 else f2
				paint("e99555",TILE)
				quad(last[s],outer,last[s]-inner*.02,outer-inner*.02)
			last=[f1,f2]

func flowerpot():
	section(Vector3(-.035,.031,-.056),Basis(Y,.153-.276*variation)*Basis(X,.234))
	disk(O,.147,.052,CLAY,TILE,I,20)
	pot_piece(O,I,.818,5.63,.296)
	pot_piece(O,I,-.607,.754,.119)
	stone(Y*.071,Vector3(.346,.153,.329),LOAM[1],variation)
	delay=.125
	seeds(Y*.157,17,.145,.125)
	delay=.5
	acorn(Vector3(.067,.211,.071),1.02,Basis(X,.911))
	delay=.625
	# Torn paper seed envelope with two printed leaves.
	section(Vector3(-.038,.277,.006),Basis(Z,.263)*Basis(X,-.272),.625)
	board(O,Vector3(.168,.208,.026),"efbb68",CANVAS)
	board(Z*.014+Y*.021,Vector3(.137,.121,.009),IVORY,CANVAS)
	for s in [-1.,1.]:
		petal(Y*.003+Z*.024,Basis(Z,-.701*s),.531,TEAL)
		board(Y*.074+Z*.022+X*.039*s,Vector3(.083,.014,.008),COPPER,CANVAS,Basis(Z,.297*s))
	board(Z*.013-Y*.069,Vector3(.17,.043,.009),CLAY,CANVAS)
	for i in 4:disk(X*(i-1.5)*.031+Z*.021-Y*.068,.009,.009,IVORY,CANVAS,FACE,8)
	section(Vector3(.185,.015,.201),Basis(Y,-.771)*Basis(Z,.117),.125)
	pot_piece(O,I,.179,1.171,.091)
	section(Vector3(-.241,.042,.113),Basis(Y,1.611)*Basis(X,.941),.375)
	acorn(O,.877,I)
	section(O)
	for i in 9:
		var a:=i*2.4
		delay=.125*(i%7)
		var p:=ray(a)*(.229+.114*sin(i*5.4)*sin(i*5.4))
		bead(p+Y*.024,Vector3(.041,.038,.063),GOLD,STOCK,Basis(Y,a),8,4)
	for i in 2:
		section(Vector3(.019,.281,.019),Basis(Y,2.85*i)*Basis(Z,-.914),.875)
		petal(Y*.052,I,1.04,"9dac45")
		pin(O,Y*.107,.009,"8e902e",LEAF)

func cache():
	# Split trunk with a rain-hollow. Seed kernels sit inside the hollow.
	variation+=1
	for i in 7:
		var a:=i*TAU/7.
		var b:=Basis(Y,a)
		var v:=b.z
		var base:=v*(.265+.048*sin(a*4.))
		pin(v*.089+Y*.148,base+Y*.011,.114,WOOD[i%4],OAK,.035,8)
		bead(base+Y*.017,Vector3(.063,.061,.089),WOOD[i%4],OAK,b,7,4)
	turn(O,[.203,-.041,.179,.091,.161,.204,.167,.262,.137,.274,.108,.268,.106,.144,.0,.144],WOOD[1],OAK,24)
	for i in 17:
		var a:=TAU*i/17.
		var s:=.224+.034*cos(i*3.47)
		var u:=ray(a)
		bead(u*.165+Y*(s*.48),Vector3(.075,s*1.211,.048),LOAM[(i+variation)%4],OAK,Basis(Y,a)*Basis(X,-.142),7,5)
		if i%5==0:pin(u*.179+Y*s*.74,u*.194+Y*.289,.024,WOOD[i%4],OAK,.003,6)
	rim(Y*.27,.148,.004,WOOD[2],OAK,I,21)
	rim(Y*.272,.126,.004,WOOD[0],OAK,I,21)
	stone(Y*.173,Vector3(.236,.1,.236),LOAM[2],11)
	seeds(Y*.211,12,.127,.125)
	for j in 4:
		var a:=2.39*j+variation
		delay=(1+j)*.125
		acorn(ray(a)*.265+Y*.051,1.+.192*cos(j*2.76),Basis(Y,a)*Basis(Z,1.421))
	for i in 5:
		delay=(i+3)*.125
		acorn(Y*(.277+.019*i)+ray(i*2.31)*(.082-.012*i),.904,Basis(Y,i*2.391)*Basis(X,.721+i*.276))
	for i in 3:
		var p:=ray(i*2.4+variation)*.157+Y*.091
		delay=.25*i
		for j in 3:
			petal(p,Basis(Y,i*2.4+variation+1.-j)*Basis(X,.6+j*.296),.97+.273*cos(i*2.+j),["8f972d","719333","c6b446"][j])

func coppersmith():
	# Two sections of radiator, a coil of wire and a sheared U-joint.
	for i in 2:
		section(Vector3(-.156+i*.238,.124,-.024),Basis(Y,-.348+.211*variation+.391*i),i*.125)
		pipe(Z*.264,.081,.546,FACE,TEAL if i else COPPER)
		for side in [-1.,1.]:
			rim(Z*side*.146,.081,.012,GOLD,BRASS,FACE,17)
	section(Vector3(.026,.297,-.082),Basis(Y,.141+.357*variation)*Basis(Z,-.102),.25)
	for i in 9:
		delay=.25+floori(i/3.)*.125
		rim(Z*(i-4)*.038,.134,.019,COPPER if i%3 else "b9532a",BRASS,FACE,21)
	for j in 3:
		var d:=ray(j*TAU/3.)
		var centre:=FACE*d*.132
		board(centre,Vector3(.044,.029,.381),DARK,IRON,Basis(Z,-j*TAU/3.))
	section(Vector3(-.263,.04,.144),Basis(Y,1.491),.5)
	gear(O,.091,I,TEAL,4)
	section(Vector3(.237,.084,.013),Basis(Y,-.83)*Basis(Z,-.29),.625)
	pipe(Y*.221,.064,.199,I)
	var elbow:=O
	for j in 7:
		var a:float=(j+1.)/7.*PI*.5
		var q:=Vector3(0,-sin(a),1.-cos(a))*.086
		pin(elbow,q,.064,COPPER,BRASS,.064,11)
		elbow=q
	pipe(elbow+Z*.139,.064,.149,FACE)
	section(Vector3(.018,.433,-.073),Basis(Y,.683)*Basis(X,-.47),.875)
	pipe(Z*.179,.048,.382,FACE,TEAL)
	for i in 3:
		section(ray(i*2.32+.659)*.337+Y*.023,Basis(Y,1.45*i),.625+i*.125)
		nut(O,.051,I,COPPER if i else GOLD)

func timekeeper():
	# Stopped gear train, dropped counterweight, and a coiled mainspring.
	for j in 2:
		section(X*(j-.5)*.304+Y*.044,Basis(Y,j*1.17),j*.125)
		gear(O,.229-.033*j,I,STEEL if j==0 else COPPER,6)
		disk(Y*.057,.037,.138,DARK,IRON,I,9)
		nut(Y*.117,.035)
	section(Vector3(.011,.127,-.052),Basis(Y,-.317+variation*.611)*Basis(X,.361),.25)
	gear(O,.218,I,GOLD,6)
	disk(Y*.054,.063,.113,TEAL,ENAMEL,I,16)
	delay=.375
	gear(Y*.114,.139,I,COPPER,5)
	nut(Y*.131,.04,I,STEEL)
	section(Vector3(-.076,.263,-.146),Basis(Y,-.448+.218*variation)*Basis(X,1.17),.5)
	gear(O,.213,I,GOLD,7)
	delay=.625
	gear(Y*.053,.107,I,STEEL,4)
	nut(Y*.074,.033)
	section(Vector3(.172,.053,.242),Basis(Y,.932)*Basis(X,.174),.375)
	disk(O,.097,.04,BRONZE,BRASS)
	for j in 5:
		rim(Y*.035,.016+.015*j,.008,TEAL if j%2 else TIN,IRON,I,17)
	section(Vector3(.212,.226,.083),Basis(Y,.452)*Basis(X,1.122),.75)
	gear(O,.13,I,TEAL,5)
	section(Vector3(-.216,.071,.218),Basis(Y,-.682)*Basis(X,.367),.875)
	gear(O,.117,I,GOLD,5)

func tile(at:Vector3,size:Vector3,axes:Basis,body:String,edge:String):
	# Offset rings give the fired tiles a catch light around the bevel.
	var start:=n
	var w:=size.x*.5
	var h:=size.y*.5
	var d:=size.z*.5
	for layer in 4:
		var e:=.018 if layer in [0,3] else .008
		var y:float=[-h,-h+.011,h-.011,h][layer]
		var sx:=w-e
		var sz:=d-e
		paint(edge if layer==3 else body,TILE)
		for i in 8:
			var a:=TAU*(i+.5)/8.
			var p:=Vector3(sx*clampf(cos(a)*2.09,-1.,1.),y,sz*clampf(sin(a)*2.09,-1.,1.))
			var normal:Vector3=(Vector3(cos(a),.0,sin(a))+Y*float([-.801,-.16,.108,.72][layer])).normalized()
			put(at+axes*p,axes*normal)
			if layer:
				var m:=start+8*layer+i
				var z:=start+8*layer+(i+1)%8
				stitch(m-8,z-8,m,z)
	for i in range(1,7):
		for j in [0,i,i+1]:t.add_index(start+24+j)

func kiln():
	scatter_bits(LOAM,.407,12,TILE)
	for i in 10:
		var a:=2.41*i
		delay=i%3*.125
		stone(ray(a)*.209+Y*(.049+.059*cos(a)*cos(a)),Vector3(.219,.153,.221),[CLAY,"b66236","a75030"][i%3],i,TILE)
	for i in 3:
		section(Vector3(.044*sin(variation+i),.142+.072*i,-.04),Basis(Y,.173*variation+.203*i)*Basis(Z,-.071),.125+i*.125)
		tile(O,Vector3(.419,.089,.277),I,"b54427","ec9354")
		for j in 3:
			disk(X*(j-1)*.102+Y*.042,.034,.004,"803321",TILE,I,9)
	section(Vector3(-.093,.239,.151),Basis(Y,-.117)*Basis(X,.941)*Basis(Z,-.43),.5)
	tile(O,Vector3(.225,.066,.348),I,"c14c32","d67941")
	delay=.625
	# Fragment of an old relief, stamped with the island's sprout mark.
	var teal:String=CERAMIC[variation]
	disk(Y*.036,.084,.016,IVORY,ENAMEL)
	disk(Y*.045,.072,.011,teal,ENAMEL)
	for s in [-1.,1.]:
		petal(Y*.052+Z*.026,Basis(X,-PI*.5)*Basis(Z,.591*s),.62,GOLD)
	section(Vector3(.151,.308,-.047),Basis(Y,.539)*Basis(X,-.274),.75)
	stone(O,Vector3(.211,.174,.171),"bd573a",11,TILE)
	section(Vector3(.072,.339,.021),Basis(Y,.767),.875)
	stone(O,Vector3(.163,.183,.183),"ed8446",3,TILE)

func leaded(at:Vector3,s:float,axes:Basis,c:String):
	var h:=s*.611
	var tip:=at+axes.y*h
	var l:=at-axes.x*s*.423
	var r:=at+axes.x*s*.423
	var foot:=at-axes.y*h
	paint(c,PANE)
	quad(foot,l,r,tip)
	for pair in [[tip,l],[l,foot],[foot,r],[r,tip]]:
		pin(pair[0],pair[1],.009,TIN,IRON,-1.,6)
	var a:=tip.lerp(l,.311)
	pin(a,r.lerp(tip,.193),.007,"bffffe",PANE,.002,6)

func glazier():
	var shades:=["1abdbb","7bddd1","3b99bd","2b678f","56b295"]
	# Leaded panes and the top light of a conservatory window.
	for j in 8:
		section(ray(j*2.413)*(.229+.083*sin(j*1.47))+Y*.029,Basis(Y,j*.873)*Basis(X,-1.521),.125*(j%4))
		leaded(O,.141+.069*cos(j*1.431),I,shades[j%5])
	section(Vector3(.0,.069,.0),Basis(Y,-.267+.164*variation))
	for s in [-1.,1.]:
		board(X*s*.235,Vector3(.046,.094,.417),STEEL,IRON)
		board(Z*s*.176,Vector3(.441,.068,.053),TEAL,ENAMEL)
		nut(X*s*.236+Y*.047+Z*.139,.033)
	for j in 3:
		section(Vector3(.03*j-.047,.068,(j-1)*.114),Basis(Y,-.077+.166*variation)*Basis(X,-.254+.091*j)*Basis(Z,.244-.193*j),.125+j*.25)
		var h:=.419-.048*j
		for s in [-1.,1.]:
			board(X*s*.173+Y*h*.411,Vector3(.027,h*.87,.034),TEAL,ENAMEL)
		var top:=Y*h*.763
		var p:=top+X*.173
		for k in 9:
			var a:float=(k+1)*PI/9.
			var q:=top+(X*cos(a)+Y*sin(a))*.171
			paint(shades[(variation+k+j)%5],PANE)
			quad(top,p,top,q)
			pin(p,q,.014,GOLD,BRASS,-1.,6)
			if k%3==0:pin(top,q,.006,TIN,IRON,-1.,6)
			p=q
		board(top,Vector3(.367,.019,.031),GOLD,BRASS)
		delay+=.125
		leaded(top*.5,.251-.024*j,I,shades[(variation+j)%5])
		for s in [-1.,1.]:
			leaded(top*.5+X*.118*s,.134,I,shades[(variation+j+2)%5])
	section(Vector3(-.116,.149,.217),Basis(Y,.217)*Basis(X,-.681)*Basis(Z,.814),.875)
	leaded(O,.279,I,"75ded8")

func crystal(at:Vector3,axes:Basis,r:float,h:float,c):
	var shift:=axes.z*r*.297
	for j in 6:
		var a:=j*TAU/6.
		var b:=(j+1)*TAU/6.
		var v1:=axes*ray(a)
		var v2:=axes*ray(b)
		var high:=at+axes.y*h*.732+shift
		var tip:=at+axes.y*h+shift*1.26
		var color:=Color(c)
		paint(color.darkened(.097*float((j+variation)%3)),PANE)
		quad(at+v1*r*.713,high+v1*r,at+v2*r*.713,high+v2*r)
		paint(color.lightened(.118*float(j%3)),BEACON)
		quad(high+v1*r,tip,high+v2*r,tip)
		if j==1:pin(at+v1*r*.713,high+v1*r,r*.042,"fff0a1",BEACON,r*.069,4)

func geode():
	var dark:=["5f5370","6a5458","594c56","806468"]
	stone(Y*.08,Vector3(.583,.209,.523),dark[0],11,SLATE)
	scatter_bits(dark,.429,12,SLATE)
	for i in 12:
		delay=i%4*.125
		stone(ray(i*TAU/12.)*.256+Y*.087,Vector3(.178,.122+.101*sin(i)*sin(i),.169),dark[i%4],i,SLATE)
	for i in 14:
		var a:=i*2.391+variation
		var r:=.057+.029*sin(i*5.+1.)
		var h:=.21+.144*sin(i*1.567+1.)
		var v:=ray(a)
		delay=(1+i%6)*.125
		crystal(Y*.105+v*.143,Basis(Y,a)*Basis(X,.231+.541*absf(cos(a))),r,h,["ff9314","ef660c","ffca31"][i%3])
	for j in 3:
		delay=.625+j*.125
		crystal(Y*.104+ray(j*2.14)*.073,Basis(Y,j*2.14)*Basis(X,.317-.105*j),.083,.328+.104*j,["ffac12","e98601","ffd038"][j])
	for j in 7:
		delay=j*.125
		crystal(Y*.027+ray(j*2.441)*.321,Basis(Y,j*2.441)*Basis(X,1.221),.032,.117,"ffbe22")

func flotsam():
	var pale:=["b7906a","cda06c","bb8052","d9ae88"]
	scatter_bits(COBBLE,.376,8)
	for i in 6:
		var upper:=i>=3
		var j:=(i%3)
		var z:=.158*(j-1) if not upper else (.5-j)*.151
		var p:=Vector3(.041*sin(variation+i),.095 if not upper else .217,z)
		if i==5:p=Vector3(.048,.341,-.012)
		var b:=Basis(Y,.118*sin(3.*i+.413*variation))*Basis(Z,-PI*.5+.053*cos(i*2.1))
		section(p,b,.125*i)
		var l:=.29+.069*sin(2.39*i+.781)
		var r:=.077+.013*cos(7.178*i)
		var c:String=pale[(variation+i)%4]
		turn(O,[.0,-l,r,-l,r*1.012,-l*.919,r*.969,-.065,r*1.046,.067,r*.812,l,r*.721,l+.008,.0,l+.008],c,OAK,12)
		for s in [-1.,1.]:
			var cut:Vector3=Y*(l+.009)*s
			disk(cut,r*.768,.009,"f5c583",OAK,Basis(X,PI) if s<0 else I,14)
			for j0 in 2:rim(cut+Y*s*.005,r*(.352+.19*j0),.0034,WOOD[2],OAK,I,14)
		for k in 5:
			var a:=1.27*k+.197*variation
			var v:=ray(a)
			pin(v*r-Y*l*.718,v*r*.937+Y*l*.521,.005,"805332",OAK,.002,5)
		pin(Y*.081+Z*r*.53,Y*.116+Z*(r+.037),.027,c,OAK,.016,7)
	section(Y*.181,Basis(Z,-PI*.5),.75)
	for s in [-1.,1.]:
		for j in 3:
			rim(Y*(s*.166+.015*j),.22,.009,["ac713f","e6b460","906544"][j],CANVAS,I,21)
	section(Vector3(.116,.407,.021),Basis(Y,.69)*Basis(Z,-1.52),.875)
	pin(-Y*.191,Y*.173,.036,pale[0],OAK,.017,9)
	pin(-Y*.039,Y*.094-Z*.091,.024,pale[2],OAK,.011,9)
