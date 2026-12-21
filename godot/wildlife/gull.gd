extends RefCounted
## The jetty's silver gulls share their flight surfaces. Body, neck, feet,
## mantle and wrist each have an independent pivot. All dimensions in metres.
const Form=preload("res://wildlife/form.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const CLOUD="fffcf3"
const SNOW="f2f3f3"
const GREY="aab9c9"
const IRON="66758b"
const DARK="272b42"
const LEG="e59141"
const TOES="ae5227"
const PIER=[Vector3(9.548,-2.489,46.393),Vector3(9.109,-2.369,48.835)]
const REST=.109
var surfaces:={}

func build():
	var hull:=Form.new()
	hull.loft([
		[Vector3(.0,.019,-.141),.00067,.00067,SNOW],
		[Vector3(.0,.016,-.109),.022,.013,GREY,SNOW],
		[Vector3(.0,.009,-.082),.035,.024,GREY,SNOW],
		[Vector3(.0,.003,-.059),.046,.036,GREY,"e6e3df"],
		[Vector3(.0,.0,-.026),.055,.046,GREY,SNOW],
		[Vector3(.0,.0,.0),.059,.051,GREY,CLOUD],
		[Vector3(.0,.0,.029),.058,.052,"b0bece",CLOUD],
		[Vector3(.0,.005,.06),.052,.054,SNOW,CLOUD],
		[Vector3(.0,.015,.081),.041,.048,CLOUD],
		[Vector3(.0,.021,.097),.029,.033,CLOUD],
		[Vector3(.0,.029,.108),.001,.001,CLOUD]],20)
	for j in range(-4,5):
		var a:=absf(j*.25)
		hull.vane(Vector3(.003*j,.008,-.069),Vector3(j*.0135,.014-a*.006,-.201+a*.022),
			Vector3(j*.009,.021+a*.003,-.116),.0125,X,Y,"b8c0ca",SNOW,.193,6,.19,.57)
	surfaces.body=hull.finish()
	var skull:=Form.new()
	skull.loft([
		[Vector3(.0,.018,-.041),.003,.009,CLOUD],
		[Vector3(.0,.017,-.036),.024,.034,CLOUD],
		[Vector3(.0,.017,-.019),.04,.05,CLOUD],
		[Vector3(.0,.018,.0),.047,.053,CLOUD,"e6e1d7"],
		[Vector3(.0,.023,.018),.048,.045,CLOUD,SNOW],
		[Vector3(.0,.025,.037),.044,.039,CLOUD],
		[Vector3(.0,.026,.051),.035,.031,CLOUD],
		[Vector3(.0,.024,.058),.023,.019,CLOUD],
		[Vector3(.0,.022,.066),.003,.003,CLOUD]],20)
	surfaces.head=skull.finish()
	var beak:=Form.new()
	beak.loft([
		[Vector3(.0,.021,.047),.019,.014,"f6a726","d77725"],
		[Vector3(.0,.021,.065),.017,.011,"ffbc33","f59023"],
		[Vector3(.0,.02,.087),.0114,.008,"ffbe27","e26821"],
		[Vector3(.0,.019,.106),.0085,.006,"ffb83b","dc4119"],
		[Vector3(.0,.015,.113),.004,.004,"de6223","cd4b22"],
		[Vector3(.0,.011,.115),.001,.001,"ac4622"]],10)
	var eyes:=Form.new()
	for s in [-1.,1.]:
		var p:=Vector3(s*.0345,.031,.042)
		beak.bud(p,Vector3(.0124,.0127,.0123),"ce7932","ffb640")
		eyes.bud(p+Vector3(s*.002,.0,.0025),Vector3.ONE*.0116,"190f12")
		eyes.bud(p+Vector3(s*.0075,.0052,.011),Vector3.ONE*.0031,"fff7e4","",8)
		beak.bud(Vector3(.014*s,.025,.072),Vector3(.0013,.0014,.0039),"884532","",7)
		beak.stroke(Vector3(.017*s,.018,.061),Vector3(.01*s,.018,.096),.0009,"7e422c",.00049)
	surfaces.beak=beak.finish()
	surfaces.eyes=eyes.finish(1,false,true)
	var feet:=Form.new()
	for s in [-1.,1.]:
		var heel:=Vector3(.024*s,-.074,.005)
		feet.stroke(Vector3(.023*s,.0,-.004),heel,.0051,LEG,.0037)
		feet.bud(heel+Vector3(.0,.024,-.004),Vector3(.0054,.007,.006),LEG,"",8)
		for i in range(-1,2):
			var end:=heel+Vector3(i*.0197+s*.005,-.003,.041-.009*absf(i))
			var mid:=heel.lerp(end,.527)+Y*.004
			feet.vane(heel-X*.001,end,mid,.0098,X,Y,"f1a34a","d57335",.19,5,.17,.51)
			feet.stroke(heel,end,.00267,LEG,.00141)
			feet.stroke(end,end+Z*.004-Y*.002,.00165,TOES,.00063)
		for j in [-1.,1.]:
			feet.vane(heel,heel+Vector3(.009*j+.005*s,-.002,.032),heel+Vector3(.005*s,.0,.022),.0081,X,Y,LEG,TOES,.26,6,.65,.39)
		feet.stroke(heel,heel-Z*.012-Y*.005,.00281,TOES,.0009)
		surfaces[int(s)]=wing(s)
	surfaces.feet=feet.finish()

func wing(s:float)->Array:
	var elbow:=Form.new()
	# The broad secondaries are overlapped like tiles. Their bases
	# tuck into a solid curved leading edge, clear of the wrist joint.
	var edge:=[]
	for i in 8:
		var u:=i/7.
		var x:float=lerpf(-.017,.164,u)
		var p:=X*s*x+Z*(.039+.008*u)+Y*(.011*sin(u*PI))
		var taper:=.263+.737*smoothstep(.0,.32,u)*(1.-.757*smoothstep(.79,1.,u))
		edge.append([p,(.047-.012*u)*taper,(.015-.008*u)*taper,"c7d1da","dfebf2"])
	elbow.loft(edge,10,Z,Y)
	for i in 9:
		var u:=i/8.
		var a:=X*(.012+u*.127)*s+Z*(.069-.006*u)
		var b:=X*(.026+.124*u)*s-Z*(.092-.039*u)
		var mid:=a.lerp(b,.41)+Y*.019-X*s*.007
		elbow.vane(a,b,mid,.024,X,Y,"aab7c4","e7edf2",.236,7,.17,.471)
		elbow.vane(a+Y*.004,b.lerp(a,.252)+Y*.007,mid+Y*.013,.0201,X,Y,"c6d1db","95a9bc",.205,6,.11,.651)
	var outer:=Form.new()
	for j in 8:
		var u:=j/7.
		var a:=Vector3(-.017*s,-.005+j*.0017,.005+.061*u)
		var b:=Vector3(s*(.024+.166*u),-.02+.027*u,-.069+.099*u-.027*sin(j*.781))
		var m:=a.lerp(b,.418)+Vector3(.043*s,.021,.002+.021*u)
		var side:=Vector3(.972*(1.-u)*s,.0,.5+.72*u).normalized()
		outer.vane(a,b,m,.0258,side,Y,IRON,DARK,.243,8,.116,.558)
		outer.vane(a+Y*.011,a.lerp(b,.68)+Y*.012,m+Y*.009,.026,side,Y,"b9cbd7",GREY,.284,7,.14,.556)
		if j in [4,5,7]:
			var tip:=b.lerp(m,.036)
			outer.vane(b.lerp(m,.249)+Y*.003,tip+Y*.003,b.lerp(m,.153)+Y*.004,.007,side,Y,CLOUD,SNOW,.139,4)
	return [elbow.finish(1,true),outer.finish(1,true)]

func make(k,parent:Node3D)->Dictionary:
	if not surfaces: build()
	var body:Node3D=k.group(parent,"Silver gull")
	k.mesh(body,surfaces.body,O)
	var head:Node3D=k.group(body,"Neck",Vector3(.0,.035,.08))
	k.mesh(head,surfaces.head,O)
	k.mesh(head,surfaces.beak,O)
	var eyes:Node3D=k.group(head,"Blink",Vector3(.0,.031,.042))
	k.mesh(eyes,surfaces.eyes,-eyes.position)
	var feet:Node3D=k.group(body,"Webs",-Y*.031)
	k.mesh(feet,surfaces.feet,O)
	var arms:=[]
	for s in [-1.,1.]:
		var hinge:Node3D=k.group(body,"Shoulder",Vector3(s*.041,.019,.024))
		k.mesh(hinge,surfaces[int(s)][0],O)
		var tip:Node3D=k.group(hinge,"Primaries",X*.146*s)
		k.mesh(tip,surfaces[int(s)][1],O)
		arms.append([hinge,tip,s])
	return {"body":body,"head":head,"eye":eyes,"feet":feet,"arms":arms}

static func fly(g:Dictionary,time:float,reach:float,energy:float,turn:float):
	var beat:=time*12.47+.21*sin(time*3.16)
	var settle:=1.-reach
	for pair in g.arms:
		var s:float=pair[2]
		var sweep:=sin(beat)*energy
		var lift:=.228+sweep*.988+s*turn*.14
		pair[0].rotation=Vector3(1.379*settle,s*(1.697*settle+.053+.071*sweep*reach),s*lerpf(.0,lift,reach))
		pair[0].scale.z=1.-.611*settle
		var flex:=.173+energy*(.152+.497*cos(beat-.39))
		pair[1].rotation=Vector3(.13*sweep*reach,s*(.054+reach*energy*.217*maxf(.0,cos(beat))),s*lerpf(-.148,-flex,reach))
		pair[1].scale.x=1.-.37*settle
	g.feet.rotation.x=reach*1.469
	g.head.rotation=Vector3(.059*sin(beat-.34)*reach-.234*settle*sin(.97*time),
		.737*settle*sin(2.07*time)+turn*.235,-.317*turn+.081*settle*cos(3.71*time))
	g.eye.scale.y=.043+.957*smoothstep(.018,.09,absf(fposmod(time,3.705)-2.117))
