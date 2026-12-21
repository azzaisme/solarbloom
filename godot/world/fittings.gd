extends "res://world/frontage.gd"
## Old instruments and roadside furniture stay rooted in their solid cells.
## Group the moving parts into the same draw, even while they come to life.
const Meter=preload("res://world/water_meter.gd")
const Metal=preload("res://world/instruments.gd")
const Armillary=preload("res://world/star_finder.gd")
const Collector=preload("res://world/heliostat.gd")
const Horology=preload("res://world/timepieces.gd")
const Stool=preload("res://world/stools.gd")
const TYPES={"cistern":"Flume","saltwind":"Tide gauge","observatory":"Orrery","spireHeights":"Heliostat","clockPlaza":"Timepiece","mastRow":"Radio","terraces":"Standpipe","elderGrove":"Coppice","glasshouse":"Graft"}
const LIVING=["Coppice","Graft"]
const Shoot=preload("res://plants/sprout.gd")
var shoots:={}
var districts:={}

func wake(district:String):
	for key in districts.get(district,[]):dirty[key]=true

func ready_for(district:String)->bool:
	return TYPES.has(district)

func place(key:Vector2i,at:Vector3,district:String,paint:int,yaw:float)->Node3D:
	var row:=register(key,at,district)
	row.type=TYPES[district]
	row.district=district
	if not districts.has(district):districts[district]=[]
	districts[district].append(key)
	var variant:=paint%6 if row.type in LIVING or row.type in ["Timepiece","Heliostat","Orrery"] else paint%3
	var design:String=row.type+str(variant)
	if not designs.has(design):
		if row.type in LIVING:
			var wood:=Stool.new()
			designs[design]=wood.log_model(variant,row.type=="Graft")
			shoots[design]=[game.towns.kerbs.plants(wood.plants)]
			if not wood.fungi.positions.is_empty():shoots[design].append(game.towns.kerbs.plants(wood.fungi))
		elif row.type in ["Flume","Tide gauge"]:
			var meter:=Meter.new()
			designs[design]=meter.works(row.type=="Tide gauge",variant)
			shoots[design]=[game.towns.kerbs.plants(meter.plants)]
		elif row.type=="Orrery":
			var star:=Armillary.new()
			designs[design]=star.make(variant)
			shoots[design]=[game.towns.kerbs.plants(star.plants)]
		elif row.type=="Heliostat":
			var sun:=Collector.new()
			designs[design]=sun.flower(variant)
			shoots[design]=[game.towns.kerbs.plants(sun.plants)]
		elif row.type=="Timepiece":designs[design]=Horology.new().casework(variant)
		else:designs[design]=Metal.new().build(row.type,variant)
	var mat:ShaderMaterial=game.k.shader("world/street",{"seed":fposmod(at.x*.827+at.z*.518,TAU),"instrument":true})
	var item:MeshInstance3D=game.k.mesh(game.towns,designs[design],at,mat)
	row.model=item
	item.name=row.type
	item.rotation.y=yaw+row.yaw
	item.set_layer_mask_value(4,true)
	item.visibility_range_end=39.
	item.visibility_range_end_margin=2.
	if row.type=="Heliostat":
		item.extra_cull_margin=.49
		game.towns.pools.mount(row,1.294,"ffbe66",2.483,1.573)
	if row.type=="Orrery":
		item.extra_cull_margin=.241
		game.towns.pools.mount(row,.894,"8299fc",1.903,1.314)
	if row.type=="Tide gauge":game.towns.pools.mount(row,.986,"ffbd71",2.179,1.672)
	if shoots.has(design):
		row.dress=Shoot.growth(1e6,1.154)
		row.parts=[]
		for mesh in shoots[design]:
			var plant:MeshInstance3D=game.k.mesh(item,mesh,Vector3.ZERO,row.dress,false)
			plant.visibility_range_end=24. if row.parts.is_empty() else 13.
			plant.visibility_range_end_margin=1.
			plant.set_layer_mask_value(4,true)
			plant.visible=false
			row.parts.append(plant)
	return item

func set_changed(row:Dictionary,_loading:bool):
	if not row.has("dress"):return
	for part in row.parts:part.visible=row.open
	row.dress.set_shader_parameter("planted",row.since)
	game.bloom.dye(row.dress,{})

func chime(row:Dictionary):
	if row.type in ["Flume","Tide gauge"]:
		game.sounds.clocks.append([game.t+.417,"step-water",-15.,1.21])
		game.sounds.clocks.append([game.t+1.138,"copper",-19.,1.577])
	if row.type=="Heliostat":
		game.sounds.clocks.append([game.t+.439,"copper",-19.,1.241])
		game.sounds.clocks.append([game.t+1.266,"seed",-19.,1.641])
	if row.type=="Orrery":
		game.sounds.clocks.append([game.t+.347,"seed",-18.,1.326])
		game.sounds.clocks.append([game.t+.745,"seed",-19.,1.722])
	if row.type=="Radio":
		game.sounds.clocks.append([game.t+.027,"copper",-18.,.683])
		game.sounds.clocks.append([game.t+1.373,"copper",-16.,1.733])
		game.sounds.clocks.append([game.t+1.614,"copper",-19.,2.108])
