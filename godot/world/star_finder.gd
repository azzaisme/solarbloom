extends "res://world/instruments.gd"
## An armillary with three separate axes. After Vega hands over the
## lens, the feathered needle sights the nearest unopened box.
const ORB=34
const POINTER=35
const INK=["1a3157","183955","523f74"]
const PIGMENT=["345577","2e7779","714e86"]
const LENS=["91dfff","7ff1d6","bf9bfb"]
const CENTRE=Vector3(.0,.821,.0)
const Plant=preload("res://plants/meadow.gd")
var plants:Plant

func make(style:int)->ArrayMesh:
	var code:=style%3
	var navy:String=INK[code]
	var seam:String=PIGMENT[code]
	turn(O,[.284,-.021,.306,.038,.297,.056,.262,.081,.217,.094,.0,.094],"d1b895",LIME,22)
	turn(O,[.19,.078,.234,.087,.224,.137,.174,.159,.139,.214,.111,.352,.134,.426,.188,.461,.0,.468],navy,ENAMEL,24)
	rim(Y*.128,.216,.013,GOLD,BRASS,I,22)
	bolts(Y*.087,.256,8,.013)
	for i in 10:
		var a:=i*TAU/10.
		var b:=Basis(Y,a)
		var v:=b.z
		var from:=v*.208+Y*.136
		var tip:=v*.153+Y*.44
		var middle:=v*.119+Y*.32
		pin(from,middle,.017,BRONZE,BRASS,.007)
		pin(middle,tip,.007,GOLD,BRASS,.011)
		if i%2==0:
			var col:=GOLD if i%3==0 else seam
			board(from*.3+middle*.7,Vector3(.046,.046,.031),col,ENAMEL,b*Basis(X,-.37)*Basis(Z,.785))
	turn(O,[.137,.391,.164,.427,.236,.494,.226,.509,.197,.512,.171,.479,.0,.43],GOLD,BRASS,24)
	disk(Y*.481,.199,.025,navy,ENAMEL,I,22)
	for j in 3:
		rim(Y*.494,.066+.044*j,.003,IVORY,BRASS,I,20)
	var swivel:=Basis(Z,.443-.135*code)
	# These flat meridian hoops stay put. The celestial circles precess inside.
	hoop(CENTRE,swivel*FACE,.319,.041,.016,navy)
	rim(CENTRE+Z*.021,.319,.006,GOLD,BRASS,swivel*FACE,36)
	rim(CENTRE-Z*.021,.319,.006,GOLD,BRASS,swivel*FACE,36)
	for j in 24:
		var a:=j*TAU/24.
		var b:=swivel*Basis(Z,a)
		board(CENTRE+b.y*.319+Z*.022,Vector3(.009,.038 if j%3==0 else .017,.005),GOLD,BRASS,b)
	rim(CENTRE,.299,.01,GOLD,BRASS,I,36)
	for signum in [-1.,1.]:
		var p:Vector3=CENTRE+swivel.y*.32*signum
		bead(p,Vector3.ONE*.057,BRONZE,BRASS,I,10,6)
		if signum>0.:
			pin(p,p+swivel.y*.102,.019,GOLD,BRASS,.007)
			star(p+swivel.y*.107,.081,swivel,GOLD,BRASS)
	delay=14.
	var slant:=Basis(Z,-.354-.117*code)
	hoop(CENTRE,slant,.237,.028,.015,seam)
	rim(CENTRE+slant.y*.016,.239,.005,GOLD,BRASS,slant,30)
	for i in 7:
		var p:=CENTRE+slant*Z.rotated(Y,i*TAU/7.)*.237
		bead(p,Vector3.ONE*(.046 if i else .073),GOLD if i%3 else LENS[code],BRASS if i%3 else ORB,I,10,6)
	delay=15.
	var ring:=Basis(X,1.137)*Basis(Z,.661)
	rim(CENTRE,.173,.012,GOLD,BRASS,ring,32)
	rim(CENTRE,.124,.009,IVORY,BRASS,Basis(Z,1.228),26)
	bead(CENTRE+ring.x*.172,Vector3.ONE*.067,"f5b674",ORB,I,12,7)
	if style%2==0:
		bead(CENTRE,Vector3.ONE*.181,LENS[code],ORB,I,22,13)
		rim(CENTRE,.113,.009,IVORY,BRASS,ring,24)
	else:
		star(CENTRE,.129,I,LENS[code],ORB)
		star(CENTRE,.104,Basis(Y,PI*.5),LENS[code],ORB)
	# A horizontal arrow rotates independently of every gimbal.
	delay=16.
	pin(CENTRE-Z*.34,CENTRE+Z*.359,.013,GOLD,BRASS,.009,8)
	for j in 3:
		for side in [-1.,1.]:
			var root:=CENTRE-Z*(.341-j*.034)
			pin(root,root-Z*.054+X*.031*side,.012,IVORY,BRASS,.008,6)
	turn(CENTRE+Z*.336,[.0,.0,.06,.009,.037,.038,.0,.123],GOLD,BRASS,6,FACE)
	turn(CENTRE+Z*.356,[.038,.0,.026,.069,.0,.109],"ffc563",POINTER,6,FACE)
	rim(CENTRE+Z*.334,.046,.008,"fff3b3",POINTER,FACE,13)
	plants=Plant.new(41895+style)
	for j in 5:
		var a:=TAU*j/5.+.343*style
		var p:=Z.rotated(Y,a)*.279
		plants.grass(p,.124+j*.061,.187,9)
		for l in 3:
			var d:=Z.rotated(Y,a+.757*(l-1))
			plants.blade(p,d*.134+Y*plants.rand(.116,.217),.038,Color("377665" if l%2 else "679441"),.122+.32*plants.rand(.0,1.),.369,1,.228,.516)
		if j%2==0:plants.spire(p,.143*j,.21)
	return take()

func hoop(at:Vector3,axes:Basis,r:float,width:float,h:float,c):
	var w:=width*.5
	var a:=h*.5
	turn(at,[r+a,-w,r+a,w,r-a,w,r-a,-w,r+a,-w],c,ENAMEL,36,axes)

func star(at:Vector3,r:float,b:Basis,c,kind:int):
	paint(c,kind)
	var p:=at+b.z*r*.393
	var q:=at-b.z*r*.393
	for j in 8:
		var v:=b*Y.rotated(Z,j*PI*.25)
		var a:=at+v*r*(1.13 if j%4==0 else .861 if j%2==0 else .28)
		var w:=b*Y.rotated(Z,(j+1)*PI*.25)
		var d:=at+w*r*(1.13 if (j+1)%4==0 else .861 if j%2 else .28)
		quad(p,a,d,q)
