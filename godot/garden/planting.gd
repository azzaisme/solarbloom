extends Node3D

const Seed = preload("res://plants/sprout.gd")
const Border = preload("res://plants/park_border.gd")
const Bedding = preload("res://plants/bedding.gd")
const Meadow = preload("res://plants/meadow.gd")
const Sapling = preload("res://plants/sapling.gd")
const Vine = preload("res://plants/climber.gd")
const Ground = preload("res://garden/terrain.gd")
const Kit = preload("res://garden/kit.gd")
const UP = Vector3.UP
# Where the six large cherries stand, and how big each one is.
const SITES:=[[3.23,6.24,1.34],[10.86,6.22,1.5],[11.4,10.45,1.2],[.38,9.51,1.3],[13.42,3.4,1.42],[5.86,1.44,1.5]]
var ground:Ground
var kit:Kit
var patches:={}
# Trunks by map cell, so the camera only looks at the ones beside it.
var timber:={}

func stand(a:Vector3,b:Vector3,r:float):
	for x in range(floori(minf(a.x,b.x)-r),floori(maxf(a.x,b.x)+r)+1):
		for z in range(floori(minf(a.z,b.z)-r),floori(maxf(a.z,b.z)+r)+1):
			timber.get_or_add(Vector2i(x,z),[]).append([a,b,r])

var faded:={}
var counts:=[0,0,0,0]
var understorey:=preload("res://plants/fescue.gd").new()
var nectar:={}
var flowers:=[]
var crowns:={}
var drying:={}
var walls:={}
var near_water=[]
var blocked:={}
var loaded:=false
# On the island, world/bloom.gd grows the trees that stand on these squares.
var managed:=false
var growing:={}
var native_ages:={}
var clumps:={}
var replant:=[]

var sprouting:=[]
var crew:=-1
func setup(floor_mesh:Ground,tools:Kit,progress:=Callable()):
	begin(floor_mesh,tools)
	await finish(progress)

func begin(floor_mesh:Ground,tools:Kit):
	ground=floor_mesh
	kit=tools
	for p in ground.plan.piles: blocked[int(p.z)*16+int(p.x)]=true
	for row in JSON.parse_string(FileAccess.get_file_as_string("res://art/park/beds.json")):
		clumps.get_or_add(ground.index(Vector3(row.x,0,row.z)),[]).append(row)
	# Growing 256 squares is most of the wait for the park, so a few processor
	# cores share it. Past four they only get in one another's way. Nothing here
	# touches the scene until they are done.
	for i in 256+SITES.size(): sprouting.append({})
	Border.patterns()
	var hands:=1 if DisplayServer.get_name()=="headless" else clampi(OS.get_processor_count()/2,1,4)
	crew=WorkerThreadPool.add_group_task(func(i:int): sow(i,sprouting[i]),sprouting.size(),hands,true)
	if DisplayServer.get_name()=="headless": WorkerThreadPool.wait_for_group_task_completion(crew)

func finish(progress:=Callable()):
	var headless:=DisplayServer.get_name()=="headless"
	while not headless and not WorkerThreadPool.is_group_task_completed(crew):
		if progress.is_valid(): await progress.call(mini(255,WorkerThreadPool.get_group_processed_element_count(crew)))
		await get_tree().process_frame
	if not headless: WorkerThreadPool.wait_for_group_task_completion(crew)
	for i in 256:
		if i%16==15 and progress.is_valid(): await progress.call(256)
		var job:Dictionary=sprouting[i]
		if job.is_empty(): continue
		var p:=ground.center(i)
		if job.has("dry"): faded[i]=job.dry.bake(self,"Straw%d"%i,Seed.growth(0),false)
		var meadow=job.meadow
		for row in clumps.get(i,[]): ground.stamp(Vector3(row.x,0,row.z),.27*row.size,.27*row.size,.42)
		plant(i,meadow,"Lawn",0.,false)
		if meadow.blossoms.size(): nectar[i]=meadow.blossoms
		if job.has("tree"):
			var tree=job.tree
			stand(p,p+UP*.72*tree.scale_m*tree.stature,.05*tree.scale_m*tree.stature)
			if not managed: plant(i,tree,"Grove",.47,true)
			crowns[i]=tree.tips
		if job.has("prunus"):
			stand(p+Vector3(.57,.178,-.04),p+Vector3(.57,.55,-.04),.03)
			plant(i,job.prunus,"WindowBox",.58,true)
	for n in SITES.size(): landscape(SITES[n],sprouting[256+n])
	sprouting.clear()
	if progress.is_valid(): await progress.call(256)
	await understorey.build(self,kit,ground,progress)
	counts[1]+=understorey.total
	shed_sprouts()
	bandstand_ivy()
	loaded=true

# Grows everything on one square. Runs on a worker thread, so it only reads the map.
func sow(i:int,job:Dictionary):
	if i>=256:
		raise(SITES[i-256],job)
		return
	var tile=ground.cells[i]
	if tile[4]!=null or tile[0]=="water" or tile[7]=="shed" or tile[7]=="bandstand": return
	var p:=ground.center(i)
	var paving:=ground.data.get_pixel(i%16,i/16).g>.5
	if not paving and not tile[3]:
		var dry:=Meadow.new(tile[2]+374)
		dry.desolate(p)
		dry.press()
		job.dry=dry
	var meadow:=Bedding.new(tile[2]*439+i)
	meadow.levels=true
	meadow.edged=true
	var neighbours:=[]
	if paving:
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var n:=ground.index(p+Vector3(d.x,0,d.y))
			if n>=0 and ground.cells[n][0]=="lawn": neighbours.append(d)
	var fruit:=ground.trees.has(i)
	meadow.carpet(p,paving,tile[3],neighbours,fruit)
	for row in clumps.get(i,[]): meadow.plant_out(row,p)
	meadow.press()
	job.meadow=meadow
	if fruit:
		var info=ground.trees[i]
		var tree:=Sapling.new(i*21+int(info.variant))
		tree.levels=true
		tree.stature=1.75 if info.species=="willow" else 2.3
		tree.grow(p,info.species,info.scale,info.rot)
		if not managed: tree.press()
		job.tree=tree
	if tile[7]=="bench":
		var prunus:=Sapling.new(i+53)
		prunus.levels=true
		prunus.grow(p+Vector3(.57,.178,-.04),"cherry",.47,i*2.4)
		prunus.press()
		job.prunus=prunus

func plant(i:int,g:Seed,label:String,lag:float,shadows:=true):
	if not g.positions.size(): return
	var m:=Seed.growth()
	var n:=g.bake(self,label+str(i),m,shadows)
	n.hide()
	if not patches.has(i): patches[i]=[]
	patches[i].append([n,m,lag,g.finish])
	counts[0]+=g.branches
	counts[1]+=g.blades
	counts[2]+=g.petals
	counts[3]+=g.indices.size()/3

# Each wall leader hugs a corner trim on the actual potting shed. It climbs
# clear of the sill before pitching forward over the gutter.
func shed_sprouts():
	for side in [-1.,1.]:
		var plant_x:float=3.5+side*1.337
		var vine:=Vine.new(int(246+side))
		vine.levels=true
		var p:=Vector3(plant_x,.0,4.866)
		var path:=PackedVector3Array()
		for j in 31:
			var t:=j/30.
			path.append(p+Vector3(.033*sin(t*16.),.99*t,.029*sin(t*14.)+.033))
		var end:=path[-1]
		path.append_array(Seed.arc(end,end+UP*.043,end+Vector3(0,.036,.166),Vector3(plant_x,1.146,5.061),12).slice(1))
		end=path[-1]
		path.append_array(Seed.arc(end,end+UP*.122,end+Vector3(-side*.086,.14,-.123),Vector3(plant_x-side*.28,1.363,4.72),12).slice(1))
		var arrival:=vine.stem(path,.014,.004,Color("6a762f"),0.,.43,7)
		for n in range(2,path.size(),2):
			var t:=Seed.length_of(path.slice(0,n+1))/.43
			var dir:=Vector3(-.86 if n%4 else .86,vine.rand(-.66,.05),.47)
			vine.leaflet(path[n],dir,t+.08,vine.rand(.088,.158))
		var rail:=Seed.arc(path[41],path[41]+UP*.126,path[41]+Vector3(-side*.72,0,.076),path[41]+Vector3(-side*1.29,0,0),35)
		var at:=Seed.length_of(path.slice(0,42))/.43
		vine.stem(rail,.011,.003,Color("819328"),at,.42)
		for n in range(1,36):
			var t:=at+Seed.length_of(rail.slice(0,n+1))/.42
			vine.leaflet(rail[n],Vector3(vine.rand(-.8,.8),vine.rand(-.82,.44),.52),t+.04,vine.rand(.07,.14))
			if n%11==3: vine.raceme(rail[n],t+.39,vine.rand(.2,.36),vine.rand(-.05,.04))
		var i:=5*16+(2 if side<0 else 4)
		plant(i,vine,"Eaves",.52)
		walls[i]=arrival

# Ivy climbs two of the bandstand's columns, follows its eaves and hangs
# down in trails. It belongs to the bed beside it, so it waits for that.
func bandstand_ivy():
	var heart:=Vector3(12,0,3)
	var vine:=Vine.new(903)
	vine.levels=true
	for n in 2:
		var turn:float=[2.,3.][n]*PI/3.
		var out:=Vector3(cos(turn),0,sin(turn))
		var foot:=heart+out*.81
		var side:=out.cross(UP)
		var path:=PackedVector3Array()
		for j in 25:
			var u:=j/24.
			path.append(foot+UP*lerpf(.25,1.26,u)+side*.07*sin(u*13.+n)+out*.05*absf(cos(u*13.+n)))
		var at:=vine.stem(path,.011,.004,Color("6a762f"),.1*n,.5,6)
		for j in range(1,25):
			for m in 2: vine.leaflet(path[j],(out+side*(1. if (j+m)%2 else -1.)+UP*vine.rand(-.5,.4)).normalized(),.1*n+.05*j+.04*m,vine.rand(.09,.15))
		var rail:=PackedVector3Array()
		for j in 15:
			var a:=turn+(j-7)*.075
			rail.append(heart+Vector3(cos(a),0,sin(a))*.93+UP*(1.45+.02*sin(j*1.7)))
		vine.stem(rail,.009,.004,Color("819328"),at,.5,6)
		for j in 15:
			var v:Vector3=(rail[j]-heart)*Vector3(1,0,1)
			v=v.normalized()
			for m in 2+j%2: vine.leaflet(rail[j]+v*.02*m,(v+UP*vine.rand(-.9,.15)+side*vine.rand(-.7,.7)).normalized(),at+.03*j+.05*m,vine.rand(.08,.14))
			if j%2: continue
			var drop:=vine.rand(.12,.42)
			var trail:=PackedVector3Array()
			for m in 6: trail.append(rail[j]+v*(.035+.02*sin(m*1.2))-UP*drop*m/5.+side*.02*sin(m*1.9+j))
			vine.stem(trail,.005,.002,Color("819328"),at+.2,.5,5)
			for m in range(1,6): vine.leaflet(trail[m],(v+side*(.8 if m%2 else -.8)-UP*.5).normalized(),at+.25+.08*m,vine.rand(.08,.13))
	plant(4*16+11,vine,"Eaves",.5)

func awaken(i:int,when:float,source:Vector3):
	if blocked.has(i): return
	if not ground.ignite(i,when,source): return
	var d:=source.direction_to(ground.center(i))
	if nectar.has(i):
		for bud in nectar[i]: flowers.append([bud[0],when+bud[1],i])
	if faded.has(i):
		faded[i].material_override.set_shader_parameter("retire",when+.03)
		drying[i]=when+.64
	var end:=when+.8
	for part in patches.get(i,[]):
		if managed and part[0].name.begins_with("Grove"): continue
		part[1].set_shader_parameter("planted",when+part[2])
		part[1].set_shader_parameter("pulse_dir",Vector2(d.x,d.z))
		part[0].show()
		end=maxf(end,when+part[2]+part[3])
	growing[i]=end
	native_ages[i]=when

# The grass and flowers of one square, from what lies there now.
func turf(i:int,t:float):
	var tile=ground.cells[i]
	if tile[4]!=null or tile[0]=="water" or tile[7]=="shed" or tile[7]=="bandstand": return
	var soil:bool=ground.laid.get(i,"")=="soil"
	if not ground.is_bed(i) or soil:
		clear_turf(i)
		if not soil and faded.has(i):
			faded[i].free()
			faded.erase(i)
			drying.erase(i)
		understorey.cover(self,kit,ground,i,false)
		return
	# Growing a square takes a while, so another thread does it.
	var meadow:=Bedding.new(tile[2]*439+i)
	meadow.levels=true
	meadow.edged=true
	var dry:Meadow=null
	if not faded.has(i) and not tile[3]: dry=Meadow.new(tile[2]+374)
	var sown:bool=tile[0]!="lawn" and not understorey.extras.has(i)
	var work:=func():
		var p:=ground.center(i)
		meadow.carpet(p,false,tile[3],[],ground.trees.has(i))
		for row in clumps.get(i,[]): meadow.plant_out(row,p)
		if dry: dry.desolate(p)
		if sown: understorey.sow(ground,i)
	Ground.readers+=1
	brew={"i":i,"t":t,"meadow":meadow,"dry":dry,"sown":sown,"task":Seed.hire(work)}

# One square at a time is being grown on another thread.
var brew:={}

func clear_turf(i:int)->ShaderMaterial:
	var skin:ShaderMaterial=null
	var parts:Array=patches.get(i,[])
	for part in parts.duplicate():
		if part[0].name.begins_with("Lawn"):
			skin=part[1]
			parts.erase(part)
			part[0].free()
	nectar.erase(i)
	flowers=flowers.filter(func(a):return a[2]!=i)
	return skin

func bed_in():
	WorkerThreadPool.wait_for_task_completion(brew.task)
	Ground.readers-=1
	var done:=brew
	brew={}
	var i:int=done.i
	var meadow:Bedding=done.meadow
	var skin:=clear_turf(i)
	if done.sown: understorey.settle(self,kit,i)
	if done.dry:
		faded[i]=done.dry.bake(self,"Straw%d"%i,Seed.growth(0),false)
		if faded[i]: faded[i].visible=not native_ages.has(i)
		else: faded.erase(i)
	plant(i,meadow,"Lawn",0.,false)
	if meadow.blossoms.size(): nectar[i]=meadow.blossoms
	if not native_ages.has(i) or not meadow.positions.size(): return
	var fresh:Array=patches[i].back()
	var when:float=native_ages[i] if skin else done.t
	if skin: fresh[1].set_shader_parameter("pulse_dir",skin.get_shader_parameter("pulse_dir"))
	fresh[1].set_shader_parameter("planted",when)
	fresh[0].show()
	for bud in meadow.blossoms: flowers.append([bud[0],when+bud[1],i])

func _exit_tree():
	if brew.has("task"):
		WorkerThreadPool.wait_for_task_completion(brew.task)
		Ground.readers-=1
		brew={}

func update(t:float):
	# When a square changes, it and its neighbours are planted again in turn.
	for i in ground.reshape():
		for dz in range(-1,2):
			for dx in range(-1,2):
				var x:int=i%16+dx
				var z:int=i/16+dz
				if x>=0 and z>=0 and x<16 and z<16 and not replant.has(z*16+x): replant.append(z*16+x)
	if brew.is_empty():
		if replant.size() and ground.cutting<0: turf(replant.pop_front(),t)
	elif WorkerThreadPool.is_task_completed(brew.task): bed_in()
	for i in drying.keys():
		if drying[i]<t:
			faded[i].hide()
			drying.erase(i)
	for i in growing.keys():
		if growing[i]<t: growing.erase(i)
	ground.sync()

func fade(i:int):
	if i<0 or i>=256: return
	if nectar.has(i): flowers=flowers.filter(func(a):return a[2]!=i)
	native_ages.erase(i)
	var c:=ground.data.get_pixel(i%16,i/16)
	ground.data.set_pixel(i%16,i/16,Color(Ground.NEVER,c.g,.0,.0))
	ground.root_times[i]=Ground.NEVER
	ground.dirty=true
	for part in patches.get(i,[]): part[0].hide()
	if faded.has(i):
		faded[i].material_override.set_shader_parameter("retire",Ground.NEVER)
		faded[i].show()
	drying.erase(i)
	growing.erase(i)

# Three bunch models dress all six cherries. The tile's clock still opens
# them, each a little after the twig that carries it.
var bunches:=[]
# Where loose petals can leave each cherry: [tile, one of its crowns, points].
var petal_points:=[]
func orchard(i:int,tree,lag:float):
	if bunches.is_empty():
		for j in Border.BUNCHES:
			var design=Border.pattern(j)
			var sample:MeshInstance3D=design.bake(self,"Bunch",Seed.growth())
			bunches.append(sample.mesh)
			remove_child(sample)
			sample.free()
	for j in Border.BUNCHES:
		var own:=[]
		for n in tree.sprays.size():
			if tree.sprays[n][3]==j: own.append(tree.sprays[n])
		if own.is_empty(): continue
		var crown:=MultiMesh.new()
		crown.transform_format=MultiMesh.TRANSFORM_3D
		crown.use_custom_data=true
		crown.use_colors=true
		crown.mesh=bunches[j]
		crown.instance_count=own.size()
		var finish:=.0
		var bounds:=AABB(own[0][0].origin,Vector3.ZERO)
		for n in own.size():
			crown.set_instance_transform(n,own[n][0])
			crown.set_instance_custom_data(n,Color(own[n][1],.0,1.,.0))
			crown.set_instance_color(n,own[n][2])
			finish=maxf(finish,own[n][1]+1.4)
			bounds=bounds.expand(own[n][0].origin)
		crown.custom_aabb=bounds.grow(.35)
		var m:=Seed.growth()
		m.set_shader_parameter("cluster",true)
		var node:=MultiMeshInstance3D.new()
		node.name="Blossom%d_%d"%[i,j]
		node.multimesh=crown
		node.material_override=m
		node.hide()
		Seed.shade(node)
		add_child(node)
		var points:=PackedVector3Array()
		for spray in own: points.append(spray[0].origin)
		if j!=Border.SPRIG: petal_points.append([i,node,points])
		if not patches.has(i): patches[i]=[]
		patches[i].append([node,m,lag,finish])
		counts[2]+=own.size()*25

# Flank existing seats and the pergola. Leave the approach and the
# collection points open. A tree follows the restoration of its bed.
func raise(site:Array,job:Dictionary):
	var p:=Vector3(site[0],0,site[1])
	var i:=ground.index(p)
	var bloom:=Border.new(i*731)
	bloom.levels=true
	var wood:=Border.new(i)
	bloom.cherry(p,wood,site[2])
	wood.press()
	job.crown=bloom
	job.wood=wood

func landscape(site:Array,job:Dictionary):
	var p:=Vector3(site[0],0,site[1])
	var i:=ground.index(p)
	for bar in job.crown.frame: stand(bar[0],bar[1],bar[2])
	job.wood.bake(self,"Boughs%d"%i,Seed.growth(0))
	ground.stamp(p,.49,.46,.62)
	orchard(i,job.crown,.38)
