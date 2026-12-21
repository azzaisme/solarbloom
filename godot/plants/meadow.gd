extends "res://plants/climber.gd"

var blossoms:=[]
const TONES = ["62923a","a4bb43","7bac32","608634","7ca343","bfcb49"]
const POPPIES = ["fa5570","ff8490","fe673a","ffb82b","fff0b0","fff8e9"]

func grass(p:Vector3,t:float,h:float,n:int):
	var c:=Color(pick(TONES))
	for k in n:
		var v:=radial(k*2.4+rand(-.46,.46))
		var a:=p+v*.016
		var tip:Vector3=(v*rand(.09,.93)+UP*rand(.52,1.18))*h
		blade(a,tip,rand(.057,.136)*h,c.darkened(rand(0.,.21)),t+rand(0.,.175),rand(.37,.92),3,rand(.07,.263),rand(.49,1.21),2,Vector3.ZERO,0.,.45)

func rose(p:Vector3,t:float,h:float,color:Color):
	var offset:=radial(rand(0,TAU))*h*rand(.08,.44)
	var top:=p+UP*h+offset
	var stalk:=arc(p,p+UP*h*.67,top-UP*h*.34,top,5)
	var ready:=stem(stalk,.0052,.0026,Color("669039"),t,.46,4,0.,.74,.64)
	blossoms.append([top,ready+.91])
	var yaw:=rand(0.,TAU)
	for j in [1,3]:
		var dir:=radial(yaw+j*1.56)
		blade(stalk[j],(dir+UP*rand(.04,.58))*h*.39,h*.102,Color("75a63d"),t+length_of(stalk.slice(0,j+1))/.46,.57,1,.18,1.,3,Vector3.ZERO,.74*j/5.)
	if h<.21:
		daisy(top,ready,.047,color,.74)
		return
	var size:=rand(.052,.087)
	var pole:=radial(yaw)*.29+UP
	for k in 6:
		var side:=radial(yaw+k*TAU/6.)
		var aim:=side+pole*rand(.18,.64)
		blade(top,aim*size,size*.535,color,ready+rand(.04,.23),rand(.57,.88),2,-.16,.79,4,Vector3.ZERO,.74,.53)
	for k in 5:
		blade(top,(radial(k*1.256)+pole)*.019,.009,Color("ffc344"),ready,.37,2,.14,.77,2,Vector3.ZERO,.74,.39)

func spire(p:Vector3,t:float,h:float):
	var dir:=radial(rand(0,TAU))
	var top:=p+UP*h+dir*.089
	var pts:=arc(p,p+UP*h*.6,top-UP*h*.27,top,15)
	stem(pts,.007,.002,Color("6f9a3d"),t,.43,5,.0,.97)
	var lavender:=Color(pick(["8c58ce","c082e2","7951d6","ef849a"]))
	for j in range(2,16):
		var at:=t+length_of(pts.slice(0,j+1))/.43
		var s:=j*.97/15.
		if j<7:
			blade(pts[j],(radial(j*2.4)+UP*.56)*rand(.08,.16),.029,Color("608732"),at,.55,1,.094,s+.17,3,Vector3.ZERO,s)
			continue
		var w:=lerpf(.060,.023,j/15.)
		for k in 3:
			var d:=radial(k*2.094+j*2.38)
			blade(pts[j],(d+UP*.65)*w,w*.74,lavender.lightened(rand(0.,.36)),at+.06,.49,2,.18,s+.05,3,Vector3.ZERO,s,.5)

func thicket(p:Vector3,t:float,r:float):
	for k in 6:
		var v:=radial(k*2.4)
		var top:=p+(v*rand(.4,.8)+UP*rand(.67,1.34))*r
		var b:=arc(p,p+UP*r*.51,top-v*.033,top,5)
		stem(b,.009,.002,Color("7e7534"),t,.53,5,0.,.29)
		for i in range(1,6):
			var birth:=t+length_of(b.slice(0,i+1))/.53
			var d:=v.rotated(UP,(1. if i%2==0 else -1.)*.89)
			blade(b[i],(d+UP*rand(-.32,.59))*r*.64,r*.193,Color(pick(LEAF_COLORS)),birth,.64,1,.18,.65,4,Vector3.ZERO,.29*i/5)

func carpet(tile:Vector3,path:bool,obstacle:bool,neighbours:Array,tree:bool):
	var group:=Color(pick(POPPIES))
	if path:
		for side in neighbours:
			var dir:=Vector3(side.x,0,side.y)
			for i in 3:
				var p:Vector3=tile+dir*.479+dir.cross(UP)*rand(-.47,.47)
				seed_offset=Vector2(p.x-tile.x,p.z-tile.z)
				grass(p,rand(.02,.26),rand(.067,.142),5)
				if i==0 and rng.randf()<.56: rose(p,.32,.14,Color("fff6c6"))
		return
	for j in 34:
		seed_offset=Vector2(rand(-.49,.49),rand(-.49,.49))
		grass(tile+Vector3(seed_offset.x,0,seed_offset.y),rand(.01,.21),rand(.043,.134),rng.randi_range(3,5))
	if obstacle: return
	for j in (1 if tree else rng.randi_range(1,3)):
		var q:=radial(j*2.43+rand(-1.,1.))*rand(.12,.425)
		var p:=tile+q
		seed_offset=Vector2(q.x,q.z)
		grass(p,.11,rand(.115,.22),8)
		if rng.randf()<.17:
			for k in 4: spire(p+radial(k*1.75)*.082,.27+rand(0.,.39),rand(.29,.54))
		else:
			for k in rng.randi_range(4,7):
				var color:=group if k!=1 else Color("fff6e2")
				rose(p+radial(k*2.4)*rand(.041,.119),rand(.27,.72),rand(.124,.286),color)
	if rng.randf()<.21 and not tree:
		var v:=radial(rand(0.,TAU))*.28
		seed_offset=Vector2(v.x,v.z)
		thicket(tile+v,.12,rand(.156,.265))

func desolate(center:Vector3):
	for i in 3:
		var p:=center+radial(rand(0.,TAU))*rand(.1,.48)
		var tone:=Color(pick(["dcaa67","a8794c","e8bf81","bc784e"]))
		for k in 6:
			var d:=radial(k*1.25)
			blade(p,d*rand(.028,.1)+UP*rand(.029,.113),rand(.004,.013),tone,STILL,.3,3,.18,.5,2)
