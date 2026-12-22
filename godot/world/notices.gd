extends Node3D
const Light:=preload("res://garden/light.gd")
## A family of letter stands. The unpainted spots below the clips mark
## every year the Maker came back to pin a new sheet to the same board.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const O=Vector3.ZERO
const BASIN="p-cistern-1"
var game
var k
var f
var paper:ShaderMaterial
var lit:ShaderMaterial
var stand:Node3D
var sheet:PlaneMesh
var pigments:={}
const TILE=Vector2i(336,420)
const Paper=preload("res://story/paper.gd")
const ScriptFace=preload("res://ui/fonts/caveat.ttf")
var typecase:SubViewport
var canvas:Control
var ready_ink:=false
var letter:MeshInstance3D
var at:Node3D
var lantern:OmniLight3D
var glow:Node3D
var glint:ShaderMaterial
var since:=-INF
var seen:=false
var read:=false
var staged:=false
var quiet:=false
var angle:=.0

func setup(root):
	game=root
	k=game.k
	f=game.factory
	for id in game.land.data.letters:
		var n:=pigments.size()
		var mat:ShaderMaterial=k.shader("world/leaflet",{"spot":Vector2(n%6,floori(n/6.))})
		pigments[id]=mat
	paper=pigments[BASIN]
	lit=paper.duplicate()
	lit.set_shader_parameter("beacon",true)
	if DisplayServer.get_name()!="headless":print_pages.call_deferred()
	# PlaneMesh faces +Z with its V coordinate running down the page.
	sheet=PlaneMesh.new()
	sheet.size=Vector2(.29,.363)
	sheet.orientation=PlaneMesh.FACE_Z
	sheet.subdivide_depth=17
	sheet.subdivide_width=8
	glint=k.shader("world/glint")
	frame()

# Draw the handwriting once and keep only the ink. All 22 posts share
# a single monochrome texture with mipmaps for the walking camera.
func print_pages():
	typecase=SubViewport.new()
	typecase.size=TILE*Vector2i(6,4)
	typecase.disable_3d=true
	typecase.render_target_update_mode=SubViewport.UPDATE_ONCE
	add_child(typecase)
	canvas=Control.new()
	typecase.add_child(canvas)
	canvas.size=typecase.size
	canvas.draw.connect(draw_ink)
	canvas.queue_redraw()
	RenderingServer.frame_post_draw.connect(save_ink,CONNECT_ONE_SHOT)

func draw_ink():
	canvas.draw_rect(Rect2(Vector2.ZERO,typecase.size),Color.BLACK)
	var index:=0
	for id in pigments:
		var point:=Vector2(TILE*Vector2i(index%6,floori(index/6.)))
		index+=1
		var item:Dictionary=game.land.data.letters[id]
		var line:String=item.text.replace("{interact}","the button")
		var font:=31
		var margin:=float(TILE.x-72)
		var rows:Array
		while font>9:
			rows=Paper.wrap_text(line,ScriptFace,font,margin)
			if rows.size()*font<268:break
			font-=1
		var h:=31
		while ScriptFace.get_string_size(item.title,HORIZONTAL_ALIGNMENT_LEFT,-1,h).x>margin and h>14:h-=1
		canvas.draw_string(ScriptFace,point+Vector2(32.,124.),item.title,HORIZONTAL_ALIGNMENT_CENTER,TILE.x-64.,h,Color.WHITE)
		var y:=136.
		for row in rows:
			y+=font if row!="" else font*.47
			canvas.draw_string(ScriptFace,point+Vector2(36.,y),row,HORIZONTAL_ALIGNMENT_LEFT,margin,font,Color.WHITE)

func save_ink():
	var ink:Image=typecase.get_texture().get_image()
	if ink and not ink.is_empty():
		ink.convert(Image.FORMAT_L8)
		ink.generate_mipmaps()
		var printed:=ImageTexture.create_from_image(ink)
		for mat in pigments.values()+[lit]:mat.set_shader_parameter("ink_map",printed)
		ready_ink=true
	typecase.queue_free()
	canvas=null
	typecase=null

func frame():
	stand=k.group(self,"The Maker's post")
	var stand_in:=stand
	var brass:Material=f.brass
	k.lathe(stand_in,O,[.0,-.042,.128,-.042,.122,.018,.105,.056,.084,.065,.081,.142,.059,.182,.0,.196],"8a7057",10)
	k.lathe(stand_in,O,[.052,.112,.055,.16,.044,.19,.037,.827,.032,.903,.0,.917],"89502e",10)
	for y in [.107,.145,.372,.874]:
		var r:=.066 if y<.17 else .051
		f.disc(stand_in,y,r,.021,brass)
	for s in [-1.,1.]:
		var base:=Y(.266)
		k.rod(stand_in,base,base+X*.144*s+UP*.157,.017,"355046")
		k.rod(stand_in,base+UP*.041,base+X*.139*s+UP*.16,.008,brass)
		k.ball(stand_in,Vector3(.088*s,.35,.0),Vector3(.053,.108,.03),"426552").rotation.z=-s*.76
		k.ball(stand_in,Vector3(.03*s,.934,.0),Vector3(.049,.101,.024),brass).rotation.z=-s*.822
	k.ball(stand_in,Y(.996),Vector3.ONE*.047,brass)
	var board=k.group(stand_in,"Walnut",Vector3(.0,.635,.086))
	board.rotation.x=-.124
	f.rounded_box(board,O,Vector3(.397,.469,.057),"633323",.021)
	f.rounded_box(board,Z*.024,Vector3(.379,.448,.019),brass,.008)
	f.rounded_box(board,Z*.033,Vector3(.366,.431,.014),"29564b",.007)
	f.rounded_box(board,Vector3(.0,.187,.043),Vector3(.091,.096,.017),brass,.008)
	f.rounded_box(board,Vector3(.0,.178,.057),Vector3(.053,.059,.012),"b67238",.005)
	for s in [-1.,1.]:
		for h in [-1.,1.]:
			k.ball(board,Vector3(s*.167,h*.196,.04),Vector3(.015,.015,.012),brass)
		k.rod(board,Vector3(.0,.168,.066),Vector3(.061*s,.168,.066),.007,brass)
		k.rod(board,Vector3(.061*s,.168,.066),Vector3(.06*s,.237,.042),.006,brass)
	k.ball(board,Vector3(.0,.174,.073),Vector3(.032,.032,.021),"a53c23")
	for i in 5:
		var t:=TAU*i/5.
		k.ball(board,Vector3(.007*cos(t),.174+.007*sin(t),.083),Vector3(.006,.006,.004),brass)
	f.forge(stand_in,k.shader("world/cast",{"age":.324}),37.)
	stand.hide()

func Y(amount:float)->Vector3:return UP*amount

func place(id:String,p:Vector3,yaw:float)->Node3D:
	var root:Node3D=stand.duplicate(0)
	add_child(root)
	root.position=p
	root.rotation.y=yaw
	root.show()
	var leaf:MeshInstance3D=k.mesh(root,sheet,Vector3(.0,.624,.133),pigments[id],false)
	leaf.rotation.x=-.124
	leaf.set_layer_mask_value(4,true)
	leaf.visibility_range_end=37.
	if id==BASIN:
		at=root
		letter=leaf
		lantern=k.put(root,OmniLight3D.new(),Vector3(.0,.764,.343))
		lantern.omni_range=2.243
		lantern.light_color=Color("ffb962")
		lantern.distance_fade_enabled=true
		lantern.distance_fade_begin=16.
		lantern.distance_fade_length=4.
		lantern.hide()
		glow=k.group(root,"Dust in the light")
		var quad:=QuadMesh.new()
		quad.size=Vector2.ONE*.117
		for i in 17:
			var star:MeshInstance3D=k.mesh(glow,quad,O,glint,false)
			star.visibility_range_end=19.
		glow.hide()
	return root

func sync(row:Dictionary):
	read=row.read
	seen=row.page
	draw_attention(seen)

func draw_attention(on:bool):
	if not letter:return
	letter.material_override=lit if on else paper
	lantern.visible=on
	glow.visible=on and not quiet

func notice(t:float):
	if read:return
	staged=true
	since=t
	draw_attention(true)
	game.sounds.emit("event",-14.,1.194)

func leave(earned:bool):
	if earned and not read:seen=true
	staged=false
	since=-INF
	draw_attention(seen)

func tick(t:float,reduce:bool):
	if quiet!=reduce:
		quiet=reduce
		for mat in pigments.values()+[lit]:mat.set_shader_parameter("quiet",quiet)
		draw_attention(staged or seen)
	if not glow or not lantern.visible:return
	var wake:=smoothstep(.0,.69,t-since)
	lantern.light_energy=Light.LAMP*wake*(.863 if quiet else .937+.146*sin(3.*t))
	if quiet or game.cam.position.distance_squared_to(letter.global_position)>441.:return
	glint.set_shader_parameter("time",t)
	for i in glow.get_child_count():
		var mote:=glow.get_child(i) as MeshInstance3D
		var phase:=i*2.398+t*.74
		var rise:=fposmod(i*.271+t*(.277+.018*sin(i)),1.)
		var size:=.123+wake*(.113+.196*sin(PI*rise))
		mote.position=Vector3(size*cos(phase),.448+rise*.836,.164+size*sin(phase))
		mote.scale=Vector3.ONE*(.131+sin(PI*rise)*.845)
		mote.visible=rise<wake
