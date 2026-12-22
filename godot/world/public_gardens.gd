extends RefCounted
## Plots are designed on a two-metre square and adapt to the actual lot.
## Woodwork stays when flowers are gathered. Only living stems are cut back.
const Kit=preload("res://garden/kit.gd")
const Workshop=preload("res://world/fabricate.gd")
const Meadow=preload("res://plants/meadow.gd")
const Sapling=preload("res://plants/sapling.gd")
const Crops=preload("res://plants/crops.gd")
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const TEAL="347474"
const LEAF="608e38"
const WOOD="ab663e"
const BARK="753e2c"
const STONE="e7d9af"
const RED="c74c32"
var game
var k:Kit
var f:Workshop

func setup(root):
	game=root
	k=root.k
	f=root.factory

func small(parent:Node3D,id:String,p:Vector3,size:float,yaw:=.0):
	var part:=f.build(parent,id,p)
	part.scale*=size
	part.rotation.y=yaw

func terrace(root:Node3D,wide:float,count:int,deck:=false):
	for i in count:
		var d:=wide/count
		var p:=Z*(d*(i+.5)-wide*.5)
		f.rounded_box(root,p+UP*.034,Vector3(wide,.103,d-.008),WOOD if i%2 else "bd7a4c",.014)
		if deck:
			for s in [-1.,1.]: f.disc(root,.085,.012,.004,f.brass,p+X*s*(wide*.5-.104))

func parasol(root,p:Vector3):
	var pole:=p+UP*1.18
	k.rod(root,p,pole,.026,BARK)
	f.disc(root,.0,.134,.046,TEAL,p)
	k.lathe(root,p,[.0,1.307,.067,1.293,.324,1.136,.506,1.069,.51,1.034,.49,1.031,.303,1.108,.057,1.263,.0,1.263],RED,32)
	for i in 8:
		var ray:=Crops.radial(TAU*i/8.)
		var a:=p+UP*1.292+ray*.068
		var b:=p+UP*1.137+ray*.324
		k.rod(root,a,b,.009,STONE)
		k.rod(root,b,p+UP*1.064+ray*.51,.009,STONE)
	k.ball(root,p+UP*1.311,Vector3(.083,.092,.081),f.brass)

func bike(parent,p:Vector3,paint):
	var body:=k.group(parent,"Bicycle",p)
	for side in [-1.,1.]:
		var hub:=Vector3(.307*side,.215,.0)
		var tyre:=k.lathe(body,hub,[.18,-.018,.193,-.024,.204,-.011,.204,.011,.193,.024,.18,.018,.18,-.018],f.IRON,24)
		tyre.rotation.x=PI/2.
		for i in 8:
			k.rod(body,hub,hub+Vector3(cos(i*.7854),sin(i*.7854),.0)*.191,.004,STONE)
	var frame:=[Vector3(-.307,.215,0),Vector3(-.116,.426,.0),Vector3(-.03,.171,.0),Vector3(.187,.444,.0),Vector3(.307,.215,.0)]
	for pair in [[0,1],[0,2],[1,2],[2,3],[1,3],[3,4]]:
		k.rod(body,frame[pair[0]],frame[pair[1]],.013,paint)
	f.rounded_box(body,frame[1]+UP*.034,Vector3(.142,.053,.061),BARK)
	var bars:Vector3=frame[3]+UP*.132-X*.037
	k.rod(body,frame[3],bars,.012,f.brass)
	k.rod(body,bars-Z*.141,bars+Z*.141,.014,f.IRON)
	k.instance_fittings(body)

func pool(node:Node3D,id:String,m:Meadow):
	f.disc(node,.0,.87,.121,"ad8d66")
	f.disc(node,.101,.792,.035,"51bab8")
	for j in 26:
		var angle:=j*TAU/26.
		var dir:=Crops.radial(angle)
		f.rounded_box(node,dir*.806+UP*.146,Vector3(.123,.109,.188),STONE if j%3 else "deb580").rotation.y=-angle
		if id!="splash" and j%4:
			var q:=dir*.612+UP*.112
			m.grass(q,.14,.41,12)
			m.rose(q,.24,.46,Color("895dda"))
	if id=="splash":
		small(node,"birdbath",UP*.111,1.113)
		for i in 8:
			var v:=Crops.radial(i*.785)
			var a:=v*.57+UP*.15
			var b:=v*.249+UP*.173
			m.stem(Crops.arc(a,a+UP*.772,b+UP*.399,b,12),.014,.008,Color("86deef"),.42,.783,6)
	elif id=="dipping":
		for i in 6:
			f.rounded_box(node,Z*(.266+.117*i)+UP*.206,Vector3(.514,.058,.11),WOOD)
		for d in [-1.,1.]:
			k.rod(node,X*.194*d+Z*.301,X*.194*d+Z*.301+UP*.36,.044,BARK)
		k.model(node,"visitors/frog",Vector3(.035,.24,.37),1.311,.85)

func arbour(node:Node3D,m:Meadow):
	small(node,"bench",Vector3.ZERO,1.2)
	for z in [-.18,.21]:
		var post:=Vector3(-.692,0,z)
		var high:=Vector3(.0,1.65,z)
		var shape:=Crops.arc(post,post+UP*1.37,high-X*.769,high,15)
		for i in range(1,16):
			var p:=shape[15-i]
			shape.append(Vector3(-p.x,p.y,p.z))
		for i in range(1,31):
			k.rod(node,shape[i-1],shape[i],.035,TEAL)
		for n in 2:
			if n: shape.reverse()
			var vine:=PackedVector3Array()
			for j in 51:
				var u:=j/3.
				var a:=floori(u)
				var pos:=shape[a].lerp(shape[a+1],u-a)+Crops.radial(u*2.71)*.045
				vine.append(pos)
				if j%3==0:
					var birth:=Crops.length_of(vine)/.91
					m.rose(pos,birth+.16,.14,Color("f68986") if j%2 else Color("d53c5b"))
					for leaf in 5: m.blade(pos,Crops.radial(leaf*2.4)*.159+UP*.03,.045,Color("6c9932"),birth,.695)
			m.stem(vine,.014,.006,Color("668332"),.0,.91,7)
		for i in range(5,27,3):
			var p:=shape[i]
			k.rod(node,Vector3(p.x,p.y,-.18),Vector3(p.x,p.y,.21),.024,WOOD)

func swing(node:Node3D):
	for d in [-1.,1.]:
		var post:=Vector3(.259+d*.456,.0,-.23)
		for j in [-1.,1.]: k.rod(node,post+Z*.47*j,post+UP*1.312,.039,WOOD)
		var at:=Vector3(.259+d*.231,.274,-.23)
		k.rod(node,at,at+UP*1.016,.009,f.brass)
	k.rod(node,Vector3(-.327,1.308,-.23),Vector3(.867,1.308,-.23),.048,TEAL)
	f.rounded_box(node,Vector3(.259,.264,-.23),Vector3(.554,.057,.289),RED)
	var ladder:=Vector3(-.652,.0,-.229)
	for j in [-1.,1.]:
		k.rod(node,ladder+X*j*.173-Z*.244,ladder+X*j*.173+UP*.746,.027,TEAL)
	for i in 4:
		var p:=ladder+UP*i*.149-Z*(.244-.053*i)
		k.rod(node,p-X*.17,p+X*.17,.023,f.brass)
	var slide:=Crops.arc(ladder+UP*.658,ladder+UP*.658+Z*.431,ladder+Z*.553,ladder+Z*1.047+UP*.109,11)
	for i in range(1,12):
		var v:=slide[i]-slide[i-1]
		var step:=f.rounded_box(node,(slide[i]+slide[i-1])*.5,Vector3(.39,.04,v.length()+.024),f.GOLD)
		step.rotation.x=-atan2(v.y,v.z)
		for s in [-1.,1.]:
			var edge:Vector3=X*.168*s+UP*.054
			k.rod(node,slide[i-1]+edge,slide[i]+edge,.032,RED)
	f.rounded_box(node,Vector3(.348,.041,.632),Vector3(.814,.091,.598),BARK)
	f.rounded_box(node,Vector3(.348,.091,.632),Vector3(.741,.025,.517),"f1ce8e")

func make(rec:Dictionary,row:Dictionary,loading:bool):
	var node:Node3D=rec.node
	var m:=Meadow.new(row.id.hash())
	rec.garden=[]
	node.scale=Vector3.ONE*row.size*.5
	match row.type:
		"garden","crates","greenhouse":
			if row.type=="greenhouse":
				for d in [-1.,1.]:
					for j in [-1.,1.]:
						var p:=Vector3(d*.771,.0,j*.744)
						k.rod(node,p,p+UP*1.143,.039,TEAL)
						k.rod(node,p+UP*1.143,Vector3(0,1.61,p.z),.036,TEAL)
					var glass:=f.rounded_box(node,Vector3(d*.391,1.369,.0),Vector3(.912,.029,1.51),f.window)
					glass.rotation.z=-d*.542
					k.box(node,X*.771*d+UP*.587,Vector3(.027,1.093,1.48),f.window)
				k.rod(node,Vector3(0,1.61,-.786),Vector3(0,1.61,.786),.039,f.brass)
			for j in 4:
				var p:=Vector3((j%2-.5)*.746,.0,-.411 if j<2 else .411)
				f.rounded_box(node,p+UP*.134,Vector3(.674,.278,.697),WOOD if row.type=="crates" else STONE)
				f.rounded_box(node,p+UP*.277,Vector3(.578,.048,.604),BARK)
				for n in 5:
					var q:=p+UP*.292+Crops.radial(n*2.4)*.18
					m.thicket(q,.09,.167)
					m.rose(q,.25,.341,Color("f8ac35") if n%2 else Color("f26341"))
		"orchard":
			for i in 4:
				var tree:=Sapling.new(424+i)
				tree.grow(Vector3((i%2-.5)*.966,.0,-.411 if i<2 else .411),"cherry",.961,.71*i,.0,"fruit")
				bind(rec,tree,loading,.423)
		"meadow":
			for i in 79:
				var p:=Vector3(m.rand(-.901,.9),.0,m.rand(-.921,.927))
				m.grass(p,.0,m.rand(.102,.247),9)
				m.rose(p,m.rand(.11,.797),m.rand(.128,.53),Color(m.pick(m.POPPIES)))
		"arbour": arbour(node,m)
		"parklet":
			small(node,"bench",Vector3.ZERO,1.25)
			for j in 7:
				var p:=Crops.radial(PI*(j+.3)/6.6)*-.798
				f.bowl(node,p,.19)
				m.thicket(p+UP*.157,.0,.26)
				m.rose(p+UP*.157,.029,.416,Color("f06586"))
		"cafe":
			terrace(node,1.826,12)
			for d in [-1.,1.]:
				var p:=Vector3(d*.406,.089,d*.317)
				parasol(node,p)
				small(node,"sidetable",p,.946)
				for j in [-1.,1.]: small(node,"stool",p+j*Z*.421,.764)
			small(node,"trough",Vector3(.0,.092,-.803),.53)
		"playground": swing(node)
		"bikes":
			for d in [-1.,1.]:
				var p:Vector3=X*d*.327
				k.rod(node,p,p+UP*.377,.027,TEAL)
			k.rod(node,-X*.327+UP*.377,X*.327+UP*.377,.027,TEAL)
			bike(node,Z*.166,RED)
			bike(node,-Z*.166,f.GOLD)
		"splash","reeds","dipping": pool(node,row.type,m)
		"bandstand":
			f.disc(node,.0,.932,.147,BARK)
			f.disc(node,.136,.911,.047,WOOD)
			var flags:=k.group(node,"Flags",-Z*.57+UP*.161)
			f.pennants(flags,1.41,true)
			small(node,"stool",UP*.19,.83)
			k.rod(node,X*.19,X*.19+UP*1.063,.014,f.IRON)
			k.ball(node,Vector3(.19,1.036,.0),Vector3(.067,.064,.162),f.brass)
		"mooring":
			terrace(node,1.841,14,true)
			var skiff:=k.group(node,"Skiff",UP*.098)
			skiff.scale=Vector3(1.,1.,.446)
			k.lathe(skiff,Vector3.ZERO,[.0,.0,.479,.0,.696,.101,.761,.33,.702,.328,.484,.087,.0,.084],TEAL,32)
			for d in [-1.,1.]:
				f.rounded_box(skiff,X*.271*d+UP*.252,Vector3(.151,.047,1.217),WOOD)
				k.rod(node,Vector3(-.468,.573,d*.173),Vector3(.542,.266,d*.401),.022,WOOD)
				k.ball(node,Vector3(.611,.249,d*.418),Vector3(.279,.036,.128),WOOD)
		"stalls":
			for j in [-1.,1.]:
				var stand:Node3D=game.towns.shops.model(node,Vector3(.451*j,.0,.218*j),0 if j>0. else 3,.17*j,true)
				stand.scale*=.824
		"picnic":
			small(node,"patternrug",UP*.025,1.22)
			for j in [-1.,1.]:
				var p:Vector3=Z*.71*j+UP*.143
				k.rod(node,p-X*.722,p+X*.722,.117,BARK)
				k.rod(node,p-X*.731,p-X*.721,.087,WOOD)
				k.rod(node,p+X*.731,p+X*.721,.087,WOOD)
			f.bowl(node,Vector3(.17,.084,.06),.224)
			for j in 5: k.ball(node,Crops.radial(2.4*j)*.106+UP*.265+X*.17+Z*.06,Vector3(.127,.149,.131),RED if j%2 else f.GOLD)
		"hut":
			var hut:Node3D=game.towns.model("house-shed",Vector3.ZERO,.467,.076)
			hut.reparent(node,false)
			for j in 10:
				var p:=Crops.radial(1.04+j*.442)*.793
				m.thicket(p,.146,.229)
	if m.positions.size(): bind(rec,m,loading,.216)
	k.instance_fittings(node)
	for mesh in node.find_children("*","GeometryInstance3D",true,false):
		mesh.visibility_range_end=42.
		mesh.set_layer_mask_value(4,true)

func bind(rec:Dictionary,m,loading:bool,residual:float):
	var mat:=Meadow.growth(game.t-(22. if loading else .0),1.436)
	m.bake(rec.node,"Regrowth",mat)
	rec.garden.append([mat,m.finish,residual])

func develop(rec,row:Dictionary,loading:bool):
	for pair in rec.garden:
		pair[0].set_shader_parameter("growth_stop",lerpf(pair[1]*pair[2],pair[1],row.progress))
