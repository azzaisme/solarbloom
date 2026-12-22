extends Node3D
## A real view through the windows, without paying for another set of
## world cameras every frame. One panorama for each occupied outside wall.
const Kit=preload("res://garden/kit.gd")
const X=Vector3.RIGHT
const UP=Vector3.UP
const Z=Vector3.BACK
const Light:=preload("res://garden/light.gd")
const MASK=1<<13
var game
var k:Kit
var vistas:={}
var windows:Array[ShaderMaterial]=[]
var shade:ShaderMaterial
var noon:=-10.
var last:=-100.
var room:float
var cloth:StandardMaterial3D
var plaster:StandardMaterial3D
var samples:={}

func boards(path:String)->Texture2D:
	if samples.has(path): return samples[path]
	var source:Texture2D=load(path)
	if DisplayServer.get_name()=="headless": return source
	var tile:=source.get_image()
	if not tile or tile.has_mipmaps(): return source
	if tile.is_compressed() and tile.decompress()!=OK: return source
	tile.generate_mipmaps(path.ends_with("normal.png"))
	samples[path]=ImageTexture.create_from_image(tile)
	return samples[path]

func fabric(id:String,color:String,bump:=.0)->StandardMaterial3D:
	var m:=StandardMaterial3D.new()
	m.albedo_texture=load("res://art/island/room-"+id+".png")
	m.albedo_color=Color(color)
	m.roughness=.88
	if bump>.0:
		m.normal_enabled=true
		m.normal_texture=load("res://art/island/room-"+id+"-normal.png")
		m.normal_scale=bump
	return m

func setup(root,data:Dictionary):
	game=root
	k=game.k
	room=data.room
	cloth=fabric("weave","ffe4be")
	plaster=fabric("plaster","fff1d4",.293)
	var background:=PlaneMesh.new()
	background.size=Vector2(201,201)
	shade=k.shader("world/room_shadow",{"size":room})
	var backdrop:=k.mesh(self,background,Vector3(room*.5,-.384,room*.5),shade,false)
	backdrop.layers=MASK
	var floor_data:Dictionary=data.floor
	var sets:={}
	var board:=PlaneMesh.new()
	board.size=Vector2.ONE
	var width:int=int(room)
	for pos in floor_data.looks.size():
		var idx= floor_data.looks[pos]
		var x:int=pos%width
		var z:int=floori(float(pos)/width)
		var key:=Vector3i(int(idx),x%int(floor_data.scale),z%int(floor_data.scale))
		if not sets.has(key):
			var mat:=StandardMaterial3D.new()
			var resource:String="res://art/island/floor-"+floor_data.id+"-"
			mat.albedo_texture=boards(resource+str(int(idx))+".png")
			mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
			mat.roughness=.697
			mat.normal_enabled=true
			mat.normal_scale=floor_data.bump
			mat.normal_texture=boards(resource+"normal.png")
			mat.uv1_scale=Vector3.ONE/floor_data.scale
			mat.uv1_offset=Vector3(key.y,key.z,0)/floor_data.scale
			sets[key]=mat
		k.mesh(self,board,Vector3(x+.5,.001,z+.5),sets[key],false)
	k.instance_fittings(self,false,true)

func picture(node:Node3D,win:Dictionary):
	if DisplayServer.get_name()=="headless": return
	var side:=Vector3.BACK if win.axis=="z" else (X if win.at==.0 else -X)
	if not vistas.has(side):
		var viewport:=SubViewport.new()
		viewport.size=Vector2i(416,208) if game.compact else Vector2i(832,416)
		viewport.disable_3d=false
		viewport.render_target_update_mode=SubViewport.UPDATE_DISABLED
		viewport.use_occlusion_culling=false
		add_child(viewport)
		var camera:=Camera3D.new()
		camera.cull_mask=1|Light.FITTING
		camera.fov=61.
		camera.near=.112
		camera.far=56.
		viewport.add_child(camera)
		var eye:=Vector3(3.527,1.643,3.49)-side*1.576
		camera.look_at_from_position(eye,eye-side-UP*.169)
		camera.environment=game.sun.env.duplicate()
		camera.environment.background_mode=Environment.BG_SKY
		camera.environment.fog_enabled=true
		camera.environment.fog_depth_begin=6.
		camera.environment.fog_depth_end=38.
		camera.environment.glow_enabled=false
		vistas[side]={"view":viewport,"env":camera.environment}
	var photo:=QuadMesh.new()
	photo.size=Vector2(1.033,1.029)
	var x:float=win.along/room
	if side==X: x=1.-x
	var glass:=k.shader("world/window",{"view_out":vistas[side].view.get_texture(),"offset":.215+.57*x})
	windows.append(glass)
	k.mesh(node,photo,Z*.094,glass,false).layers=MASK

func tick(t:float,day:float):
	if absf(noon-day)<.047 and t-last<28. and t>=last: return
	noon=day
	last=t
	shade.set_shader_parameter("daylight",day)
	for pane in windows: pane.set_shader_parameter("daylight",day)
	for photo in vistas.values():
		var env:Environment=photo.env
		env.ambient_light_color=Color("cfdeeb")
		env.ambient_light_energy=1.59*lerpf(.161,.456,day)
		env.background_energy_multiplier=1.54*pow(lerpf(.34,.943,day),2.)
		env.fog_light_color=game.sun.env.fog_light_color
		photo.view.render_target_update_mode=SubViewport.UPDATE_ONCE
