extends Node3D
const Light:=preload("res://garden/light.gd")
## A plant flowering in the dark, a piece of beach glass and an excavated
## seed should all invite different kinds of curiosity. Their availability
## belongs to the island clock and inventory. This node only draws them.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const COLOURS={"page":"f4b4ff","salvage":"72edff","buried":"91fff2","cache":"ffd171"}
var game
var k
var defs:={}
var radius:=7.
var things:={}
var containers:={}
var breaths:=[]
var seen:=[]
var last:=-INF
var star_chart:=-2
var nearest_star:=""
var bearing:=Vector2.ZERO
var cached:={}
var palette:={}
var glitter:ShaderMaterial
var plane:=QuadMesh.new()

func setup(root):
	game=root
	k=game.k
	plane.size=Vector2.ONE*.146
	glitter=k.shader("world/glint")
	for id in game.towns.things:
		var split:String=str(id).get_slice(":",0)
		if split not in ["cache","vault","stash"]: continue
		var obj:Node3D=game.towns.things[id]
		var token:=str(id).trim_prefix(split+":")
		var mound:Node3D
		if split=="cache":
			mound=dirt(obj.position,true)
			obj.position.y-=.104
		containers[token]={"node":obj,"kind":split,"pose":obj.transform,"mound":mound,"start":-INF,"opened":false}
	for tone in ["ceff90","9cfff2","8a9aff","ffc07b","bcfff4","fff7cd","ffa3da"]:
		palette[tone]=k.bright(tone,1.237)

func dirt(p:Vector3,large:=false)->Node3D:
	var root:Node3D=k.group(self,"Turned earth",p)
	var r:=.369 if large else .247
	var shape:MeshInstance3D=k.lathe(root,Vector3.ZERO,[.0,-.027,r*1.12,-.021,r,.021,r*.73,.083,r*.52,.097,.0,.116],"7a4931",16)
	shape.scale.z=.866
	var rng:=RandomNumberGenerator.new()
	rng.seed=int(427*p.x+528*p.z)
	for i in 23:
		var u:=float(i)*2.4
		var dist:=sqrt(rng.randf_range(.029,1.692))
		var stone:=Z.rotated(UP,u)*dist*r
		stone.z*=.86
		stone.y=.088*maxf(0.,1.-dist*dist)+.029*(1.-dist*.76)
		var size:=rng.randf_range(.022,.081) if i%3 else rng.randf_range(.07,.104)
		var clod:MeshInstance3D=k.ball(root,stone,Vector3(1.41,.698,.936)*size,["a6633c","895236","673b25","c78450","925433"][i%5])
		clod.rotation=Vector3(cos(u)*.541,u,sin(u*3.481)*.36)
	if not large:
		var peg:Node3D=k.group(root,"A curl of copper",Vector3(-.046,.076,-.018))
		peg.rotation=Vector3(-.152,.16,.566)
		k.rod(peg,Vector3.ZERO,UP*.127,.009,"8f6b38")
		for n in range(1,10):
			var a:=float(n)*.68
			var b:=a-.68
			k.rod(peg,UP*.16+Vector3(sin(a),-cos(a),.0)*.033,UP*.16+Vector3(sin(b),-cos(b),.0)*.033,.008,"d29651")
	k.instance_fittings(root,true)
	return root

func petal(parent:Node3D,p:Vector3,length:float,width:float,tilt:float,turn:float,base:String,tip:String):
	# A thin folded blade, curved along the rib and cupped in section.
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var a:=Color(base).srgb_to_linear()
	var b:=Color(tip).srgb_to_linear()
	var axis:=Z.rotated(UP,turn)
	var side:=axis.cross(UP)
	for j in 8:
		var f:=j/7.
		var stem:=axis*(length*(f*cos(tilt)+.156*f*f))+UP*length*(f*sin(tilt)-f*f*.401)
		for i in 5:
			var x:=i*.5-1.
			var span:=width*(.027+.973*pow(sin(PI*f*.999),.632))
			st.set_color(a.lerp(b,pow(f,.819)).lightened(.04*(1.-absf(x))))
			st.add_vertex(p+stem+(side*x+UP*x*x*.396)*span)
			if i>0 and j>0:
				var h:=5*j+i
				for m in [h-6,h-1,h,h,h-5,h-6]: st.add_index(m)
	st.generate_normals()
	var key:="petal-"+tip
	if not palette.has(key):
		var mat:=StandardMaterial3D.new()
		mat.vertex_color_use_as_albedo=true
		mat.vertex_color_is_srgb=true
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		mat.roughness=.693
		if palette.has(tip):
			mat.emission_enabled=true
			mat.emission=Color(tip)
			mat.emission_energy_multiplier=.371
		palette[key]=mat
	k.mesh(parent,st.commit(),Vector3.ZERO,palette[key],false)

func luminous_plant(root:Node3D):
	for j in 9:
		var a:=j*2.4
		petal(root,Vector3.ZERO,.224+.041*sin(a),.043,.726+.411*cos(a),a,"134566","7edbce")
	for i in 3:
		var h:=.316 if i==0 else .203 if i==1 else .141
		var p:=Vector3(sin(i*4.)*.125,h,cos(i*4.)*.112)
		var bud:Node3D=k.group(root,"Moonflower")
		var curve:=p*.53+Vector3(.028,.0,-.027)
		k.rod(bud,Vector3.ZERO,curve,.007,"2f8c80")
		k.rod(bud,curve,p,.005,"569580")
		var w:=1. if i==0 else .651
		for j in 7:
			petal(bud,p,.141*w,.038*w,.685+.135*cos(j*3.),j*TAU/7.+i,"3676ae","9cfff2" if j%3 else "8a9aff")
		k.ball(bud,p+UP*.024*w,Vector3(.098,.062,.098)*w,palette.ceff90,false)
		for j in 5:
			var q:=p+(UP*.076+Z.rotated(UP,j*2.4)*.034)*w
			k.rod(bud,p,q,.0023,"d4eeba",false)
			k.ball(bud,q,Vector3.ONE*.011,palette.fff7cd,false)
	faint(root,"9cfff2",.197)

func dewcap(root:Node3D):
	for j in 5:
		var a:=j*2.399
		var p:=Z.rotated(UP,a)*(.149 if j>0 else .0)
		var sprout:Node3D=k.group(root,"Dewcap",p)
		sprout.rotation=Vector3(.103*sin(a),a,.211*cos(a))
		sprout.scale=Vector3.ONE*(1. if j==0 else (.622+.215*cos(a)))
		k.lathe(sprout,Vector3.ZERO,[.0,-.048,.049,-.01,.041,.031,.029,.136,.033,.196,.0,.201],"f6eaba",16)
		k.lathe(sprout,UP*.173,[.0,.0,.071,.001,.128,.022,.115,.034,.0,.026],palette.ffc07b,24)
		k.lathe(sprout,UP*.185,[.126,.004,.134,.013,.118,.041,.095,.085,.059,.116,.021,.127,.0,.129],"b0669c" if j%2 else "80699a",28)
		for m in 16:
			var angle:=m*2.4
			var v:=Z.rotated(UP,angle)
			var r:float=[.105,.082,.053,.123][m%4]
			var height:float=[.253,.284,.304,.228][m%4]
			var gill:MeshInstance3D=k.ball(sprout,UP*height+v*r,Vector3(.031,.012,.022),"f3d9cb",false)
			gill.rotation=Vector3(.861,angle,.0)
			if m%3==0: k.ball(sprout,v*.123+UP*.194,Vector3(.011,.021,.011),palette.bcfff4,false)
	for j in 7: petal(root,Vector3.ZERO,.196,.026,.671,j*2.4,"437144","b5d364")
	faint(root,"ffa3da",.142)

func glass(root:Node3D):
	for i in 8:
		var a:=i*2.4
		var p:=Z.rotated(UP,a)*sqrt(i*.0046)
		p.y=.021
		var m:StandardMaterial3D=k.bright(["449eae","66c4b0","7296dc","ddda99"][i%4],.135)
		m.roughness=.165
		m.metallic=.13
		var piece:MeshInstance3D=k.lathe(root,p,[.0,-.036,.041,-.027,.052,.012,.036,.089,.013,.12,.0,.124],m,7)
		piece.rotation=Vector3(.726+sin(a)*.571,a,.277)
		piece.scale=Vector3(.83,.89+.41*cos(a),.437)
		k.ball(root,piece.transform*Vector3(.017,.097,.0),Vector3(.014,.026,.021),palette.bcfff4,false)
		var v:=p*1.17
		k.ball(root,v,Vector3(.093,.049,.071),"678076" if i%2 else "aba781")
	faint(root,"bcfff4",.12)

func salvage(root:Node3D):
	for j in 4:
		var part:Node3D=game.harvest.item("scrap")
		part.reparent(root,false)
		part.position=Z.rotated(UP,j*2.4)*sqrt(j*.0054)+UP*(.053 if j else .14)
		part.scale=Vector3.ONE*(1.6 if j else 2.74)
		part.rotation=Vector3(.893 if j==0 else .314,j*2.4,.193*cos(j*2.4))
		if j==0:
			k.lathe(part,Vector3.ZERO,[.0,-.027,.014,-.027,.014,.026,.0,.027],palette.ffc07b,16)
	faint(root,"ffc07b",.169)

func faint(parent:Node3D,tone:String,height:float):
	var light:=OmniLight3D.new()
	light.light_color=Color(tone)
	light.omni_range=1.19
	light.shadow_enabled=false
	light.omni_attenuation=1.62
	light.light_energy=Light.LAMP*.42
	light.position=UP*height
	parent.add_child(light)
	var mark:MeshInstance3D=k.mesh(parent,plane,UP*(height+.23),glitter,false)
	mark.visibility_range_end=19.

func place(spot:Dictionary,t:float,loading:bool):
	if things.has(spot.id): return
	var p:Vector3=game.land.midpoint(spot.x,spot.z)
	var type:String=spot.get("kind","soil")
	var obj:Node3D
	if type=="soil":
		obj=dirt(p)
	else:
		obj=k.group(self,type,p)
		match type:
			"glowplant": luminous_plant(obj)
			"dewcap": dewcap(obj)
			"driftglass": glass(obj)
			"salvage": salvage(obj)
		k.instance_fittings(obj,true)
	var arrival:=maxf(t,cached.get(spot.id,t))
	things[spot.id]={"node":obj,"base":p,"start":arrival-2. if loading else arrival,"type":type,"next":arrival+.153}

func reload(ready:Dictionary):
	defs=ready
	cached.clear()
	for row in things.values(): row.node.queue_free()
	things.clear()
	for row in breaths: row.node.queue_free()
	breaths.clear()
	seen=[]
	last=-INF
	game.hero.listening_until=-INF

# The light on the dial, the needle and the waypoint read the same snapshot.
func survey(lens:Dictionary):
	star_chart=int(lens.stars)
	var target:Dictionary=lens.get("target",{})
	nearest_star=target.get("id","")
	bearing=Vector2.ZERO if target.is_empty() else Vector2(target.x+.5,target.z+.5)
	RenderingServer.global_shader_parameter_set("vega_chart",Vector3(star_chart,bearing.x,bearing.y))

func update_state(state:Dictionary,loading:bool):
	if defs.is_empty(): return
	var now:float=game.t
	radius=state.radius
	var used:={}
	for spot in state.mounds+state.evening:
		place(spot,now,loading)
		used[spot.id]=true
	for id in things.keys():
		if used.has(id): continue
		var row:Dictionary=things[id]
		things.erase(id)
		row.taken=now
		breaths.append(row)
	var opened:Array=state.opened
	if loading or int(state.lens.stars)!=star_chart:
		survey(state.lens)
	if loading or opened!=seen:
		for id in containers:
			var entry:Dictionary=containers[id]
			if loading:
				entry.node.transform=entry.pose
				entry.start=-INF
			entry.opened=opened.has(id)
			if entry.kind=="vault":
				entry.node.pose(2. if loading and entry.opened else -1.,.0)
				continue
			if loading: entry.node.visible=not entry.opened
			if entry.mound: entry.mound.visible=not entry.opened
			if entry.opened and entry.start==-INF: entry.node.hide()
		seen=opened
	for mark in game.towns.glints:
		var tag:String=mark[2]
		var category:=tag.get_slice(":",0)
		if category in ["cache","stash","page"]:
			var id:=tag.trim_prefix(category+":")
			mark[0].visible=not id in (state.pages if category=="page" else opened)

func opened(body:Dictionary):
	var id:String=body.cacheId
	if not containers.has(id): return
	var entry:Dictionary=containers[id]
	entry.start=game.t
	var p:Vector3=entry.node.position
	for i in 12:
		game.vfx.spark(p+UP*.24,game.t+.17+i*.033,.748,UP*.65+Z.rotated(UP,i*2.41)*.32,.149,true)
	var supplies:Dictionary=defs.containers.get(id,{})
	for item in supplies: game.harvest.scatter(item,p,int(supplies[item]),game.t+.284)

func listen(body:Dictionary,t:float):
	if defs.is_empty(): return
	last=t
	var rule:Dictionary=defs.survey
	var hero=game.hero
	hero.listening_until=t+.519
	var center:Vector3=game.land.midpoint(floori(hero.position.x),floori(hero.position.z))
	game.vfx.wave(center,t,radius,radius/rule.ringSeconds,Color("82fcee"))
	game.sounds.emit("event",-16.,1.227)
	for i in body.targets.size():
		var target:Dictionary=body.targets[i]
		var pt:Vector3=game.land.midpoint(target.x,target.z)
		var delay:float=Vector2(center.x-pt.x,center.z-pt.z).length()*rule.delayPerTile
		var start:=t+delay
		var tint:=Color(COLOURS.get(target.kind,"87e9bd"))
		if target.kind=="buried": cached[target.id]=start
		game.vfx.wave(pt,start,rule.pingRadius,rule.pingRadius/rule.pingSeconds,tint,rule.pings,rule.pingSeconds)
		if i<4: game.sounds.clocks.append([start+.125+i*.117,"seed",-20.,[.754,.947,1.124,1.501][i]])
		for j in int(rule.sparkles):
			var v:=Z.rotated(UP,j*2.4+pt.x)*.337
			game.vfx.spark(pt+v+UP*.16,start+.079+j*.488,1.565,UP*.624-v*.081,.139,target.kind=="cache")

func tick(t:float):
	visible=game.layer=="g" and not game.house.inside
	if not visible:return
	glitter.set_shader_parameter("time",t)
	var snow=game.climate.snow
	for row in things.values():
		var obj:Node3D=row.node
		var p:Vector3=row.base
		var near:bool=p.distance_squared_to(game.hero.position)<22.*22.
		obj.visible=near and row.start<=t
		if not obj.visible: continue
		if row.type=="driftglass" and p.z>15.: p.y+=.087
		if row.type=="glowplant" and game.pond.water.visible and p.y<-.064:
			p.y=maxf(p.y,game.pond.SURFACE-.181-(1.-game.pond.level)*.404)
		var age:float=t-row.start
		var born:=smoothstep(.0,.513,age)
		var h:=float(snow.at(p)) if snow.active else .0
		obj.position=p+UP*(h*.862-.158*(1.-born))
		obj.scale=Vector3.ONE*(.242+.758*born+.12*sin(born*PI))
		if row.type=="soil": continue
		if t>=row.next and p.distance_squared_to(game.hero.position)<10.*10.:
			var v:=Z.rotated(UP,p.x+t*12.761)
			game.vfx.spark(obj.position+v*.098+UP*.204,t,1.263,UP*.286+v*.103,.061,row.type in ["salvage","dewcap"])
			row.next=t+.539+.21*sin(t*6.+p.x)
	for i in range(breaths.size()-1,-1,-1):
		var row:Dictionary=breaths[i]
		var f:=smoothstep(.0,.49,t-row.taken)
		var obj:Node3D=row.node
		obj.scale=Vector3.ONE*(1.-.997*f)
		obj.position.y=row.base.y+.055*sin(PI*f)-.119*f
		if f>=1.:
			obj.queue_free()
			breaths.remove_at(i)
	for id in containers:
		var entry:Dictionary=containers[id]
		if entry.kind=="vault":
			var hover:bool=game.action.get("id","")=="vault:"+id
			var at:float=t-entry.start if entry.start!=-INF else 2. if entry.opened else -1.
			entry.node.pose(at,game.hold_progress() if hover else .0)
			continue
		if entry.start==-INF: continue
		var obj:Node3D=entry.node
		var u:=smoothstep(.0,1.,t-entry.start)
		obj.position=entry.pose.origin+UP*(.292*sin(PI*u)-.42*u*u)
		obj.rotation.z=.142*sin(PI*u)
		obj.scale=entry.pose.basis.get_scale()*(1.-.998*smoothstep(.441,1.,u))
		if u>=1.:
			obj.hide()
			entry.start=-INF
