extends Node3D
## Low plants are grown near the player from a small library of meadow meshes.
## The taller crowns have a longer sightline and keep one trunk for all four
## stages. A giant belongs to the whole square of four cells at its roots.
const Meadow=preload("res://plants/meadow.gd")
const Sapling=preload("res://plants/sapling.gd")
const Seed=preload("res://plants/sprout.gd")
const UP=Vector3.UP
const SEASONS={"Spring":Vector3(1.08,1.04,.98),"Summer":Vector3(.93,.96,.85),"Autumn":Vector3(1.9,.81,.62),"Fall":Vector3(1.9,.81,.62),"Winter":Vector3(.739,.879,1.15)}
var game
var land
var lawn_mesh:={}
var heads:=preload("res://plants/seed_heads.gd").new()
var trees:={}
var meadows:={}
var growing:={}
var nursery:={}
var years:={}
var giants:={}
var stats:={}
var births:={}
var latest:=Vector2i(999,999)
var redo:=false
var season:=""
var snow:=.0
var wind:=1.
var clock:=.0
var last_rain:=.0
var fall_clock:=.0
var last_patch:=.0
var shed:=RandomNumberGenerator.new()
var detached:=[]
var fallen:MultiMesh
var snapshot:={}

func setup(root):
	game=root
	game.planting.managed=true
	land=game.land
	add_child(heads)
	heads.setup(game)
	shed.seed=278717
	var holder:=MultiMeshInstance3D.new()
	fallen=MultiMesh.new()
	fallen.transform_format=MultiMesh.TRANSFORM_3D
	fallen.use_colors=true
	fallen.mesh=game.guide.blade()
	fallen.instance_count=82
	fallen.visible_instance_count=0
	holder.multimesh=fallen
	var ink:=StandardMaterial3D.new()
	ink.cull_mode=BaseMaterial3D.CULL_DISABLED
	ink.vertex_color_use_as_albedo=true
	ink.roughness=.84
	holder.material_override=ink
	holder.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(holder)

func reset():
	heads.clear()
	for group in [trees,meadows]:
		for n in group.values():
			n.hide()
			n.queue_free()
	for group in [trees,meadows,growing,years,giants,births,stats,snapshot]: group.clear()
	detached.clear()
	fallen.visible_instance_count=0
	fall_clock=.0
	last_patch=.0
	latest=Vector2i(999,999)
	redo=true

func changed(cell:Dictionary,k:Vector2i,age:float,loading:bool):
	heads.note(k,cell,loading)
	var seed_value:=int(cell.get("tree",0))
	var trunk:=k
	if cell.has("giant"):
		trunk=Vector2i(cell.giant.gx,cell.giant.gz)
		giants[trunk]=cell
	var when:float=game.t
	var old:Dictionary=years.get(trunk,{})
	if seed_value!=old.get("stage",0):
		var age0:float=0. if old.is_empty() else phase(old,when)
		var target:float=Sapling.STAGES[seed_value]
		var span:=maxf(.87,(target-age0)*5.97)*(1.39 if cell.has("giant") else 1.)
		var then:=age if loading or seed_value>0 else when
		years[trunk]={"start":then,"from":age0,"to":target,"stage":seed_value,"span":span}
		if seed_value>0 and not loading and (trunk-latest).length()<15.:
			growing[trunk]=then+span
		if not seed_value: growing.erase(trunk)
	if not births.has(k) and cell.ground in ["restored","growing"]: births[k]=age
	if not cell.ground in ["restored","growing"]: births.erase(k)
	if (k-latest).length_squared()<1500: redo=true
	if meadows.has(k):
		var desc:=type_at(k,cell)
		if meadows[k].get_meta("form")!=desc or not births.has(k): remove(meadows,k)
		else: dye(meadows[k].material_override,cell)
	if trees.has(trunk):
		if seed_value<=0: remove(trees,trunk)
		else: age_tree(trees[trunk],trunk,cell)
	if park(k):
		for part in game.planting.patches.get(k.x+16*k.y,[]):
			dye(part[1],cell)

func phase(ages:Dictionary,t:float)->float:
	return lerpf(ages.from,ages.to,clampf((t-ages.start)/ages.span,.0,1.))

func age_tree(body:MeshInstance3D,key:Vector2i,cell:Dictionary):
	var ages:Dictionary=years[key]
	var paint:ShaderMaterial=body.material_override
	var finish:float=body.get_meta("end")
	var rate:=maxf(.64,finish*absf(ages.to-ages.from)/ages.span)
	var then:float=ages.start-ages.from*finish/rate
	paint.set_shader_parameter("rate",rate)
	paint.set_shader_parameter("tree_duration",finish)
	paint.set_shader_parameter("planted",then)
	paint.set_shader_parameter("growth_stop",finish*ages.to)
	paint.set_shader_parameter("grew_at",ages.start+ages.span)
	dye(paint,cell,body.get_meta("drops"))

func dye(paint:ShaderMaterial,cell:Dictionary,drops:=false):
	paint.set_shader_parameter("season_tint",SEASONS.get(season,Vector3.ONE))
	paint.set_shader_parameter("deciduous",.836 if drops and season=="Winter" else .0)
	paint.set_shader_parameter("parched",.925 if cell.get("wilt",false) else .46 if cell.get("thirsty",false) else .0)
	paint.set_shader_parameter("breeze",wind)

func park(k:Vector2i)->bool: return k.x>=0 and k.y>=0 and k.x<16 and k.y<16

func type_at(k:Vector2i,cell:Dictionary)->String:
	var path:String=cell.get("path","")
	if path=="" and game.towns.kerbs.rows.get(k,{}).get("kind","") in ["Grove bridge","Grove path","Grove steps"]:return ""
	if path in ["road","path","soil"] or cell.feature=="water": return ""
	if cell.feature in ["road","paving"] and path!="grass": return "verge"
	if cell.blocked: return "low"
	if cell.get("plant","")=="rare": return "rare"
	if cell.get("plant","")=="grove": return "shrub"
	if cell.feature=="sand" or (k.y>=16 and k.y<49 and k.x>=-16 and k.x<16): return "dune"
	return "meadow"

func wild(form:String,variant:int)->Mesh:
	var tag:=form+str(variant)
	if lawn_mesh.has(tag): return lawn_mesh[tag]
	var g:=Meadow.new(tag.hash()+14736)
	g.levels=true
	var tinge:=Color(g.pick(g.POPPIES))
	if form=="verge":
		for j in 3:
			var v:=g.radial(PI*.5*(j+variant))
			for h in 4:
				var p:Vector3=v*.48+v.cross(UP)*g.rand(-.41,.41)
				g.grass(p,.12+g.rand(.0,.37),g.rand(.046,.095),5)
				if h==0 and j==1: g.rose(p,.36,.122,Color("ffe591"))
	else:
		var shore:=form=="dune"
		for j in 23:
			var p:=Vector3(g.rand(-.482,.482),-.007,g.rand(-.482,.482))
			g.seed_offset=Vector2(p.x,p.z)
			g.grass(p,g.rand(.0,.24),g.rand(.041,.158 if shore else .117),g.rng.randi_range(3,6))
		if form!="low":
			for j in (4 if form=="rare" else 2):
				var p:=g.radial(2.4*j+variant)*g.rand(.137,.38)
				g.seed_offset=Vector2(p.x,p.z)
				if form=="shrub" or (form=="meadow" and j==0 and variant==1):
					g.thicket(p,.25,g.rand(.14,.253))
					continue
				if shore:
					g.grass(p,.239,g.rand(.18,.321),13)
				for h in (2 if shore else 4):
					var q:Vector3=p+g.radial(h*2.4)*g.rand(.039,.14)
					if (form=="rare" or variant==3) and j==0: g.spire(q,.39+g.rand(.0,.24),g.rand(.263,.526))
					else: g.rose(q,g.rand(.23,.57),g.rand(.132,.29),tinge if h%3 else Color("fff9d9"))
	var node:=g.bake(self,"Blades",null,false)
	lawn_mesh[tag]=node.mesh
	node.free()
	return lawn_mesh[tag]

func fill(k:Vector2i,c:Dictionary):
	if meadows.has(k) or park(k): return
	var form:=type_at(k,c)
	if form=="": return
	var i:=absi(hash(k))
	var m:=Seed.growth(births[k],1.19)
	dye(m,c)
	var pos:Vector3=land.midpoint(k.x,k.y)
	if c.layer==game.spires.ID: pos.y=game.spires.top
	var patch:MeshInstance3D=game.k.mesh(self,wild(form,i%5),pos,m,false)
	patch.set_meta("form",form)
	var cell:Array=land.at(k.x,k.y)
	var norm:=UP if cell.size()<6 else Vector3(-.001*cell[4],1.,-.001*cell[5]).normalized()
	patch.basis=Basis(Quaternion(UP,norm))*Basis(UP,PI*.5*float((i/7)%4))
	patch.extra_cull_margin=.22
	meadows[k]=patch

func grow(k:Vector2i,c:Dictionary):
	if trees.has(k) or years[k].stage==0: return
	var giant:=c.has("giant")
	var species:Dictionary=c.get("species",{})
	var variant:int=c.giant.variant if giant else species.get("variant",0)
	var name_of_tree:String=species.get("species","oak")
	var form:String=species.get("form","standard")
	var rep:=name_of_tree+form+str(variant%3)
	var size_value:float=4.23 if giant else clampf(species.get("scale",1.),.71,2.55)
	var rot:float=c.giant.rot if giant else species.get("rot",.0)
	var p:Vector3=land.midpoint(k.x,k.y)
	if c.layer==game.spires.ID: p.y=game.spires.top
	if giant: p+=Vector3(.5,.0,.5)
	elif game.towns.kerbs.potted(k):
		p.y+=.087
	var mesh:Mesh
	var finish:float
	if not nursery.has(rep):
		var tree:=Sapling.new(rep.hash()+491)
		tree.levels=true
		tree.radiant=true
		tree.grow(Vector3.ZERO,name_of_tree,1.,0.,.0,form)
		var body:=tree.bake(self,"Grove",null)
		nursery[rep]=[body.mesh,tree.finish,tree.drop_origins()]
		body.free()
	mesh=nursery[rep][0]
	finish=nursery[rep][1]
	var n:MeshInstance3D=game.k.mesh(self,mesh,p,Seed.growth())
	# TreePlacement measures from +X towards +Z. A positive Godot Y turn
	# goes the other way. The coastal crowns lean away from the sea.
	n.rotation.y=-rot
	n.scale=Vector3.ONE*size_value
	n.extra_cull_margin=.25
	n.set_meta("end",finish)
	n.set_meta("type",rep)
	n.set_meta("drops",name_of_tree!="pine")
	n.set_meta("flowering",name_of_tree=="cherry")
	trees[k]=n
	age_tree(n,k,c)

func remove(data:Dictionary,key:Vector2i):
	data[key].queue_free()
	data.erase(key)

func load_ring():
	var bed:Dictionary=game.live.beds
	var near_limit:=8 if game.compact else 12
	var far_limit:=19 if game.compact else 27
	for k in meadows.keys():
		if (k-latest).length_squared()>pow(near_limit+1,2): remove(meadows,k)
	for k in trees.keys():
		if (k-latest).length_squared()>pow(far_limit+2,2): remove(trees,k)
	for key in years:
		if (key-latest).length_squared()>far_limit*far_limit: continue
		if giants.has(key): grow(key,giants[key])
		elif bed.has(key): grow(key,bed[key])
	for z in range(latest.y-near_limit,latest.y+near_limit+1):
		for x in range(latest.x-near_limit,latest.x+near_limit+1):
			var key:=Vector2i(x,z)
			if (key-latest).length_squared()<=near_limit*near_limit and births.has(key): fill(key,bed[key])
	heads.ring(latest)
	redo=false

func blossom(k:Vector2i,t:float,burst:bool):
	if not trees.has(k): return
	var tree:MeshInstance3D=trees[k]
	var stage:int=years[k].stage
	var fraction:=phase(years[k],t)
	while stage>0 and fraction+.00001<Sapling.STAGES[stage]:stage-=1
	var tips:PackedVector3Array=nursery[tree.get_meta("type")][2][stage]
	if tips.is_empty():return
	var n:=7 if burst else 1
	if not burst and (years[k].stage<=2 or not tree.get_meta("drops")): return
	for j in n:
		var dir:=Vector3.RIGHT.rotated(UP,j*2.43)
		var pos:Vector3=tree.transform*tips[shed.randi()%tips.size()]
		if burst:
			game.vfx.spark(pos,t+j*.012,.69,dir*.11+UP*.214,.104,j%2==0)
		if detached.size()>=82 or (burst and j>2): continue
		var color:=Color("78ad43") if season!="Autumn" else Color("ef9224")
		if tree.get_meta("flowering"): color=Color("ffabc1")
		detached.append([t+j*.074,pos,shed.randf_range(.0,TAU),color,shed.randf_range(2.4,4.91)])

func update(t:float,hero:Vector3):
	var cell:=Vector2i(floori(hero.x),floori(hero.z))
	if heads.refill(game.live.simulation_time): redo=true
	heads.move(t,wind)
	if cell!=latest or redo:
		latest=cell
		load_ring()
	for key in growing.keys():
		if t<growing[key]: continue
		blossom(key,t,true)
		growing.erase(key)
	if t>fall_clock and not trees.is_empty():
		fall_clock=t+shed.randf_range(.27,1.38)/wind
		var k:Vector2i=trees.keys()[shed.randi()%trees.size()]
		if (k-latest).length()<16.: blossom(k,t,false)
	var j:=0
	for i in range(detached.size()-1,-1,-1):
		var c:Array=detached[i]
		var f:float=(t-c[0])/c[4]
		if f>1.: detached.remove_at(i);continue
		if f<0.: continue
		var a:float=c[2]+f*10.
		var p:Vector3=c[1]+Vector3(sin(a)*.163+.61*wind*f,.0,.246*cos(1.7*a))
		p.y=lerpf(p.y,land.foot(p.x,p.z)+.01,minf(1.,1.14*f))+.066*sin(a)*(1.-f)
		var w:=maxf(.001,1.-smoothstep(.83,1.,f))
		var b:=Basis.from_euler(Vector3(cos(a),a*.9,sin(a*1.7))*(1.-f))
		fallen.set_instance_transform(j,Transform3D(b.scaled(Vector3.ONE*w),p))
		fallen.set_instance_color(j,c[3])
		j+=1
	fallen.visible_instance_count=j
