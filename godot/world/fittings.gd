extends "res://world/frontage.gd"
## Old instruments and roadside furniture stay rooted in their solid cells.
## Group the moving parts into the same draw, even while they come to life.
const Metal=preload("res://world/instruments.gd")
const TYPES={"mastRow":"Radio","terraces":"Standpipe"}

func ready_for(district:String)->bool:
	return TYPES.has(district)

func place(key:Vector2i,at:Vector3,district:String,paint:int,yaw:float)->Node3D:
	var row:=register(key,at)
	row.type=TYPES[district]
	var variant:=paint%3
	var design:String=row.type+str(variant)
	if not designs.has(design):designs[design]=Metal.new().build(row.type,variant)
	var mat:ShaderMaterial=game.k.shader("world/street",{"seed":fposmod(at.x*.827+at.z*.518,TAU),"instrument":true})
	var item:MeshInstance3D=game.k.mesh(game.towns,designs[design],at,mat)
	row.model=item
	item.name=row.type
	item.rotation.y=yaw+row.yaw
	item.set_layer_mask_value(4,true)
	item.visibility_range_end=39.
	item.visibility_range_end_margin=2.
	return item

func chime(row:Dictionary):
	if row.type=="Radio":
		game.sounds.clocks.append([game.t+.027,"copper",-18.,.683])
		game.sounds.clocks.append([game.t+1.373,"copper",-16.,1.733])
		game.sounds.clocks.append([game.t+1.614,"copper",-19.,2.108])
