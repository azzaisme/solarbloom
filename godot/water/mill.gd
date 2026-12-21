extends Node3D
## A broken overshot wheel, its irrigation rill, and the driftwood further
## downstream. The four missing paddles seat in order before the axle turns.
const Kit=preload("res://garden/kit.gd")
const Forge=preload("res://world/fabricate.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const HUB=Vector3(-2.65,-2.985,22.77)
const RACE=Vector2i(-3,22)
const BANK=Vector3(-3.12,-3.6,22.82)
const PIE=TAU/12.
const EBONY="3d2c29"
const BARK="6b3b2a"
const IRON="25474c"
const OCHRE="a66232"
const SHARD="764833"
const CLAY="ce7043"
const RED="993f27"
const IVORY="efd2a4"
const TEAL="2b7472"
var rotor:Node3D
var mount:Node3D
var grate:Node3D
var nose:Node3D
var feed:MeshInstance3D
var shaft:Node3D
var wood:ShaderMaterial
var spray:ShaderMaterial
var rill:ShaderMaterial
var rocks:ShaderMaterial
var parts:=[]
var logs:=[]
var timber:=[]
var k:Kit
var f:Forge
var game
var angle:=.0
var spin:=.0
var filled:=.0
var repair:=-1.
var release:=-1.
var broken:=true
var jam:=true
var revealed:=false
var was_turn:=0

func setup(g):
	game=g
	k=g.k
	f=g.factory
	wood=k.shader("water/wood")
	rocks=k.shader("water/wood",{"sealed":.939})
	rill=k.shader("water/rill")
	spray=k.shader("water/rill")
	spray.render_priority=-88
	mount=k.group(self,"Saltwind mill",HUB)
	rotor=k.group(mount,"Oak and enamel")
	shafts()
	sectors()
	sluice()
	garden()
	driftwood()

func arc(node:Node3D,x:float,ri:float,ro:float,depth:float,mat,angle:=PIE):
	# Curved bevels on both rims, also visible in the missing sections.
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var e:=minf(.011,minf((ro-ri)*.25,depth*.21))
	var ring:=[Vector2(-depth*.5+e,ri),Vector2(-depth*.5,ri+e),Vector2(-depth*.5,ro-e),
		Vector2(-depth*.5+e,ro),Vector2(depth*.5-e,ro),Vector2(depth*.5,ro-e),
		Vector2(depth*.5,ri+e),Vector2(depth*.5-e,ri)]
	for i in 10:
		var a:=angle*(i/9.-.5)
		var radial:=Y*cos(a)+Z*sin(a)
		for j in ring.size():
			var rr:Vector2=ring[j]
			var n:Vector2=ring[(j+1)%8]-ring[(j+7)%8]
			st.set_normal((radial*n.x-X*n.y).normalized())
			st.add_vertex(X*(x+rr.x)+radial*rr.y)
			if i:
				var index:=i*8+j
				var nxt:=i*8+(j+1)%8
				for p in [index,nxt,index-8,index-8,nxt,nxt-8]: st.add_index(p)
	for a in [-angle*.5,angle*.5]:
		var radial:=Y*cos(a)+Z*sin(a)
		var start:=80 if a<0. else 88
		for j in 8:
			var rr:Vector2=ring[j]
			st.set_normal((Z*cos(a)-Y*sin(a))*signf(a))
			st.add_vertex(X*(x+rr.x)+radial*rr.y)
			if j>=2:
				for p in [0,j-1,j]: st.add_index(start+p)
	k.mesh(node,st.commit(),O,mat)

func sectors():
	var rim:=k.group(rotor,"Surviving paddles")
	for i in 12:
		var missing:=i in [1,2,3,4]
		var node:=k.group(rotor if missing else rim,"Paddle "+str(i+1))
		node.rotation.x=i*PIE
		var oak:="ad5a2a" if i%3 else "884329"
		for side in [-1.,1.]:
			var base:Vector3=X*.198*side
			arc(node,base.x,.482,.592,.067,oak,PIE-.0021)
			arc(node,base.x+side*.034,.537,.561,.011,f.brass)
			arc(node,base.x+side*.034,.488,.506,.012,IRON)
			f.rounded_box(node,base+Y*.316,Vector3(.058,.454,.056),BARK,.0017)
			f.rounded_box(node,base+Y*.361+X*.031*side,Vector3(.013,.224,.014),OCHRE,.004)
			var heel:=base+Y*.495
			k.rod(node,heel,heel+X*.058*side,.026,IRON)
			k.ball(node,heel+X*.062*side,Vector3(.026,.039,.039),f.brass)
			k.ball(node,base+Y*.548+X*.047*side,Vector3(.023,.031,.031),f.brass)
			var strut:=base+Y*.275
			k.rod(node,strut,heel+Z*.075*side,.014,oak)
		var bucket:=k.group(node,"Scoop",Y*.56)
		bucket.rotation.x=.24
		for j in 3:
			f.rounded_box(bucket,Y*(.059*j-.025),Vector3(.361,.058,.032),[OCHRE,oak,CLAY][j],.005)
		f.rounded_box(bucket,Y*.119-Z*.011,Vector3(.396,.028,.057),IRON,.006)
		f.rounded_box(bucket,Y*.129-Z*.011,Vector3(.371,.013,.029),TEAL,.004)
		if missing:
			f.forge(node,wood)
			parts.append(node)
	f.forge(rim,wood)

func shafts():
	shaft=k.group(mount,"Bronze journal")
	var spindle:=k.group(rotor,"Spindle")
	k.rod(spindle,-X*.613,X*.298,.062,IRON)
	for s in [-1.,1.]:
		k.rod(spindle,X*.144*s,X*.255*s,.129,IRON)
		k.rod(spindle,X*.226*s,X*.269*s,.117,f.brass)
		k.rod(spindle,X*.268*s,X*.287*s,.099,TEAL)
		for i in 6:
			var p:Vector3=Y.rotated(X,PIE*2*i)*.081+X*.289*s
			k.ball(spindle,p,Vector3(.016,.014,.014),f.brass)
		k.ball(spindle,X*.295*s,Vector3(.051,.123,.123),IRON)
	f.forge(spindle,wood)
	for side in [-1.,1.]:
		var start:=Vector3(-.509,-.565,.291*side)
		var cap:=Vector3(-.509,-.013,.017*side)
		f.rounded_box(shaft,start,Vector3(.242,.123,.153),IVORY)
		var pillar:=f.rounded_box(shaft,(start+cap)*.5,Vector3(.118,.664,.115),BARK,.014)
		pillar.quaternion=Quaternion(Y,(cap-start).normalized())
		k.rod(shaft,start+X*.061,cap+X*.064,.011,f.brass)
		k.rod(shaft,start+Y*.091,Vector3(-.51,-.26,0),.023,RED)
	k.rod(shaft,-X*.623,-X*.412,.119,IRON)
	k.rod(shaft,-X*.648,-X*.619,.091,f.brass)
	k.ball(shaft,-X*.651,Vector3(.035,.128,.128),TEAL)
	for i in 6:
		var p:Vector3=-X*.663+Y.rotated(X,i*TAU/6)*.075
		k.ball(shaft,p,Vector3.ONE*.018,EBONY)
	f.forge(shaft,wood)

func channel(nodes:Array,w:float,mat:ShaderMaterial,parent:Node3D)->MeshInstance3D:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var length:=.0
	for j in nodes.size():
		if j: length+=nodes[j].distance_to(nodes[j-1])
		var d:Vector3=(nodes[mini(j+1,nodes.size()-1)]-nodes[maxi(j-1,0)]).normalized()
		var right:=d.cross(Y).normalized()
		for side in [-1.,1.]:
			st.set_normal(right.cross(d))
			st.set_uv(Vector2((side+1.)*.5,length))
			st.add_vertex(nodes[j]+right*side*w)
		if j:
			for a in [-2,-1,1,-2,1,0]: st.add_index(j*2+a)
	var poly:=k.mesh(parent,st.commit(),O,mat,false)
	poly.visibility_range_end=38.
	return poly

func sluice():
	grate=k.group(self,"Sluice",Vector3(-2.65,-2.429,22.))
	nose=k.group(grate,"Copper gate")
	for side in [-1.,1.]:
		var rim:Vector3=X*.232*side-Z*.348
		f.rounded_box(grate,rim-Y*.019,Vector3(.068,.128,1.324),OCHRE,.012)
		f.rounded_box(grate,rim+Y*.047,Vector3(.079,.019,1.395),IRON,.007)
		for i in 5: f.rounded_box(grate,rim+Z*(i*.29-.58),Vector3(.081,.139,.019),f.brass,.004)
		f.rounded_box(nose,X*.229*side+Y*.076,Vector3(.057,.25,.108),TEAL)
		k.ball(nose,X*.229*side+Y*.213,Vector3.ONE*.062,f.brass)
	for i in 4:
		f.rounded_box(grate,Y*(-.074+i*.003)+Z*(.068*i+.08),Vector3(.445,.032,.073),OCHRE,.004)
	k.rod(nose,-X*.277+Y*.174,X*.277+Y*.174,.024,f.brass)
	f.forge(grate,wood)
	nose=k.group(grate,"Hatch",Y*.123)
	f.rounded_box(nose,-Y*.084,Vector3(.407,.157,.053),RED)
	f.rounded_box(nose,-Y*.147,Vector3(.409,.029,.061),IRON)
	f.forge(nose,wood)
	feed=channel([Vector3(.0,.009,-.48),Vector3(.0,.015,.032),Vector3(.0,.004,.295),
		Vector3(.0,-.021,.337),Vector3(.0,-.083,.378),Vector3(.0,-.181,.422),Vector3(.0,-.354,.464),
		Vector3(.0,-.522,.493)],.184,spray,grate)

func garden():
	# Low half-round ceramic gutter at the edge of the mill garden. It
	# follows the path into a broad curved elbow. Both routes remain clear.
	var ground:=k.group(self,"Mill garden")
	var lane:=[]
	for i in 9: lane.append(Vector3(-3.156,-3.506,22.77+.234*i))
	for i in range(1,11):
		var a:=i*PI*.05
		lane.append(Vector3(-3.546+.39*cos(a),-3.506,24.642+.39*sin(a)))
	for i in range(1,23): lane.append(Vector3(-3.546-.228*i,-3.506,25.032))
	for j in range(1,lane.size()):
		var a:Vector3=lane[j-1]
		var b:Vector3=lane[j]
		var axis:=(b-a).normalized()
		var pivot:=k.group(ground,"Fluted tile",(a+b)*.5)
		pivot.quaternion=Quaternion(Z,axis)
		var d:=a.distance_to(b)
		f.rounded_box(pivot,-Y*.061,Vector3(.187,.083,d+.007),SHARD,.004)
		for side in [-1.,1.]:
			f.rounded_box(pivot,X*.091*side-Y*.027,Vector3(.041,.14,d+.014),CLAY,.009)
			f.rounded_box(pivot,X*.091*side+Y*.031,Vector3(.044,.024,d+.009),IVORY,.006)
			if j%5==0: f.rounded_box(pivot,X*.091*side+Z*.008-Y*.017,Vector3(.049,.139,.049),TEAL,.006)
	var lip:Vector3=lane[-1]
	for i in 3:
		var rad:=.19-.034*i
		f.disc(ground,.037*i,rad,.04,[SHARD,CLAY,IVORY][i],lip-Y*.085)
	f.disc(ground,.032,.104,.013,TEAL,lip)
	f.forge(ground,wood)
	channel(lane,.079,rill,ground)

func twig(node:Node3D,start:Vector3,end:Vector3,radius:float,rough:=false):
	var axis:=(end-start).normalized()
	var rod:=k.group(node,"Bleached alder",start)
	rod.quaternion=Quaternion(Y,axis)
	var h:=end.distance_to(start)
	var s:=radius
	k.lathe(rod,O,[0.,0.,.938*s,-.04*s,s,.163*h,.928*s,h*.39,.78*s,.94*h,.622*s,h,.0,h],BARK if rough else SHARD,9)
	k.rod(rod,Y*h,Y*(h+.005),.574*s,IVORY)
	k.rod(rod,Y*(h+.005),Y*(h+.009),.348*s,OCHRE)
	for i in 4:
		var a:=X.rotated(Y,TAU*i*.25)*s
		k.rod(rod,a*.927+Y*(.086*h),a*.739+Y*(.867*h),s*.102,EBONY if rough else OCHRE)
	if not rough: return
	for j in 2:
		var a:=X.rotated(Y,1.941*j+.72)
		var tip:=a*s*2.71+Y*h*(.638+.293*j)
		var base:=Y*h*(.271+.21*j)
		twig(rod,base,tip,s*.41)
		twig(rod,base.lerp(tip,.493),tip-a*s*2.81+Y*.122,s*.24)

func driftwood():
	for i in 5:
		var p:=Vector3(-2.449+.083*i,-3.602+(.094 if i==1 or i==4 else .0),26.332+.126*i)
		var node:=k.group(self,"Stranded branch",p)
		var d:=X.rotated(Y,[-.29,.643,-1.223,.421,-.662][i])
		var l:=.633-.041*i
		twig(node,-d*l,d*l+Y*.027,.098-.0091*i,true)
		f.forge(node,rocks,32.)
		logs.append(node)
		timber.append(p)

func reset(river):
	angle=-.417
	if river.mill: angle=.27
	spin=.0
	was_turn=-1
	broken=not river.mill
	jam=river.jam
	repair=-1.
	release=-1.
	revealed=river.mill
	filled=.0 if broken or river.average<=.02 else 8.3
	rotor.rotation.x=angle
	for n in parts:
		n.visible=not broken
		n.position=O
	for i in logs.size():
		logs[i].visible=jam
		logs[i].position=timber[i]
		logs[i].scale=Vector3.ONE
		logs[i].rotation=O

func engage(t:float):
	broken=false
	repair=t
	for node in parts: node.visible=false

func return_blades(t:float):
	var step:=t-repair
	for i in parts.size():
		var dt:=step-.29-.21*i
		if dt<.0: continue
		var part:Node3D=parts[i]
		var a:=(i+1)*PIE
		var u:=smoothstep(.0,.692,dt)
		var start:=Vector3(-.286,-.617,.717)-Y.rotated(X,a)*.34
		part.position=start*(1.-u)+Vector3(-.153,.531,.074)*sin(PI*u)
		part.rotation=Vector3(a-.621*(1.-u),(.68-.276*i)*(1.-u),-.918*(1.-u))
		part.scale=Vector3.ONE*(.02+.98*smoothstep(.0,.421,dt))
		if not part.visible:
			part.visible=true
			game.sounds.emit("copper",-15.,.73+i*.151)
			for j in 7:
				var dir:Vector3=X.rotated(Y,j*2.417)
				game.vfx.spark(BANK+Y*.076,t+.057*j,.738,dir*.261+Y*.57,.054,true)
	if step>1.671:
		repair=-1.
		revealed=true

func loose(water,t:float,wet:float):
	var done:=true
	for i in logs.size():
		var dt:=t-release-.107*i
		var node:Node3D=logs[i]
		if dt>2.43:
			node.visible=false
			continue
		done=false
		var u:=maxf(.0,dt)
		var p:Vector3=timber[i]
		var drift:=Vector3(.257*sin(4.*u+i),.086*sin(7.*u+.97*i),u*(.938+.217*i))
		var level:float=water.height(Vector2i(-3,26))
		p.y=lerpf(p.y,level+.036,wet)
		p+=drift*wet
		p.y+=maxf(.0,u*(.922-1.476*u))
		if u>.0 and node.rotation.y==.0:
			if wet>.16: water.ripple(p,t)
			for j in 5:
				var dir:Vector3=Z.rotated(Y,j*2.4)+Y*1.37
				game.vfx.spark(p,t+.037*j,.45,dir*.482,.044,wet<=.16)
		node.position=p
		node.rotation=Vector3(.311*sin(u*6.),u*(1.77-.23*i),.287*sin(3.*u))
		node.scale=Vector3.ONE*(1.-.999*smoothstep(.68,2.43,u))
	if done: release=-1.

func advance(water,t:float,dt:float):
	if broken and water.mill: engage(t)
	if repair>=.0: return_blades(t)
	if jam and not water.jam:
		jam=false
		release=t
		game.sounds.emit(game.sounds.choose("step-wood",3),-7.5,.577)
	var wet:float=smoothstep(.0,.068,water.current[Vector2i(-3,26)].x)
	if release>=.0:
		loose(water,t,wet)
	elif jam:
		var level:float=water.height(Vector2i(-3,26))
		for i in logs.size():
			var p:Vector3=timber[i]
			p.y+=(level+3.617+.026*sin(3.163*t+1.36*i))*wet
			p.y-=.082*(1.-wet)
			logs[i].position=p
			logs[i].rotation.y=.029*sin(2.*t+i)*wet
	var lift:=.0
	if revealed: lift=1.
	elif repair>=.0: lift=smoothstep(1.13,1.67,t-repair)
	var depth:float=water.height(RACE)
	var supplied:bool=water.intake>.0 and revealed
	var rate:float=water.speed if supplied else .0
	spin=lerpf(spin,rate,1.-exp(-dt*(2.4 if rate>spin else 1.71)))
	angle=fposmod(angle+deg_to_rad(65.)*dt*spin,TAU)
	rotor.rotation.x=angle
	wood.set_shader_parameter("sealed",lift)
	wood.set_shader_parameter("level",depth if water.wet(RACE) else -4.16)
	nose.rotation.x=-lift*1.38
	feed.visible=lift>.01 and water.speed>.023
	spray.set_shader_parameter("flow",water.speed)
	spray.set_shader_parameter("filled",lift*1.376)
	spray.set_shader_parameter("day",game.sun.day)
	filled=move_toward(filled,8.45 if supplied else .0,dt*(2.84+rate*.72))
	rill.set_shader_parameter("filled",filled-.199)
	rill.set_shader_parameter("flow",spin)
	rill.set_shader_parameter("day",game.sun.day)
	var paddle:=floori(angle/PIE)
	if paddle!=was_turn and spin>.08 and game.hero.position.distance_to(HUB)<10.:
		var entry:=Vector3(HUB.x,depth,22.557)
		water.ripple(entry,t)
		var dist:float=game.hero.position.distance_to(HUB)
		game.sounds.emit("step-water",-20.-dist*1.91,.699+sin(paddle)*.049)
		for i in 6:
			var v:=X.rotated(Y,i*2.413)*.324+Y*(.236+.32*sin(i*.419))
			game.vfx.spark(entry+X*(.031*i-.093),t+i*.019,.29,v,.046)
	was_turn=paddle
