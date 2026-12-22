extends "res://world/frontage.gd"
## Old instruments and roadside furniture stay rooted in their solid cells.
## Group the moving parts into the same draw, even while they come to life.
const Homing=preload("res://world/homing.gd")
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
	return TYPES.has(district) or district.begins_with("bs_")

func pattern(type:String,paint:int)->int:
	return paint%6 if type in LIVING or type in ["Timepiece","Heliostat","Orrery"] else paint%3

# One fitting and the plants that grow on it. The crew may call this.
func cast(type:String,variant:int)->Array:
	if type in LIVING:
		var wood:=Stool.new()
		var whole:Array=[wood.log_model(variant,type=="Graft"),wood.plants.sheet()]
		if not wood.fungi.positions.is_empty(): whole.append(wood.fungi.sheet())
		return whole
	if type=="Homing":
		var vane:=Homing.new()
		return [vane.make(variant),vane.plants.sheet()]
	if type in ["Flume","Tide gauge"]:
		var meter:=Meter.new()
		return [meter.works(type=="Tide gauge",variant),meter.plants.sheet()]
	if type=="Orrery":
		var star:=Armillary.new()
		return [star.make(variant),star.plants.sheet()]
	if type=="Heliostat":
		var sun:=Collector.new()
		return [sun.flower(variant),sun.plants.sheet()]
	if type=="Timepiece": return [Horology.new().casework(variant)]
	return [Metal.new().build(type,variant)]

func keep(design:String,made:Array):
	designs[design]=made[0]
	if made.size()>1: shoots[design]=made.slice(1)

func place(key:Vector2i,at:Vector3,district:String,paint:int,yaw:float)->Node3D:
	var row:=register(key,at,district)
	row.type=TYPES.get(district,"Homing")
	row.district=district
	if not districts.has(district):districts[district]=[]
	districts[district].append(key)
	var variant:=pattern(row.type,paint)
	var design:String=row.type+str(variant)
	if not designs.has(design): keep(design,cast(row.type,variant))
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
	if row.type=="Homing":
		var door:Array=game.land.data.door
		item.rotation.y=atan2(door[0]-key.x,door[1]-key.y)
		item.extra_cull_margin=.242
		item.visibility_range_end=29.
		game.towns.pools.mount(row,.571,"ffca64",1.978,1.261)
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

func sing(key:Vector2i):
	var row:Dictionary=fixtures.get(key,{})
	if row.get("type")!="Homing":return
	row.model.material_override.set_shader_parameter("first_beat",game.t)
	game.sounds.clocks.append([game.t+.056,"seed",-17.,1.3])
	game.sounds.clocks.append([game.t+.234,"seed",-16.,1.734])
	game.sounds.clocks.append([game.t+.598,"copper",-19.,1.432])

func set_changed(row:Dictionary,loading:bool):
	if row.type=="Homing":
		row.model.material_override.set_shader_parameter("first_beat",-15. if loading or not row.open else game.t+.636)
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
