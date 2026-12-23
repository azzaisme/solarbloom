extends "res://plants/meadow.gd"
## Groups of colour mark turns in the path. Each fan opens from a single
## root, followed by a taller flower spike behind the lower petals.
const Ground=preload("res://garden/terrain.gd")
const DRIFTS=["ff4173","ff798d","ffbf28","fff8dd","ff672e"]

func drift(p:Vector3,size:float,tone:Color,spire_count:int):
	for j in 4:
		var foot:=p+radial(j*2.4)*size*.14
		foot.y=Ground.level(foot.x,foot.z)-.009
		if crowded(foot,.38): continue
		var when:=rand(.09,.31)
		for k in 11:
			var v:=radial(k*2.4+j)
			var tint:=Color(pick(["387333","7fa62c","577f24","8fb233","478934"]))
			var length:=size*rand(.15,.295)
			blade(foot,(v*rand(.38,.97)+UP*rand(.3,.93))*length,length*.172,tint,when,.77,1,.33,.56,5)
		for k in 3:
			rose(foot+radial(k*2.1)*.064,when+.21,size*rand(.185,.327),tone if k else Color("fff6cd"))
	for j in spire_count:
		spire(p+radial(j*2.4)*.12,.39+rand(0.,.25),size*rand(.41,.65))

# Keep the dormant boughs visible through the winter and the first pulse.
# The wood never changes. Blossom clusters open from the ends of its twigs.
var sprays:=[]

# Trunk and lower limbs as rounded bars, for the camera to steer around.
var frame:=[]
func cherry(base:Vector3,wood,scale_m:float):
	var bark:=Color("93694a")
	var lean:=radial(rand(0.,TAU))
	var side:=lean.cross(UP)
	var fork:=base+(lean*.26+UP*1.12)*scale_m
	# The trunk leans away, kinks, then turns back under the crown.
	var heart:=arc(base-UP*.03,base+(lean*-.24+UP*.42)*scale_m,base+(lean*.46+side*.16+UP*.72)*scale_m,fork,16)
	for i in range(3,14): heart[i]+=(side*sin(i*.93)*.022+lean*cos(i*1.27)*.014)*scale_m
	var limbs:=6
	var twist:=rand(.7,1.2)*(1. if rng.randf()<.5 else -1.)
	var begin:=rand(0.,TAU)
	var strands:=[]
	var widths:=[]
	var tips:=[]
	for j in limbs:
		var heading:=begin+j*TAU/limbs+rand(-.2,.2)
		var stout:=rand(.82,1.2)
		var line:=PackedVector3Array()
		var wide:=PackedFloat32Array()
		# A root creeps out of the soil and climbs the foot of the trunk.
		var d:=radial(heading-twist*.9)
		var reach_root:=rand(.34,.58)
		for i in 6:
			var u:=i/6.
			var out:=lerpf(reach_root,.15,pow(u,.62))
			var bend:=d.rotated(UP,(1.-u)*rand(-.12,.12))
			line.append(base+(bend*out+UP*(lerpf(-.045,.115,u*u)+.022*sin(u*PI)))*scale_m)
			wide.append(lerpf(.02,.082*stout,pow(u,.7))*scale_m)
		# It winds up the trunk, over a narrow waist and a broad shoulder.
		var leave:=12+(j*2+1)%5
		for i in range(2,leave+1):
			var u:=i/16.
			var v:=radial(heading-twist*(1.-u)*.9)
			var out:=.07+.075*pow(1.-u,3.)+.045*smoothstep(.55,1.,u)
			line.append(heart[i]+v*out*scale_m)
			wide.append((.083+.017*sin(i*1.1+j*2.))*lerpf(1.,.93,u)*stout*scale_m)
		# The same wood sweeps out into a limb, with an elbow on the way.
		d=radial(heading)
		var a:=line[line.size()-1]
		var rise:=rand(.42,.64) if j%2 else rand(.64,.92)
		var b:=fork+(d*rand(.95,1.4)+UP*rise)*scale_m
		var up:=(a-line[line.size()-2]).normalized()
		var limb:=arc(a,a+(up*.17+d*.06)*scale_m,b-(d*.42+UP*.24)*scale_m+d.cross(UP)*rand(-.24,.24)*scale_m,b,14)
		for i in range(4,12): limb[i]+=(d.cross(UP)*sin(i*1.1+j)*.036+UP*cos(i*1.4+j)*.026)*scale_m
		var from:float=wide[wide.size()-1]
		for i in range(1,15):
			line.append(limb[i])
			wide.append(lerpf(from,.013*scale_m,pow(i/14.,.8)))
		strands.append(line)
		widths.append(wide)
		tips.append([d,limb.slice(2)])
	# Heartwood fills the middle and domes over between the limbs.
	var core:=heart.slice(1)
	var core_wide:=PackedFloat32Array()
	for i in core.size(): core_wide.append((.11 if i<12 else lerpf(.11,.006,pow((i-11)/4.,2.)))*scale_m)
	strands.append(core)
	widths.append(core_wide)
	wood.timber(strands,widths,bark,.06*scale_m,16)
	for i in [0,4,8,12]: frame.append([heart[i],heart[mini(16,i+4)],.16*scale_m])
	for j in limbs: frame.append([tips[j][1][0],tips[j][1][6],.045*scale_m])
	for j in limbs:
		var d:Vector3=tips[j][0]
		var limb:PackedVector3Array=tips[j][1]
		for k in 7:
			var joint:=limb[mini(12,3+roundi(k*1.6))]
			var aim:=d.rotated(UP,((k%3)-1)*.85+rand(-.25,.25))
			var q:=joint+(aim*rand(.3,.54)+UP*rand(.05,.4))*scale_m
			var twig:=arc(joint,joint+(aim*.1+UP*.02)*scale_m,q-(UP*.11+aim*.05)*scale_m,q,8)
			wood.stem(twig,.019*scale_m,.006*scale_m,bark.darkened(.16),STILL,1.,6)
			for n in [8,6,4,7,5,3]: spur(twig,n,scale_m,base,fork)
			for n in 4:
				# Side shoots fill the crown. Each one leaves from the twig.
				var from:=twig[[2,4,6,7][n]]
				var lie:=aim.rotated(UP,(1. if n%2 else -1.)*rand(.6,1.25))
				var end:=from+(lie*rand(.1,.21)+UP*rand(-.03,.14))*scale_m
				var shoot:=arc(from,from+lie*.05*scale_m,end-UP*.04*scale_m,end,4)
				wood.stem(shoot,.0075*scale_m,.0035*scale_m,bark.darkened(.24),STILL,1.,5)
				for m in [4,3,2,1]: spur(shoot,m,scale_m,base,fork)
		for n in [12,10,8,11,9,7]: spur(limb,n,scale_m,base,fork)

# Everything on a tree keeps its own room. Each flower and leaf is a ball of
# space, and a bunch is only hung where none of its balls meet another.
const BUNCHES=5
const SPRIG=4
const ROOM=.17
static var designs:=[]
var spots:=[]
var taken:={}

static func patterns()->Array:
	if designs.is_empty():
		for j in BUNCHES: designs.append(pattern(j).spots)
	return designs

static func pattern(j:int):
	var design=load("res://plants/park_border.gd").new(5107+j)
	if j==SPRIG: design.sprig()
	else: design.cluster()
	return design

func clash(at:Transform3D,list:Array,size:float)->bool:
	for spot in list:
		var p:Vector3=at*spot[0]
		var r:float=spot[1]*size
		var c:=Vector3i((p/ROOM).floor())
		for x in range(-1,2):
			for y in range(-1,2):
				for z in range(-1,2):
					for other in taken.get(c+Vector3i(x,y,z),[]):
						# Petals may lap over petals, but a leaf needs clear air.
						var gap:float=(r+other[1])*(1.05 if spot[2] or other[2] else .5)
						if p.distance_squared_to(other[0])<gap*gap: return true
	return false

# Blossom opens straight from the bark at a point along a twig.
func spur(twig:PackedVector3Array,at:int,scale_m:float,base:Vector3,fork:Vector3):
	var last:=twig.size()-1
	var spot:=twig[at]
	var dir:=twig[at-1].direction_to(twig[mini(at+1,last)])
	var kind:=SPRIG if sprays.size()%6==5 else sprays.size()%4
	var away:=(spot-fork).normalized()
	for attempt in 9:
		var out:=dir.cross(radial(rand(0.,TAU))).normalized()
		out=((dir*.8+out*.45) if at==last else out+dir*.2).normalized()
		# Bunches spill outwards, and many of them hang.
		out=(out+away*.55+UP*rand(-.75,.4)).normalized()
		var axis:=out.cross(radial(rand(0.,TAU))).normalized()
		var size:=scale_m*rand(.9,1.24)
		var place:=Transform3D(Basis(axis,out,axis.cross(out)).scaled_local(Vector3.ONE*size),spot)
		var list:Array=patterns()[kind]
		if clash(place,list,size): continue
		for ball in list:
			var p:Vector3=place*ball[0]
			taken.get_or_add(Vector3i((p/ROOM).floor()),[]).append([p,ball[1]*size,ball[2]])
		# Flowers inside the crown stand in its shade.
		var glow:=clampf(.84+.16*(spot.y-fork.y)/(.8*scale_m)+rand(-.05,.04),.74,1.)
		var time:=.4+(spot.y-base.y)*.5+rand(.0,.7)
		sprays.append([place,time,Color(glow,glow*rand(.93,1.),glow*rand(.96,1.)),kind])
		return

# Finds room in this bunch for one more ball, facing out from the twig.
func seat(size:float,near:float,far:float)->Vector3:
	for attempt in 60:
		var v:=radial(rand(0.,TAU))
		var out:=(v*rand(.1,1.)+UP*rand(.12,1.)).normalized()
		var p:=out*rand(near,far)
		var free:=true
		for ball in spots:
			var deep:float=absf(p.length()-ball[0].length())
			var beside:float=p.angle_to(ball[0])*p.length()
			if Vector2(beside,deep*2.6).length()<(size+ball[1])*.8: free=false
		if free:
			spots.append([p,size,false])
			return p
	return Vector3.ZERO

# One small bunch: whole, open flowers of five round petals, each on its own
# stalk, and a bud or two. Modelled once, then turned and shaded for every twig.
func cluster():
	levels=true
	detail=.0016
	var pinks:=["f9aabd","fcbfcc","f596ae","fdd0d9"]
	for wide in [1.32,1.12,1.,.92,.82,.74,.64,.56]:
		var size:float=.046*wide*rand(.94,1.06)
		var heart:=seat(size,.034,.082)
		if heart==Vector3.ZERO: continue
		stem(PackedVector3Array([Vector3.ZERO,heart*.6,heart]),.0026,.002,Color("8a8a3e"),.0,.6,4,.2,.45)
		flower(heart,(heart.normalized()+radial(rand(0.,TAU))*.12).normalized(),size,Color(pick(pinks)),rand(.05,.5),.2,.6,.43)
	for j in 2:
		# Buds still rolled up beside them.
		var stalk:=seat(.016,.06,.092)
		if stalk==Vector3.ZERO: continue
		stem(PackedVector3Array([Vector3.ZERO,stalk*.6,stalk]),.0024,.002,Color("8a8a3e"),.0,.6,4,.2,.5)
		fruit(stalk,stalk.normalized()*.03,.012,Color("ec6f8e"),.3,.4,.5,.3)

# New leaves have a twig to themselves, so none ever grows through a flower.
func sprig():
	levels=true
	detail=.0016
	var tip:=Vector3(.012,.09,.0)
	stem(arc(Vector3.ZERO,UP*.03,tip-UP*.03,tip,4),.0045,.0024,Color("8f7a3c"),.0,.6,4,.2,.4)
	for j in 5:
		var up:=j/4.
		var from:=tip*lerpf(.35,1.,up)
		var ray:=(radial(j*2.4+.5)*lerpf(1.,.45,up)+UP*lerpf(.25,1.,up)).normalized()
		var long:=rand(.075,.1)*(1.-.2*up)
		blade(from,ray*long,long*.27,Color(pick(["6f9a2c","86ad34","5c8a28"])),rand(.0,.25),.7,1,.18,.55,7,Vector3.ZERO,.3,.6)
		for u in [.35,.8]: spots.append([from+ray*long*u,.022,true])
