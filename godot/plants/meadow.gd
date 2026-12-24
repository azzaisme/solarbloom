extends "res://plants/climber.gd"

const Floor=preload("res://garden/terrain.gd")
var blossoms:=[]
# Path lamps stand clear. Nothing takes root against a post.
static var posts:=PackedVector2Array()

# In the park, plants keep inside the curve of their bed.
var edged:=false

func crowded(p:Vector3,room:=.25)->bool:
	if edged and Floor.soil(p.x,p.z)<.5+clampf(room*.55,.1,.2): return true
	for post in posts:
		if post.distance_squared_to(Vector2(p.x,p.z))<room*room: return true
	return false

const TONES = ["4f8332","7fa53a","649a30","4c7a30","6b9638","8fae40"]
const POPPIES = ["f23d63","f8607c","ff7426","ffc31f","ee82cc","fffaf0"]

func grass(p:Vector3,t:float,h:float,n:int):
	if crowded(p,.17): return
	var c:=Color(pick(TONES))
	for k in n:
		var v:=radial(k*2.4+rand(-.46,.46))
		var a:=p+v*.016
		var tip:Vector3=(v*rand(.09,.93)+UP*rand(.52,1.18))*h
		blade(a,tip,rand(.057,.136)*h,c.darkened(rand(0.,.21)),t+rand(0.,.175),rand(.37,.92),3,rand(.07,.263),rand(.49,1.21),2,Vector3.ZERO,0.,.45)

# Short turf that fills a whole square between the taller tufts. Each blade is
# five points, written straight into the arrays, because there are hundreds.
const SWARD=["4f7a2d","456f28","5f8a30","5f8a28","78a034","8fab40","5f8c34"]
func sward(count:int,tall:float):
	for i in count:
		var root:=Vector3(rand(-.498,.498),-.004,rand(-.498,.498))
		seed_offset=Vector2(root.x,root.z)
		var c:=Color(pick(SWARD))
		var rise:=.62+.2*sin(root.x*TAU)*cos(root.z*TAU)+rand(-.12,.3)
		for j in 4:
			var turn:=rand(0.,TAU)
			var side:=radial(turn)
			var lean:=side.cross(UP)
			var p:=root+radial(turn+1.9)*.028
			var size:=tall*rise*rand(.7,1.3)
			var tip:=p+UP*size+lean*size*rand(.12,.82)
			var mid:=tip.lerp(p,.38)+UP*.012-lean*.007
			var left:=side*size*rand(.06,.115)
			var n:=(lean*.42+UP*.86).normalized()
			var born:=rand(.0,.3)
			var a:=positions.size()
			var dark:=c.darkened(.48)
			add(p-left,n,dark,Vector2(-1.,0.),p,born,side,.5,3.,0.,.6,.3)
			add(p+left,n,dark,Vector2(1.,0.),p,born,side,.5,3.,0.,.6,.3)
			add(mid-left*.57,n,c.darkened(.17),Vector2(-1.,.56),p,born,side,.5,3.,.22,.6,.3)
			add(mid+left*.57,n,c,Vector2(1.,.56),p,born,side,.5,3.,.22,.6,.3)
			add(tip,n,c.lightened(.12),Vector2(0.,1.),p,born,side,.5,3.,.5,.6,.3)
			indices.append_array([a,a+1,a+2,a+2,a+1,a+3,a+2,a+3,a+4])
			if levels:
				middle.append_array([a,a+1,a+4])
				if j%2==0: far.append_array([a,a+1,a+4])

# How large the flowers of this patch are, against the park's.
var petite:=1.
func rose(p:Vector3,t:float,h:float,color:Color):
	if crowded(p): return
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
		daisy(top,ready,.047*petite,color,.74)
		return
	var size:=.066*bloom()*petite
	var pole:=radial(yaw)*.29+UP
	# Each colour belongs to one kind of flower.
	var out:=pole.normalized()
	var gold:=Color("ffb91f")
	if color.s<.3:
		rays(top,out,size*1.1,rng.randi_range(8,9),.22,.0,color.lerp(Color("fffefa"),.6),gold,.27,ready+.04,.74)
	elif color.h>.1 and color.h<.17:
		rays(top,out,size*1.14,9,.235,.35,color.lerp(Color("ffc61a"),.6),Color("8c4c1c"),.34,ready+.04,.74)
	elif color.h>.6 and color.h<.86:
		rays(top,out,size*.9,9,.16,.3,color,gold,.2,ready+.04,.74)
	else:
		rays(top,out,size*1.08,rng.randi_range(7,8),.245,.62,color,gold,.2,ready+.04,.74)

func spire(p:Vector3,t:float,h:float):
	if crowded(p): return
	var dir:=radial(rand(0,TAU))
	var top:=p+UP*h+dir*.089
	var pts:=arc(p,p+UP*h*.6,top-UP*h*.27,top,15)
	stem(pts,.007,.002,Color("6f9a3d"),t,.43,5,.0,.97)
	var lavender:=Color(pick(["9a55dc","b56fea","7c62e6","c884ee"]))
	for j in range(2,16):
		var at:=t+length_of(pts.slice(0,j+1))/.43
		var s:=j*.97/15.
		if j<7:
			blade(pts[j],(radial(j*2.4)+UP*.56)*rand(.08,.16),.029,Color("608732"),at,.55,1,.094,s+.17,3,Vector3.ZERO,s)
			continue
		var w:=lerpf(.060,.023,j/15.)
		for k in 3:
			var d:=radial(k*2.094+j*2.38)
			# Round buds in rings, each a little smaller than the ring below.
			fruit(pts[j]+d*w*.12,(d+UP*.45).normalized()*w*.95,w*.36,lavender.lightened(rand(0.,.24)),at+.06,.49,s,.22,.0,true)

func thicket(p:Vector3,t:float,r:float):
	if crowded(p,.34): return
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
	if path and edged: return
	if path:
		for side in neighbours:
			var dir:=Vector3(side.x,0,side.y)
			for i in 3:
				var p:Vector3=tile+dir*.479+dir.cross(UP)*rand(-.47,.47)
				seed_offset=Vector2(p.x-tile.x,p.z-tile.z)
				grass(p,rand(.02,.26),rand(.067,.142),5)
				if i==0 and rng.randf()<.56: rose(p,.32,.14,Color("fff6c6"))
		return
	if edged:
		# Short turf between the clumps. The clumps come from the bed plan.
		for j in 46:
			seed_offset=Vector2(rand(-.49,.49),rand(-.49,.49))
			grass(tile+Vector3(seed_offset.x,0,seed_offset.y),rand(.01,.21),rand(.035,.07),rng.randi_range(4,6))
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
			# Broad leaves arch out from the foot of the clump.
			for k in (0 if crowded(p,.36) else 4):
				var out:=radial(k*1.6+rand(-.4,.4))
				var long:=rand(.13,.22)
				blade(p+out*.02,(out+UP*rand(.35,.8)).normalized()*long,long*.17,Color(pick(["5f9a26","74ab2c","86b531"])),rand(.12,.4),.8,1,rand(.16,.28),.5)
			for k in rng.randi_range(4,6):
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
