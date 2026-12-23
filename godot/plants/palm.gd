extends "res://plants/sprout.gd"
## A coconut palm. One leaning trunk, ringed where old fronds fell, and a crown
## of arching fronds whose leaflets hang either side of a stiff midrib.
const GREENS=["4f8f35","5f9f38","6fae3e","457f33","82b647"]

func raise():
	detail=.0024
	spread=2.6
	var lean:=radial(rand(0.,TAU))
	var tall:=rand(2.7,3.5)
	var tip:=lean*tall*rand(.2,.36)+UP*tall
	var trunk:=arc(-UP*.05,lean*tall*.02+UP*tall*.36,lean*tall*.12+UP*tall*.72,tip,26)
	var bark:=Color("9c7f5e")
	var speed:=1.1
	stem(trunk,.1,.058,bark,.0,speed,11,.0,.1,1.,.075)
	# Each ring is a low swelling round the trunk.
	for j in range(2,26):
		var dir:=trunk[j-1].direction_to(trunk[mini(26,j+1)])
		var r:=lerpf(.1,.058,j/26.)+.075*exp(-18.*j/26.)
		stem([trunk[j]-dir*.012,trunk[j]+dir*.012],r*1.09,r*1.03,bark.darkened(.22),length_of(trunk.slice(0,j+1))/speed+.05,1.,11,.1*j/26.,.1*j/26.)
	var top:=length_of(trunk)/speed
	for k in 17:
		frond(tip,k,top+.05*k)
	for k in 6:
		var v:=radial(k*2.4)
		fruit(tip+v*.085-UP*rand(.03,.1),(v*.35-UP).normalized()*.13,.058,Color(pick(["7d8f3a","8a6a3a","94a044"])),top+1.2+.1*k,.7,.1)

func frond(from:Vector3,k:int,born:float):
	var v:=radial(k*2.39996+rand(-.12,.12))
	# Young fronds stand up in the middle and old ones droop below.
	var age:=k/16.
	var long:=rand(1.15,1.45)*lerpf(.86,1.,age)
	var rise:=lerpf(.95,-.02,age)
	var rib:=arc(from,from+(v*.35+UP*(.32+rise*.5))*long*.6,from+(v*.85+UP*rise)*long*.86,from+v*long+UP*(rise-.55-.25*age)*long*.72,15)
	stem(rib,.017,.004,Color("a4ad58"),born,1.5,5,.1,.75,.9)
	var tone:=Color(pick(GREENS)).lightened(.1*(1.-age))
	for j in range(2,16):
		var u:=j/15.
		var dir:=rib[j-1].direction_to(rib[mini(15,j+1)])
		var side:=dir.cross(UP).normalized()
		var size:=.43*sin(PI*pow(u,.62)*.93+.1)*rand(.9,1.1)
		for hand in [-1.,1.]:
			for half in 2:
				var at:Vector3=rib[j].lerp(rib[j-1],.5*half)
				var aim:Vector3=(side*hand*.86+dir*.62-UP*rand(.2,.42)).normalized()
				blade(at,aim*size,.021,tone.darkened(rand(.0,.14)),born+length_of(rib.slice(0,j+1))/1.5+.04,.55,1,.24,.55+.4*u,3,Vector3.ZERO,.1+.65*u,.75)

# Its shape from the far side of the island.
static func crown(tall:=3.1)->ArrayMesh:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tip:=Vector3(.6,tall,.0)
	for k in 13:
		var v:=radial(k*TAU/13.)
		var side:=v.cross(UP)*.17
		var points:=[tip,tip+v*.62+UP*(.3 if k%2 else .1),tip+v*1.25-UP*(.2 if k%2 else .5)]
		for j in 2:
			var a:Vector3=points[j]
			var b:Vector3=points[j+1]
			var wide:float=[.5,1.,.1][j]
			var next:float=[.5,1.,.1][j+1]
			for q in [a-side*wide,b-side*next,a+side*wide,a+side*wide,b-side*next,b+side*next]:
				st.set_normal((UP+v*.4).normalized())
				st.set_color(Color("6a9c3a").darkened(.1*(k%3)))
				st.add_vertex(q)
	for i in 5:
		var d:=radial(i*TAU/5.)
		var e:=radial((i+1)*TAU/5.)
		for q in [d*.13,tip+d*.05,e*.13,e*.13,tip+d*.05,tip+e*.05]:
			st.set_normal(d)
			st.set_color(Color("8b7052"))
			st.add_vertex(q)
	return st.commit()
