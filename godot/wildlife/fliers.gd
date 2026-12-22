extends RefCounted
## Small aerial insectivores. Both hold their heads steady through a
## bank. Swallows stiffen their primaries for a glide. The bat's outer
## wing folds at the wrist, pulling in the scalloped edge on the way up.
const Form=preload("res://wildlife/form.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const NAVY="162947"
const BLUE="27568f"
const BUTTER="ffedc4"
const CLAY="be5129"
const CHESTNUT="8e5552"
const VELVET="573649"
const INK="281e33"
var library:={}

func make(k,parent:Node3D,bat:=false)->Dictionary:
	if not library.has(bat): build(bat)
	var plan:Dictionary=library[bat]
	var node:Node3D=k.group(parent,"Pipistrelle" if bat else "Barn swallow")
	var face:Vector3=Vector3(.0,.011,.054) if bat else Vector3(.0,.018,.073)
	var head:Node3D=k.group(node,"Head",face)
	k.mesh(node,plan.body,O)
	k.mesh(head,plan.head,O)
	var blink:Node3D=k.group(head,"Blink",Y*.011)
	k.mesh(blink,plan.eyes,-Y*.011)
	var fins:=[]
	for s:float in [-1.,1.]:
		var wing:Array=plan[s]
		var pivot:Node3D=k.group(node,"Shoulder",Vector3(s*.027,.009,.021))
		k.mesh(pivot,wing[0],O)
		var tip:Node3D=k.group(pivot,"Wrist",wing[2])
		k.mesh(tip,wing[1],O)
		var tail:Node3D=k.group(node,"Ear" if bat else "Streamer",face+Vector3(s*.023,.016,.0) if bat else -Z*.065)
		k.mesh(tail,wing[3],O)
		fins.append([pivot,tip,s,tail])
	for part in node.find_children("*","MeshInstance3D",true,false):
		part.visibility_range_end=39.
	body_scale(node,bat)
	return {"body":node,"head":head,"eye":blink,"wings":fins,"bat":bat}

func body_scale(node:Node3D,bat:bool):
	node.scale=Vector3.ONE*(.861 if bat else .963)

func build(bat:bool):
	var body:=Form.new()
	var face:=Form.new()
	var eye:=Form.new()
	if bat:
		body.loft([
			[-Z*.083,.004,.008,INK],[Vector3(0,-.009,-.054),.026,.027,VELVET,"a36956"],
			[-Z*.012,.039,.038,CHESTNUT,"da956a"],[Z*.017,.039,.041,"8b4b41","d18861"],
			[Z*.047,.028,.031,VELVET,CHESTNUT],[Z*.063,.004,.011,INK]],20)
		face.bud(O,Vector3(.047,.042,.043),VELVET,"b97157",20)
		face.bud(Vector3(.0,-.014,.033),Vector3(.022,.016,.019),"c17e65","e6ad79")
		face.bud(Vector3(.0,-.006,.051),Vector3(.01,.006,.005),INK)
	else:
		body.loft([
			[-Z*.113,.006,.004,NAVY],[-Z*.089,.019,.013,BLUE,BUTTER],
			[-Z*.048,.036,.028,BLUE,BUTTER],[-Z*.019,.043,.041,BLUE,BUTTER],
			[Z*.024,.049,.046,NAVY,BUTTER],[Z*.051,.037,.041,"173452",NAVY],
			[Z*.067,.028,.026,NAVY,CLAY],[Z*.079,.006,.009,NAVY,CLAY]],20)
		face.bud(O,Vector3(.042,.039,.047),NAVY,CLAY,18)
		face.bud(Vector3(0,.013,.038),Vector3(.021,.012,.008),CLAY)
		face.loft([[Z*.036,.018,.009,INK],[Z*.046,.016,.008,"4e4344","9e6041"],
			[Z*.065,.002,.001,INK]],10)
	for s:float in [-1.,1.]:
		var r:=.0098 if bat else .0089
		var p:=Vector3(s*.027,.008,.036) if bat else Vector3(s*.031,.007,.031)
		eye.bud(p,Vector3.ONE*r,"110e16","262027")
		eye.bud(p+Vector3(.27*s,.397,.799)*r,Vector3.ONE*r*.243,"fff9e7")
		if bat:
			body.stroke(Vector3(.013*s,-.018,-.024),Vector3(.046*s,-.018,-.065),.006,VELVET,.004)
			body.vane(-Z*.033,Vector3(.047*s,-.018,-.067),Vector3(.021*s,-.009,-.077),.026,Z,Y,VELVET,CHESTNUT,.137,8,.196)
		else:
			body.vane(Vector3(.02*s,.017,-.033),Vector3(.021*s,.012,-.12),Vector3(.026*s,.028,-.102),.021,X,Y,BLUE,NAVY,.281)
	var kind:=0 if bat else 1
	library[bat]={"body":body.finish(kind),"head":face.finish(kind),"eyes":eye.finish(0,false,true),
		-1.:wing(-1.,bat),1.:wing(1.,bat)}

func wing(s:float,bat:bool)->Array:
	var elbow:=Form.new()
	var hand:=Form.new()
	var extra:=Form.new()
	var wrist:=Vector3(s*.084,.0,.028)
	if bat:
		wrist=Vector3(s*.083,.012,.034)
		# The small upper arm and long radius form the leading edge.
		var back:=Vector3(s*.031,.007,-.033)
		elbow.stroke(O,back,.0092,CHESTNUT,.006)
		elbow.stroke(back,wrist,.0067,VELVET,.0037)
		for i in 6:
			var a:=O.lerp(wrist,i/6.)
			var b:=Vector3(-s*.012,-.022,-.085).lerp(Vector3(s*.091,.0,-.024),i/6.)
			b.z+=.017*sin(i*PI/6.)
			web(elbow,a,b,i,6)
		var tips:=[Vector3(s*.092,.003,.006),Vector3(s*.12,-.019,-.061),
			Vector3(s*.062,-.024,-.108),Vector3(s*.008,-.012,-.097)]
		for j in tips.size():
			hand.stroke(O,tips[j],.00371,VELVET,.0008)
		for i in 19:
			var u:=i/6.
			var axis:=mini(2,floori(u))
			var b:Vector3=tips[axis].lerp(tips[axis+1],u-axis)
			b+=Z*sin(PI*(u-axis))*.012
			web(hand,O,b,i,19)
		extra.loft([[O,.013,.009,VELVET],[Y*.016+X*s*.004,.018,.013,CHESTNUT],
			[Y*.037+X*s*.011,.014,.011,CHESTNUT],[Y*.057+X*s*.019,.003,.002,VELVET]],14,X,Z)
		extra.vane(Z*.011,Y*.047+Z*.008+X*.016*s,Y*.018+Z*.017,.011,X,Z,"da966b","b15a55",.27)
	else:
		for j in 8:
			var a:=Vector3(s*j*.0117,.0,.015+.003*j)
			elbow.vane(a,a+Vector3(.017*s,.0,-.097+.004*j),a+Vector3(.014*s,.014,-.052),.012,X,Y,BLUE,NAVY,.118)
		elbow.vane(-X*.013*s,wrist+X*.011*s,Vector3(.034*s,.018,.039),.049,Z,Y,NAVY,BLUE,.276,10,.288)
		for j in 8:
			var u:=j/7.
			var tip:=Vector3(s*lerpf(.161,.009,u),-.021*u,-.063-.034*sin(u*2.6))
			hand.vane(Vector3(-.008*s,.0,-.004*j),tip,Vector3(tip.x*.492,.017,-.018-.009*j),.0124,Z.lerp(X*s,u),Y,"315a8e",NAVY,.184,9,.062)
		hand.vane(-X*.016*s,X*.161*s-Z*.063,X*.088*s+Z*.038,.026,Z,Y,BLUE,NAVY,.197,13)
		for i in 4:
			var a:=Vector3(s*i*.006,.0,.0)
			var tip:=Vector3(s*(.009+.015*i),.0,-.086-.009*i*i)
			extra.vane(a,tip,tip*.48+Y*.017,.013,X,Y,BLUE,NAVY,.274,10)
			extra.vane(tip*.341+Y*.008,tip*.58+Y*.009,tip*.43+Y*.011,.0065,X,Y,BUTTER,"cfe9ea",.124,6)
	var kind:=0 if bat else 1
	return [elbow.finish(kind,true),hand.finish(kind,true),wrist,extra.finish(kind,true)]

func web(mesh:Form,from:Vector3,to:Vector3,i:int,count:int):
	for j in 7:
		var u:=j/6.
		var p:=from.lerp(to,u)+Y*(sin(PI*u)*.01)
		var tint:=Color("91535a").lerp(Color("452538"),u*.81+.14*(1.-sin(i*PI/6.)))
		mesh.point(p,Y+Z*.23*(2.*u-1.),tint,Vector2(i/float(count),u))
		if j and i:
			var n:=mesh.points.size()-1
			mesh.span(n-8,n-7,n-1,n)

static func beat(row:Dictionary,t:float,bank:float,effort:float):
	var bat:bool=row.bat
	var phase:=t*(39.7 if bat else 25.5)+.331*sin(t*4.155)
	var flap:=sin(phase)*effort
	var up:=smoothstep(-.72,.89,cos(phase))*effort
	var pause:=fposmod(t,4.93)
	row.eye.scale.y=1.-.954*smoothstep(.0,.037,pause)*(1.-smoothstep(.047,.121,pause))
	row.head.rotation=Vector3(.103*sin(t*3.24),-.335*bank+.117*sin(t*4.03),-.66*bank)
	for pair in row.wings:
		var s:float=pair[2]
		pair[0].rotation=Vector3(-.163*up,(.086+.398*up)*s,(.084+.713*flap)*s)
		pair[1].rotation=Vector3(.036+cos(phase)*.12*effort,s*up*(.63 if bat else .319),
			s*((.49*sin(phase-.841)-.36)*effort-.13+.082*bank*s))
		if bat:
			pair[3].rotation=Vector3(-.256+.093*sin(t*8.6+s*2.),.24*s,.329*bank-s*.091)
		else:
			pair[3].rotation=Vector3(-.038+.114*sin(phase-.821)*effort,-s*(.111-.09*up)-bank*.292,-.247*bank)
