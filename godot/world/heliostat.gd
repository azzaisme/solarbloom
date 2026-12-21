extends "res://world/instruments.gd"
## A watch of articulated collectors. Each leaf is a little copper tray
## holding separate enamel-backed cells. The axle passes through the
## centre of the crown so its bearing can move in both directions.
const Plant=preload("res://plants/meadow.gd")
const VEIN=32
const BACKLIGHT=33
var plants:Plant
const TIN="81b0b9"
const CELL=29
const GLASS=30
const LOWER=["165a62","205079","4e7c61"]
const TIPS=["316b9f","295ba6","238495"]
const CORE=["ffb233","fda847","ffd269"]
const EDGE=["e8a241","ee8239","df9f4b"]
const AXLE=Vector3(0,1.189,0)

func flower(code:int)->ArrayMesh:
	var style:int=code%3
	var c:String=LOWER[style]
	turn(O,[.331,-.029,.358,.024,.351,.053,.329,.077,.273,.096,.0,.096],"c99f76",LIME,24)
	turn(O,[.298,.083,.309,.095,.308,.127,.285,.143,.231,.173,.193,.181,.0,.181],c,ENAMEL,28)
	bolts(Y*.141,.274,10,.016)
	rim(Y*.164,.231,.013,GOLD,BRASS,I,27)
	# Taper the support like an old cast lamp standard.
	turn(O,[.159,.166,.206,.201,.211,.238,.174,.279,.151,.367,.137,.592,.131,.628,.145,.653,.137,.688,.096,.738,.082,.799,.0,.817],IVORY,PORCELAIN,24)
	rim(Y*.278,.172,.012,BRONZE,BRASS,I,22)
	rim(Y*.643,.139,.015,GOLD,BRASS,I,22)
	for i in 10:
		var b:=Basis(Y,TAU*i/10.)
		var low:=b.z*.157+Y*.282
		var high:=b.z*.121+Y*.627
		pin(low,high,.013,GOLD,BRASS,.009,6)
		if i%2==0:
			var strut:=b*Basis(X,-.106)
			board(low.lerp(high,.451),Vector3(.058,.246,.02),c,ENAMEL,strut)
			board(low.lerp(high,.472)+b.z*.013,Vector3(.019,.196,.009),"ffce6a",BEACON,strut)
	turn(O,[.1,.723,.112,.738,.114,.768,.097,.783,.061,.818,.055,1.098,.0,1.126],c,ENAMEL,18)
	for i in 5:rim(Y*(.813+.054*i),.067,.011,GOLD if i%2 else BRONZE,BRASS,I,12)
	for s in [-1.,1.]:
		var b:=Basis(Y,.364+PI*.5*s)
		sprig(b,.672 if s>0 else .548,style)
	badge(Z*.154+Y*.446,.103,style)
	# Windings lead to a spherical swivel, below the hinged annulus.
	bead(Y*1.102,Vector3.ONE*.179,DARK,IRON,I,14,8)
	rim(Y*1.083,.083,.011,GOLD,BRASS,I,16)
	delay=12.
	turn(AXLE,[.036,-.112,.062,-.093,.118,-.062,.147,-.046,.139,-.019,.129,.002,.0,.002],c,ENAMEL,24)
	rim(AXLE-Y*.024,.123,.012,GOLD,BRASS,I,25)
	turn(AXLE,[.086,-.021,.111,.014,.104,.04,.086,.053,.0,.052],BRONZE,BRASS,20)
	rim(AXLE+Y*.041,.088,.009,GOLD,BRASS,I,25)
	bead(AXLE+Y*.053,Vector3(.159,.109,.159),CORE[style],GLASS,I,22,9)
	for j in 13:
		var v:=Z.rotated(Y,TAU*j/13.)
		bead(AXLE+Y*.072+v*.058,Vector3.ONE*.027,IVORY,GLASS,I,6,4)
	var count:=10 if code%2 else 8
	for i in count:
		delay=13.+float(i)/count
		leaf(Basis(Y,TAU*i/count),style,.344 if code<3 else .351,8./count)
	groundcover(code)
	return take()

func groundcover(code:int):
	# The roots are cut into the footing, leaving the path around it clear.
	plants=Plant.new(723+133*code)
	for j in 5:
		var a:float=TAU*j/5.+code*1.44
		var d:=Z.rotated(Y,a)
		var p:=Y*.016+d*.36
		var t:=plants.rand(.09,.318)
		plants.grass(p,t,.098,7)
		for i in 4:
			var s:=d.rotated(Y,(i-1.5)*1.07)
			var c:=Color("63a452" if i%2 else "92bb4b")
			plants.blade(p,(s*.721+Y*plants.rand(.54,1.63))*.153,.038,c,t+.07*i,.38,1,.267,.407,5)
		if j%2==0:
			var high:=p+Y*plants.rand(.123,.237)+d*.059
			plants.stem([p,high],.005,.003,Color("486524"),t+.16,.393,5)
			plants.daisy(high,t+.47,.071,Color("ffbe2f" if code%2 else "fff0bb"),.328)

func sprig(b:Basis,h:float,v:int):
	var root:=b.z*.078+Y*h
	var bud:=root+b.z*.17+Y*.134
	var end:=bud+b.z*.125+Y*.02
	pin(root,bud,.026,BRONZE,BRASS,.012,8)
	var a:=b*Basis(X,-.418)
	bead(bud,Vector3(.157,.039,.284),LOWER[v],ENAMEL,a,12,6)
	bead(bud+Y*.018,Vector3(.125,.014,.256),TIPS[v],CELL,a,12,5)
	pin(bud-a.z*.122+Y*.018,end+Y*.032,.009,GOLD,BRASS,.003,6)
	for i in 3:
		pin(bud+a.z*(i-1)*.054+Y*.031-a.x*.051,bud+a.z*(i-1)*.054+Y*.031+a.x*.051,.003,TIN,BRASS,.003,5)

func rib(b:Basis,t:float,w:float,l:float)->Vector3:
	return AXLE+b.z*(.113+t*l)+Y*(.023*sin(PI*t)+.052*t*t)+b.x*w

func leaf(b:Basis,v:int,l:float,w:float):
	var pivot:=AXLE+b.z*.113
	pin(pivot-b.x*.039,pivot+b.x*.039,.016,DARK,IRON,.016,10)
	for s in [-1.,1.]:
		bead(pivot+b.x*.037*s,Vector3.ONE*.03,GOLD,BRASS,I,8,4)
	var outline:=[.027,.058,.076,.089,.094,.086,.068,.042,.012,.0]
	for i in 9:
		var a:=i/9.
		var z:=(i+1)/9.
		var start:float=outline[i]*w
		var end:float=outline[i+1]*w
		var l0:=rib(b,a,-start,l)
		var r0:=rib(b,a,start,l)
		var l1:=rib(b,z,-end,l)
		var r1:=rib(b,z,end,l)
		var d:=Y*.017
		paint(EDGE[v],BRASS)
		quad(l0,r0,l1,r1)
		quad(l0-d,l0,l1-d,l1)
		quad(r0,r0-d,r1,r1-d)
		paint(LOWER[v],BACKLIGHT)
		quad(r0-d,l0-d,r1-d,l1-d)
		pin((r0+l0)*.5-d,(r1+l1)*.5-d,.007,"ffc662",VEIN,.005,5)
		if i<8 and i>0:
			# Split cells and narrow busbars, including the view from below.
			for s in [-1.,1.]:
				var u:float=(a+.009) if i>1 else a
				var v0:Vector3=rib(b,u,s*.004,l)+Y*.004
				var v1:Vector3=rib(b,u,s*(start-.011),l)+Y*.004
				var v2:Vector3=rib(b,z,s*.004,l)+Y*.004
				var v3:Vector3=rib(b,z,s*maxf(.004,end-.011),l)+Y*.004
				paint(TIPS[v] if i%2 else Color(TIPS[v]).darkened(.22),CELL)
				if s<0.:quad(v1,v0,v3,v2)
				else:quad(v0,v1,v2,v3)
				if i%2==0:
					pin(v0-Y*.024,v1-Y*.024,.004,"ffc465",VEIN,.002,4)
	bead(rib(b,.857,.0,l)-Y*.02,Vector3.ONE*.029,CORE[v],BEACON,I,7,4)
