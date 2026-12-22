extends "res://world/instruments.gd"
## Non-solid fittings in the pavement. Heights follow the surface of the
## exact cell, including at the cuts for a switchback or a gate.
const Plant=preload("res://plants/meadow.gd")
const Fruit=preload("res://plants/crops.gd")
const STRIP=18
const DIRT=19
const WATER=20
var produce:Fruit
var glass
var plant:Plant

func street(kind:String,key:Vector2i,v:int):
	plant=Plant.new(177*v+12654)
	plant.levels=true
	match kind:
		"Clock face":clock_herbs(key,v)
		"Tree pit":street_tree(v)
		"Signal":signal_line(v)
		"Furrow":furrow(v)
		"Nursery":nursery(v)

func signal_line(v:int):
	var p:=Z*.349
	board(p+Y*.016,Vector3(.999,.068,.193),DARK,IRON)
	for side in [-1.,1.]:
		board(p+Y*.043+Z*.085*side,Vector3(.999,.043,.028),"337879",ENAMEL)
	board(p+Y*.059,Vector3(.999,.017,.055),"64ffe8",STRIP)
	for j in 4:
		var q:=p+X*(j*.25-.375)
		for side in [-1.,1.]:
			board(q+Y*.061+Z*.057*side,Vector3(.13,.031,.059),GOLD,BRASS)
			disk(q+Y*.078+Z*.059*side,.013,.01,BRONZE,BRASS,I,6)
		var a:=q-Z*plant.rand(.191,.248)
		plant.grass(a,.13+.11*j,plant.rand(.131,.223),13)
		if (j+v)%3==0:plant.rose(a,.13+.12*j,plant.rand(.142,.257),Color("ffe379"))

func furrow(v:int):
	# The soil rises smoothly from the edge. Successive rows meet at the
	# same cross section even when the plants above them are different.
	const span=7
	const cuts=10
	paint("8a4d30",DIRT)
	for i in range(span+1):
		var a:=float(i)/span
		var sway:=sin(a*PI)*sin(a*TAU+v*1.441)
		for j in range(cuts+1):
			var u:=float(j)/cuts
			var c:=sin(u*PI)
			var p:=Vector3(a-.5,.121*c-.013+sway*c*.009,(u-.5)*.662-.066+sway*.016)
			put(p,Vector3(.0,1.,-.576*cos(u*PI)).normalized())
			if i>0 and j>0:stitch(n-cuts-3,n-2,n-cuts-2,n-1)
	for side in [-.5,.5]:
		for j in cuts:
			var a:=float(j)/cuts
			var b:=float(j+1)/cuts
			var p:=Vector3(side,-.012,(a-.5)*.662-.066)
			var q:=Vector3(side,-.012,(b-.5)*.662-.066)
			quad(p,q,p+Y*(.12*sin(PI*a)),q+Y*(.12*sin(PI*b)))
	for j in 14:
		var p:=Vector3(plant.rand(-.46,.46),.063,plant.rand(-.211,.071))
		bead(p,Vector3(.079,.103,.083)*plant.rand(.37,.98),plant.pick(["5a351e","754326","a45c36"]),DIRT,I,6,4)
	var edge:=Z*.347
	for side in [-1.,1.]:
		board(edge+Z*side*.094+Y*.038,Vector3(.999,.092,.044),"925034",TILE)
		board(edge+Z*side*.094+Y*.08,Vector3(.999,.02,.045),"dda260",BRASS)
	board(edge+Y*.032,Vector3(.999,.052,.158),"663826",WATER)
	for j in [-1.,1.]:
		board(edge+X*.348*j+Y*.089,Vector3(.023,.017,.241),GOLD,BRASS)
	produce=Fruit.new(87+91*v)
	for j in 3:
		var at:=Vector3((j-1)*.327,.089,-.061+.04*sin(v+j))
		var start:=.12+.147*j
		for k in 11:
			var d:=plant.radial(v+.62*j+k*2.4)
			var green:=Color(plant.pick(["3c812e","82b743","567e21","618532"]))
			var length:=plant.rand(.133,.213)
			plant.blade(at,(d+Y*(.197+.083*k))*length,length*.336,green,start+plant.rand(.0,.327),.693,1,.38,.43,7)
		var ray:=plant.radial(j*2.4+v)*.09
		var tip:=at+ray+Y*.188
		var time:=plant.stem(plant.arc(at,at+Y*.157,tip+Y*.087,tip,6),.006,.004,Color("659942"),start+.26,.44,5,.0,.15)
		plant.daisy(tip,time,.044,Color("fff2bb"),.15)
		var branch:=plant.radial((j+v)*1.18+.194)*.076+Z*.092
		var fruit:=at+branch+Y*plant.rand(.153,.197)
		var hook:=plant.arc(at,at+Y*.119,fruit+Y*.112,fruit,7)
		var at_tip:=produce.stem(hook,.007,.005,Color("527b24"),.186,.521,5,.0,.057)
		for k in [3,5]:
			produce.blade(hook[k],plant.radial(v+j+k*1.639)*.121+Y*.061,.037,Color("77a144"),.512,.59,1,.09,.3,5)
		var r:=plant.rand(.038,.058)
		var tint:=Color("d03a1b" if (v+j)%4 else "f68b10")
		produce.fruit(fruit,-Y*r*1.92,r,tint,at_tip+.179,.977,.057,.006,.038)
		for k in 6:
			produce.blade(fruit,plant.radial(k*1.047)*r*.87+Y*.011,.013,Color("487933"),at_tip,.47,1,.15,.064,4)

func nursery(v:int):
	glass=preload("res://world/joinery.gd").new()
	var colour:String=["326f59","487768","295c56","478283"][v]
	board(Vector3(.0,.073,-.311),Vector3(.979,.157,.348),"a04f2a",TILE)
	board(Vector3(.0,.167,-.311),Vector3(.99,.041,.369),BRONZE,BRASS)
	board(Vector3(.0,.188,-.353),Vector3(.94,.03,.225),"55361c",DIRT)
	board(Vector3(.0,.182,-.189),Vector3(.94,.024,.081),"673d27",WATER)
	board(Vector3(.0,.199,-.241),Vector3(.963,.029,.023),GOLD,BRASS)
	for j in 6:
		var p:=Vector3((j-2.5)*.159,.085,-.13)
		board(p,Vector3(.138,.096,.017),colour,ENAMEL)
		disk(p+Z*.012,.019,.011,GOLD,BRASS,FACE,8)
	for side in [-1.,1.]:
		var p:=X*.457*float(side)-Z*.386
		pin(p,p+Y*.656,.024,colour,ENAMEL)
		for h in [.21,.59,.631]:rim(p+Y*h,.026,.005,GOLD)
		delay=5.
		pin(p+Y*.303,p+Y*1.076,.015,IVORY,PORCELAIN)
		disk(p+Y*1.061,.039,.069,GOLD,BRASS)
		delay=.0
	delay=5.
	pin(Vector3(-.478,1.058,-.385),Vector3(.478,1.058,-.385),.026,colour,ENAMEL)
	delay=6.
	for j in 4:
		var pivot:=Vector3((j-1.5)*.245,1.058,-.385)
		var tilt:=Basis(X,.161)
		var side:=tilt.z*.149
		var left:=X*.109
		var a:=pivot+side
		for hand in [-1.,1.]:
			board(a+side*hand,Vector3(.23,.019,.017),BRONZE if hand>0 else DARK,BRASS,tilt)
			board(a+left*hand,Vector3(.017,.018,.298),colour,ENAMEL,tilt)
		var q:=pivot-left+side*.02
		var b:=pivot+left+side*.02
		glass.paint("b1e6d4",PANE)
		glass.quad(q,b,q+side*1.96,b+side*1.96)
		disk(pivot+side*2.,.019,.026,GOLD,BRASS,I,10)
	delay=.0
	for i in 4:
		var q:=Vector3((i-1.5)*.217,.188,-.312)
		plant.grass(q,.18+i*.13,.198,13)
		if i%2:plant.spire(q,.34+i*.09,plant.rand(.354,.468))
		else:plant.rose(q,.28+i*.082,plant.rand(.193,.287),Color(plant.pick(plant.POPPIES)))
	var dx:=1. if v%2 else -1.
	var start:=Vector3(.431*dx,.185,-.352)
	var tip:=Vector3(.441*dx,1.101,-.384)
	var points:=PackedVector3Array()
	for i in 34:
		var a:=float(i)/33.
		points.append(start.lerp(tip,a)+plant.radial(a*PI*4.+v)*.039)
	var birth:=plant.stem(points,.014,.008,Color("4b6729"),.105,.602,5,.0,.13)
	for i in range(2,34,2):
		var stamp:float=.105+plant.length_of(points.slice(0,i+1))/.602
		plant.leaflet(points[i],plant.radial(i*.942+v)+Y*.192,stamp,.127,.12)
	var vine:=plant.arc(tip,tip+Vector3(-.194*dx,.094,.284),Vector3(-.371*dx,1.091,.089),Vector3(-.371*dx,.808,-.028),19)
	plant.stem(vine,.008,.004,Color("799327"),birth,.562,5,.11,.28)
	for i in range(1,vine.size()-1):
		var stamp:float=birth+plant.length_of(vine.slice(0,i+1))/.562
		plant.leaflet(vine[i],plant.radial(i*2.41+v)+Y*.39,stamp,.135,.22)
		if i in [9,15]:plant.raceme(vine[i],stamp+.127,plant.rand(.219,.319),dx*.029)

func street_tree(v:int):
	# Clinker rings on a low plinth. Keep the stones separate, with a
	# narrow mortar joint, so light catches the worn edge of each stone.
	var c:=["dcab78","e3c698","c98a6b","ce8962"]
	var edge:=["eece93","ffdeb5","e9ab84","f8b776"]
	disk(Y*.022,.399,.089,"765b4b",LIME,I,24)
	disk(Y*.059,.316,.059,"84492b",DIRT,I,22)
	for i in 26:
		var p:=Z.rotated(Y,i*2.401+v*.331)*(.159+.124*sin(i*.617+v))+Y*.091
		var c0:=["bb8d4f","8d4420","724229","d1ac76"]
		board(p,Vector3(.017+.019*cos(i)*cos(i),.007,.011),c0[i%4],OAK,Basis(Y,i*1.72))
	for j in 12:
		var spin:=Basis(Y,(j+.5)*TAU/12.)
		var p:=spin.z*.367+Y*.039
		var light:=Color(c[v]).lightened(plant.rand(.0,.134))
		var ring:=PackedVector2Array([Vector2(.305,-.02),Vector2(.421,-.02),Vector2(.421,.077),Vector2(.43,.086),Vector2(.43,.11),Vector2(.423,.119),Vector2(.308,.119),Vector2(.302,.11),Vector2(.302,.027)])
		for side in range(ring.size()-1):
			paint(light if side<2 else edge[v],LIME)
			var a:=ring[side]
			var b:=ring[side+1]
			for l in 4:
				var low:=spin.z.rotated(Y,(l-2)*.129)
				var high:=spin.z.rotated(Y,(l-1)*.129)
				quad(low*a.x+Y*a.y,low*b.x+Y*b.y,high*a.x+Y*a.y,high*b.x+Y*b.y)
		if j%3==0:
			var q:=p+spin.z*.062
			board(q,Vector3(.044,.044,.01),["167879","29536e","67832c","439e8d"][v],ENAMEL,spin*Basis(Z,PI*.25))
			board(q+spin.z*.004,Vector3(.019,.019,.009),GOLD,BRASS,spin*Basis(Z,PI*.25))
		var patch:=spin.z*plant.rand(.228,.278)+Y*.083
		plant.grass(patch,plant.rand(.047,.53),plant.rand(.087,.136),6)
		if j%3==1:plant.rose(patch,.787+j*.017,plant.rand(.118,.203),Color("ffdea1" if v%2==0 else "fff1dd"))
		if j%4==0:plant.fringe(patch+spin.z*.103+Y*.03,plant.rand(.13,.57),spin.z,spin.x)
	rim(Y*.066,.421,.004,BRONZE,BRASS,I,24)

func clock_herbs(key:Vector2i,v:int):
	# A border of thyme picked out of the grout beside the minute marks.
	var p:=Vector3(key.x+.5-65.,.0,key.y+.5-5.)
	var out:=p.normalized()
	var side:=out.cross(Y)
	var r:=p.length()
	var across:=clampf((5.168 if r>4.68 else 4.19)-r,-.419,.419)
	var spot:=out*across
	disk(spot+Y*.008,.076,.034,BRONZE,BRASS,I,12)
	rim(spot+Y*.029,.071,.005,GOLD,BRASS,I,14)
	disk(spot+Y*.022,.052,.009,paint_tone(v),ENAMEL,I,16)
	for j in range(-2,3):
		var pos:=spot+side*.116*j
		if absf(pos.x)>.45 or absf(pos.z)>.45:continue
		var t0:=.369+.273*float(absi(j))
		var top:=pos+Y*plant.rand(.067,.114)
		plant.stem([pos,top],.004,.002,Color("456218"),t0,.293,4,.0,.229)
		for i in 12:
			var d:=plant.radial(i*2.4+v)
			var a:=pos.lerp(top,i/12.)
			var c:=Color("66763a" if i%2 else "98ad42")
			plant.blade(a,(d+Y*plant.rand(.035,.841))*.061,.022,c,t0+i*.031,.243,1,.166,.327,3)
		if (j+v)%2==0 or j==0:
			plant.daisy(top,t0+.286,.044,Color("fff9d1"),.23)

func paint_tone(v:int)->String:return ["2d7976","9a5032","25566f","8c3c35"][v]
