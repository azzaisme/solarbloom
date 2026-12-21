extends "res://world/verges.gd"
## Low sun gutters, blue enamel and yellow flowers for the two avenues
## below the Spire. The continuous line follows the actual street.
const TRACE=31
const MARIGOLDS=["ffca42","ffa22d","ffdf5b","f78329"]

func street(kind:String,key:Vector2i,v:int):
	plant=Plant.new(key.x*1491+key.y*653+13)
	match kind:
		"Sun rail":collector_box(key,v)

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
