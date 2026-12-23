extends "res://plants/bedding.gd"
## Clipped and rounded evergreens, one square or less across. A second
## layer of dark leaves inside gives depth and keeps light out of the middle.
const YEW=["2f5f2a","3a7030","467f33","33682c","56903a"]

func clip(kind:String):
	solid=false
	detail=.0016
	match kind:
		"hedge": leaves_on(Vector3(.53,.34,.27),true,430,.088)
		"shrub": leaves_on(Vector3(.36,.34,.36),false,330,.125)
		"grasses": tussock()

func leaves_on(half:Vector3,square:bool,count:int,long:float):
	heart(half*.86,square)
	for i in count:
		# Even spacing over a ball, then pushed out to the clipped shape.
		var y:=1.-1.75*(i+.5)/count
		var a:=i*2.39996
		var d:=Vector3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y))
		var n:=d
		var p:=d*half
		if square:
			var reach:=maxf(absf(d.x),maxf(absf(d.y),absf(d.z)))
			p=d/reach
			# Soften the corners a little.
			p=p.lerp(d*1.25,.16)*half
			n=Vector3(roundf(d.x/reach*.501),roundf(d.y/reach*.501),roundf(d.z/reach*.501)).lerp(d,.4).normalized()
		p.y+=half.y*.96
		if p.y<.015: continue
		var side:=n.cross(UP if absf(n.y)<.9 else Vector3.RIGHT).normalized().rotated(n,rand(0.,TAU))
		var aim:=(n*rand(.45,1.)+side*.85+UP*.25).normalized()
		var tone:=Color(pick(YEW)).lightened(.16*maxf(.0,n.y)).darkened(rand(.0,.14))
		blade(p-n*.02,aim*long*rand(.8,1.25),long*.42,tone,.1+rand(.0,.7),rand(.5,.9),1,.14,.16,3,Vector3.ZERO,.06,.5)

# The inside is leaves too, broad and dark. When leaves fold out of the way of
# the camera the whole plant goes with them, and no bare core is left standing.
func heart(half:Vector3,square:bool):
	const N=120
	for i in N:
		var y:=1.-1.8*(i+.5)/N
		var a:=i*2.39996+.9
		var d:=Vector3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y))
		var p:=d*half*.82
		if square: p=(d/maxf(absf(d.x),maxf(absf(d.y),absf(d.z)))).lerp(d,.2)*half*.86
		p.y+=half.y*.96
		if p.y<.03: continue
		var side:=d.cross(UP if absf(d.y)<.9 else Vector3.RIGHT).normalized().rotated(d,rand(0.,TAU))
		var long:=rand(.17,.23)
		blade(p-side*long*.5,side*long,.085,Color("2c4f25").darkened(rand(.0,.2)),.05+rand(.0,.3),.6,1,.06,.12,3,d.cross(side).normalized(),.05,.3)

func tussock():
	for k in 74:
		var v:=radial(k*2.4+rand(-.2,.2))
		var tall:=rand(.42,.72)
		blade(v*rand(.0,.07),(v*rand(.18,.72)+UP).normalized()*tall,.012,Color(pick(["8fae48","a3b954","7b9d3c","b9c06a"])),.1+rand(.0,.4),rand(.6,1.),3,rand(.2,.42),1.1,4,Vector3.ZERO,.0,.5)
	for k in 12:
		var v:=radial(k*2.4+.3)
		var tip:=(v*rand(.16,.42)+UP).normalized()*rand(.66,.92)
		var ready:=stem(arc(Vector3.ZERO,tip*.4,tip-v*.03-UP*.12,tip,5),.0035,.002,Color("c8b878"),.2,.9,4,.0,.7)
		for j in 9: blade(tip-UP*(.018*j),(v.rotated(UP,j*2.4)*.5+UP).normalized()*.045,.008,Color(pick(["e6cf9c","d9bb84","f0dfb6"])),ready+.02*j,.3,1,.1,.8,3,Vector3.ZERO,.7,.6)
