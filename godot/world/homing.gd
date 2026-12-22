extends "res://world/instruments.gd"
## Garden wayfinders. Forward (+Z) is always the bearing of the front
## step. The two brass wings can lift independently on their own pins.
const Plant=preload("res://plants/meadow.gd")
const SHELL=["24584b","245076","8c3631"]
const INLAY=["55b594","5397d0","f07b36"]
const EDGE=["eee4bd","dde9e9","fbe9b5"]
const EYE="150f18"
var plants:Plant

func make(code:int)->ArrayMesh:
	var shell:String=SHELL[code]
	var edge:String=EDGE[code]
	var light:String=INLAY[code]
	# Runnels between the ribs carry rain down to the flower patch.
	turn(O,[.217,-.061,.26,.027,.243,.048,.207,.071,.111,.079,.0,.078],"cab393",LIME,12)
	disk(Y*.081,.174,.031,BRONZE,BRASS,I,14)
	bolts(Y*.101,.146,5,.011)
	turn(O,[.145,.088,.131,.141,.086,.172,.069,.392,.116,.436,.132,.465,.0,.466],shell,ENAMEL,16)
	for j in 7:
		var v:=Z.rotated(Y,j*TAU/7.)
		var a:=v*.086+Y*.171
		var b:=v*.069+Y*.391
		pin(a,b,.009,GOLD,BRASS,.006,5)
		var w:=Basis(Y,j*TAU/7.)*Basis(X,-.519)
		bead(v*.114+Y*.148,Vector3(.05,.066,.021),light,ENAMEL,w,7,4)
	rim(Y*.177,.088,.011,GOLD,BRASS)
	rim(Y*.392,.076,.013,GOLD,BRASS)
	disk(Y*.472,.157,.036,"8a5532",OAK,I,10)
	disk(Y*.491,.153,.018,GOLD,BRASS,I,10)
	# A miniature of the lit potting shed on each side.
	board(Y*.578,Vector3(.191,.167,.174),edge,PORCELAIN)
	for d in [-1.,1.]:
		var door:Vector3=Z*.09*d+Y*.567
		board(door,Vector3(.094,.142,.016),shell,ENAMEL)
		board(door+Z*.01*d,Vector3(.077,.124,.007),"ffdc77",LAMP)
		board(door+Z*.017*d,Vector3(.009,.122,.009),BRONZE,BRASS)
		board(door+Z*.017*d,Vector3(.082,.008,.009),BRONZE,BRASS)
		var signum:float=d
		var eave:=Basis(Z,-.58*signum)
		var mid:=X*.068*signum+Y*.681
		board(mid,Vector3(.184,.037,.244),shell,ENAMEL,eave)
		for side in [-1.,1.]:board(mid+Z*.122*side,Vector3(.178,.022,.011),GOLD,BRASS,eave)
		var pane:=X*.097*signum+Y*.573
		disk(pane,.051,.014,BRONZE,BRASS,Basis(Z,PI*.5),12)
		disk(pane+X*.009*signum,.041,.013,"ffe687",LAMP,Basis(Z,PI*.5),12)
	turn(O,[.078,.692,.057,.738,.039,.741,.022,.824,.047,.839,.0,.843],GOLD,BRASS,14)
	# A long stem and a swallowtail keep the pointer legible at a distance.
	pin(Y*.816-Z*.328,Y*.816+Z*.319,.014,BRONZE,BRASS,.011)
	turn(Vector3(.0,.816,.298),[.0,.0,.061,.0,.022,.068,.0,.111],GOLD,BRASS,6,FACE)
	for j in 3:
		for d in [-1.,1.]:
			var p:Vector3=Y*.816-Z*(.239+.04*j)
			pin(p,p-Z*.052+Y*.04*d,.011,GOLD,BRASS,.013,5)
	var crown:=Y*.956
	casting(crown,code)
	# Split tail and a tiny crown of swept-back metal feathers.
	for j in range(-1,2):
		var at:=crown+Y*.043-Z*.217+X*j*.047
		var b:=Basis(Y,-j*.293)*Basis(X,.321)
		bead(at,Vector3(.07,.031,.243 if j else .174),GOLD if j==0 else light,BRASS if j==0 else ENAMEL,b,10,5)
		var brush:=crown+Y*(.213-.013*absi(j))+Z*.054+X*j*.034
		bead(brush,Vector3(.048,.028,.139),GOLD if j==0 else shell,BRASS if j==0 else ENAMEL,Basis(Y,-j*.227)*Basis(X,.365),9,5)
	var beak:=crown+Y*.118+Z*.21
	turn(beak,[.034,.0,.041,.023,.023,.065,.0,.103],GOLD,BRASS,11,FACE)
	for d in [-1.,1.]:
		var axis:Vector3=X*d
		var eye:=crown+axis*.084+Y*.133+Z*.166
		bead(eye,Vector3.ONE*.068,GOLD,BRASS)
		bead(eye+axis*.009+Z*.004,Vector3.ONE*.057,EYE,PANE)
		bead(eye+axis*.03+Z*.016+Y*.013,Vector3.ONE*.012,IVORY,PORCELAIN)
		var hub:=crown+axis*.093+Y*.026+Z*.035
		pin(hub-axis*.022,hub+axis*.059,.035,BRONZE,BRASS,.033)
		delay=20. if d<.0 else 21.
		for i in 5:
			var start:=hub+Z*(.057-i*.025)
			var tip:Vector3=start+axis*(.193+.034*sin(i*.857))-Z*(i*.033+.023)+Y*(.079-i*.021)
			var b:=Basis(Quaternion(axis,(tip-start).normalized()))
			var l:=tip.distance_to(start)
			bead(start.lerp(tip,.5),Vector3(l,.037,.056),GOLD,BRASS,b,9,5)
			bead(start.lerp(tip,.523)+b.y*.005,Vector3(l*.839,.037,.053),edge if i%2 else light,ENAMEL,b,9,5)
			bead(start.lerp(tip,.292)+b.y*.018,Vector3(l*.532,.024,.058),shell,ENAMEL,b,8,4)
		bead(hub+axis*.05,Vector3(.143,.068,.164),light,ENAMEL,I,10,6)
		disk(hub+axis*.049+Y*.031,.039,.015,GOLD,BRASS,I,10)
		disk(hub+axis*.049+Y*.041,.019,.012,BRONZE,BRASS,I,6)
		delay=.0
	plants=Plant.new(4592+code)
	for i in 3:
		var p:=Z.rotated(Y,i*2.094+.67*code)*.218
		plants.grass(p,i*.231,.181,8)
		plants.rose(p,.17+i*.136,.136+i*.047,Color("ff9b51" if i else "ffede3"))
	return take()

# Longitudinal sections for the enamel shell. The breast runs continuously
# up into the throat, with a light glaze and a narrow gilt edge.
const LOFT=[
	Vector4(-.202,.027,.014,.018),Vector4(-.145,.009,.064,.053),
	Vector4(-.101,.004,.089,.078),Vector4(-.057,.012,.109,.101),
	Vector4(-.006,.017,.121,.119),Vector4(.031,.031,.124,.134),
	Vector4(.064,.051,.119,.142),Vector4(.106,.069,.114,.142),
	Vector4(.139,.084,.107,.122),Vector4(.18,.098,.086,.097),
	Vector4(.218,.112,.055,.06),Vector4(.242,.114,.013,.017)]
func section(k:int,c:Vector2)->Vector3:
	var q:Vector4=LOFT[clampi(k,0,LOFT.size()-1)]
	return Vector3(q.z*c.x,q.y+q.w*c.y,q.x)

func casting(at:Vector3,code:int):
	const SIDES=20
	for i in LOFT.size():
		var off:=n
		for j in SIDES:
			var v:=Vector2.from_angle(TAU*j/SIDES)
			var p:=section(i,v)
			var tint:=smoothstep(.021,.094,p.z)
			var glaze:=Color(SHELL[code]).lerp(Color(INLAY[code]),tint)
			if v.y<-.34:
				glaze=Color(EDGE[code])
			elif v.y<-.25:glaze=Color("f1c066")
			paint(glaze,PORCELAIN)
			var q:Vector4=LOFT[i]
			var side:=Vector3(-q.z*v.y,q.w*v.x,.0)
			var spine:=section(i+1,v)-section(i-1,v)
			put(at+p,side.cross(spine).normalized())
			if i>0:
				var k:=off+j
				var other:=off+(j+1)%SIDES
				stitch(k-SIDES,k,other-SIDES,other)
	for end in [0,LOFT.size()-1]:
		var q:Vector4=LOFT[end]
		bead(at+Vector3(.0,q.y,q.x),Vector3(q.z*2.,q.w*2.,.015),SHELL[code],ENAMEL,I,8,4)
