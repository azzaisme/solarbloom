extends Node3D

const Seed = preload("res://plants/sprout.gd")
const Meadow = preload("res://plants/meadow.gd")
const Sapling = preload("res://plants/sapling.gd")
const Vine = preload("res://plants/climber.gd")
const Ground = preload("res://garden/terrain.gd")
const Kit = preload("res://garden/kit.gd")
const UP = Vector3.UP
var ground:Ground
var kit:Kit
var patches:={}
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
var managed:=false
var growing:={}
var native_ages:={}

func setup(floor_mesh:Ground,tools:Kit,progress:=Callable()):
	ground=floor_mesh
	kit=tools
	for p in ground.plan.piles: blocked[int(p.z)*16+int(p.x)]=true
	for i in 256:
		if progress.is_valid() and i>0 and i%32==0:
			await progress.call(i)
		var tile=ground.cells[i]
		if tile[4]!=null or tile[0]=="water" or tile[7]=="shed" or tile[7]=="bandstand": continue
		var p:=ground.center(i)
		var paving:=ground.data.get_pixel(i%16,i/16).g>.5
		if not paving and not tile[3]:
			var dry:=Meadow.new(tile[2]+374)
			dry.desolate(p)
			faded[i]=dry.bake(self,"Straw%d"%i,Seed.growth(0),false)
		var meadow:=Meadow.new(tile[2]*439+i)
		meadow.levels=true
		var neighbours:=[]
		if paving:
			for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
				var n:=ground.index(p+Vector3(d.x,0,d.y))
				if n>=0 and ground.cells[n][0]=="lawn": neighbours.append(d)
		var fruit:=ground.trees.has(i)
		meadow.carpet(p,paving,tile[3],neighbours,fruit)
		plant(i,meadow,"Lawn",0.,false)
		if meadow.blossoms.size(): nectar[i]=meadow.blossoms
		if fruit:
			var info=ground.trees[i]
			var tree:=Sapling.new(i*21+int(info.variant))
			tree.levels=true
			tree.grow(p,info.species,info.scale,info.rot)
			plant(i,tree,"Grove",.47,true)
			crowns[i]=tree.tips
		if tile[7]=="bench":
			var prunus:=Sapling.new(i+53)
			prunus.levels=true
			prunus.grow(p+Vector3(.57,.178,-.04),"cherry",.47,i*2.4)
			plant(i,prunus,"WindowBox",.58,true)
	understorey.build(self,kit,ground)
	counts[1]+=understorey.total
	shed_sprouts()
	loaded=true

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

func update(t:float):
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
