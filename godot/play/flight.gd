extends RefCounted
## Short trips don't replace the world with a cut. The simulation waits on
## the departure tile and commits the landing. The rig and camera take the
## intervening arc with the same clock. On a climb the ascent comes first.
const Kit=preload("res://garden/kit.gd")
const Up=Vector3.UP
const Z=Vector3.BACK
const GOLD="c48232"
const DARK="284937"
var game
var actor
var k:Kit
var joints:=preload("res://play/pose.gd").new()
var wings:=[]
var boots:=[]
var now:Dictionary={}
var next_trail:=.0
var active:=false
var lifted:=.0
var rest:=Vector3.ZERO
var reach:=.0

func setup(root):
	game=root
	actor=game.hero
	k=root.k
	joints.bind(actor)
	var skin:=k.shader("play/sunleaf")
	var hot:=k.bright("8affec",1.65)
	for s in [-1.,1.]:
		var centre:=Vector3(s*.111,.402,-.213)
		for lobe in 2:
			var flap:Node3D=k.group(actor.body,"Solar wing",centre-Vector3(.0,.051,.022)*lobe)
			flap.hide()
			var st:=SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			for i in 23:
				var a:=i/22.
				for j in 9:
					var b:=j/8.
					st.set_uv(Vector2(a,b))
					st.add_vertex(point(s,lobe,a,b))
					if i*j==0: continue
					var head:=i*9+j
					for v in [head-10,head-9,head,head-10,head,head-1]: st.add_index(v)
			st.generate_normals()
			k.mesh(flap,st.commit(),Vector3.ZERO,skin)
			for line in [.0,.5,1.]:
				for j in 11:
					k.rod(flap,point(s,lobe,j/11.,line),point(s,lobe,(j+1)/11.,line),.014 if line==.5 else .008,GOLD)
			var tip:=point(s,lobe,1.,.5)
			k.ball(flap,tip,Vector3.ONE*.035,hot,false)
			k.ball(flap,Vector3.ZERO,Vector3.ONE*.089,GOLD)
			game.works.lip(flap,-Z*.033,.028,.006,Z,DARK)
			k.instance_fittings(flap)
			wings.append([flap,s,lobe,tip])
		var shoe:Node3D=k.group(actor.body,"Hover nozzle")
		game.works.lip(shoe,Vector3.ZERO,.053,.007,Up,hot)
		k.ball(shoe,-Up*.044,Vector3(.076,.127,.076),k.bright("6bdddaa4",.83),false)
		k.ball(shoe,-Up*.029,Vector3(.039,.09,.039),hot,false)
		boots.append([shoe,"LeftFoot" if s>0 else "RightFoot"])
		shoe.hide()

func point(sign_x:float,lobe:int,u:float,v:float)->Vector3:
	# A folded pair of leaves works as a wing. The span bows under load
	# and curls upward at the tip. Both spars meet at the brass ball.
	var size:=.917 if lobe==0 else .743
	var width:float=pow(maxf(.0,sin(u*PI)),.664)*(.32 if lobe==0 else .233)
	var fold:=1.-absf(v-.5)*2.
	return Vector3(sign_x*u*size,.14*u+.073*sin(u*TAU*.743)+fold*width*.157+.127*u*u*u,
		(.218 if lobe==0 else -.296)*u+width*(v-.5))

func pose(data:Dictionary,at:Vector3,loading:bool)->Vector3:
	if not data.has("journey"):
		if active: fold(loading)
		return at
	if data.journey.has("lift"):
		var start:=not active
		if start:
			fold(true)
			actor.locked_until=-1.
		active=true
		now=data.journey
		return game.spires.board(now,start)
	if not active:
		fold(true)
		now=data.journey
		next_trail=.0
		active=true
		rest=at
		reach=game.surface(now.x+now.dx,now.z+now.dz)
		actor.locked_until=-1.
		actor.play("hover" if now.kind!="climb" else "walk",1.07)
	else: now=data.journey
	var u:float=now.u
	var climb:bool=now.kind=="climb"
	var glide:bool=now.kind=="glide"
	var a:=smoothstep(.051,.956,u)
	var h:=a
	if climb:
		a=smoothstep(.084,.407,u) if now.back else smoothstep(.579,.939,u)
		h=smoothstep(.379,.967,u) if now.back else smoothstep(.022,.644,u)
		# Stay within reach of the wall while the hands alternate.
		var arm:float=clampf((.5-.351)/maxf(.1,Vector2(now.dx,now.dz).length()),.0,.18)
		if now.back: a*=1.-arm*(1.-smoothstep(.762,.957,u))
		else: a+=arm*(1.-a)*smoothstep(.0,.216,u)
	var envelope:=sin(PI*smoothstep(.009,.991,u))
	var rise:float=now.arc*envelope
	if climb: rise*=.357 if absf(reach-rest.y)>.33 else 1.242
	elif not glide: rise+=.172*smoothstep(.023,.223,u)*(1.-smoothstep(.794,1.,u))
	var settle:float=sin(smoothstep(.821,1.,u)*PI)
	var p:=rest+Vector3(now.dx,.0,now.dz)*a
	p.y=lerpf(rest.y,reach,h)+rise-.036*settle
	var sway:=.068*sin(TAU*u)*envelope if glide else .0
	if game.option("motion",false): sway=.0
	actor.body.rotation=Vector3(0.,atan2(now.dx,now.dz),sway)
	actor.active=false
	lifted=smoothstep(.017,.232,u)*(1.-smoothstep(.762,.989,u))
	return p

func animate(t:float):
	if not active: return
	if now.has("lift"):
		joints.look(.0,-.119*sin(now.u*PI),.0)
		return
	var u:float=now.u
	var glide:bool=now.kind=="glide"
	var climb:bool=now.kind=="climb"
	var weight:=lifted
	actor.idle_since=t
	joints.look(.0,.116*weight if glide else -.245*weight if climb else .0,.0)
	for left in [false,true]:
		var side:=1. if left else -1.
		var hand:Vector3
		if climb:
			var step:=sin(u*TAU*2.25)*side
			hand=Vector3(.18*side,.449+step*.114,.198-.024*step)
		else:
			hand=Vector3((.412 if glide else .293)*side,.434 if glide else .356,.047 if glide else -.046)
		joints.reach(left,hand,weight)
		var leg:="Left" if left else "Right"
		var beat:=side*sin(u*PI*4.5)
		var hip:float=(-.542+.352*beat if climb else -.116-.159*side+.044*beat)*weight
		var knee:float=(.803-.415*beat if climb else .323+.104*side)*weight
		joints.turn(leg+"UpLeg",Quaternion(Vector3.RIGHT,hip)*Quaternion(Z,.178*side*weight))
		joints.turn(leg+"Leg",Quaternion(Vector3.RIGHT,knee))
		joints.turn(leg+"Foot",Quaternion(Vector3.RIGHT,-hip-knee*.716))
	for wing in wings:
		var root:Node3D=wing[0]
		root.visible=glide and weight>.003
		if not root.visible: continue
		var v:=smoothstep(.041+wing[2]*.051,.257+wing[2]*.043,u)*(1.-smoothstep(.731,.942+wing[2]*.026,u))
		var angle:float=1.371*(1.-v)
		root.rotation=Vector3(-.206,-wing[1]*(-.09+.21*wing[2])*(1.-v),wing[1]*(angle-.095*weight+.026*sin(t*7.26)))
		# Retract the secondary spar into the primary, then into the pack.
		root.scale=Vector3(.056+.944*v,.173+.827*v,.047+.953*v)
		if t>next_trail and v>.65 and wing[2]==0:
			game.vfx.spark(root.to_global(wing[3]),t,.445,-actor.facing()*.34+Up*.087,.072,true)
	for nozzle in boots:
		var lamp:Node3D=nozzle[0]
		lamp.visible=not climb and weight>.014
		if not lamp.visible: continue
		lamp.position=joints.point(nozzle[1])+Vector3(.0,-.054,.036)
		lamp.scale=Vector3(1.,(.893+.162*sin(t*31.))*(.52 if glide else 1.),1.)*weight
	if t>next_trail:
		next_trail=t+.076
		if now.kind=="hover":
			var p:Vector3=actor.position
			game.coast.ripple(p,t)
			for side in [-1,1]:
				var d:Vector3=actor.facing().cross(Up)*.126*side
				game.vfx.spark(p+d,t,.469,d*.864-Up*.213,.073,false)

func fold(silent:bool):
	joints.reset()
	for item in wings+boots: item[0].hide()
	actor.body.rotation.z=.0
	if not silent and now.has("lift"):
		actor.play("idle",1.)
		game.spires.land()
	elif not silent:
		actor.play("idle",1.)
		game.sounds.emit("leaf-02",-17.,.874)
		game.coast.ripple(actor.position,game.t)
	now={}
	active=false
	lifted=.0
