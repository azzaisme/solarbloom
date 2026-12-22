extends Node3D
const Light:=preload("res://garden/light.gd")
## The lamp at the pond already has a fishing perch. The other three are
## castings from the same foundry, each with a different flower lantern.
const Ivy=preload("res://plants/garland.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const POND=Vector2i(4,12)
const NORTH=Vector2i(11,5)
const BRONZE="79512e"
const FOOT="d3bea0"
var game
var k
var f
var enamel:ShaderMaterial
var posts:={}
var remember:=false
var playing:=false
var start:=INF
var support:={}

func setup(island):
	game=island
	k=game.k
	f=game.factory
	enamel=k.shader("world/cast",{"age":.57})

func make(row:Dictionary):
	var cell:=Vector2i(row.x,row.z)
	var old:=cell==POND
	var n:=0 if old else 1 if cell==NORTH else 2 if cell.x<=8 else 3
	var foot:=Vector3(row.x+.5,.0,row.z+.5)
	var base:Node3D=k.group(self,"Lamp %d"%n,foot)
	var rise:float=[.723,1.649,1.31,1.443][n]
	var book={"root":base,"p":foot,"rise":rise,"old":old,"n":n,
		"level":.0,"light":.0}
	if not old:
		lantern(book)
		game.props.obstacle(foot,.221,.221,rise+.497,"Plaza lamp "+str(n),.109)
		book.stop=game.props.obstacles.back()
	posts[cell]=book
	place(book,remember)

func lantern(book:Dictionary):
	var n:int=book.n
	var h:float=book.rise
	var base:Node3D=book.root
	var post:Node3D=k.group(base,"Cast bronze")
	var paint:String=["","155954","245262","833939"][n]
	k.lathe(post,Vector3.ZERO,[.0,-.024,.185,-.024,.186,.028,.156,.062,.128,.074,.0,.074],FOOT,16)
	k.lathe(post,Vector3.ZERO,[.0,.05,.133,.05,.14,.07,.136,.092,.113,.108,.106,.204,.097,.237,.069,.267,.051,.325,.042,.511,.035,h-.17,.052,h-.124,.072,h-.087,.079,h-.031,.0,h],paint,32)
	for row in [[.097,.126,.019],[.204,.111,.016],[.266,.084,.022],[.337,.061,.012],[h-.151,.056,.028],[h-.099,.076,.021]]:
		f.disc(post,row[0],row[1],row[2],f.brass)
	for i in 8:
		var v:=Z.rotated(Y,i*TAU/8.)
		k.rod(post,v*.108+Y*.111,v*.093+Y*.204,.011,f.brass)
	# Twin bronze footholds follow the casting. They sit completely
	# outside the stem, on the same side Bloombot grips in scene 38.
	if n==1:
		for i in 6:
			var d:float=1. if i%2 else -1.
			var joint:=Y*(.361+.188*i)
			var step:=joint+Z*.084+X*.114*d
			k.rod(post,joint,step-X*.089*d,.031,BRONZE)
			k.rod(post,step-X*.093*d,step+X*.068*d,.024,f.brass)
			k.ball(post,step+X*.073*d,Vector3.ONE*.036,BRONZE)
	var y:=Y*h
	var width:float=[.0,.164,.155,.176][n]
	k.lathe(post,y,[.059,-.051,.116,-.026,.144,-.021,.146,.006,.128,.021,.0,.021],f.brass,32)
	var count:=7 if n==1 else 6 if n==2 else 8
	# Each rib bends away from the milk glass at the shoulder. A narrow
	# free curl at the tip makes a silhouette against the sky.
	for i in count:
		var v:=Z.rotated(Y,i*TAU/count)
		var prev:=y+v*.044-Y*.114
		for j in range(1,17):
			var u:=j/16.
			var r:=lerpf(.047,width,u)+.056*sin(PI*u)
			var pt:=y+Y*(-.114+.394*u)+v*r
			k.rod(post,prev,pt,.017 if j<6 else .012,f.brass if j<6 else paint)
			prev=pt
		k.ball(post,y+v*.126+Y*.019,Vector3(.037,.096,.037),f.brass).rotation.z=.16
		if i%2==0:
			var curl:=y+v*width+Y*.271
			for j in range(1,12):
				var a:=j*.396
				var pt:=y+Y*(.271-.043*sin(a))+v*(width+.032*(1.-cos(a)))
				k.rod(post,curl,pt,.01,BRONZE)
				curl=pt
			k.ball(post,curl,Vector3.ONE*.033,f.brass)
	var top:=y+Y*.269
	f.disc(post,.0,width+.032,.023,f.brass,top)
	k.lathe(post,top,[.0,.016,width+.025,.016,width+.023,.038,width*.89,.061,width*.79,.094,.097,.124,.034,.135,.0,.16],paint,40)
	f.disc(post,.13,.052,.034,f.brass,top)
	k.lathe(post,top,[.0,.164,.028,.16,.044,.181,.038,.204,.0,.251],f.brass,28)
	f.forge(post,enamel)
	book.bulb=k.bright(["","fff0c5","ffe3c1","ffefaf"][n],.0)
	var glass:MeshInstance3D=k.lathe(base,y,[.0,.008,.084,.011,.104,.039,width*.87,.144,width*.957,.236,.128,.27,.0,.277],book.bulb,40)
	glass.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var centre:=y+Y*.134
	var halo:ShaderMaterial=k.shader("play/dew",{"tint":Color("ffc566"),"soft":1.,"strength":1.})
	book.halo=k.mesh(base,QuadMesh.new(),centre,halo,false)
	book.halo.scale=Vector3.ONE*1.515
	var source:OmniLight3D=k.put(base,OmniLight3D.new(),centre)
	source.light_color=Color("ffbd72")
	source.omni_range=3.984
	source.add_to_group("lamplight")
	Light.fitting(post)
	source.omni_attenuation=1.173
	source.light_energy=.0
	source.distance_fade_enabled=true
	source.distance_fade_begin=18.
	source.distance_fade_length=7.
	book.source=source

func place(book:Dictionary,showing:bool):
	if not showing:
		if book.has("ivy"):book.ivy.hide()
		return
	if not book.has("ivy"):
		var plant:=Ivy.new(883+int(book.n))
		plant.levels=true
		plant.run(book.rise,1.,book.n,.0,book.old)
		plant.run(book.rise,-1.,book.n,.31,book.old)
		book.steps=plant.tip_track
		book.leaves=plant.joins
		book.mat=Ivy.growth()
		book.ivy=plant.bake(book.root,"Lantern ivy",book.mat)
	book.ivy.show()
	book.mat.set_shader_parameter("planted",start if playing else game.t-43.)

func sync(data:Dictionary,loading:bool):
	remember=data.get("plazaIvy",remember)
	var standing:={}
	for lamp in data.lamps:
		if not lamp.key.begins_with("park-lamp:"):continue
		var cell:=Vector2i(lamp.x,lamp.z)
		standing[cell]=true
		if not posts.has(cell):make(lamp)
		var book:Dictionary=posts[cell]
		book.level=lamp.glow
		if loading:book.light=book.level
		if not playing and (loading or remember!=(book.has("ivy") and book.ivy.visible)):place(book,remember)
	for cell in posts.keys():
		if standing.has(cell):continue
		var gone:Dictionary=posts[cell]
		if gone.has("stop"):game.props.obstacles.erase(gone.stop)
		gone.root.queue_free()
		posts.erase(cell)

func tick(dt:float):
	for book in posts.values():
		if book.old:continue
		book.light=lerpf(book.light,book.level,1.-exp(-dt*3.54))
		var power:float=book.light
		book.source.light_energy=Light.LAMP*power*1.616
		book.halo.visible=power>.011
		if power>.011:book.halo.material_override.set_shader_parameter("strength",power*1.784)
		book.bulb.albedo_color=Color("cbad76").lerp(Color("fff6d6"),power)
		book.bulb.emission_energy_multiplier=Light.GLASS*power*2.531

func closest()->Dictionary:
	var best:={}
	var span:=INF
	for cell in posts:
		var d:=Vector2(cell-NORTH).length()
		if d<span:
			span=d
			best=posts[cell]
	return best

func climb(now:float):
	playing=true
	start=now
	support=closest()
	for book in posts.values():place(book,true)
	game.sounds.emit("seed",-15.,.861)

func leave(earned:bool):
	playing=false
	support={}
	remember=remember or earned
	for book in posts.values():place(book,remember)
