extends Node3D
## Every pile, gate, Keeper and patch comes from the island atlas. The fixed
## scenery is grouped by neighbourhood so a view from the beach stays cheap.
const Kit=preload("res://garden/kit.gd")
const Land=preload("res://world/land.gd")
const UP=Vector3.UP
const Walk=preload("res://world/stride.gd")
var powder
const ARCH={
	"mast":["signal-mast",1.43], "hall":["market-hall",.93], "sealock":["lock-gate",.78],
	"elder":["mother-tree-collar",1.17], "cistern":["old-cistern",1.16], "clock":["clock-tower",1.36],
	"crystal":["rooftop-core",1.38], "greenhouse":["great-greenhouse",.639],
	"observatory":["sky-observatory",.84], "spire":["solar-spire",.636]}
const PROPS={
	"post":["mooring-post",.87], "stall":["market-stall",.628], "stump":["stump",.93],
	"barrel":["barrel",.81],"cache":["cache-box",.82],
	"stash":["storage-chest",.77],"lookout":["lookout-telescope",.76],"page":["journal-page-post",.73],
	"bollard":["bollard",.91],"pillar":["cracked-pillar",.86],"drain":["dry-drain",.835]}
var ground:Land
var k:Kit
var things:={}
var actors:={}
var landmarks:={}
var screens:={}
var gates:={}
var glints:=[]
var homes:={}
var marks:={}
var crates:={}
var materials:={}
var groups:={}
var channels:=[]
var light:ShaderMaterial
var last_update:=-INF
var elevations:={}
var t:=0.

func path(id:String)->String:
	if ResourceLoader.exists("res://art/island/"+id+".glb"): return "island/"+id
	if ResourceLoader.exists("res://art/"+id+".glb"): return id
	if ResourceLoader.exists("res://art/intro/"+id+".glb"): return "intro/"+id
	if ResourceLoader.exists("res://art/visitors/"+id+".glb"): return "visitors/"+id
	return "island/"+id

func model(id:String,p:Vector3,size:=1.,yaw:=.0,limit:=33.)->Node3D:
	var obj:=k.model(self,path(id),p,size,yaw)
	for m in obj.find_children("*","MeshInstance3D",true,false):
		m.set_layer_mask_value(4,true)
		m.visibility_range_end=limit
		m.visibility_range_end_margin=2.
		for s in m.mesh.get_surface_count():
			var mat=m.mesh.surface_get_material(s)
			if mat is StandardMaterial3D and (m.mesh.surface_get_format(s)&Mesh.ARRAY_FORMAT_COLOR):
				mat.vertex_color_use_as_albedo=true
				mat.vertex_color_is_srgb=false
				mat.roughness=maxf(.46,mat.roughness)
	return obj

func setup(land:Land,tools:Kit):
	ground=land
	k=tools
	light=k.shader("world/glint")
	light.render_priority=30
	for area in ground.data.regions:
		var a=area.landmark
		var style:Array=ARCH[a.kind]
		var p:=ground.midpoint(int(a.x),int(a.z))+Vector3(.5,0,.5)
		var obj:=model(style[0],p,style[1],.0,228.)
		landmarks[area.id]=obj
		glint(p+UP*2.34,area.id,.411)
		for cell in area.gate.cells: gates[Vector2i(cell[0],cell[1])]=area.gate
	for tower in ground.data.towers:
		var p:=ground.midpoint(int(tower.x),int(tower.z))
		p+=Vector3(.5*(tower.w-1),0,.5*(tower.d-1))
		var obj:=model("glass-tower" if tower.id=="glass" else "twin-tower",p,1.,.0,186.)
		things["tower:"+tower.id]=obj
	var index:=0
	for row in ground.data.props:
		var x:=int(row[0])
		var z:=int(row[1])
		var prop:String=row[2]
		if z>=0 and z<16 and x>=0 and x<16: continue
		var parts:=prop.split(":")
		var id:=parts[1] if parts.size()>1 else "%d,%d"%[x,z]
		var point:=ground.midpoint(x,z)
		var yaw:=sin(row[3]*7.112)*.24
		var key:=Vector2i(x,z)
		var obj:Node3D
		match parts[0]:
			"keeper":
				obj=model("keeper-"+id,point+UP*(-.102 if id=="tide" else -.016),1.,yaw,74.)
				var anim:AnimationPlayer=obj.find_child("AnimationPlayer",true,false)
				if anim:
					anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
					for a in ["sleep","idle","sit","wave"]:
						if anim.has_animation(a): anim.get_animation(a).loop_mode=Animation.LOOP_LINEAR
					anim.play("sleep")
					anim.advance(.17*index)
				var gait:=Walk.new()
				gait.setup(obj)
				actors[id]={"gait":gait,"model":obj,"anim":anim,"base":obj.position,"turn":yaw,"pose":"sleep","woke":INF,"greet":-INF}
			"gate":
				if not gates.has(key): continue
				var gate=gates[key]
				if not screens.has(id): screens[id]=[]
				var previous:Vector2=Vector2(gate.cells[0][0],gate.cells[0][1])
				var last:Vector2=Vector2(gate.cells[-1][0],gate.cells[-1][1])
				var turn:=PI*.5 if previous.x==last.x else .0
				if gate.kind=="hedge":
					obj=model("park/thorn"+str(index%12),point-Vector3.RIGHT.rotated(UP,turn)*.5,1.,turn,58.)
				elif gate.kind in ["bridge","lockBridge","water"]:
					if not screens[id].is_empty(): continue
					obj=model("lift-bridge" if gate.kind!="bridge" else "bridge-broken",
						point+Vector3((last.x-previous.x)*.5,0,(last.y-previous.y)*.5),.519,turn,78.)
				elif gate.kind=="cliff":
					obj=model("glide-perch",point,.85,turn,68.)
				else:
					if not screens[id].is_empty(): continue
					obj=model("skybridge-collapsed",point,.68,turn,78.)
				screens[id].append({"obj":obj,"p":point,"start":INF,"kind":gate.kind,"y":obj.position.y})
			"pile":
				if not ground.data.piles.has(id): continue
				var pile=ground.data.piles[id]
				var style:String=pile.model
				if style=="rubble-pile": style="park/scrap"
				if style.begins_with("dig-"): style="stone-block"
				var scale_value:float={"small":.84,"medium":1.09,"large":1.176}.get(pile.size,.97)
				obj=model(style,point,scale_value,yaw)
				crates[id]=obj
				glint(point+UP*.527,prop,.213)
			"vault":
				var hatch:=preload("res://world/vault.gd").new()
				add_child(hatch)
				hatch.position=point
				hatch.rotation.y=yaw
				hatch.construct(k)
				obj=hatch
			"building":
				block(key)
				continue
			_:
				if not PROPS.has(parts[0]): continue
				var style:Array=PROPS[parts[0]]
				obj=model(style[0],point,style[1],yaw,52.)
				if parts[0] in ["cache","lookout","page","stash"]: glint(point+UP*.73,prop,.16)
		things[prop]=obj
		index+=1
	for w in groups.values(): k.instance_fittings(w,true)

func block(key:Vector2i):
	if homes.has(key): return
	var p:=ground.midpoint(key.x,key.y)
	var width:=1
	var depth:=1
	while width<4 and space(key+Vector2i(width,0),p.y): width+=1
	while depth<4:
		var clear:=true
		for j in width:
			if not space(key+Vector2i(j,depth),p.y): clear=false
		if not clear: break
		depth+=1
	var v:=Vector2i(floori(p.x/16.),floori(p.z/16.))
	if not groups.has(v): groups[v]=k.group(self,"Brickwork")
	var parent:Node3D=groups[v]
	for i in width:
		for j in depth: homes[key+Vector2i(i,j)]=true
	var a:=p+Vector3((width-1)*.5,0,(depth-1)*.5)
	var h:=.69+.42*minf(width,depth)+.24*(1.+sin(dot_hash(p)))
	var size:=Vector3(width*.944,h,depth*.944)
	var tile:=["cc9266","ce9e78","cbb397","d99564","8c6650"][absi(key.x*7+key.y*23)%5] as String
	k.box(parent,a+UP*(h*.5-.04),size,tile)
	k.box(parent,a+UP*(h-.191),Vector3(size.x+.064,.066,size.z+.064),"83513a")
	k.box(parent,a+UP*h,Vector3(size.x+.108,.14,size.z+.108),"edce9d")
	k.box(parent,a+UP*(h+.09),Vector3(size.x-.053,.064,size.z-.053),"8d624b")
	for i in width:
		var w:=a+Vector3(i-(width-1)*.5,h*.541,size.z*.502)
		k.box(parent,w,Vector3(.384,.56,.044),"644337")
		k.box(parent,w+UP*.04,Vector3(.31,.406,.05),"374041")
		k.box(parent,w-UP*.278,Vector3(.495,.074,.184),"edce9d")
		k.box(parent,w+UP*.053,Vector3(.018,.403,.064),"ce9e78")
		k.box(parent,w+UP*.046,Vector3(.341,.026,.062),"ce9e78")
	if (key.x+key.y)%3==0: model("ac-unit",a+UP*(h+.115),.55,dot_hash(a),46.)

func dot_hash(p:Vector3)->float:
	return p.x*5.132+p.z*9.51

func space(key:Vector2i,h:float)->bool:
	return ground.records.get(key)=="building" and not homes.has(key) and absf(ground.base(key.x,key.y)-h)<.01

func glint(p:Vector3,id:String,width:float):
	var card:=QuadMesh.new()
	card.size=Vector2.ONE*width
	var mote:=k.mesh(self,card,p,light,false)
	mote.visibility_range_end=17.
	glints.append([mote,p,id])

# Locomotion and tending use the simulation's path. Keep this transform
# separate from the temporary walk, bow and prop handoffs in a conversation.
func track(rows:Array,reset:bool):
	for row in rows:
		if not actors.has(row.id): continue
		var who:Dictionary=actors[row.id]
		var obj:Node3D=who.model
		if who.get("held",false): continue
		if reset: who.gait.restart()
		var point:=Vector3(row.x,ground.foot(row.x,row.z),row.z)
		if not row.awake and row.id=="tide": point.y-=.102
		who.go=point
		who.look=row.facing if row.awake else who.turn
		who.busy=row.doing
		obj.visible=row.visible
		if reset or obj.position.distance_to(point)>4.:
			obj.position=point
			obj.rotation=UP*who.look
			who.from=point

func update(now:float,eye:Vector3):
	var delta:=maxf(.0,now-t)
	t=now
	for actor in actors.values():
		var obj:Node3D=actor.model
		if actor.get("held",false): continue
		actor.gait.reset()
		var near:bool=obj.position.distance_squared_to(eye)<39.*39.
		if actor.has("go"):
			var target:Vector3=actor.go
			var approach:=obj.position.distance_to(target)
			var moving:bool=approach>.036 and actor.pose!="sleep"
			if not near: obj.position=target
			else:
				obj.position=obj.position.lerp(target,1.-exp(-delta*13.))
				obj.rotation.y=lerp_angle(obj.rotation.y,actor.look,1.-exp(-9.*delta))
				var bob:=.0
				if powder and powder.active and actor.pose!="sleep": bob=powder.at(target)*.46
				if moving:
					var face:=atan2(target.x-obj.position.x,target.z-obj.position.z)
					obj.rotation.y=lerp_angle(obj.rotation.y,face,1.-exp(-16.*delta))
				var lean:float=.137+.117*cos(now*4.4) if actor.busy=="tend" else .0
				obj.position.y=target.y+bob
				var welcome:=clampf((now-actor.greet)/.739,.0,1.)
				obj.rotation.x=lerpf(obj.rotation.x,lean+.184*sin(welcome*PI),1.-exp(-delta*8.))
		if not near:
			actor.gait.restart()
			continue
		var v:AnimationPlayer=actor.anim
		if v and v.is_playing():
			# seek alone never consumes the blend out of the sleeping pose.
			v.advance(delta)
		actor.gait.walk(obj,delta,actor.pose!="sleep",powder)
		if actor.pose=="sleep":
			obj.position.y=actor.get("go",actor.base).y+.004*cos(now*2.+actor.base.z)
			obj.rotation.z=.043+.017*sin(now*1.62)
		else:
			obj.rotation.z=lerpf(obj.rotation.z,.0,1.-exp(-delta*6.))
	light.set_shader_parameter("time",now)
	for parts in screens.values():
		for part in parts:
			if part.start==INF: continue
			part.obj.position.y=part.y-1.38*smoothstep(.0,.88,now-part.start)
			part.obj.visible=now-part.start<.88
