extends "res://world/joinery.gd"
## Five family trades. Most of the colours come from the paint left on the
## drawers. Each counter carries its own inventory and a matching shop sign.
const WOOD="89411f"
const DARK="45251e"
const HONEY="c67737"
const GOLD="d99233"
const IVORY="ffe7a8"
const ROPE="b47847"
const TIN="2f4141"
const GLASS="ffd774"
const TRADES=["Orchard","Tide table","Bakehouse","Cut flowers","Slipware"]
const DYES=["c83127","16728c","e17812","9c3967","227654"]
var trade:int
var dye:String
var rng:=RandomNumberGenerator.new()

func make(index:int)->ArrayMesh:
	trade=index
	dye=DYES[trade]
	rng.seed=trade+840
	stand()
	for side in [1.,-1.]:
		frame=Transform3D(Basis(Y,.0 if side>0. else PI),Vector3(.0,.0,.314*side))
		signboard()
	frame=Transform3D.IDENTITY
	awning()
	lantern()
	for j in 3:
		frame=Transform3D(Basis(Y,rng.randf_range(-.064,.064)),Vector3(.284*(j-1),.554,.021 if j!=1 else .077))
		match trade:
			0: fruit(j)
			1: fish(j)
			2: loaf(j)
			3: posy(j)
			4: stoneware(j)
	return take()

func stand():
	board(Y*.262,Vector3(.831,.456,.526),DARK)
	for side in [1.,-1.]:
		for i in 7:
			var x:float=(i-3)*.114
			var mat:=Color(dye).lightened(.052*absf(sin(i*2.56)))
			board(Vector3(x,.265,.269*side),Vector3(.11,.392,.021),mat,ENAMEL)
		board(Vector3(.0,.09,.277*side),Vector3(.813,.073,.038),WOOD)
		board(Vector3(.0,.448,.277*side),Vector3(.813,.051,.046),HONEY)
		board(Vector3(.0,.122,.286*side),Vector3(.769,.011,.029),GOLD,BRASS)
		var x:float=.407*side
		for end in [1.,-1.]:
			var foot:=Vector3(x,.0,end*.267)
			board(foot+Y*.259,Vector3(.079,.506,.076),WOOD)
			board(foot+Y*.04,Vector3(.09,.076,.09),TIN,IRON)
			board(foot+Y*.071,Vector3(.091,.015,.091),GOLD,BRASS)
		for i in 4:
			board(Vector3(x,.257,-.17+i*.111),Vector3(.037,.347,.105),dye,ENAMEL)
		var mount:=Vector3(x,.523,-.266)
		turn(mount,[.047,.0,.047,.133,.032,.198,.031,.811,.048,.854,.034,.898,.0,.906],WOOD,OAK,9)
		for y in [.0,.124,.77,.864]:
			turn(mount+Y*y,[.046,.0,.051,.006,.051,.026,.046,.031],GOLD,BRASS,12)
		bead(mount+Y*.927,Vector3(.072,.114,.072),GOLD,BRASS)
		pin(mount+Y*.547,mount+Vector3(.0,.676,.355),.021,WOOD)
		pin(mount+Y*.571,mount+Vector3(-side*.203,.785,.0),.019,HONEY)
		pin(mount+Vector3(.0,.797,-.027),mount+Vector3(.0,.62,.638),.022,HONEY)
		for h in [.16,.36]:
			for edge in [-1.,1.]:
				bead(Vector3(x,h,.304*edge),Vector3(.021,.021,.012),GOLD,BRASS)
	for j in 5:
		board(Vector3(.0,.512,(j-2)*.147),Vector3(.962,.066,.144),HONEY if j%2 else "ae5424")
	for end in [1.,-1.]:
		board(Vector3(.0,.51,.367*end),Vector3(.957,.031,.016),GOLD,BRASS)
		if end>0.:pin(Vector3(-.472,1.32,-.272),Vector3(.472,1.32,-.272),.038,WOOD)
		bead(Vector3(.467*end,1.32,-.272),Vector3(.079,.108,.104),GOLD,BRASS)
	for i in 13:
		board(Vector3((i-6)*.069,.546,.012),Vector3(.069,.009,.615),dye if i%2 else IVORY,ENAMEL)
	# Chalk slate, with a pair of changing tallies scratched into it.
	var slate:=Vector3(-.346,.355,.31)
	board(slate,Vector3(.109,.141,.026),WOOD)
	board(slate+Z*.016,Vector3(.091,.124,.014),TIN,IRON)
	for i in 3:
		board(slate+Vector3(-.009,.031-.025*i,.025),Vector3(.049-.01*i,.009,.006),IVORY,BRASS)
	for j in 3:
		board(Vector3(.353,.267-.075*j,.301),Vector3(.083,.054,.026),HONEY)
		bead(Vector3(.353,.267-.075*j,.324),Vector3(.027,.024,.021),GOLD,BRASS)

func signboard():
	board(Y*.283-Z*.02,Vector3(.53,.233,.036),WOOD)
	board(Y*.283,Vector3(.503,.202,.022),GOLD,BRASS)
	board(Y*.283+Z*.01,Vector3(.487,.184,.016),dye,ENAMEL)
	for s in [-1.,1.]:
		bead(Vector3(.215*s,.284,.026),Vector3(.027,.027,.011),GOLD,BRASS)
		for y in [.258,.301]:
			board(Vector3(.162*s,y,.02),Vector3(.048,.009,.008),IVORY,BRASS)
	var at:=Vector3(.0,.283,.032)
	match trade:
		0:
			for side in [1.,-1.]:bead(at+X*(side*.027)-Y*.019,Vector3(.084,.103,.026),IVORY,BRASS)
			bead(at+Y*.042+X*.026,Vector3(.086,.036,.021),IVORY,BRASS,Basis(Z,.644))
		1:
			bead(at,Vector3(.173,.098,.024),IVORY,BRASS)
			for s in [-1.,1.]:bead(at+Vector3(-.091,.016*s,.0),Vector3(.084,.036,.019),IVORY,BRASS,Basis(Z,-.74*s))
			bead(at+Vector3(.041,.009,.014),Vector3(.021,.022,.01),dye,ENAMEL)
		2:
			bead(at,Vector3(.197,.099,.022),IVORY,BRASS,Basis(Z,.264))
			for i in [-1,0,1]:bead(at+Vector3(.044*i,.028+.009*i,.012),Vector3(.014,.053,.012),dye,ENAMEL,Basis(Z,.64))
		3:
			for i in 6:
				var spin:=Basis(Z,i*TAU/6.)
				bead(at+spin.y*.043,Vector3(.031,.06,.015),IVORY,BRASS,spin)
			bead(at+Z*.009,Vector3(.052,.052,.017),GOLD,BRASS)
		4:
			bead(at-Y*.009,Vector3(.117,.101,.021),IVORY,BRASS)
			board(at+Y*.034,Vector3(.071,.048,.021),IVORY,BRASS)
			board(at+Y*.054,Vector3(.103,.013,.018),IVORY,BRASS)
			rim(at+X*.055+Y*.013,.031,.008,IVORY,BRASS,Basis(X,PI*.5),10)

func awning():
	# A tensioned cover, scalloped valance and a sewn hem. Store the
	# pattern coordinates so the shader can roll back along each seam.
	var ribs:=9
	var ns:=6
	for band in ribs:
		for j in 14:
			var v:float=j/10. if j<=10 else [1.039,1.124,1.143][j-11]
			var ink:String=dye if band%2==0 else "fff1cc"
			var edge:=j==13
			paint(ink if not edge else "ffbc67",STRIPE if band%2==0 else CANVAS)
			for i in range(ns+1):
				var f:=i/float(ns)
				var u:float=(band+f)/ribs
				var fold:=sin(PI*f)
				var s:=minf(1.,v)
				var z:float=lerpf(-.361,.438,s)
				var sag:=.043*sin(PI*s)*sin(PI*u)+.006*fold
				var y:float=1.417-.235*s-sag
				if v>1.:
					z+=.015+.008*fold-.027*(v-1.)
					y-=.693*(v-1.)+smoothstep(1.03,1.12,v)*.047*fold
				var normal:=Vector3(-cos(PI*f)*.174,1. if j<=10 else .053,.267+.07*cos(PI*s) if j<=10 else 1.).normalized()
				put(Vector3((u-.5)*.981,y,z),normal,Vector2(u,v))
				if j>0 and i>0:stitch(n-ns-3,n-ns-2,n-2,n-1)

func lantern():
	var hook:=Vector3(-.313,1.218,.205)
	pin(hook+Y*.005,hook-Y*.104,.006,TIN,IRON)
	turn(hook,[.0,-.107,.084,-.102,.054,-.081,.013,-.041],GOLD,BRASS)
	turn(hook,[.0,-.212,.047,-.199,.064,-.143,.046,-.101,.0,-.099],GLASS,LAMP)
	turn(hook,[.0,-.237,.044,-.217,.048,-.197,.037,-.19],GOLD,BRASS)
	for i in 4:
		var d:=X.rotated(Y,i*TAU*.25)
		pin(hook+d*.041-Y*.206,hook+d*.062-Y*.135,.004,TIN,IRON)
		pin(hook+d*.062-Y*.135,hook+d*.057-Y*.103,.004,TIN,IRON)
	pin(Vector3(.319,1.268,.04),Vector3(.319,1.109,.04),.008,ROPE)
	turn(Vector3(.319,1.115,.04),[.067,.0,.066,.019,.042,.023,.037,.081,.012,.09],GOLD,BRASS)
	bead(Vector3(.319,1.104,.04),Vector3(.029,.036,.029),GOLD,BRASS)

func bin():
	board(Y*.013,Vector3(.257,.026,.384),WOOD)
	for s in [-1.,1.]:
		for i in 2:
			board(Vector3(.121*s,.043+i*.044,.0),Vector3(.014,.034,.384),HONEY if i else WOOD)
			board(Vector3(.0,.043+i*.044,.184*s),Vector3(.251,.035,.014),HONEY if i else WOOD)
		for back in [-1.,1.]:
			board(Vector3(.109*s,.069,.168*back),Vector3(.019,.103,.02),HONEY)
			bead(Vector3(.11*s,.086,.194*back),Vector3(.011,.011,.005),GOLD,BRASS,I,6,3)
			pin(Vector3(.11*s,.069,.162*back),Vector3(.11*s,.123,.112*back),.007,ROPE)
		board(Vector3(.0,.067,.192*s),Vector3(.097,.052,.01),IVORY,ENAMEL)
		for j in trade+1:
			board(Vector3(.012*(j-trade*.5),.067,.198*s),Vector3(.006,.023,.004),DARK,OAK,Basis(Z,-.28))

func fruit(j:int):
	bin()
	for i in 8:
		delay=rng.randf_range(.0,.27)
		var p:=Vector3(.103*(i%2-.5),.074,.107*((i/2)-1.)) if i<6 else Vector3(.0,.153,.112*(i-6.5))
		var c:=Color(["e12311","96b812","ff8b0a"][j]).lightened(rng.randf_range(.0,.13))
		if j==1:
			turn(p,[.0,-.051,.031,-.049,.049,-.029,.051,-.004,.026,.037,.02,.065,.0,.068],c,STOCK,10)
		else:
			turn(p,[.0,-.038,.031,-.043,.054,.0,.051,.026,.025,.049,.0,.039],c,STOCK,10)
		var top:=p+Y*(.066 if j==1 else .042)
		pin(top-Y*.009,top+Y*.023,.004,WOOD,STOCK)
		bead(top+Vector3(.023,.017,.0),Vector3(.061,.012,.033),"407938",STOCK,Basis(Y,i*2.54)*Basis(Z,.44),6,4)
	delay=.0

func fish(j:int):
	bin()
	for i in 8:
		delay=rng.randf_range(.0,.13)
		bead(Vector3(.099*(i%2-.5),.079,(i/2-1.5)*.08),Vector3(.111,.059,.107),"9edbd8",STOCK,I,7,4)
	for i in 2:
		delay=.134+.113*i
		var p:=Vector3(.105*(i-.5),.144,.028)
		var coat:String=["40a7b9","e87851","55779d"][j]
		bead(p,Vector3(.093,.093,.222),coat,STOCK)
		bead(p-Y*.013,Vector3(.095,.076,.202),"d5e8d7",STOCK)
		for s in [-1.,1.]:
			bead(p+Vector3(.018*s,.0,-.129),Vector3(.035,.021,.093),coat,STOCK,Basis(Y,-s*.498),6,4)
			bead(p+Vector3(.039*s,.011,.053),Vector3(.016,.019,.019),"2a1610",STOCK,I,7,4)
			bead(p+Vector3(.045*s,.014,.056),Vector3(.007,.007,.006),IVORY,STOCK,I,6,3)
			bead(p+Vector3(.041*s,-.016,-.01),Vector3(.037,.017,.061),coat,STOCK,Basis(Y,-s*.507),7,4)
	delay=.0

func loaf(j:int):
	bin()
	for i in 3:
		delay=.211*rng.randf()
		if j==1:
			var pos:=Vector3((i-1)*.066,.056,-.133)
			var slant:=Basis(X,.393+.166*i)*Basis(Z,.123*(1-i))
			var p:=pos+slant.y*.128
			bead(p,Vector3(.073,.323,.081),"cf6620",STOCK,slant,10,10)
			for k in 4:bead(p+slant*Vector3(.0,.046*k-.028,.034),Vector3(.049,.014,.013),"ffce76",STOCK,slant*Basis(Z,-.43),7,4)
		else:
			var p:=Vector3(.0,.086,(i-1)*.103)
			bead(p,Vector3(.21,.122,.104),"e88626" if j==2 else "c15716",STOCK)
			for k in 3:bead(p+Vector3((k-1)*.042,.058-.006*absf(k-1),.0),Vector3(.021,.012,.066),"ffca74",STOCK,Basis(Y,.53),7,4)
	delay=.0

func posy(j:int):
	turn(O,[.0,.0,.061,.0,.096,.148,.098,.176,.085,.176,.083,.157,.0,.142],TIN,IRON,12)
	turn(O,[.096,.151,.102,.165,.096,.173],GOLD,BRASS)
	for i in 8:
		delay=rng.randf_range(.0,.16)
		var ray:=X.rotated(Y,i*2.4)
		var h:=.315+rng.randf_range(-.047,.063)
		var p:=ray*(.081 if i<6 else .031)+Y*h
		var c:String=["ff4952","fff1b5","ac7eef"][j]
		pin(Y*.137,p,.004,"4b7333",STOCK)
		bead(p-Y*.084+ray*.014,Vector3(.031,.087,.044),"5d8c38",STOCK,Basis(Quaternion(Y,(Y+ray*.8).normalized())),6,4)
		var face:=(ray*.76+Y).normalized()
		var tilt:=Basis(Quaternion(Y,face))
		for k in 6:
			var swing:=tilt*Basis(Y,k*TAU/6.)
			bead(p+swing.x*.021,Vector3(.039,.013,.018),c,STOCK,swing*Basis(Z,.364),6,4)
		bead(p+face*.007,Vector3(.025,.018,.025),"ffa318",STOCK,tilt,7,4)
	delay=.0

func stoneware(j:int):
	for i in 2:
		var base:=Z*(-.071+.197*i)
		delay=rng.randf_range(.0,.159)
		var coat:String=["e4c481","1dabb3","e97538"][j]
		if i==1:
			for layer in 3:
				var p:=base+Y*(.018*layer)
				turn(p,[.0,.0,.04,.0,.066,.018,.084,.068,.081,.072,.069,.071,.045,.028,.0,.017],coat,STOCK)
				rim(p+Y*.073,.079,.006,IVORY,STOCK)
		else:
			turn(base,[.0,.0,.069,.0,.087,.047,.103,.132,.094,.186,.04,.223,.037,.257,.054,.278,.052,.294,.039,.294,.03,.248,.0,.206],coat,STOCK,16)
			rim(base+X*.079+Y*.186,.052,.013,coat,STOCK,Basis(X,PI*.5))
			for y in [.089,.107,.172]:rim(base+Y*y,.097,.006,IVORY,STOCK)
	delay=.0
