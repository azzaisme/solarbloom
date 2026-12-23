extends Node3D
## The beds belong to the simulation. No time spent on a menu, reload or
## camera cut can make a crop grow. Only the short emergence plays locally.
const Crops=preload("res://plants/crops.gd")
const Sapling=preload("res://plants/sapling.gd")
const Kit=preload("res://garden/kit.gd")
const Workshop=preload("res://world/fabricate.gd")
const PublicGardens=preload("res://world/public_gardens.gd")
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const FRUIT={"apple":["dd3525",.053,.097,.139],"pear":["e5ba32",.046,.129,-.28],
	"lemon":["ffd72c",.046,.124,-.064],"peach":["ff7654",.057,.103,.05]}
var game
var k:Kit
var f:Workshop
var gardens:=PublicGardens.new()
var life:={}
const Fliers=preload("res://wildlife/fliers.gd")
var pipistrelle:=Fliers.new()
var varnish:StandardMaterial3D
var fading:=[]
var blue:StandardMaterial3D

func setup(root):
	game=root
	k=game.k
	f=game.factory
	gardens.setup(game)
	varnish=k.paint(Color("69d3d68b")).duplicate()
	varnish.roughness=.143
	blue=k.bright("9bfff1",.974)

func position_of(row:Dictionary)->Vector3:
	var mid:Vector3=game.gridview.position_of(row)
	if row.type=="planter": mid.y+=.426
	elif row.type=="soil": mid.y+=.021
	return mid

func carpentry(node:Node3D,row:Dictionary):
	# The runner starts next to its cane, then climbs under and over the
	# strings. The trellis stays in place when the crop comes out.
	if row.trellis:
		for x in [-.312,-.237,.0,.237,.312]:
			var at:Vector3=X*x-Z*.221
			var stake:bool=absf(x)>.25
			var top:Vector3=at+UP*(.923 if stake else .851)
			k.rod(node,at,top,.021 if stake else .009,"996338" if stake else "bc874f")
			if stake:
				k.ball(node,top,Vector3(.068,.09,.068),f.brass)
				k.rod(node,top-UP*.067,top-UP*.043,.028,"3f7d70")
		for i in 4:
			var c:=Vector3(.0,.267+.193*i,-.221)
			k.rod(node,c-X*.359,c+X*.359,.017 if i==3 else .006,"a96538" if i==3 else "dfba79")
			for x in [-.312,.312]:
				k.ball(node,c+X*x,Vector3(.053,.041,.054),"ecb45f")
	if row.flooded:
		f.rounded_box(node,UP*.019,Vector3(.726,.025,.718),varnish,.011)
	elif row.type=="planter":
		# Slightly uneven, darker damp earth inside the sandstone rim.
		for i in 5:
			k.ball(node,Z*(i-2)*.128-UP*.006,Vector3(.746,.048,.17),"472a20" if row.water else "814a2b")
	if row.type=="planter":
		for side in [-1.,1.]:
			var port:Vector3=Z*.447*side-UP*.185
			var glass=blue if row.water else f.ember
			# Round droplet when full. A horizontal amber dash when low.
			if row.water:
				k.ball(node,port-UP*.015,Vector3(.082,.079,.021),glass)
				k.ball(node,port+UP*.015,Vector3(.049,.085,.015),glass)
			else: f.rounded_box(node,port,Vector3(.102,.028,.013),glass,.006)
	if row.fed:
		for j in 22:
			var p:=Crops.radial(j*2.403)*(.071+.26*absf(sin(j*.773)))
			k.ball(node,p+UP*.022,Vector3(.021,.013,.015),"ceb688" if j%3 else "f1cf80")
	k.instance_fittings(node)

# Another plant of a shape that has already been grown.
func again(parent:Node3D,label:String,mesh:Mesh,material:ShaderMaterial)->MeshInstance3D:
	var node:=MeshInstance3D.new()
	node.name=label
	node.mesh=mesh
	node.material_override=material
	node.extra_cull_margin=.25
	node.set_meta("leaves",mesh.get_meta("leaves",0))
	if mesh.has_meta("shade"): Sapling.shade(node)
	parent.add_child(node)
	return node

var plantings:={}
func cultivate(rec:Dictionary,row:Dictionary,loading:bool):
	var node:Node3D=rec.node
	if row.parents.is_empty(): return
	# Six plantings of each crop are grown once. A big farm shares them out.
	var form:int=posmod(str(row.id).hash(),6)
	var sort:=str([row.parents,row.trellis,form])
	var material:=Crops.growth(game.t-(14. if loading else .0),1.42)
	var mesh:MeshInstance3D
	if not plantings.has(sort):
		var shoot:=Crops.new(5183+form*31)
		shoot.bed(row)
		mesh=shoot.bake(node,"Leaves",material)
		mesh.mesh.set_meta("leaves",mesh.get_meta("leaves"))
		plantings[sort]={"mesh":mesh.mesh,"fruit":shoot.fruit_count}
	else: mesh=again(node,"Leaves",plantings[sort].mesh,material)
	mesh.visibility_range_end=32.
	mesh.set_layer_mask_value(4,true)
	rec.mesh=mesh
	rec.crop_count=plantings[sort].fruit
	rec.material=material
	rec.clock=1.68+float(row.progress)*8.76
	rec.wilt=.718 if row.wilt else .0
	material.set_shader_parameter("growth_stop",rec.clock)
	material.set_shader_parameter("parched",rec.wilt)
	material.set_shader_parameter("breeze",.647)
	rec.pulse=game.t if not loading else -100.

# Growing a fruit tree takes a tenth of a second, so an old orchard would hold
# the game up for a long while. Eight are grown once, and each one planted is
# one of those, turned its own way.
var nursery:={}
func orchard(rec:Dictionary,row:Dictionary):
	var luck:int=posmod(str(row.id).hash(),4096)
	var form:=luck%8
	var material:=Sapling.growth(-200.)
	var tree:MeshInstance3D
	if not nursery.has(form):
		var grown:=Sapling.new(947+form*13)
		grown.grow(UP*.116,"oak",1.089,1.08,.0,"fruit")
		tree=grown.bake(rec.node,"Fruit tree",material)
		nursery[form]={"mesh":tree.mesh,"finish":grown.finish,"tips":grown.tips}
	else:
		tree=again(rec.node,"Fruit tree",nursery[form].mesh,material)
	var plant:Dictionary=nursery[form]
	rec.node.rotation.y=floorf(luck/8.)*.37
	tree.visibility_range_end=46.
	tree.set_layer_mask_value(4,true)
	rec.material=material
	rec.span=plant.finish
	material.set_shader_parameter("tree_duration",plant.finish)
	rec.tips=plant.tips
	rec.show=""

func season(rec:Dictionary,row:Dictionary):
	var look:=[row.fruit,row.phase,row.show,row.bushy]
	if rec.show==str(look): return
	rec.show=str(look)
	rec.material.set_shader_parameter("deciduous",.784 if row.phase=="bare" else .061 if row.bushy else .0)
	if rec.has("harvest"):
		rec.harvest.queue_free()
		rec.erase("harvest")
	if row.phase in ["bare","young"]: return
	var canopy:=Crops.new(713+str(row.id).hash()%127)
	var style:Array=FRUIT[row.fruit]
	var tips:PackedVector3Array=rec.tips
	for j in tips.size():
		var p:=tips[j]
		var d:=Crops.radial(2.4*j)
		if row.bushy and j%2==0:
			var sucker:=p+d*.176+UP*.162
			canopy.stem([p,sucker],.009,.003,Color("6c4f34"),.0,.8,5,.33,.38)
			for i in 5:
				canopy.blade(p.lerp(sucker,.25+.176*i),d.rotated(UP,2.4*i)*.176+UP*.084,.057,Color("6b9826"),.25,.24,1,.184,.46)
		if row.phase=="blossom":
			for i in 4:
				var toward:=Crops.radial(1.57*i+j)*.073
				var at:=p+toward+UP*.047
				canopy.stem([p,at],.004,.002,Color("729335"),.0,.36,5,.35,.34)
				canopy.corolla(at,UP*.042+toward,.049,Color("ffcdcd") if i%2 else Color("fff6ee"),.45,.34,5)
		elif j%2==0 or not row.bushy and j%3==0:
			var at:=p-UP*.066+d*.042
			canopy.stem([p,at],.005,.003,Color("7a692e"),.0,.6,5,.31,.34)
			canopy.blade(at+UP*.021,d*.097+UP*.031,.031,Color("86af2f"),.16,.53,1,.16,.373,5,Vector3.ZERO,.34)
			canopy.fruit(at,-UP*style[2],style[1],Color(style[0]),.18,1.,.342,style[3])
	var finish:=Crops.growth(-100.)
	if row.phase!="blossom": finish.set_shader_parameter("growth_stop",.45+.86*row.show)
	if canopy.positions.size():
		rec.harvest=canopy.bake(rec.node,"Boughs",finish)
		rec.harvest.visibility_range_end=40.

func occupant(rec:Dictionary,name_tag:String,count:int,size:float):
	for j in count:
		var a:=game.towns.model(name_tag,Vector3.ZERO,size,.0,21.) as Node3D
		a.reparent(rec.node,false)
		var anim:=a.find_child("AnimationPlayer",true,false) as AnimationPlayer
		if anim:
			anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			var clip:="follow" if name_tag in ["bumblebee","butterfly","hedgehog"] else "idle"
			if anim.has_animation(clip):
				anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
				anim.play(clip)
				anim.advance(.125*j)
		rec.animals.append([a,anim])

func bat(rec:Dictionary):
	rec.bat=pipistrelle.make(k,rec.node,true)
	rec.animals.append([rec.bat.body,null])

func hunting(t:float)->Vector3:
	# A fast sweep over the flowers, then a slower climb as the
	# animal wheels back towards the eaves.
	var a:=t*1.724+.183*sin(3.728*t)
	var v:=sin(a+.38)
	return Vector3(1.17*cos(a)+.13*sin(4.*a),1.326+.466*v+.146*sin(3.36*a),.346+1.136*sin(a))

func habitat(rec:Dictionary,row:Dictionary):
	var object:Node3D=game.gridview.constructed.get(row.id)
	if not object: return
	rec.part=object
	match row.type:
		"orchard":
			object.get_node("OrchardPreview").hide()
			orchard(rec,row)
		"beehive": occupant(rec,"bumblebee",3,.93)
		"fishPond": rec.pool=object.get_node("Basin")
		"mushroomLog": rec.caps=object.get_node("Caps")
		"butterflyGarden": occupant(rec,"butterfly",3,1.17)
		"birdBox": occupant(rec,"songbird",1,1.18)
		"hedgehogHouse": occupant(rec,"hedgehog",1,1.58)
		"batBox": bat(rec)
		"wormBin":
			rec.tag=f.rounded_box(rec.node,Z*.342+UP*.385,Vector3(.103,.094,.014),f.light,.012)

func retire(id:String):
	var rec:Dictionary=life[id]
	if rec.has("mesh") and is_instance_valid(rec.mesh):
		var mesh:MeshInstance3D=rec.mesh
		mesh.reparent(self)
		rec.material.set_shader_parameter("retire",game.t)
		fading.append([mesh,game.t+.709])
	rec.node.queue_free()
	life.erase(id)

func sync(data:Dictionary,loading:bool):
	var keep:={}
	for group in ["beds","habitats","plots"]:
		for row in data[group]:
			var id:String=row.id
			var signature:=[group,row.x,row.z,row.type,game.layer]
			if group=="beds": signature+=[row.parents,row.trellis]
			if group=="habitats": signature.append(game.gridview.constructed.get(id))
			var rec:Dictionary=life.get(id,{})
			if rec.get("stamp",[])!=signature or loading:
				if not rec.is_empty(): retire(id)
				var holder:=k.group(self,row.type,position_of(row))
				rec={"stamp":signature,"node":holder,"animals":[],"next":game.t+.82}
				match group:
					"beds": cultivate(rec,row,loading)
					"habitats": habitat(rec,row)
					"plots": gardens.make(rec,row,loading)
				life[id]=rec
			if group=="beds":
				var hardware:=[row.water,row.trellis,row.flooded,row.fed]
				if rec.get("hardware",[])!=hardware:
					if rec.has("fittings"): rec.fittings.queue_free()
					rec.fittings=k.group(rec.node,"Millwork")
					carpentry(rec.fittings,row)
					rec.hardware=hardware
			rec.row=row
			keep[id]=true
			if row.type=="orchard" and rec.has("tips"): season(rec,row)
			elif rec.has("pool"): rec.pool.visible=row.filled
			elif rec.has("caps"):
				rec.caps.visible=row.fed or row.ready>.0
				rec.caps.scale=Vector3.ONE*(1. if row.ready>.0 else .46 if row.active else .21)
			elif rec.has("tag"): rec.tag.visible=row.fed
			elif rec.has("garden"): gardens.develop(rec,row,loading)
	for id in life.keys():
		if not keep.has(id): retire(id)

func collect(kind:String,body:Dictionary):
	if body.get("by","bot")!="bot": return
	var p:Vector3
	if kind=="biomass.gathered":
		p=game.land.midpoint(int(body.x),int(body.z))
	else:
		var rec:Dictionary=life.get(body.machineId,{})
		if rec.is_empty(): return
		p=rec.node.position
	if p.distance_squared_to(game.hero.position)>18.: return
	var t:float=game.t
	if kind=="planter.ripe":
		game.sounds.emit("seed",-17.,1.157)
		for i in 9:
			game.vfx.spark(p+UP*.31+Crops.radial(i*2.41)*.17,t+i*.076,.731,UP*.27,.111,true)
		return
	if kind=="planter.harvested":
		for item in ["food","biomass","seeds"]:
			if body.get(item,0)>0: game.harvest.scatter(item,p,int(body[item]),t)
	elif kind=="farm.harvested": game.harvest.scatter(body.item,p,int(body.n),t)
	else: game.harvest.scatter("biomass",p,int(body.got),t)
	game.sounds.emit("leaf-03",-11.,.87)
	game.sounds.clocks.append([t+1.112,"seed",-12.,1.068])

func flit(rec:Dictionary,t:float,dt:float):
	var row:Dictionary=rec.row
	for i in rec.animals.size():
		var pair:Array=rec.animals[i]
		var creature:Node3D=pair[0]
		creature.visible=row.get("out",row.get("humming",false))
		if not creature.visible: continue
		if row.type=="batBox":
			var pt:=hunting(t)
			var dir:=pt.direction_to(hunting(t+.022))
			var bank:=-.446-.397*sin(2.15*t)
			var weight:=.43+.559*smoothstep(-.72,.237,dir.y)
			creature.position=pt+UP*(.012*sin(39.7*t-2.1)*weight)
			creature.rotation=Vector3(-asin(dir.y),atan2(dir.x,dir.z),bank)
			Fliers.beat(rec.bat,t,bank,weight)
			continue
		var phase:float=t*(1.91+.112*i)+i*2.411
		var r:=.33+.18*sin(t*1.46+i*4.11)
		var y:=.689+.153*sin(2.8*phase)
		var clip:="follow"
		var speed:=1.
		match row.type:
			"birdBox":
				# Land with toes wrapped round the actual dowel. Turn
				# back towards the hole between bursts of song.
				clip="idle"
				creature.position=Z*.32+UP*1.031
				creature.rotation.y=.45+.223*sin(t)+2.536*smoothstep(.5,.802,cos(t*.737))
			"hedgehogHouse":
				var a:=fposmod(t,8.8)
				var u:=smoothstep(.0,3.18,a)+smoothstep(4.68,7.49,a)
				var h:=.736+.446*sin(2.74*u)
				creature.position=Vector3(.354*sin(PI*u),.01,.317+.173*sin(PI*.5*u))
				creature.rotation.y=h if u<.5 or u>=1.5 else -h
				if a>3.18 and a<4.68 or a>7.49: clip="idle"
				speed=.746
			_:
				var feed:=smoothstep(.343,.861,cos(t*1.126+.967*i))
				var reach:=.191 if row.type=="butterflyGarden" else .463
				creature.position=(Crops.radial(phase)*r+UP*y).lerp(Crops.radial(i*TAU/3.)*reach+UP*(.367 if row.type=="butterflyGarden" else .356),feed)
				creature.rotation.y=lerp_angle(-phase,atan2(-creature.position.x,-creature.position.z),feed)
				creature.rotation.z=.331*sin(phase)*(1.-feed)
				if feed>.87: clip="idle"
		var motion=creature.get_meta("instinct",null)
		if motion: motion.rewind()
		var anim:AnimationPlayer=pair[1]
		if anim:
			if clip!=anim.current_animation and anim.has_animation(clip):
				anim.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
				anim.play(clip,.131)
			anim.advance(dt*speed)
		if motion: motion.sample(creature,t+i*2.618,clip,game.hero.position+UP*.812)

func tick(t:float,dt:float):
	for i in range(fading.size()-1,-1,-1):
		if t>fading[i][1]:
			fading[i][0].queue_free()
			fading.remove_at(i)
	for rec in life.values():
		var row:Dictionary=rec.row
		if rec.has("mesh"):
			rec.clock=lerpf(rec.clock,1.68+row.progress*8.76,1.-exp(-3.4*dt))
			rec.wilt=lerpf(rec.wilt,.77 if row.wilt else .0,1.-exp(-2.4*dt))
			rec.material.set_shader_parameter("growth_stop",rec.clock)
			rec.material.set_shader_parameter("parched",rec.wilt)
		if rec.has("tips"):
			rec.material.set_shader_parameter("growth_stop",lerpf(.896,rec.span,row.growth))
		if rec.node.position.distance_squared_to(game.hero.position)>318.: continue
		if not rec.animals.is_empty(): flit(rec,t,dt)
		if t>rec.next and (row.get("ripe",false) or row.get("ready",0)>0):
			rec.next=t+1.56+.638*sin(t)
			var y:=.243 if row.type!="orchard" else .923
			game.vfx.spark(rec.node.position+Crops.radial(4.73*t)*.29+UP*y,t,.88,UP*.23,.103,true)
