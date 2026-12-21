extends "res://plants/sprout.gd"
## A climbing plant is a small graph. Every child receives its parent's
## position and the time the growing tip actually reached that position.
const LEAF_COLORS = ["46752c","639629","407534","7bb637","a8be38","719622"]
const STEM = Color("61802d")
const SHOOT = Color("adbc3b")
const WHITE = Color("fff5da")
const GOLD = Color("ffae23")
var joins := 0
var latest_leaf := 0.
var first_flower := 1e6
var tip_track: Array[Vector4] = []
var wraps:=[]
var hanging:=[]

# A leaf has its own narrow petiole, folded blade and slight droop at the tip.
func leaflet(p:Vector3,out:Vector3,birth:float,size:float,drift:=.1,shade:=0.):
	var d:=out.normalized()
	var elbow:=p+d*size*.18+UP*size*.07
	var end:=p+d*size*.27+UP*size*.09
	var ready:=stem([p,elbow,end],size*.018,size*.009,STEM,birth,.26,4,drift,drift)
	var color:=Color(pick(LEAF_COLORS)).darkened(shade)
	var axis:=d.cross(UP).normalized().rotated(d,rand(-.54,.54))
	blade(end,d*size,size*rand(.28,.395),color,ready,rand(.48,.96),1,rand(.09,.23),drift+.48,5,axis,drift)
	latest_leaf=maxf(latest_leaf,ready)
	joins+=1

func spiral(p:Vector3,along:Vector3,normal:Vector3,birth:float,size:float):
	var pts:=PackedVector3Array([p])
	var axis:=normal.cross(along).normalized()
	for i in range(1,25):
		var u:=float(i)/24
		var a:=u*TAU*1.75
		pts.append(p+size*(along*(sin(a)*.22*(1.-u*.78)+u*.72)+axis*(1.-cos(a))*.16+normal*(.24*u)))
	stem(pts,.003,.00085,SHOOT,birth,.29,4,.04,.19)

# Every flower hangs from a short green pedicel. It starts as a pointed
# bud. The upper standard, paired wings and two petals of the keel have
# separate hinges, colours and opening times. Lower buds open last.
func raceme(p:Vector3,birth:float,size:float,dx:float):
	var count:=clampi(int(size*78.),14,36)
	var pts:=arc(p,p+Vector3(dx*.5,-size*.15,.009),p+Vector3(dx*1.2,-size*.74,-.02),p+Vector3(dx,-size,0),count)
	var speed:=rand(.27,.39)
	var start:=positions.size()
	var saved:=seed_offset
	stem(pts,.005,.0014,STEM,birth,speed,5,.08,.58)
	for i in pts.size():
		for j in 5:
			sowing[start+5*i+j]=Vector2(PENDANT+p.y-pts[i].y,birth)
	var tint:=Color(pick(["985fdc","8957cb","b772db","8d55cb","b184df"]))
	var at:=birth
	var offset:=rand(0,TAU)
	var last:=birth
	for k in range(1,pts.size()):
		at+=pts[k].distance_to(pts[k-1])/speed
		var t:=float(k)/count
		var w:=lerpf(.055,.015,pow(t,1.23))*rand(.91,1.086)
		var face:=radial(k*2.4+offset)
		var stem_tip:=pts[k]
		seed_offset=Vector2(PENDANT+p.y-stem_tip.y,birth)
		var c:=tint.lightened(rand(.05,.355)*(1.-t*.66))
		var since:=at+rand(.077,.154)
		var sway:=lerpf(.08,.58,t)
		var joint:=stem_tip+(face*.38-UP*.152)*w
		var reaches:=stem([stem_tip,joint],.0023,.0012,STEM,since,.183,4,sway,sway)
		var tt:=maxf(last+.029,reaches+.045+.29*t*t)
		last=tt
		first_flower=minf(first_flower,tt)
		var axis:=face.cross(UP)
		blade(joint,(face*.93+UP*(.56-.76*t))*w,w*.88,c.lightened(.18),tt,.693,5,-.126,sway+.035,6,axis,sway,.72)
		for sign in [-1.,1.]:
			var wing:=face.rotated(UP,sign*.55)
			blade(joint,(wing*.86-UP*.38)*w,w*.49,c,tt+.076,.692,6,.128,sway+.035,4,Vector3.ZERO,sway,.47)
			var keel:=face.rotated(UP,sign*.177)
			blade(joint,(keel*.67-UP*.65)*w,w*.28,tint.darkened(.085),tt+.132,.676,7,-.19,sway+.029,4,Vector3.ZERO,sway,.49)
		if k==3 or k==count-1:
			hanging.append([joint,tt+.87,birth,c,p.y-stem_tip.y])
	seed_offset=saved

func daisy(p:Vector3,at:float,size:float,color:Color,sway:float=.5):
	first_flower=minf(first_flower,at)
	var start:=rand(0,TAU)
	for j in 8:
		var v:=radial(j*TAU/8.+start)
		blade(p,(v+UP*rand(.22,.46))*size,size*.31,color,at+rand(.03,.14),.54,2,-.08,sway+.05,3,Vector3.ZERO,sway,.62)
	for j in 4:
		blade(p+UP*.002,(radial(j*PI*.5)+UP*.56)*size*.32,size*.20,GOLD,at,.41,2,.21,sway+.05,2,Vector3.ZERO,sway,.65)

# Winding path around a round post. The path swells around the plinth,
# bronze collars and capital. It ends on the OUTSIDE face of the lintel.
func column(base:Vector3,outward:float,delay:float,hand:float,turns:float)->float:
	var count:=108
	var pts:=PackedVector3Array()
	var face:=Vector3.BACK*outward
	for i in count+1:
		var u:=float(i)/count
		var h:=1.29*u
		var sweep:=1.-smoothstep(.85,1.,u)
		var a:=TAU*turns*hand*(u-1.)*sweep
		var face_dir:=face.rotated(UP,a)
		# The stone foot is square. Follow its actual sides before gripping
		# the round shaft and taking the wider turn at the capital.
		var half_width:=maxf(absf(face_dir.x),absf(face_dir.z))
		var foot_radius:=.106/half_width+.016
		var rho:=lerpf(foot_radius,.058,smoothstep(.125,.212,h))+.072*smoothstep(1.09,1.21,h)
		rho+=.011*sin(PI*u)*(.5+.5*sin(u*TAU*3.))
		var p:=base+UP*h+face_dir*rho
		pts.append(p)
	var speed:=.60
	var arrival:=stem(pts,.016,.0085,Color("63712b"),delay,speed,8,0.,.012)
	var at:=delay
	tip_track.append(Vector4(pts[0].x,pts[0].y,pts[0].z,at))
	var gap:=rand(.095,.16)
	var sign_side:=-1.
	for j in range(1,pts.size()):
		var ds:=pts[j].distance_to(pts[j-1])
		at+=ds/speed
		tip_track.append(Vector4(pts[j].x,pts[j].y,pts[j].z,at))
		gap-=ds
		if gap>0.: continue
		gap=rand(.050,.088)
		var away:=(pts[j]-base)*Vector3(1,0,1)
		away=away.normalized()
		var side:=away.rotated(UP,sign_side*rand(.67,1.15))
		sign_side*=-1.
		leaflet(pts[j],side+UP*rand(-.85,.31),at+.024,rand(.095,.172),.012)
		# A tightly rolled pair at each node opens close behind the tip.
		# Older blades lengthen on their separate petioles.
		var juvenile:Vector3=away.rotated(UP,-sign_side*.61)+UP*.18
		blade(pts[j],juvenile*.072,.024,Color("96bc3a"),at+.036,.344,1,.126,.31,5,Vector3.ZERO,.012,.47)
		if j%5==1:
			var dir:=away.rotated(UP,.26*sign_side)
			var end:=pts[j]+dir*.117+UP*rand(.049,.187)
			var lateral:=arc(pts[j],pts[j]+dir*.099,end-UP*.044,end,5)
			var finish_at:=stem(lateral,.004,.0018,STEM,at+.08,.23,4,.012,.14)
			leaflet(lateral[3],dir.rotated(UP,1.)+UP*.22,at+.08+length_of(lateral.slice(0,4))/.23,.089,.08)
			leaflet(end,dir.rotated(UP,-.71)-UP*.63,finish_at,.122,.14)
		elif rng.randf()<.29:
			spiral(pts[j],side,UP,at+.15,rand(.11,.19))
		elif rng.randf()<.45:
			leaflet(pts[j],away.rotated(UP,sign_side*.64)-UP*.44,at+.14,rand(.07,.116),.014)
	return arrival

# A secondary cane first rises clear of the timber. Opposing leaflets
# emerge in pairs up the cane and its tip hangs under its own weight.
func fringe(p:Vector3,at:float,away:Vector3,side:Vector3):
	var run:=rand(.104,.199)
	var drop:=rand(.119,.317)
	var end:=p+away*run+side*rand(-.113,.132)-UP*drop
	var path:=arc(p,p+away*run*.75+UP*.142,end+UP*drop*.9+away*.081,end,10)
	var t:=at
	var speed:=rand(.33,.47)
	stem(path,.005,.0018,Color("65852b"),at,speed,5,.02,.46)
	for j in range(1,11):
		t+=path[j].distance_to(path[j-1])/speed
		if j%2 and j>1: continue
		var s:=.02+.44*j/10.
		for hand in [-1.,1.]:
			var dir:Vector3=side*hand+away*rand(.26,.92)+UP*(.88-j*.142)
			leaflet(path[j],dir,t+rand(.014,.102),rand(.104,.177)*(1.-j*.029),s)
	if rng.randf()<.49: spiral(end,-UP,away,t+.05,.146)

func crown(p:Vector3,at:float,away:Vector3,side:Vector3):
	var aim:=p+UP*rand(.178,.282)+side*rand(-.11,.12)+away*rand(.018,.076)
	var arc1:=arc(p,p+away*.067+UP*.061,aim-UP*.115,aim,6)
	var t:=at
	var ready:=stem(arc1,.006,.002,STEM,at,.42,5,.02,.47)
	for k in range(1,arc1.size()):
		t+=arc1[k].distance_to(arc1[k-1])/.42
		for hand in [-1.,1.]:
			var v:Vector3=side*hand+UP*rand(.05,.83)+away*rand(-.98,.96)
			# The two first leaves always clear the rail's exposed edge.
			if k<3: v+=away*1.21
			leaflet(arc1[k],v,t+rand(.04,.143),rand(.101,.189),.02+.45*k/6.)
	if rng.randf()<.67:
		var top:=aim+UP*.074
		var opening:=stem([aim,top],.0029,.0017,SHOOT,ready+.22,.28,4,.47,.58)
		daisy(top,opening+.13,rand(.045,.067),Color(pick(["ffd152","fff7d0","ff6c94","caa5ef"])),.58)

func beam(base:Vector3,outward:float,hand:float,length:float,birth:float,full_flower:bool):
	var start:=base+UP*1.29+Vector3.BACK*outward*.13
	var side:=Vector3.RIGHT*hand
	var away:=Vector3.BACK*outward
	var n:=maxi(6,ceili(length*34.))
	var rail:=PackedVector3Array()
	for i in n+1:
		var u:=float(i)/n
		var dist:=u*length
		var spread:=smoothstep(0.,.22,dist)
		var offset:=lerpf(.13,.064+.009*sin(dist*23.),spread)
		rail.append(start+side*dist+away*(offset-.13)+UP*spread*(.024*sin(dist*16.)+.015))
	var speed:=rand(.52,.68)
	stem(rail,.009,.002,STEM,birth,speed,6,.012,.02)
	var at:=birth
	for j in range(1,rail.size()):
		var p:=rail[j]
		at+=p.distance_to(rail[j-1])/speed
		if j%2==0:
			leaflet(p,away*.67+side*rand(-1.,1.)+UP*rand(-1.1,.2),at+.08,rand(.108,.173),.02)
		if j%4==1:
			# This petiole reaches past the lip first. A blossom can only form
			# once a lateral shoot has made it into the light.
			var end:=p+UP*rand(.17,.26)+side*rand(-.06,.06)+away*rand(.038,.085)
			var twig:=arc(p,p+away*.041,p.lerp(end,.65),end,5)
			var ready:=stem(twig,.005,.0017,SHOOT,at,.38,4,.02,.28)
			for k in range(1,4):
				var start_time:=at+length_of(twig.slice(0,k+1))/.38
				leaflet(twig[k],radial(j+k*2.4)+UP*rand(.07,.55),start_time+.015,rand(.10,.174),.02+.26*k/5)
			if full_flower and rand(0,1)<.62:
				daisy(end,ready+rand(.25,.63),rand(.042,.073),Color(pick(["ff648e","ffd44e","fff1d4","fff7ee"])),.28)
		if j%7==3:
			fringe(p,at+rand(.086,.247),away,side)
		if j%6==1:
			crown(p,at+rand(.152,.48),away,side)
		if j%9==5:
			var tip:=p+away*rand(.152,.206)+side*.042+UP*.037
			var arrival:=stem(arc(p,p+away*.045+UP*.066,tip+UP*.062,tip,8),.007,.003,STEM,at,.41,5,.02,.08)
			if full_flower:
				if rng.randf()<.29:
					raceme(tip,arrival+.52,rand(.157,.245),rand(-.105,.097))
				raceme(tip,arrival+rand(.22,.57),rand(.202,.461),rand(-.06,.06))
			else:
				spiral(tip,-UP,away,arrival,.18)

# A side shoot winds around the square cross-section of a rafter.
# The four corners need more clearance than the flat sides. The pendant
# starts under the timber and drops short of the gardener's head.
func underbeam(p:Vector3,x:float,along:Vector3,at:float,hand:float):
	var start:=Vector3(x,1.36,p.z)
	var across:=Vector3.RIGHT*hand
	var loop:=PackedVector3Array([p])
	var span:=rand(.237,.4)
	for j in range(1,37):
		var k:=float(j)/36.
		var a:=k*TAU
		var normal:=across*sin(a)+UP*cos(a)
		var dist:=.03/maxf(absf(normal.x),absf(normal.y))+.0104
		var v:=start+along*k*span+normal*dist
		v.x+=cos(a)*(p.x-x)*(1.-smoothstep(.0,.142,k))
		loop.append(v)
	var speed:=rand(.316,.39)
	var finish_at:=stem(loop,.0057,.0024,STEM,at,speed,6,.02,.02)
	wraps.append([start,loop,at,finish_at])
	var t:=at
	for j in range(1,loop.size()):
		t+=loop[j].distance_to(loop[j-1])/speed
		if j in [7,9,12,15,18,21,24,27,29]:
			var out:=across if j<18 else -across
			var direction:=out*rand(.68,1.)+along*rand(-1.09,.82)-UP*rand(.04,.65)
			if j==18: direction=along*.56-UP
			leaflet(loop[j],direction,t+.055,rand(.068,.145),.02,.081)
		if j==16:
			# At the shady joint the cane bows, then puts out flowers.
			var v:=loop[j]
			var end:=v+across*rand(.061,.113)-UP*.046+along*.055
			var link:=arc(v,v-UP*.04,end-across*.036,end,6)
			var when:=stem(link,.0039,.002,SHOOT,t+.049,.245,5,.02,.079)
			leaflet(end,across-UP*.75,when+.08,.12,.08)
			leaflet(end,-along*.86-UP*.51,when+.15,.091,.08)
			spiral(end,across-UP*.48,along,when+.15,.122)
			var room:=clampf(absf(end.z-8.)*.497,.095,.243)
			if rng.randf()<.79:
				raceme(end,when+rand(.33,.73),rand(.099,room),rand(-.04,.07))
			else:
				spiral(end,-UP,along,when+.3,room)
	spiral(loop[-1],along,across,finish_at+.02,.149)

# A runner climbs onto a rafter, crosses the open roof, and drapes a small
# shoot from its far edge. The centre of the path follows the rafter top.
func rafter(base:Vector3,outward:float,offset_x:float,birth:float,extent:float,follows:=false):
	var away:=Vector3.BACK*outward
	var start:=base+UP*1.29+away*.13
	var corner:=base+UP*1.41+away*.092+Vector3.RIGHT*offset_x
	# Round the exposed end of the rafter. Going straight up here would
	# tunnel through the timber when a post and rafter share the same X.
	var lip:=base+away*.24+Vector3.RIGHT*offset_x+UP*1.36
	var route:=arc(start,start+away*.07,lip-UP*.062,lip,8)
	route.append_array(arc(lip,lip+UP*.061,corner+away*.08,corner,8).slice(1))
	for i in range(1,41):
		var u:=i/40.
		route.append(corner-away*(extent+.092)*u+Vector3.RIGHT*.018*sin(u*12.)+UP*.006*sin(u*18.))
	var speed:=.72
	stem(route,.009,.002,STEM,birth,speed,6,.02,.02)
	var at:=birth
	for i in range(1,route.size()):
		at+=route[i].distance_to(route[i-1])/speed
		if follows: tip_track.append(Vector4(route[i].x,route[i].y,route[i].z,at))
		if i<17 or i%2!=0: continue
		var v:=Vector3.RIGHT*(1. if i%4==0 else -1.)
		leaflet(route[i],v+UP*rand(-.3,.68)-away*.15,at+.05,rand(.135,.233),.02)
		if i%10==2:
			crown(route[i],at+.137,v,away)
		if i%6==0:
			spiral(route[i],v,UP,at+.17,.183)
			leaflet(route[i],-v+UP*.19,at+.12,rand(.08,.17),.02)
	if extent>1.8:
		var tip:=route[-1]-away*.153-UP*.079
		var last:=stem(arc(route[-1],route[-1]-away*.14,tip+UP*.052,tip,7),.004,.002,SHOOT,at,.35,4,.02,.09)
		raceme(tip,last+.24,.27,rand(-.086,.086))
	# A separate seed stream keeps the rest of this plant intact. These
	# runners originate at their exact attachment point on the main cane.
	var saved:=rng.state
	var index:=17+ceili((.218+rand(.0,.106))/(extent+.092)*40.)
	var joint_time:=birth+length_of(route.slice(0,index+1))/speed
	underbeam(route[index],base.x+offset_x,-away,joint_time+.14,1. if rng.randf()<.5 else -1.)
	if extent>1.8:
		var center_time:=birth+length_of(route.slice(0,33))/speed
		underbeam(route[32],base.x+offset_x,-away,center_time+.22,outward)
	rng.state=saved

func weave(base:Vector3,outward:float,index:int,delay:float):
	var turn:=1. if (index%2==0)==(outward>0.) else -1.
	var at:=column(base,outward,delay,turn,rand(1.72,2.32))
	var outside:=base+Vector3.BACK*.145*outward
	# Juvenile leaves gather at the planting seam on the outside of the path.
	for j in 10:
		var a:=radial(j*2.4)
		a.z=absf(a.z)*outward
		leaflet(outside,a+UP*rand(.09,1.56),delay+rand(.0,.46),rand(.065,.155),0.)
		for k in 3:
			blade(outside,(radial(j+k)*.48+UP)*rand(.035,.133),.013,Color(pick(LEAF_COLORS)),delay+rand(.0,.28),.53,3,.16,.74,3)

	if index>0: beam(base,outward,-1,.51,at+.03,index%2==0 or outward>0)
	if index<4: beam(base,outward,1,.53,at+.06,true)
	# A lateral shoot follows the side beam to each intermediate rafter.
	if index<4:
		# This shoot has its own path and age at the joint.
		var side:=Vector3.RIGHT
		var away:=Vector3.BACK*outward
		var grip:=base+UP*1.29+away*.13
		var x:=2.5+index
		var via:=Vector3(x,1.297,base.z+outward*.07)
		var tie:=arc(grip,grip+side*.139,via-side*.13,via,15)
		var at_joint:=stem(tie,.006,.003,STEM,at+.19,.507,6,.012,.02)
		var join:=Vector3(x,1.29,base.z+outward*.13)
		at_joint=stem([via,join],.004,.003,STEM,at_joint,.31,5,.02,.02)
		rafter(Vector3(x,base.y,base.z),outward,0.,at_joint,rand(.79,1.35))
	var offset:=2.+index-base.x
	rafter(base,outward,offset,at+.2,2.11 if (index%2==0)==(outward>0.) else rand(.48,.84),true)
