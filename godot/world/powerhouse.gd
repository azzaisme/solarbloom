extends "res://world/castings.gd"
## A hillside mill, an induction flower and a gas engine that runs on
## clippings. The fittings are cast from the same patterns as the waterworks.
var ivory:Material
var sail:Mesh
var silk:Material

func setup(factory):
	super.setup(factory)
	ivory=k.shader("world/patina",{"paint":Color("f3ddac"),"running":.937})
	var wing:=StandardMaterial3D.new()
	wing.vertex_color_use_as_albedo=true
	wing.vertex_color_is_srgb=true
	wing.roughness=.518
	silk=wing
	sail=airfoil()

# A closed section around a swept spar. The broad root pitches into the
# wind, thinning and untwisting towards the painted tip.
func airfoil()->Mesh:
	var form:=SurfaceTool.new()
	form.begin(Mesh.PRIMITIVE_TRIANGLES)
	const SIDES=16
	const STEPS=64
	for i in STEPS+1:
		var u:=i/float(STEPS)
		var offset:=Vector3(-.023-.134*u*u,.118+.924*u,-.007*sin(PI*u))
		var width:=(.045+.091*sin(PI*pow(u,.687))+.054*u)*(.676+.324*smoothstep(.0,.18,u))
		width*=sqrt(maxf(.0,1.-pow(u,24.)))
		var twist:=-.749+.648*u
		var chord:=X.rotated(Y,twist)
		var up:=Z.rotated(Y,twist)
		for j in SIDES:
			var alpha:=TAU*j/SIDES
			var side:=cos(alpha)
			var camber:=.049*(1.-side*side)
			var cross:=.133*sin(alpha)*(.91+.556*side)
			var p:=offset+width*(chord*side*.5+up*(camber+cross))
			var color:=Color("247976") if i>=57 else Color("cf5931") if i in [51,52,53] else Color("e8bb67") if i==50 or i==54 or side>.93 else Color("fff0cc")
			form.set_color(color.srgb_to_linear())
			form.add_vertex(p)
			if i==0:continue
			var b:=i*SIDES+j
			var c:=i*SIDES+(j+1)%SIDES
			for q in [b-SIDES,c-SIDES,b,b,c-SIDES,c]:form.add_index(q)
	form.generate_normals()
	return form.commit()

func mill(n:Node3D):
	foot(n,.66,.66)
	k.lathe(n,Vector3.ZERO,[0.,.018,.319,.018,.361,.053,.362,.107,.346,.127,.253,.155,.191,.218,.174,.311,.177,.385,.155,.432,.137,.448,.0,.448],casing,36)
	for band in [[.082,.367,.043,trim],[.152,.262,.031,belt],[.186,.231,.021,copper],[.399,.196,.037,trim]]:
		plate(n,Y*band[0],band[1],band[2],band[3])
	for i in 9:
		var r:Vector3=f.radial(TAU*i/9.)
		k.rod(n,r*.309+Y*.108,r*.309+Y*.149,.021,trim,false)
		if i%3==0:k.rod(n,r*.265+Y*.109,r*.153+Y*.376,.033,copper)
	badge(n,Z*.184+Y*.306,Z,.079)
	k.lathe(n,Vector3.ZERO,[.151,.422,.142,.515,.119,.595,.083,1.47,.072,2.058,.103,2.114],ivory,32)
	for band in [[.495,.15,.027,trim],[.536,.139,.061,casing],[1.872,.081,.023,trim],[1.919,.092,.177,casing],[1.942,.097,.029,copper]]:
		plate(n,Y*band[0],band[1],band[2],band[3])
	for side in [-1.,1.]:
		k.rod(n,X*side*.123+Y*.47,X*side*.081+Y*1.923,.013,copper)
	var hub:=Y*2.151
	k.ball(n,hub-Z*.038,Vector3(.312,.291,.645),casing)
	plate(n,hub-Z*.228,.138,.053,trim,Z)
	plate(n,hub+Z*.061,.159,.058,trim,Z)
	plate(n,hub+Z*.118,.125,.076,belt,Z)
	plate(n,hub+Z*.18,.093,.089,copper,Z)
	for i in 5:
		block(n,hub-Z*(.107-.031*i)+Y*.134,Vector3(.142,.031,.017),belt,.006)
	var rotor:=k.group(n,"Rotor",hub+Z*.276)
	plate(rotor,-Z*.056,.132,.102,casing,Z)
	plate(rotor,Z*.032,.138,.039,trim,Z)
	k.ball(rotor,Z*.068,Vector3(.221,.219,.23),ivory)
	plate(rotor,Z*.171,.029,.021,copper,Z)
	for i in 3:
		var angle:=TAU*i/3.
		var d:=Y.rotated(Z,angle)
		var socket:=d*.127-X.rotated(Z,angle)*.021
		k.rod(rotor,d*.045,socket+d*.097,.028,copper)
		k.rod(rotor,socket-d*.029,socket+d*.036,.045,belt)
		k.rod(rotor,socket+d*.021,socket+d*.046,.043,trim)
		k.mesh(rotor,sail,Vector3.ZERO,silk).rotation.z=angle
	k.instance_fittings(rotor,false,true)
	k.instance_fittings(n,false,true)

func drive(item:Dictionary,wind:float,dt:float,still:bool):
	if still:return
	# The blades keep a little momentum as the front passes.
	var rate:=1.015 if wind<=.001 else 1.617
	item.speed=lerpf(item.speed,wind*3.86,1.-exp(-rate*dt))
	if item.speed<.007:item.speed=.0
	item.spin=fposmod(item.spin-dt*item.speed,TAU)
	item.joint.rotation.z=item.spin

# Each hinge is independent. A bloom opens the petals in a wave, even
# when the pole has no electrical connection. The inset below is for power.
func flower(n:Node3D):
	foot(n,.492,.493)
	k.lathe(n,Vector3.ZERO,[.0,.021,.236,.021,.276,.048,.283,.092,.266,.132,.193,.157,.166,.186,.135,.291,.124,.352,.091,.423],casing,36)
	for rim in [[.08,.294,.034],[.158,.209,.041],[.341,.141,.042],[.7,.087,.033],[.992,.093,.028],[1.192,.119,.04]]:
		plate(n,Y*rim[0],rim[1],rim[2],trim)
	k.lathe(n,Vector3.ZERO,[.105,.351,.091,.469,.073,.71,.062,1.051,.092,1.2,.13,1.231],ivory,24)
	for i in 8:
		var r:Vector3=f.radial(i*PI*.25)
		plate(n,Y*.119+r*.232,.023,.027,copper)
	for side in [-1.,1.]:
		var last:Vector3=X*.102*side+Y*.379
		for i in range(1,39):
			var v:Vector3=f.radial(i*.138)*side
			var p:Vector3=v*(.083+.023*pow(absf(i/19.-1.),2.))+Y*(.378+i*.0217)
			k.rod(n,last,p,.015,copper,false)
			if i in [8,18,29]:
				var shoot:=p+v*.051+Y*.039
				var leaf:=k.ball(n,shoot,Vector3(.052,.189,.096),casing)
				leaf.quaternion=Quaternion(Y,(Y+v*.974).normalized())
				k.rod(n,p,p+v*.117+Y*.096,.011,trim,false)
			last=p
	var contact:=Y*1.394
	k.lathe(n,Vector3.ZERO,[.071,1.191,.092,1.215,.154,1.258,.162,1.278,.147,1.293,.074,1.284,.046,1.283,.039,1.394],belt)
	plate(n,Y*1.246,.154,.038,trim)
	plate(n,Y*1.278,.111,.033,copper)
	k.ball(n,contact,Vector3(.227,.229,.227),ivory)
	var glow:=k.group(n,"Heart",contact)
	k.ball(glow,Vector3.ZERO,Vector3.ONE*.243,f.light,false)
	glow.hide()
	var feed:=k.group(n,"Current")
	plate(n,Y*.822,.089,.194,belt)
	for j in 4:
		var p:=Y*(.823+j*.043)
		plate(n,p,.095,.019,copper)
		plate(feed,p+Y*.02,.094,.02,f.blue)
	feed.hide()
	var petals:=k.group(n,"Petals",Y*1.269)
	for i in 6:
		var hinge:=k.group(petals,"Hinge")
		hinge.rotation.y=i*TAU/6.
		var petal:=k.group(hinge,"Petal",Z*.091)
		petal.rotation.x=.294 if i%2==0 else .431
		k.ball(petal,Y*.117,Vector3(.093,.288,.055),casing if i%2 else trim)
		k.ball(petal,Y*.129+Z*.008,Vector3(.069,.223,.053),PALE)
		k.rod(petal,Vector3.ZERO,Y*.193+Z*.037,.009,copper,false)
		k.ball(petal,Y*.243,Vector3(.041,.059,.039),trim)
	var gilt:=k.group(n,"Golden")
	for j in 6:
		var d:Vector3=f.radial(TAU*j/6.)
		k.rod(gilt,d*.121+Y*.342,d*.174+Y*.634,.013,trim)
		k.ball(gilt,d*.167+Y*.573,Vector3(.046,.121,.043),f.ember,false)
	plate(gilt,Y*.492,.149,.026,trim)
	gilt.hide()
	k.instance_fittings(gilt,false,true)
	k.instance_fittings(feed,false,true)
	k.instance_fittings(n,false,true)

func attach_flower(n:Node3D,golden:bool)->Dictionary:
	var petals:=[]
	for hinge in n.get_node("Petals").get_children():petals.append(hinge.get_node("Petal"))
	n.get_node("Golden").visible=golden
	return {"name":"Relay","joint":n.get_node("Heart"),"rings":n.get_node("Current"),"petals":petals,"arrival":-INF,"shine":.0}

func unfold(item:Dictionary,source:Dictionary,t:float,still:bool):
	var age:float=t-item.arrival
	item.rings.visible=source.get("wireLive",false)
	item.joint.visible=age>=.0 and age<1.315
	if still or not item.joint.visible:
		if item.shine==.0:return
		item.shine=.0
	else:
		item.shine=smoothstep(.0,.18,age)*(1.-smoothstep(.45,1.315,age))
	for i in item.petals.size():
		var delay:float=i*.026
		var turn:=smoothstep(delay,.287+delay,age)*(1.-smoothstep(.516+delay,1.315,age)) if item.shine>.0 else .0
		item.petals[i].rotation.x=(.294 if i%2==0 else .431)+turn*.969

func digester(n:Node3D):
	foot(n,.768,.773)
	block(n,Y*.083,Vector3(.819,.151,.751),belt,.052)
	block(n,Y*.131,Vector3(.842,.071,.771),trim,.027)
	var body:=-X*.071
	k.lathe(n,body,[.0,.129,.252,.129,.313,.202,.317,.511,.274,.587,.249,.631,.218,.643,.0,.643],casing,36)
	plate(n,body+Y*.191,.329,.053,copper)
	plate(n,body+Y*.492,.331,.052,copper)
	plate(n,body+Y*.545,.31,.018,trim)
	for j in 12:
		var d:Vector3=f.radial(TAU*j/12.)
		k.rod(n,body+d*.307+Y*.238,body+d*.307+Y*.502,.014,trim)
		plate(n,body+d*.288+Y*.542,.021,.027,belt)
	# The hopper curves inwards. Watch the clippings around the auger.
	k.lathe(n,body,[.207,.605,.21,.715,.295,.857,.298,.889,.274,.893,.189,.736,.18,.641,.0,.641],ivory,36)
	plate(n,body+Y*.606,.239,.062,belt)
	plate(n,body+Y*.661,.229,.038,copper)
	k.lathe(n,body,[.289,.821,.316,.851,.313,.903,.295,.916,.267,.916,.258,.888,.274,.852,.289,.821],trim,36)
	plate(n,body+Y*.637,.179,.019,DARK)
	var load:=k.group(n,"Greens",body+Y*.654)
	plate(load,Vector3.ZERO,.941,.06,"647424")
	for i in 24:
		var v:Vector3=f.radial(i*2.39996)
		var p:=v*(.29+.492*sqrt(i/24.))
		var leaf:=k.ball(load,p+Y*(.065+.055*sin(i*.399)),Vector3(.361,.163,.473),["629139","8ca635","c6c238","4b8131"][i%4],false)
		leaf.rotation=Vector3(.153*i,.561*i,.823)*.419
	k.instance_fittings(load,false,true)
	load.hide()
	var auger:=k.group(n,"Auger",body+Y*.648)
	plate(auger,Vector3.ZERO,.039,.254,belt)
	plate(auger,Y*.231,.059,.061,copper)
	block(auger,Y*.212,Vector3(.336,.03,.041),trim,.009)
	for s in [-1.,1.]:
		block(auger,X*.149*s+Y*.14,Vector3(.043,.151,.04),belt)
	plate(auger,Y*.282,.034,.023,trim)
	var flue:=X*.321-Z*.201
	plate(n,flue+Y*.163,.103,.517,casing)
	for j in 5:plate(n,flue+Y*(.253+j*.077),.113,.041,copper)
	elbow(n,[flue+Y*.612,flue+Y*.736,flue+Y*.772-X*.051,body+Y*.772-Z*.201],.044,trim)
	var light:=k.group(n,"Supply")
	for j in 4:plate(light,flue+Y*(.298+j*.077),.109,.022,f.blue)
	k.instance_fittings(light,false,true)
	light.hide()
	dial(n,body+Y*.373+Z*.314,.144)
	var spindle:=X*.242+Z*.084+Y*.363
	plate(n,spindle,.081,.121,belt,X)
	var wheel:=k.group(n,"Flywheel",spindle+X*.115)
	plate(wheel,Vector3.ZERO,.058,.074,trim,X)
	k.lathe(wheel,Vector3.ZERO,[.133,.0,.172,.0,.188,.012,.188,.056,.174,.069,.13,.069,.133,.0],lacquer,28).rotation.z=-PI*.5
	for i in 5:
		var v:=Y.rotated(X,TAU*i/5.)
		k.rod(wheel,X*.035+v*.039,X*.035+v*.143,.017,copper)
		k.ball(wheel,X*.07+v*.164,Vector3(.021,.031,.031),trim,false)
	k.instance_fittings(wheel,false,true)
	k.instance_fittings(n,false,true)

func attach_hopper(n:Node3D)->Dictionary:
	return {"name":"Hopper","joint":n.get_node("Auger"),"fuel":n.get_node("Greens"),"wheel":n.get_node("Flywheel"),
		"lamp":n.get_node("Supply"),"dial":n.get_node("Dial/Needle"),"spin":.0,"fill":-.1}

func digest(item:Dictionary,source:Dictionary,dt:float,still:bool):
	var level:=clampf(source.get("greens",.0),.0,1.)
	if not is_equal_approx(item.fill,level):
		item.fill=level
		item.fuel.visible=level>.00001
		item.fuel.position.y=.657+level*.211
		item.fuel.scale=Vector3.ONE*(.169+.091*level)
		item.dial.rotation.z=lerpf(2.3,-2.3,level)
	var load:float=source.get("working",.0)
	item.lamp.visible=load>.00001
	if still or not item.lamp.visible:return
	item.spin=fposmod(item.spin+dt*minf(load*.26,2.1),TAU)
	item.joint.rotation.y=item.spin
	item.wheel.rotation.x=-3.*item.spin
