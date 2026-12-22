extends RefCounted
## Model the footprints in the city plan without changing which cells are
## walkable. A restored doorstep lights the windows. When a Keeper settles
## the whole neighbourhood can leave the lamps on through the night.
const Station=preload("res://world/cottage.gd")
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
	var code:=Vector3i(across,along,region)
	row.code=code
	row.paint=game.k.shader("world/street",{"seed":seed_value,"home":true})

# Every different house, near and far, with its window boxes. The crew builds them.
func drawings()->Dictionary:
	var jobs:={}
	for row in homes.values(): jobs[["house",row.code]]=design.bind(row.code)
	return jobs

func design(code:Vector3i)->Dictionary:
	var house:=Station.new().design(code.z,code.x,code.y)
	var far:=Station.new().design(code.z,code.x,code.y,false)
	var set:={"near":house[0],"distant":far[0],"height":house[2]}
	if not house[1].is_empty():set.flowers=window_garden(house[1],code)
	return set

func stand(made:Dictionary):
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
	distant.visibility_range_end=104.
	row.high=parts.height
	if parts.has("flowers"):
		row.vines=Meadow.growth(1e6,1.171)
		row.garden=game.k.mesh(node,parts.flowers,Vector3.ZERO,row.vines)
		row.garden.set_layer_mask_value(4,true)
		row.garden.visibility_range_end=23.
		row.garden.visible=false

func window_garden(beds:Array,code:Vector3i)->ArrayMesh:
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
		if row.has("garden"):
			row.garden.visible=lit
			row.vines.set_shader_parameter("planted",since)
	dirty.clear()
