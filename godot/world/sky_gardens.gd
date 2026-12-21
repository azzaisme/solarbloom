extends "res://world/verges.gd"
## Low sun gutters, blue enamel and yellow flowers for the two avenues
## below the Spire. The continuous line follows the actual street.
const TRACE=31
const MARIGOLDS=["ffca42","ffa22d","ffdf5b","f78329"]

func street(kind:String,key:Vector2i,v:int):
	plant=Plant.new(key.x*1491+key.y*653+13)
	plant.levels=true
	match kind:
		"Sun rail":collector_box(key,v)
		"Moon flowers":moon_bed(v)
		"Star chart":inlaid(key,v)

func collector_box(key:Vector2i,v:int):
	var enamel:String=["236762","214c59","31634a","216372"][v]
	board(Y*.045,Vector3(.557,.119,.997),DARK,IRON)
	board(Y*.103,Vector3(.466,.053,.989),"693e2a",DIRT)
	for s in [-1.,1.]:
		var p:Vector3=X*s*.262
		board(p+Y*.11,Vector3(.058,.133,.996),enamel,ENAMEL)
		board(p+Y*.184,Vector3(.074,.023,.996),GOLD,BRASS)
		board(p+Y*.111+X*s*.029,Vector3(.009,.037,.999),"ffb62d",TRACE)
		for j in 4:
			var cap:=p+Z*((j-1.5)*.246)
			board(cap+Y*.081,Vector3(.069,.168,.027),BRONZE,BRASS)
			disk(cap+Y*.198,.018,.014,GOLD,BRASS,I,6)
	for j in 5:
		var p:=Z*(j-2)*.191+Y*.122
		board(p,Vector3(.45,.029,.06),"533c2c",OAK)
		plant.thicket(p,.148+.087*j,.139+.051*sin(j*1.9))
		for s in [-1.,1.]:
			var t:float=.116+j*.093+plant.rand(.01,.314)
			var start:Vector3=p+X*plant.rand(.072,.147)*s
			var high:=start+Vector3(plant.rand(-.098,.098),plant.rand(.129,.284),plant.rand(-.1,.1))
			plant.grass(start,t,.131,6)
			if (j+v)%3==0:continue
			plant.stem([start,high],.006,.003,Color("648233"),t,.432,5,.0,.56)
			var color:=Color(plant.pick(MARIGOLDS) if s>0 or v%2==0 else "fff4bd")
			plant.daisy(high,t+.226,plant.rand(.041,.084),color,.312)
			plant.leaflet(start.lerp(high,.375),Vector3(s,.38,.116),t+.167,.134,.131)
	if posmod(key.y,3)!=0:return
	# A little jewelled lantern grows out of every third box.
	var l:=Vector3(.0,.14,.0)
	turn(l,[.09,.0,.076,.061,.048,.086,.026,.434,.083,.476,.0,.479],enamel,ENAMEL,12)
	for i in 3:rim(l+Y*(.376+i*.027),.044,.009,GOLD,BRASS,I,12)
	turn(l,[.066,.46,.12,.498,.124,.516,.096,.537,.0,.538],GOLD,BRASS,14)
	turn(l,[.082,.52,.102,.564,.072,.666,.027,.717,.0,.73],"ffca54",LAMP,16)
	for i in 6:
		var d:=Z.rotated(Y,i*TAU/6.)
		var a:=l+d*.109+Y*.506
		var b:=l+d*.098+Y*.597
		var c:=l+d*.031+Y*.724
		pin(a,b,.009,BRONZE,BRASS)
		pin(b,c,.009,GOLD,BRASS,.007)
		bead(b,Vector3(.044,.073,.018),enamel,ENAMEL,Basis(Y,i*TAU/6.)*Basis(Z,.39),7,5)
	turn(l,[.029,.697,.06,.725,.035,.737,.0,.772],GOLD,BRASS,12)

func inlaid(key:Vector2i,v:int):
	# Brass star pins in the outer tiles. Leave the readout itself bare.
	var centre:=Vector3(key.x+.5-61.,.0,key.y+.5+65.)
	var d:=centre.normalized()
	var radius:=Vector2(centre.x*1.247 if centre.x>0 else centre.x,centre.z).length()
	var inward:float=-1. if radius<=3.35 else 1.
	var seat:=d*.343*inward
	var p:=seat+Y*.009
	var a:=Basis(Y,atan2(d.x,d.z))
	disk(p,.086,.023,BRONZE,BRASS,I,12)
	disk(p+Y*.014,.072,.015,"203857",ENAMEL,I,12)
	for i in 2:
		board(p+Y*(.024+i*.004),Vector3(.019,.013,.117),GOLD,BRASS,a*Basis(Y,i*PI*.5))
	bead(p+Y*.039,Vector3(.043,.026,.043),"85d9fc",BEACON,I,8,4)
	for i in 5:
		var q:=p+d.cross(Y)*(.079+i*.048)
		if maxf(absf(q.x),absf(q.z))>.43:break
		plant.grass(q,.3+.119*i,.062+.026*cos(v+i),5)
		if i==2:
			var top:=q+Y*.114
			plant.stem([q,top],.004,.002,Color("478343"),.22,.337,4,.0,.46)
			plant.daisy(top,.512,.049,Color("a9c0ec"),.46)

func moon_bed(v:int):
	# Tufts root in the joints rather than covering the whole walking tile.
	for k in 4:
		var a:float=v*.729+PI*k*.5
		var start:=Z.rotated(Y,a)*plant.rand(.229,.343)
		var t:=plant.rand(.087,.418)
		disk(start-Y*.009,.103,.031,"536165",SLATE,I,9)
		for j in 5:
			var d:=Z.rotated(Y,a+j*2.4)
			var boot:=start+d*.047
			board(boot+Y*.011,Vector3(.021,.017,.034),BRONZE,BRASS,Basis(Y,a+j*2.4))
			plant.blade(boot,d*plant.rand(.083,.184)+Y*plant.rand(.09,.224),.037,Color("367653" if j%2==0 else "94bf69"),t+.06*j,.44,1,.187,.412)
		plant.grass(start,t,plant.rand(.082,.14),8)
		for j in 2:
			var dir:=plant.radial(j*2.74+a)
			var high:=start+dir*plant.rand(.057,.144)+Y*plant.rand(.196,.419)
			var stalk:=plant.arc(start,start+Y*.14,high+dir*.097-Y*.078,high,6)
			var birth:=plant.stem(stalk,.007,.003,Color("3d7346"),t+j*.079,.481,5,.0,.519)
			var tint:=Color(["c1cdff","93a0ff","edeaff","c09dec"][(v+k+j)%4])
			for ring in 2:
				for i in 6:
					var out:=plant.radial(i*TAU/6.+.463*ring+a)
					var width:=.051 if not ring else .034
					var len:=.111 if not ring else .077
					var petal:Vector3=out*len+Y*(.061 if not ring else .069)
					plant.blade(high,petal,width,tint if not ring else tint.lightened(.312),birth+.073*ring,.674,2,-.113,.544,6,Vector3.ZERO,.519,.772)
			for i in 4:
				var stigma:=plant.radial(i*1.57)*.012+Y*.057
				plant.blade(high,stigma,.013,Color("ffcf44"),birth+.147,.418,2,-.112,.51,3,Vector3.ZERO,.519,.716)
			plant.leaflet(stalk[2],dir+Y*.264,t+.29,.134,.143)
