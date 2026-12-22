extends RefCounted
## Static designs are shared. A pile owns its own amount and change time.
const Stock=preload("res://world/stock.gd")
const Site=preload("res://world/dig_sites.gd")
var catalog:={}

func place(kit,parent,row:Dictionary,p:Vector3,size:float,heading:float,pigment=null)->Node3D:
	var style:String=row.model
	var variant:=posmod(int(row.x)*131+int(row.z)*91,3)
	var design:=style+str(variant)
	if not catalog.has(design):
		var form:=Site.new() if row.has("dig") else Stock.new()
		catalog[design]=form.build_pile(style,variant)
	var body:Node3D=kit.group(parent,row.id,p)
	body.rotation.y=heading
	body.scale=Vector3.ONE*size
	if style=="rubble-pile":
		# Keep the familiar spool from the opening park as the last heavy part.
		var coil:Node3D=kit.model(body,"park/scrap",Vector3.ZERO)
		for m in coil.find_children("*","MeshInstance3D",true,false):
			if pigment:m.material_override=pigment
			m.set_layer_mask_value(4,true)
			m.visibility_range_end=37.
	var paint:ShaderMaterial=kit.shader("world/recover",{"hue":fposmod(p.x*.273-p.z*.143,TAU)})
	var mesh:MeshInstance3D=kit.mesh(body,catalog[design],Vector3.ZERO,paint)
	mesh.set_layer_mask_value(4,true)
	mesh.visibility_range_end=37.
	mesh.visibility_range_end_margin=1.
	body.set_meta("stock",paint)
	body.set_meta("style",style)
	return body

func amount(body:Node3D,n:int,total:int,t:float,animate:bool):
	var paint:ShaderMaterial=body.get_meta("stock")
	var fraction:=clampf(float(n)/maxi(1,total),.0,1.)
	var old:float=body.get_meta("fraction",1.)
	body.set_meta("fraction",fraction)
	if not animate:old=fraction
	paint.set_shader_parameter("before",old)
	paint.set_shader_parameter("after",fraction)
	paint.set_shader_parameter("touched",t if animate else -100.)
