extends Node3D
const Crew:=preload("res://garden/crew.gd")
const STREET:=["bollard","pillar","post","drain","stump"]
const Form:=preload("res://world/market_stall.gd")
## Every pile, gate, Keeper and patch comes from the island atlas. The fixed
## scenery is grouped by neighbourhood so a view from the beach stays cheap.
const Kit=preload("res://garden/kit.gd")
const Land=preload("res://world/land.gd")
const UP=Vector3.UP
const Walk=preload("res://world/stride.gd")
var pools:=preload("res://world/lamp_pool.gd").new()
var letters:=preload("res://world/notices.gd").new()
var shops:=preload("res://world/shops.gd").new()
var fittings:=preload("res://world/fittings.gd").new()
var kerbs:=preload("res://world/kerbs.gd").new()
var powder
var sun
const ARCH={
	"mast":["signal-mast",1.43], "hall":["market-hall",.93], "sealock":["lock-gate",.78],
	"elder":["mother-tree-collar",1.17], "cistern":["old-cistern",1.16], "clock":["clock-tower",1.36],
	"crystal":["rooftop-core",1.38], "greenhouse":["great-greenhouse",.639],
	"observatory":["sky-observatory",.84], "spire":["solar-spire",.636]}
const PROPS={
	"post":["mooring-post",.87], "stump":["stump",.93],
	"barrel":["barrel",.81],"cache":["cache-box",.82],
	"stash":["storage-chest",.77],"lookout":["lookout-telescope",.76],
	"bollard":["bollard",.91],"pillar":["cracked-pillar",.86],"drain":["dry-drain",.835]}
var ground:Land
var k:Kit
var things:={}
var actors:={}
var landmarks:={}
var glints:=[]
var homes:=preload("res://world/houses.gd").new()
var marks:={}
var crates:={}
var depot:=preload("res://world/depot.gd").new()
var materials:={}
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
				mat.vertex_color_is_srgb=true
				mat.roughness=maxf(.46,mat.roughness)
	return obj

var orders:={}

# Plans the streets. Each different house, bed, stall and fitting is built
# once, by the crew, long before the first of them is set down.
func draw_up(root):
	ground=root.land
	k=root.k
	sun=root.sun
	shops.setup(root)
	fittings.setup(root)
	homes.setup(root)
	var jobs:Dictionary=kerbs.drawings(root)
	for row in ground.data.props:
		var spot:=Vector2i(int(row[0]),int(row[1]))
		if spot.y>=0 and spot.y<16 and spot.x>=0 and spot.x<16: continue
		var what:String=row[2].get_slice(":",0)
		if what=="building": homes.block(spot)
		elif what=="stall":
			var trade:int=int(row[3])%Form.TRADES.size()
			jobs[["stall",trade]]=func(): return Form.new().make(trade)
		elif what in STREET and fittings.ready_for(ground.region(spot.x,spot.y)):
			var type:String=fittings.TYPES.get(ground.region(spot.x,spot.y),"Homing")
			var variant:int=fittings.pattern(type,int(row[3]))
			jobs[["fitting",type+str(variant)]]=fittings.cast.bind(type,variant)
	jobs.merge(homes.drawings())
	orders=Crew.begin(jobs)

func setup(root):
	pools.setup(self)
	add_child(letters)
	letters.setup(root)
	var made:Dictionary=await Crew.finish(orders,func(part:float): await root.loading(.59+.01*part,"Setting out the stalls"))
	for id in made:
		if id[0]=="stall": shops.designs[id[1]]=made[id]
		if id[0]=="fitting": fittings.keep(id[1],made[id])
	await root.rest()
	kerbs.setup(root,made)
	await root.rest()
	homes.stand(made)
	root.spires.drape(homes)
	await root.rest()
	light=k.shader("world/glint")
	light.render_priority=30
	for area in ground.data.regions:
		var a=area.landmark
		var style:Array=ARCH[a.kind]
		var p:=ground.midpoint(int(a.x),int(a.z))+Vector3(.5,0,.5)
		var obj:=model(style[0],p,style[1],.0,228.)
		landmarks[area.id]=obj
		glint(p+UP*2.34,area.id,.411)
	await root.loading(.6,"Visiting the high streets")
	var footings:Node3D=k.group(self,"Footings",Vector3.ZERO)
	var index:=0
	var part:=0
	var slice:=Time.get_ticks_msec()
	for row in ground.data.props:
		part+=1
		if (root.cover or root.trace_boot) and Time.get_ticks_msec()-slice>=40:
			await root.loading(.6+.038*part/ground.data.props.size(),"Visiting the high streets")
			slice=Time.get_ticks_msec()
		var x:=int(row[0])
		var z:=int(row[1])
		var prop:String=row[2]
		var park:=z>=0 and z<16 and x>=0 and x<16
		if park and not prop.begins_with("page:"):continue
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
			"gate": continue
			"pile":
				if not ground.data.piles.has(id): continue
				var pile=ground.data.piles[id]
				var scale_value:float={"small":.862,"medium":1.0,"large":1.159}.get(pile.size,.97)
				obj=depot.place(k,self,pile,point,scale_value,yaw)
				crates[id]=obj
				glint(point+UP*.527,prop,.213)
			"page":
				obj=letters.place(id,point,-2.61 if park else yaw)
				glint(point+UP*.979,prop,.181)
			"vault":
				var hatch:=preload("res://world/vault.gd").new()
				add_child(hatch)
				hatch.position=point
				hatch.rotation.y=yaw
				hatch.construct(k)
				obj=hatch
			"stall":
				obj=shops.place(key,point,int(row[3]),yaw)
			"building": continue
			_:
				if not PROPS.has(parts[0]): continue
				var district:=ground.region(x,z)
				if parts[0] in STREET and fittings.ready_for(district):
					obj=fittings.place(key,point,district,int(row[3]),yaw)
				else:
					var style:Array=PROPS[parts[0]]
					obj=model(style[0],point,style[1],yaw,52.)
				if parts[0] in ["cache","lookout","stash"]: glint(point+UP*.73,prop,.16)
		if parts[0]=="stall": base_for(x,z,point)
		elif parts[0] in ["pile","page"]: obj.basis=ground.settle(x,z)*obj.basis
		elif not parts[0] in ["keeper","vault"]: obj.position.y+=ground.footing(footings,x,z,.31)
		things[prop]=obj
		index+=1
	# The starter map is baked while the fountain sleeps. These sites
	# belong to the live map, including a spot deferred under Bloombot.
	for row in ground.data.piles.values():
		if not row.has("dig") or crates.has(row.id):continue
		var p:=ground.midpoint(row.x,row.z)
		var obj:=depot.place(k,self,row,p,1.,sin(row.x*1.366+row.z*.884)*.31)
		crates[row.id]=obj
		var token:String="pile:"+row.id
		things[token]=obj
		glint(p+UP*.317,token,.147)
		obj.hide()
		glints.back()[0].hide()
	k.instance_fittings(footings,true,true)
	await root.loading(.64,"Opening the market")
	shops.fairground()

func base_for(x:int,z:int,point:Vector3):
	ground.plinth(k.group(self,"Stall base",point),x,z,1,1,point.y)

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
	shops.illuminate(now,eye)
	kerbs.illuminate(now,eye)
	pools.update(now,eye,sun.day)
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
