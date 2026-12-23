extends RefCounted
## Model the footprints in the city plan without changing which cells are
## walkable. A restored doorstep lights the windows. When a Keeper settles
## the whole neighbourhood can leave the lamps on through the night.
const Station=preload("res://world/cottage.gd")
const Tower=preload("res://world/blocks.gd")
const Estate=preload("res://world/estate.gd")
const Hanging=preload("res://plants/hanging.gd")
const Seed=preload("res://plants/sprout.gd")
const Meadow=preload("res://plants/meadow.gd")
const HOME={"oldMarket":0,"mastRow":1,"elderGrove":2,"saltwind":3,"terraces":4,"clockPlaza":5,"glasshouse":6,"cistern":7,"observatory":8,"spireHeights":9}
var game
var occupied:={}
var doors:={}
var homes:={}
var library:={}
var dirty:={}
var rows:={}
var settled:={}

func setup(root):
	game=root

func available(key:Vector2i,h:float)->bool:
	return game.land.records.get(key)=="building" and not occupied.has(key) and absf(game.land.base(key.x,key.y)-h)<.01

func block(key:Vector2i):
	if occupied.has(key):return
	var p:Vector3=game.land.midpoint(key.x,key.y)
	var width:=1
	var depth:=1
	while width<4 and available(key+Vector2i(width,0),p.y):width+=1
	while depth<4:
		var clear:=true
		for j in width:
			if not available(key+Vector2i(j,depth),p.y):clear=false
		if not clear:break
		depth+=1
	var pos:=p+Vector3((width-1)*.5,.0,(depth-1)*.5)
	var area:String=game.land.region(pos.x,pos.z)
	# One neighbourhood, one manner of building.
	var planned:Array=plan().get(key,[])
	var region:int=HOME.get(area,posmod(17*key.x+key.y*71,10))
	var node:Node3D=game.k.group(game.towns,"House",pos)
	var seed_value:=fposmod(key.x*19.39+key.y*33.713,TAU)
	node.rotation.y=(PI*.5 if width>depth else .0)+(PI if seed_value>3.712 else .0)
	var row:={"area":area,"node":node,"kind":region,"open":false,"entrances":[],"key":key}
	homes[key]=row
	if not rows.has(area):rows[area]=[]
	rows[area].append(key)
	for u in width:
		for v in depth:
			var spot:=key+Vector2i(u,v)
			occupied[spot]=key
			for dir in [Vector2i.UP,Vector2i.LEFT,Vector2i.DOWN,Vector2i.RIGHT]:
				var tile:Vector2i=spot+dir
				if game.land.records.get(tile)=="building":continue
				if absf(game.land.base(tile.x,tile.y)-p.y)>.276:continue
				row.entrances.append(tile)
				if not doors.has(tile):doors[tile]=[]
				doors[tile].append(key)
	var across:=mini(width,depth)
	var along:=maxi(width,depth)
	var floors:=storeys(area,key,across,along)
	var code:=Vector4i(across,along,manner(planned,key,region,across,floors) if floors>0 else region,floors)
	row.code=code
	row.paint=game.k.shader("world/street",{"seed":seed_value,"home":true})

# How each neighbourhood builds: its usual manner, a second one for one house
# in four, and the landmark on its tallest roof. See world/blocks.gd.
const MANNERS=[
	[0,1,4],[1,2,1],[2,4,3],[1,4,1],[3,0,5],[2,1,2],[5,3,4],[4,2,3],[2,3,2],[4,1,5],
	[2,4,2],[3,6,5],[1,4,3],[6,5,6],[5,6,1],[6,0,2],[5,1,6],[3,4,5],[4,2,3]]
var tallest:={}
func manner(planned:Array,key:Vector2i,region:int,across:int,floors:int)->int:
	var luck:=posmod(key.x*37+key.y*53,97)
	if planned.is_empty(): return region%7+10*(luck%3)
	var set:Array=MANNERS[planned[1]%MANNERS.size()]
	if tallest.is_empty():
		for at in plan():
			var row:Array=plan()[at]
			if not tallest.has(row[1]) or row[0]>plan()[tallest[row[1]]][0]: tallest[row[1]]=at
	if tallest[planned[1]]==key and across>1: return set[0]+100*set[2]
	return (set[1] if luck%4==0 else set[0])+10*(luck%3)

var planning:={}
func plan()->Dictionary:
	if planning.is_empty():
		for row in game.land.data.get("storeys",[]): planning[Vector2i(int(row[0]),int(row[1]))]=[int(row[2]),int(row[3])]
	return planning

# How many plain floors stand on top of the street floor. The grove and the
# beach keep their cottages. Elsewhere it is a city, taller towards the north.
func storeys(area:String,key:Vector2i,across:int,along:int)->int:
	if plan().has(key) and across>1: return plan()[key][0]
	if across<2 or area in ["elderGrove","saltwind","glasshouse","cistern"]: return 0
	var luck:=posmod(key.x*37+key.y*53,100)
	if area in ["oldMarket","mastRow","terraces"]: return [0,2,3][luck%3]
	if area=="clockPlaza": return [2,4][luck%2]
	# A few clear heights, so a skyline has peaks and each tower is worth modelling.
	var tall:int=[3,5,8][luck%3] if across>=3 else [2,4][luck%2]
	return tall+(2 if key.y<-30 or area in ["spireHeights","observatory"] else 0)

# Every different house, near and far, with its window boxes. The crew builds them.
func drawings()->Dictionary:
	var jobs:={}
	for row in homes.values(): jobs[["house",row.code]]=design.bind(row.code)
	for kind in HANGING:
		for i in 2: jobs[["hanging",kind,i]]=sprig.bind(kind,i)
	return jobs

const HANGING=["curtain","blossom","climber","shrub"]
var sprigs:={}
var paints:={}
func sprig(kind:String,i:int)->Array:
	var g:=Hanging.new(hash(kind)+i*77)
	g.levels=true
	g.hang(kind)
	return [g.sheet(),g.finish]

# The small houses: vines up the corners and a green fringe under the eaves.
func dress(code:Vector4i,high:float)->Array:
	var out:=[]
	var rng:=RandomNumberGenerator.new()
	rng.seed=hash(code)
	var w:=code.x-.22
	var d:=code.y-.22
	var size:=.5 if code.x==1 else .72
	for i in 4:
		var wall:=Basis(Vector3.UP,PI*.5*i)
		var wide:float=w if i%2==0 else d
		var reach:float=(d if i%2==0 else w)*.5
		for side in [-1.,1.]:
			if rng.randf()<.8: out.append([Transform3D(wall*Basis.from_scale(Vector3(size*1.1,high/1.08*rng.randf_range(.7,.98),1.)),wall*Vector3((wide*.5-.13)*side,.03,reach+.05)),"climber"])
		var count:=ceili(wide/(size*.9))
		for j in count:
			if rng.randf()<.86: out.append([Transform3D(wall*Basis.from_scale(Vector3(size,size*rng.randf_range(.55,.85),size)),wall*Vector3(((j+.5)/count-.5)*wide,high-.02,reach+.03)),"blossom" if rng.randf()<.36 else "curtain"])
	return out

func design(code:Vector4i)->Dictionary:
	if code.w>0:
		var block:=Tower.new().raise(code.z,code.x,code.y,code.w)
		var plain:=Tower.new().raise(code.z,code.x,code.y,code.w,false)
		var made:={"near":block[0],"distant":plain[0],"height":block[2],"green":Estate.mounds(block[3],Color("5f8a34")),"gardens":block[4]}
		if not block[1].is_empty(): made.flowers=window_garden(block[1],code)
		return made
	var house:=Station.new().design(code.z,code.x,code.y)
	var far:=Station.new().design(code.z,code.x,code.y,false)
	var set:={"near":house[0],"distant":far[0],"height":house[2],"gardens":dress(code,house[2])}
	var ledges:=[]
	for g in set.gardens:
		if g[1]!="climber": ledges.append([g[0].origin,.17,g[0].basis.z.normalized(),g[1]=="blossom"])
	set.green=Estate.mounds(ledges,Color("5f8a34"))
	if not house[1].is_empty():set.flowers=window_garden(house[1],code)
	return set

func stand(made:Dictionary):
	for kind in HANGING:
		for i in 2:
			sprigs[[kind,i]]=made[["hanging",kind,i]]
			var paint:=Seed.growth(.0,maxf(.8,made[["hanging",kind,i]][1]/3.4))
			paint.set_shader_parameter("copse",true)
			paints[[kind,i]]=paint
			game.estate.guests.append(paint)
	for row in homes.values():
		library[row.code]=made[["house",row.code]]
		furnish(row)

func furnish(row:Dictionary):
	var node:Node3D=row.node
	var parts:Dictionary=library[row.code]
	var close:MeshInstance3D=game.k.mesh(node,parts.near,Vector3.ZERO,row.paint)
	close.set_layer_mask_value(4,true)
	close.visibility_range_end=34.
	var distant:MeshInstance3D=game.k.mesh(node,parts.distant,Vector3.ZERO,row.paint)
	distant.set_layer_mask_value(4,true)
	distant.visibility_range_begin=34.
	distant.visibility_range_end=250. if row.code.w>0 else 104.
	row.high=parts.height
	if parts.has("green"):
		row.roof=game.k.mesh(node,parts.green,Vector3.ZERO,game.estate.distant())
		row.roof.set_layer_mask_value(4,true)
		row.roof.visible=false
		row.roof.visibility_range_begin=36.
	row.hung=[]
	var sets:={}
	var n:=0
	for g in parts.gardens:
		n+=1
		var tag:=[g[1],n%2]
		if not sets.has(tag): sets[tag]=[]
		sets[tag].append(g[0])
	for tag in sets:
		var many:=MultiMesh.new()
		many.transform_format=MultiMesh.TRANSFORM_3D
		many.use_custom_data=true
		many.mesh=sprigs[tag][0]
		many.instance_count=sets[tag].size()
		for i in many.instance_count: many.set_instance_transform(i,sets[tag][i])
		var leaves:=MultiMeshInstance3D.new()
		leaves.multimesh=many
		leaves.material_override=paints[tag]
		leaves.set_layer_mask_value(4,true)
		leaves.visibility_range_end=38.
		leaves.visible=false
		node.add_child(leaves)
		row.hung.append(leaves)
	if parts.has("flowers"):
		row.vines=Meadow.growth(1e6,1.171)
		row.garden=game.k.mesh(node,parts.flowers,Vector3.ZERO,row.vines)
		row.garden.set_layer_mask_value(4,true)
		row.garden.visibility_range_end=23.
		row.garden.visible=false

func window_garden(beds:Array,code:Vector4i)->ArrayMesh:
	var plants:=Meadow.new(code.x*30971+code.y*1925+code.z*341)
	plants.levels=true
	for item in beds:
		var location:Vector3=item[0]
		var front:Vector3=item[1]
		var side:=front.cross(Vector3.UP)
		var delay:=plants.rand(.0,.811)
		var c:=Color(plants.pick(plants.POPPIES))
		for i in range(-1,2):
			var at:Vector3=location+side*(i*.144)
			plants.thicket(at,delay+.18*i,plants.rand(.107,.163))
			plants.rose(at,delay+.362,plants.rand(.161,.244),c if i else Color("fff5ca"))
		plants.fringe(location+side*.103,delay,front,side)
		if plants.rand(.0,1.)<.583:plants.fringe(location-side*.164,delay+.115,front,-side)
	return plants.sheet()

func wake_districts(state:Array):
	for site in state:
		if not rows.has(site.id) and not game.towns.fittings.districts.has(site.id):continue
		var active:bool=game.landmarks.sites[site.id].awake
		if settled.get(site.id,false)==active:continue
		settled[site.id]=active
		game.towns.fittings.wake(site.id)
		for id in rows.get(site.id,[]):dirty[id]=true

func sync(loading:bool):
	if not loading and dirty.is_empty():return
	for key in (homes if loading else dirty):
		var row:Dictionary=homes[key]
		var lit:bool=settled.get(row.area,false)
		if not lit:
			for door in row.entrances:
				if game.live.restored.has(door):
					lit=true
					break
		if row.open==lit and not loading:continue
		row.open=lit
		var since:float=game.t-(20. if loading else .0)
		row.paint.set_shader_parameter("began",since)
		row.paint.set_shader_parameter("previous",.0 if lit else 1.)
		row.paint.set_shader_parameter("mended",1. if lit else .0)
		if row.has("roof"): row.roof.visible=lit
		var born:float=game.t-(60. if loading else .0)
		var epoch:=floorf(born/16.)
		for leaves in row.hung:
			leaves.visible=lit
			for i in leaves.multimesh.instance_count: leaves.multimesh.set_instance_custom_data(i,Color(epoch,born-epoch*16.,1.,.0))
		if row.has("garden"):
			row.garden.visible=lit
			row.vines.set_shader_parameter("planted",since)
	dirty.clear()
