extends RefCounted
## Gifts that make a room feel like somebody lives here.
const UP:=Vector3.UP
const X:=Vector3.RIGHT
const Z:=Vector3.BACK
const CREAM="ffebbe"
const THREAD="edb856"
const BLUE="195157"
const DARK="163036"
const RUSSET="ad442f"
const ONYX="3b2822"
const CEDAR="995532"
var f
var k
var wood:Material
var walnut:Material
var shadow:Material
var plane:=PlaneMesh.new()

func setup(factory):
	f=factory
	k=f.k
	shadow=k.shader("play/contact")
	wood=k.shader("world/oak",{"stain":Color("a96339"),"along":UP})
	walnut=k.shader("world/oak",{"stain":Color("764431")})

func foot(n:Node3D,id:String):
	var width:Vector2={"clock":Vector2(.405,.292),"armchair":Vector2(.685,.677),"pot":Vector2(.336,.336),"pottedtree":Vector2(.372,.372),"floorlamp":Vector2(.341,.341)}.get(id,Vector2.ZERO)
	if width==Vector2.ZERO:return
	var shade:MeshInstance3D=k.mesh(n,plane,UP*.004,shadow,false)
	shade.scale=Vector3(width.x,1.,width.y*1.6)

func clock(n:Node3D):
	# A cabinet on turned feet. Hour and minute hands share the same
	# pin, with enough clearance for the long hand to pass over the short.
	for side in [-1.,1.]:
		for back in [-1.,1.]:
			k.ball(n,Vector3(.167*side,.062,.102*back),Vector3(.107,.123,.104),walnut)
	f.rounded_box(n,UP*.119,Vector3(.487,.103,.338),walnut,.038)
	f.rounded_box(n,UP*.161,Vector3(.451,.029,.318),f.brass,.013)
	f.rounded_box(n,UP*.527,Vector3(.409,.736,.277),wood,.036)
	f.rounded_box(n,UP*.479+Z*.144,Vector3(.294,.545,.035),f.brass,.014)
	f.rounded_box(n,UP*.481+Z*.158,Vector3(.267,.519,.039),DARK,.017)
	for side in [-1.,1.]:
		k.lathe(n,Vector3(side*.187,.172,.138),[.029,.0,.028,.068,.02,.081,.019,.509,.028,.525,.027,.581],walnut,18)
		for y in [.227,.704]: f.disc(n,y,.033,.016,f.brass,X*side*.187+Z*.137)
		var cord:Vector3=X*.091*side+Z*.189
		var down:float=.452+.062*side
		k.rod(n,cord+UP*.73,cord+UP*down,.008,f.brass)
		k.lathe(n,cord+UP*(down-.066),[.0,.0,.021,.012,.021,.121,.0,.133],f.brass,12)
	var pivot:Node3D=k.group(n,"Pendulum",Vector3(0,.718,.218))
	k.rod(pivot,Vector3.ZERO,UP*-.372,.014,f.brass)
	var bob:=-UP*.366
	k.ball(pivot,bob,Vector3(.165,.165,.045),f.brass)
	k.ball(pivot,bob+Z*.019,Vector3(.124,.124,.02),BLUE)
	f.flower(pivot,bob+Z*.033,.044,THREAD)
	var head:Node3D=k.group(n,"Time",UP*1.004)
	var ring:Node3D=k.group(head,"Bezel")
	ring.rotation.x=PI*.5
	f.disc(ring,-.132,.314,.246,walnut)
	f.disc(ring,.105,.288,.046,wood)
	f.disc(ring,.137,.266,.027,f.brass)
	f.disc(ring,.158,.244,.016,BLUE)
	f.disc(ring,.166,.216,.013,CREAM)
	for i in 60:
		var theta:=TAU*i/60.
		var v:=UP.rotated(Z,theta)
		if i%5==0:
			var stud:Node3D=f.rounded_box(head,v*.194+Z*.181,Vector3(.018,.031 if i%15==0 else .021,.008),DARK,.003)
			stud.rotation.z=theta
			k.ball(head,v*.23+Z*.172,Vector3.ONE*(.027 if i%15==0 else .016),f.brass)
		else: k.ball(head,v*.198+Z*.178,Vector3.ONE*.008,walnut,false)
	for i in 2:
		var hand:Node3D=k.group(head,"Hour" if i==0 else "Minute",Z*(.194+.019*i))
		var end:=.117 if i==0 else .162
		var colour:=DARK if i==0 else RUSSET
		f.rounded_box(hand,UP*(end*.5-.02),Vector3(.018 if i==0 else .011,end+.052,.009),colour,.004)
		k.ball(hand,UP*(end-.024),Vector3(.033,.05,.012)*(.68 if i==1 else 1.),colour)
		k.ball(hand,-UP*.049,Vector3(.029,.029,.012),colour)
	k.ball(head,Z*.231,Vector3(.044,.044,.043),f.brass)
	k.ball(head,Z*.25,Vector3(.029,.03,.018),RUSSET)
	for side in [-1.,1.]:
		var leaf:Node3D=k.ball(head,Vector3(.057*side,.307,.0),Vector3(.051,.152,.048),BLUE)
		leaf.rotation.z=-.839*side
	k.ball(head,UP*.351,Vector3.ONE*.081,f.brass)
	k.instance_fittings(head)

static func timepiece(hands:Array,time:Dictionary,t:float):
	var minute:float=time.get("minute",.0)
	hands[0].rotation.z=-TAU*(float(time.get("hour",.0))+minute/60.)/12.
	hands[1].rotation.z=-TAU*minute/60.
	hands[2].rotation.z=.178*sin(PI*t)

func rug(n:Node3D,id:String,d:Vector2):
	var colors:Array
	match id:
		"patternrug": colors=["186763","0f4149","efae37","ffdda1","b74028"]
		"roundrug": colors=["7fa25d","205347","dda559","ffefbb","d25e39"]
		"bigrug": colors=["b83730","6c2730","f7ac4d","fff0cf","337369"]
		"hallrunner": colors=["537a86","293754","e7aa57","f6efcb","d96444"]
		_: colors=["bd4a34","813025","edb35b","fff4dc","477161"]
	var cloth:=Vector2(d.x-.12,d.y-.08)
	var circle:=id=="roundrug"
	var dye:ShaderMaterial=k.shader("world/loom",{"dimensions":cloth,"round_edge":1. if circle else .0,"blue":Color(colors[0]),"dark":Color(colors[1]),"thread":Color(colors[2]),"ivory":Color(colors[3]),"rose":Color(colors[4])})
	if circle:
		k.lathe(n,Vector3.ZERO,[.0,.002,.43,.002,.44,.012,.429,.025,.0,.025],dye,64)
		return
	f.rounded_box(n,UP*.012,Vector3(cloth.x,.023,cloth.y),dye,.011)
	# A fringe in pairs of knotted threads that never pass the tile edge.
	var count:=floori(cloth.y/.05)
	for j in count:
		for side in [-1.,1.]:
			var a:Vector3=X*side*(cloth.x*.5-.013)+UP*.009+Z*(float(j+.5)/count-.5)*cloth.y
			var b:Vector3=a+X*side*(.053+.009*cos(j*2.14))+Z*.008*sin(j*1.83)
			k.rod(n,a,b,.021,colors[3] if j%4 else colors[2],false)
			k.rod(n,a+Z*.016,b+Z*.01,.014,colors[3],false)
			k.ball(n,a+X*.021*side,Vector3(.022,.017,.027),colors[2],false)

func pot(n:Node3D,id:String):
	var tree:=id=="pottedtree"
	var size:=.277 if tree else .25
	var glaze:=BLUE if tree else "be5135"
	f.disc(n,.0,size*.85,.047,glaze)
	k.lathe(n,Vector3.ZERO,[size*.63,.04,size*.73,.046,size*.89,.123,size,.253,size*.963,.276,size,.296,size*.981,.334,size*.864,.33,size*.847,.264],glaze,40)
	f.disc(n,.287,size*1.012,.014,CREAM)
	f.disc(n,.236,size*.991,.012,f.brass)
	f.disc(n,.294,size*.87,.01,ONYX)
	for i in 16:
		var axis:Vector3=f.radial(i*TAU/16.)
		var bud:Node3D=k.ball(n,axis*size*.952+UP*.194,Vector3(.041,.066,.016),THREAD if i%2 else CREAM)
		bud.look_at(bud.global_position+axis)
		bud.rotate_object_local(Z,.68 if i%2 else -.68)
	for i in 17:
		var a:Vector3=f.radial(i*2.387)
		k.ball(n,a*size*(.35+.34*sin(i*1.44))+UP*.302,Vector3(.059,.043,.067),["6c8a39","a2ac4a","a87f52"][i%3])
	f.plant(n,UP*.304,.824 if tree else 1.118,"oak" if tree else "bush")
	if tree:
		k.rod(n,X*.137+UP*.291,X*.05+UP*.732,.017,walnut)
		f.rounded_box(n,Vector3(.184,.448,.106),Vector3(.132,.087,.016),CREAM,.007).rotation.z=-.13
		f.flower(n,Vector3(.19,.452,.117),.034,BLUE)

# Rounded cord hand-sewn around a cushion or the rim of a lampshade.
func trim(n:Node3D,center:Vector3,a:Vector3,b:Vector3,tint,exponent:=.378,r:=.008):
	var last:=center+a
	for j in range(1,53):
		var u:=TAU*j/52.
		var ax:=signf(cos(u))*pow(absf(cos(u)),exponent)
		var az:=signf(sin(u))*pow(absf(sin(u)),exponent)
		var next:=center+a*ax+b*az
		k.rod(n,last,next,r,tint,false)
		last=next

func chair(n:Node3D):
	var chenille:Material=k.shader("world/twill",{"cloth":Color("287975")})
	var moss:Material=k.shader("world/twill",{"cloth":Color("408c7c")})
	var velvet:Material=k.shader("world/twill",{"cloth":Color("d66439")})
	# Mortised feet, wood rail and an overstuffed seat.
	for side in [-1.,1.]:
		for front in [-1.,1.]:
			var p:=Vector3(.277*side,.0,.257*front)
			k.lathe(n,p,[.023,.0,.036,.008,.039,.028,.031,.063,.048,.078,.045,.126],walnut,18)
			f.disc(n,.037,.039,.012,f.brass,p)
	f.rounded_box(n,UP*.134,Vector3(.737,.122,.691),walnut,.051)
	f.rounded_box(n,UP*.198,Vector3(.762,.135,.712),chenille,.055)
	trim(n,UP*.187,X*.375,Z*.354,THREAD,.258,.009)
	f.rounded_box(n,UP*.521-Z*.248,Vector3(.802,.733,.244),chenille,.112)
	var cushion:Node3D=k.group(n,"Padded back",Vector3(.0,.629,-.186))
	cushion.rotation.x=-.148
	f.rounded_box(cushion,Vector3.ZERO,Vector3(.717,.525,.208),moss,.097)
	trim(cushion,Z*.051,X*.354,UP*.259,CREAM,.333,.008)
	for j in 2:
		for i in 3:
			var point:=Vector3(.17*(i-1)+.04*(j-.5),.087+j*.11-.098,.113)
			k.ball(cushion,point-Z*.007,Vector3(.041,.043,.012),BLUE)
			k.ball(cushion,point,Vector3.ONE*.022,THREAD)
	k.instance_fittings(cushion)
	f.rounded_box(n,UP*.302+Z*.094,Vector3(.605,.202,.585),moss,.083)
	trim(n,UP*.314+Z*.094,X*.303,Z*.294,CREAM,.277,.008)
	for side in [-1.,1.]:
		var p:Vector3=X*.336*side
		f.rounded_box(n,p+UP*.366,Vector3(.153,.392,.701),chenille,.071)
		f.rounded_box(n,p+UP*.524+Z*.026,Vector3(.193,.126,.735),moss,.061)
		var q:Vector3=p+UP*.515+Z*.392
		k.ball(n,q,Vector3(.131,.105,.012),walnut)
		k.ball(n,q+Z*.008,Vector3(.074,.075,.016),f.brass)
		f.flower(n,q+Z*.019,.03,CREAM)
		for j in 4:
			k.ball(n,p+Z*.348+UP*(.244+j*.057),Vector3(.019,.018,.015),f.brass)
	var cushion2:Node3D=k.group(n,"A stitched sun",Vector3(.078,.532,.093))
	cushion2.rotation=Vector3(-.37,-.19,-.203)
	f.rounded_box(cushion2,Vector3.ZERO,Vector3(.338,.283,.129),velvet,.055)
	trim(cushion2,Vector3.ZERO,X*.17,UP*.141,THREAD,.361,.012)
	f.flower(cushion2,Z*.071,.072,CREAM)
	for side in [-1.,1.]:
		for edge in [-1.,1.]:
			var tuft:=Vector3(.151*side,.125*edge,.0)
			k.ball(cushion2,tuft,Vector3.ONE*.033,THREAD)
			k.rod(cushion2,tuft,tuft+Vector3(.017*side,-.045,.016),.027,THREAD)
	k.instance_fittings(cushion2)

func lamp(n:Node3D):
	f.disc(n,.0,.211,.038,walnut)
	f.disc(n,.036,.199,.018,f.brass)
	k.lathe(n,Vector3.ZERO,[.192,.047,.171,.069,.104,.08,.061,.101,.057,.13,.075,.171,.063,.236,.035,.27,.024,.88,.059,.926,.049,.976],BLUE,36)
	for y in [.121,.25,.324,.841,.951]:
		f.disc(n,y,.062 if y<.31 or y>.9 else .038,.018,f.brass)
	k.rod(n,UP*.339,UP*.847,.062,f.brass)
	var mount:Node3D=k.group(n,"Glass",UP*.937)
	k.ball(mount,UP*.169,Vector3(.151,.227,.151),f.light)
	var silk:StandardMaterial3D=k.bright("f3bc70",.16)
	silk.cull_mode=BaseMaterial3D.CULL_DISABLED
	silk.vertex_color_use_as_albedo=true
	silk.vertex_color_is_srgb=true
	var paper:=SurfaceTool.new()
	paper.begin(Mesh.PRIMITIVE_TRIANGLES)
	# Each alternate pleat folds towards the bulb. A row of embroidered
	# seed heads sits just above the piping along the hem.
	var fan:=56
	for j in fan+1:
		var dir:Vector3=f.radial(j*TAU/fan)
		var inset:=float(j%2)*.013
		for i in 4:
			var r:float=[.281,.279,.172,.166][i]
			var y:float=[.013,.06,.3,.353][i]
			var v:=dir*(r-inset)+UP*y
			paper.set_color((Color("efaf6c") if j%2 else Color("ffedb5")) if i!=2 else Color.WHITE)
			paper.add_vertex(v)
			if i>0 and j>0:
				for corner in [-5,-4,-1,-4,0,-1]:paper.add_index(j*4+i+corner)
		if j%4==1:
			var v:=dir*.281+UP*.059
			var bud:Node3D=k.ball(mount,v,Vector3(.022,.042,.013),"b95c23",false)
			bud.look_at(bud.global_position+dir+UP*.37)
			bud.rotate_object_local(Z,.61)
			k.ball(mount,dir*.273+UP*.092,Vector3.ONE*.011,BLUE,false)
	paper.generate_normals()
	k.mesh(mount,paper.commit(),Vector3.ZERO,silk,false)
	for y in [.017,.347]:
		var r:=.28 if y<.1 else .168
		trim(mount,UP*y,X*r,Z*r,BLUE,1.,.016)
		trim(mount,UP*(y+.014),X*(r-.003),Z*(r-.003),THREAD,1.,.008)
	k.rod(mount,UP*.178,UP*.411,.023,f.brass)
	k.ball(mount,UP*.408,Vector3(.054,.061,.054),f.brass)
	var pull:=Vector3(.128,.0,.076)
	k.rod(mount,pull-UP*.146,pull+UP*.19,.006,f.brass)
	k.ball(mount,pull-UP*.156,Vector3(.024,.068,.022),RUSSET)
	# Keep the bulb a MeshInstance so the lamp driver can dim it at dawn.
	k.instance_fittings(mount)
