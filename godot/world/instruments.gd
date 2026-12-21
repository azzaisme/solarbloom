extends "res://world/joinery.gd"
## Finished geometry is drawn extended. The vertex program slides each
## smaller brass tube into its sleeve, starting with the outermost one.
const BEACON=17
const DARK="29353c"
const JET="15242a"
const IVORY="ffedc6"
const GOLD="f4b34e"
const BRONZE="ac5427"
const CERAMIC=["187776","2a5571","bc4d2a"]
const FACE=Basis(X,PI*.5)

func build(type:String,code:int)->ArrayMesh:
	match type:
		"Radio":radio(code)
		"Standpipe":hydrant(code)
	return take()

func disk(at:Vector3,r:float,d:float,c,kind:int,axes:=I,sides:=16):
	turn(at,[r,-d*.5,r,d*.26,r*.966,d*.5,.0,d*.5],c,kind,sides,axes)

func bolts(at:Vector3,radius:float,spread:int,w:=.016):
	for j in spread:
		var p:=at+X.rotated(Y,TAU*j/spread)*radius
		disk(p,w,w*.68,GOLD,BRASS,I,6)

func badge(at:Vector3,r:float,code:int):
	var scale:=r/.1
	disk(at,r,.022,GOLD,BRASS,FACE,22)
	disk(at+Z*.013,r*.874,.014,JET,ENAMEL,FACE,22)
	var p:=at+Z*.022
	for j in 5:
		var h:float=r*[.17,.39,.63,.34,.134][j]
		var m:=p+X*r*(j-2)*.276
		pin(m-Y*h,m+Y*h,.008*scale,["84ffe1","b1e4ff","ffc762"][code],BEACON)
	rim(p,r*.812,.003*scale,BRONZE,BRASS,FACE,20)

func wire(a:Vector3,b:Vector3,sag:float,w:float,c:String):
	var p:=a
	for i in 14:
		var u:float=(i+1)/14.
		var f:float=4.*u*(1.-u)
		var end:=a.lerp(b,u)+Vector3(.0,-sag*f,.022*f)
		pin(p,end,w,c,IRON,-1.,6)
		p=end

func radio(code:int):
	var body:String=CERAMIC[code]
	turn(O,[.298,-.029,.325,.018,.325,.067,.307,.087,.263,.114,.0,.114],"ceac7d",LIME,22)
	turn(O,[.271,.083,.292,.1,.292,.122,.233,.142,.212,.139,.153,.167,.0,.167],DARK,IRON,20)
	bolts(Y*.13,.267,9)
	turn(O,[.206,.133,.212,.174,.206,.376,.19,.414,.147,.438,.118,.452,.0,.461],body,ENAMEL,24)
	for y in [.163,.384,.423]:
		rim(Y*y,.207 if y<.4 else .168,.012,GOLD,BRASS,I,22)
	badge(Vector3(0,.277,.202),.082,code)
	for i in 9:
		var v:=Z.rotated(Y,i*.509+1.)
		var p:=Y*.275+v*.209
		pin(p+Y*.068,p-Y*.068,.012,BRONZE,BRASS)
	disk(Y*.446,.141,.04,IVORY,PORCELAIN)
	for i in 4:
		delay=float(i)
		var h:=.801+i*.342
		var r:=.084-.016*i
		var pole:=Y*h
		turn(pole,[r,-.397,r,-.042,r*.951,-.036,r*.951,-.016,.0,-.016],body if i%2==0 else IVORY,ENAMEL,14)
		turn(pole,[r,-.074,r+.013,-.068,r+.013,-.021,r+.009,-.013,r,-.011],GOLD,BRASS,14)
		rim(pole-Y*.089,r,.007,DARK,IRON,I,12)
	var stem:=Y*1.801
	board(stem,Vector3(.901,.057,.081),body,ENAMEL)
	board(stem+Y*.032,Vector3(.914,.017,.095),GOLD,BRASS)
	for side in [-1.,1.]:
		var x:=X*float(side)
		var p:=stem+x*.369
		pin(stem-Y*.188,p-Y*.02,.017,BRONZE,BRASS,.024)
		wire(stem+x*.038+Z*.052,p+Z*.042,.214,.012,JET)
		pin(p-Y*.072,p+Y*.216,.019,DARK,IRON)
		disk(p-Y*.041,.039,.044,GOLD,BRASS,I,8)
		for j in 3:
			turn(p+Y*(.047+.046*j),[.032,.0,.071,.004,.072,.014,.067,.019,.052,.033,.031,.034,.026,.054],"8bdac1" if j!=1 else IVORY,PORCELAIN,12)
		disk(p+Y*.204,.046,.033,BRONZE,BRASS)
		bead(p+Y*.232,Vector3(.05,.054,.05),"ffb74f",LAMP)
	disk(Y*1.866,.093,.069,GOLD,BRASS)
	turn(O,[.057,1.892,.066,1.914,.066,2.031,.053,2.046,.0,2.046],"62ffe6",BEACON,16)
	for i in 5:
		var p:=X.rotated(Y,TAU*i/5.)*.066
		pin(p+Y*1.889,p+Y*2.037,.007,BRONZE,BRASS)
	turn(O,[.073,2.03,.084,2.038,.076,2.059,.046,2.087,.018,2.088,.0,2.093],GOLD,BRASS,14)
	pin(Y*2.06,Y*2.214,.012,DARK,IRON,.007)
	bead(Y*2.212,Vector3.ONE*.054,GOLD,BRASS)
	delay=.0

func hydrant(code:int):
	# Each little standpipe has a turning valve, a coil of hose and a
	# glazed reservoir. The spout clears the front of the stone drain.
	var enamel:String=CERAMIC[code]
	turn(O,[.292,-.041,.296,.014,.276,.041,.214,.053,.193,.047,.17,.032,.0,.031],"ccb48d",LIME,20)
	rim(Y*.051,.218,.013,BRONZE,BRASS)
	turn(O,[.143,.036,.158,.047,.157,.11,.123,.136,.123,.433,.145,.454,.145,.495,.117,.512,.11,.578,.062,.598,.0,.6],enamel,ENAMEL,18)
	bolts(Y*.052,.178,7,.014)
	for y in [.097,.174,.435,.525]:rim(Y*y,.145 if y<.122 else .12,.015,GOLD,BRASS)
	for i in 4:rim(Y*(.217+i*.056),.138,.028,["2e5255","366852","7e4523"][code],IRON,I,16)
	# Upturned elbow and flared brass collar
	var p:=Y*.477
	var bend:=p+Z*.206
	pin(p,bend,.049,GOLD,BRASS,.041)
	bead(bend,Vector3.ONE*.09,GOLD,BRASS)
	turn(Z*.206,[.041,.478,.041,.416,.058,.395,.058,.374,.039,.369,.036,.41],GOLD,BRASS,12)
	pin(Y*.536,Y*.692,.026,BRONZE,BRASS)
	var top:=Y*.678
	delay=4.
	rim(top,.161,.018,"c14026",ENAMEL,I,24)
	for j in 6:
		var d:=X.rotated(Y,TAU*j/6.)
		pin(top,top+d*.163,.009,GOLD,BRASS,.015)
		bead(top+d*.163,Vector3(.046,.043,.046),"db4725",ENAMEL)
	disk(top,.054,.052,GOLD,BRASS,I,8)
	disk(top+Y*.031,.026,.019,DARK,IRON,I,6)
	bead(top+X*.155+Y*.041,Vector3(.052,.073,.052),IVORY,PORCELAIN)
	delay=.0
	for j in 5:
		board(Vector3((j-2)*.029,.043,.18),Vector3(.011,.011,.096),DARK,IRON)
	badge(Vector3(.123,.299,.114),.062,code)
