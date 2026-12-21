extends RefCounted
## The island workshop. Powder-coated enamel, turned hardwood and spun brass.
## Each mechanism has a separate moving assembly, labelled for the live driver.
const Kit=preload("res://garden/kit.gd")
const Plant=preload("res://plants/meadow.gd")
const Sapling=preload("res://plants/sapling.gd")
const WHITE="f7e6bb"
const DARK="3a3834"
const IRON="194a51"
const TURQUOISE="32847a"
const HOT="be5032"
const GREEN="698b38"
const GOLD="e3ae4d"
const WOOD="a25b2d"
const OAK="77412d"
const AIR="53c5cb"
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const MODELS={
	"condenser":["water-condenser",1.],"pollinator":["pollinator-garden",.512],"droneHub":["drone-hub",1.],
	"cultivator":["cultivator",.943],"compostBin":["compost-bin",.936],"bioDigester":["bio-digester",.96],
	"chest":["storage-chest",.96],"relay":["bloom-relay",.77],
	"bench":["bench",.846],"barrel":["barrel",1.],"crate":["cache-box",1.08],
	"bed":["bed",.92],"stump":["stump",.72],"desk":["journal-desk",.749],"chestHouse":["storage-chest",.92]}
var game
var k:Kit
var brass:StandardMaterial3D
var light:StandardMaterial3D
var ember:StandardMaterial3D
var blue:StandardMaterial3D
var window:StandardMaterial3D
var timber:StandardMaterial3D
var cache:={}
var rounded:={}
var flora:={}

func setup(root):
	game=root
	k=game.k
	brass=k.paint("d39b42").duplicate()
	brass.roughness=.43
	brass.metallic=.54
	light=k.bright("ffe795",1.72)
	ember=k.bright("ffab4c",.61)
	blue=k.bright("50e3dc",.727)
	window=k.paint(Color("7adbe29a")).duplicate()
	window.roughness=.23
	timber=k.paint("834629").duplicate()
	timber.roughness=.79

func radial(angle:float)->Vector3:
	return Vector3(cos(angle),.0,sin(angle))

func disc(parent:Node3D,y:float,r:float,height:float,mat,at:=Vector3.ZERO):
	var b:=minf(.022,minf(height*.23,r*.27))
	return k.lathe(parent,at+UP*y,[0.,.0,r-b,0.,r,.81*b,r,height-b,r-b,height,0.,height],mat,24)

func build(parent:Node3D,id:String,p:=Vector3.ZERO,span:=Vector2.ONE,tier:=1)->Node3D:
	var tag:=id+":"+str(span)+":"+str(tier)
	if cache.has(tag):
		var twin:Node3D=cache[tag].duplicate(0)
		parent.add_child(twin)
		twin.position=p
		return twin
	var node:=k.group(parent,id,p)
	var d:=span
	if MODELS.has(id):
		var pair:Array=MODELS[id]
		var model:Node3D=game.towns.model(pair[0],Vector3.ZERO,pair[1])
		model.reparent(node,false)
	else:
		match id:
			"solar":
				var ref:Node3D=game.props.panel.get_parent().duplicate(0)
				node.add_child(ref)
				ref.position=Vector3.ZERO
			"windTurbine": turbine(node)
			"planter": cedar_box(node)
			"charger": charger(node)
			"battery","gridBattery": accumulator(node,id=="gridBattery")
			"pump","desalination","reservoir","reservoirGarden": waterworks(node,id)
			"assembler": fabricator(node)
			"motherTree","orchard","giantTree": orchard(node,id)
			"beehive","fishPond","mushroomLog","wormBin","birdBox","batBox","hedgehogHouse","butterflyGarden": habitat(node,id)
			_: furnishing(node,id,d)
	if tier>1:
		disc(node,.031,d.x*.5,.046,brass)
		for i in (3 if tier==2 else 8):
			var v:=radial(TAU*i/(3. if tier==2 else 8.))
			var base:=v*d.x*.416+UP*.053
			var tip:=base+v*.14+UP*.23
			k.rod(node,base,tip,.023,brass)
			k.ball(node,tip,Vector3(.086,.124,.086),blue)
	k.instance_fittings(node)
	for child in node.find_children("*","GeometryInstance3D",true,false):
		child.visibility_range_end=46. if not id in ["giantTree","motherTree","windTurbine"] else 93.
		child.visibility_range_end_margin=1.4
		child.set_layer_mask_value(4,true)
	# Keep the unlit, untransformed master away from the scene. A ghost with
	# its own material can never tint a real machine already in the world.
	var master:Node3D=node.duplicate(0)
	master.position=Vector3.ZERO
	cache[tag]=master
	return node

func dispose():
	for item in cache.values(): item.free()
	cache.clear()

func rounded_box(parent:Node3D,p:Vector3,dims:Vector3,mat,bevel:=.027)->MeshInstance3D:
	var r:=clampf(bevel,.0001,minf(dims.x,minf(dims.y,dims.z))*.478)
	var key:=[dims,r]
	if not rounded.has(key):
		var mesh:=SurfaceTool.new()
		mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
		var half:=dims*.5
		var core:=half-Vector3.ONE*r
		for face in 6:
			var n:=Vector3(0,0,0)
			var a:=face%3
			n[a]=1. if face<3 else -1.
			var b:=(a+1)%3
			var c:=(a+2)%3
			var u:=[-half[b],-core[b]-.55*r,-core[b],core[b],core[b]+.55*r,half[b]]
			var v:=[-half[c],-core[c]-.55*r,-core[c],core[c],core[c]+.55*r,half[c]]
			for i in 6:
				for j in 6:
					var q:=n*half[a]
					q[b]=u[j]
					q[c]=v[i]*n[a]
					var center:=q.clamp(-core,core)
					var dir:=(q-center).normalized()
					mesh.set_normal(dir)
					mesh.add_vertex(center+dir*r)
					if i and j:
						var ix:=face*36+i*6+j
						for t in [-7,-1,-6,-6,-1,0]: mesh.add_index(ix+t)
		rounded[key]=mesh.commit()
	return k.mesh(parent,rounded[key],p,mat)

func flower(parent:Node3D,p:Vector3,s:float,c,normal:=Z):
	var mount:=k.group(parent,"Enamel flower",p)
	mount.quaternion=Quaternion(Z,normal.normalized())
	for j in 6:
		var a:=j*PI/3.
		var l:=k.ball(mount,Vector3(-sin(a),cos(a),.0)*s*.551,Vector3(.42,.89,.227)*s,c)
		l.rotation.z=a
	k.ball(mount,Z*s*.093,Vector3(.61,.61,.37)*s,brass)
	k.instance_fittings(mount)

func plant(parent:Node3D,p:Vector3,h:float,form:="bush"):
	if not flora.has(form):
		var g
		if form in ["oak","cherry","willow","pine"]:
			g=Sapling.new(45831+form.hash())
			g.grow(Vector3.ZERO,form,1.,.73)
		else:
			g=Plant.new(form.hash())
			g.thicket(Vector3.ZERO,.07,.27)
			for j in 6:
				var q:=radial(j*2.412)*.198
				g.grass(q,.08,.16,7)
				if form=="lupines": g.spire(q,.26,g.rand(.27,.58))
				elif form!="fern": g.rose(q,.25,g.rand(.15,.43),Color(g.pick(g.POPPIES)))
		var n=g.bake(parent,"Flowering",null)
		flora[form]=n.mesh
		n.free()
	var node:=k.mesh(parent,flora[form],p,Plant.growth(-100.))
	node.scale=Vector3.ONE*h
	node.extra_cull_margin=.15

# A self-watering cedar box. The copper inlet joins both sight glasses.
# The wet floats are separate so a pipe can run dry without replanting it.
func cedar_box(node:Node3D):
	rounded_box(node,UP*.067,Vector3(.773,.112,.773),IRON,.049)
	rounded_box(node,UP*.209,Vector3(.81,.31,.81),OAK,.078)
	for j in 4:
		var ray:=radial(j*PI*.5)
		var side:=ray.cross(UP)
		for i in 3:
			var y:=.137+.095*i
			var stave:=rounded_box(node,ray*.389+UP*y,Vector3(.063,.092,.793),[WOOD,"b96a34","ca8047"][i],.014)
			stave.rotation.y=-j*PI*.5
		for ring in [[.079,.056,IRON],[.375,.039,brass],[.423,.073,"f4ce94"]]:
			var cap:=rounded_box(node,ray*.406+UP*ring[0],Vector3(.093,ring[1],.856),ring[2],.019)
			cap.rotation.y=-j*PI*.5
		var point:Vector3=(ray+side)*.377
		var hinge:=rounded_box(node,point+UP*.245,Vector3(.118,.389,.118),TURQUOISE,.03)
		hinge.rotation.y=PI*.25
		disc(node,.427,.078,.046,IRON,point)
		disc(node,.464,.06,.021,brass,point)
		for index in [0,1]:
			for d in [ray,side]:
				var pin:Vector3=point+d*.071+UP*(.149+.163*index)
				k.rod(node,pin-d*.013,pin+d*.013,.016,brass)
		if j%2==1:
			k.rod(node,ray*.412+UP*.241,ray*.434+UP*.241,.114,brass)
			k.rod(node,ray*.434+UP*.241,ray*.439+UP*.241,.095,IRON)
			for s in [-1.,1.]:
				var a:Vector3=side*s*.088+UP*.241+ray*.432
				var b:Vector3=side*s*.228+UP*.241+ray*.432
				k.rod(node,a,b,.017,brass)
				k.rod(node,b,b-ray*.041,.021,brass)
				k.ball(node,b,Vector3.ONE*.048,brass)
		else:
			# Inlaid paired leaves on the two long faces.
			var medallion:=ray*.428+UP*.235
			k.rod(node,medallion-ray*.023,medallion,.091,IRON)
			k.rod(node,medallion,medallion+ray*.008,.073,TURQUOISE)
			for s in [-1.,1.]:
				var leaf:=k.ball(node,medallion+ray*.009+side*s*.023,Vector3(.016,.068,.032),brass)
				leaf.rotation.x=signf(ray.x)*s*.69
	rounded_box(node,UP*.385,Vector3(.771,.072,.771),"5e3927",.035)
	k.instance_fittings(node,false,true)

func turbine(node):
	disc(node,.0,.347,.132,IRON)
	disc(node,.077,.313,.096,brass)
	k.lathe(node,Vector3.ZERO,[.217,.13,.197,.308,.146,.397,.083,1.23,.044,2.06,.083,2.12,.088,2.2],WHITE,32)
	for j in 3: disc(node,.319+j*.037,.164-j*.012,.016,brass)
	k.ball(node,UP*2.142,Vector3(.236,.236,.48),IRON)
	var wheel:=k.group(node,"Rotor",UP*2.142+Z*.25)
	disc(wheel,.0,.117,.063,brass).rotation.x=PI*.5
	k.ball(wheel,Z*.074,Vector3(.168,.168,.239),WHITE)
	for i in 3:
		var arm:=k.group(wheel,"Sail")
		arm.rotation.z=TAU*i/3.
		k.rod(arm,UP*.036,UP*.46,.018,brass)
		var sail:=k.ball(arm,Vector3(-.058,.603,0.),Vector3(.108,1.02,.042),WHITE)
		sail.rotation=Vector3(-.013,-.32,.133)
		var tip:=k.ball(arm,Vector3(-.112,1.012,-.005),Vector3(.062,.232,.036),TURQUOISE)
		tip.rotation=Vector3(-.013,-.32,.133)

func charger(node):
	disc(node,.0,.451,.081,IRON)
	disc(node,.066,.423,.043,brass)
	disc(node,.092,.397,.039,WHITE)
	disc(node,.124,.321,.015,blue)
	disc(node,.136,.3,.009,TURQUOISE)
	flower(node,UP*.152,.123,light,UP)
	for v in [-1.,1.]:
		var p:Vector3=X*v*.212-Z*.299
		k.rod(node,p+UP*.08,p+UP*.547,.052,brass)
		k.ball(node,p+UP*.55,Vector3(.116,.153,.116),blue)
	rounded_box(node,Vector3(0,.285,-.35),Vector3(.516,.412,.126),IRON,.059)
	rounded_box(node,Vector3(0,.372,-.281),Vector3(.342,.137,.039),WHITE)
	for i in 5:
		k.box(node,Vector3(.056*(i-2),.369,-.254),Vector3(.035,.073,.011),GREEN if i<4 else GOLD)

func accumulator(node,large:bool):
	var d:=1.75 if large else 1.
	rounded_box(node,UP*.111*d,Vector3(.89,.203,.81)*d,IRON,.05)
	rounded_box(node,UP*.215*d,Vector3(.811,.139,.736)*d,WHITE,.039)
	for v in [-1.,1.]:
		for s in [-1.,1.]:
			var p:=Vector3(v*.185,.0,s*.165)*d
			disc(node,.23*d,.158*d,.52*d,TURQUOISE,p)
			for y in [.267,.72]: disc(node,y*d,.165*d,.043*d,brass,p)
			disc(node,.756*d,.094*d,.063*d,GOLD,p)
			for j in 5:
				rounded_box(node,p+(UP*(.365+.069*j)+Z*s*.151)*d,Vector3(.12,.041,.019)*d,blue if j<4 else IRON)
	for v in [-1.,1.]:
		k.rod(node,Vector3(-.19,.823,v*.165)*d,Vector3(.19,.823,v*.165)*d,.018*d,brass)
	rounded_box(node,UP*.885*d,Vector3(.827,.083,.748)*d,WHITE,.033)
	flower(node,Z*.41*d+UP*.179*d,.071*d,light)

func waterworks(node,id:String):
	var big:=id in ["desalination","reservoir"]
	var r:=.844 if big else .436
	disc(node,.0,r,.116,IRON)
	if id=="pump":
		disc(node,.107,.333,.393,TURQUOISE)
		disc(node,.498,.368,.075,brass)
		disc(node,.547,.315,.104,WHITE)
		var rod:=k.group(node,"Plunger")
		k.rod(rod,UP*.563,UP*.94,.047,brass)
		k.rod(rod,UP*.947-Z*.123,UP*.947+Z*.183,.054,IRON)
		for sign_value in [-1.,1.]:
			var vec:Vector3=X*sign_value
			k.rod(node,vec*.16+UP*.357,vec*.4+UP*.357,.064,brass)
			k.ball(node,vec*.39+UP*.357,Vector3.ONE*.134,brass)
			k.rod(node,vec*.39+UP*.352,vec*.39,.064,brass)
		k.ball(node,UP*.38+Z*.322,Vector3(.183,.183,.057),AIR)
		k.rod(node,UP*.371+Z*.358,UP*.421+Z*.358-X*.034,.012,IRON)
		return
	var h:=.72 if big else .233
	k.lathe(node,Vector3.ZERO,[r*.91,.068,r*.985,.177,r,h,r*.97,h+.061,r*.86,h+.061,r*.841,h-.083],WHITE)
	disc(node,h-.095,r*.841,.036,"37a597")
	disc(node,h-.053,r*.842,.06,window)
	var count:=16 if big else 8
	for j in count:
		var v:=radial(TAU*j/count)
		k.rod(node,v*r*.925+UP*.11,v*r*.99+UP*(h-.043),.026,brass)
		k.ball(node,v*r*.925+UP*(h+.052),Vector3.ONE*.074,brass)
	if id=="desalination":
		for s in [-1.,1.]:
			var p:Vector3=X*s*.4
			disc(node,.695,.246,.741,TURQUOISE,p)
			disc(node,1.312,.286,.142,brass,p)
			disc(node,1.45,.242,.064,WHITE,p)
			for n in 3: k.rod(node,p+Z*.226+X*.069*(n-1)+UP*.83,p+Z*.226+X*.069*(n-1)+UP*1.19,.025,blue)
		k.rod(node,X*.43+UP*1.181,-X*.43+UP*1.181,.083,brass)
	elif id=="reservoirGarden": plant(node,UP*.233,.81,"lupines")
	else:
		for j in 4: k.ball(node,radial(j*2.38)*(.36+j*.039)+UP*(h+.015),Vector3(.271,.024,.24),GREEN)
		flower(node,UP*(h+.058)-Z*.255,.162,Color("ff89a5"),UP)

func fabricator(node):
	rounded_box(node,UP*.152,Vector3(1.79,.293,1.697),IRON,.079)
	rounded_box(node,UP*.328,Vector3(1.82,.084,1.76),brass,.028)
	for n in 9:
		var p:=Z*(n-4)*.171+UP*.416
		k.rod(node,p-X*.798,p+X*.798,.065,DARK if n%2 else IRON)
	for side in [-1.,1.]:
		rounded_box(node,X*side*.746+UP*.81,Vector3(.175,1.14,.371),TURQUOISE,.072)
		rounded_box(node,X*side*.748+UP*1.151+Z*.205,Vector3(.116,.23,.068),blue)
		k.rod(node,X*side*.787+UP*.486-Z*.267,X*side*.787+UP*1.344-Z*.267,.028,brass)
	rounded_box(node,UP*1.329,Vector3(1.744,.238,.736),WHITE,.079)
	flower(node,Z*.396+UP*1.323,.102,GOLD)
	var tool:=k.group(node,"Press",UP*.148)
	disc(tool,.684,.222,.289,brass)
	disc(tool,.654,.266,.071,IRON)
	disc(tool,.604,.215,.063,ember)
	for i in 3: disc(node,1.435+i*.122,.063,.119,[GREEN,ember,HOT][i],X*.653)

func orchard(node,id:String):
	var small:=id=="orchard"
	var r:=.476 if small else .92
	disc(node,.0,r,.076,OAK)
	disc(node,.052,r*.862,.067,GREEN)
	for j in 12:
		var direction:=radial(TAU*j/12.)
		var p:=direction*.86*r
		var log_piece:=rounded_box(node,p+UP*.128,Vector3(.19*r,.161,.437*r),brass if j%3==0 else WOOD)
		log_piece.rotation.y=-TAU*j/12.
	var preview:Node3D=k.group(node,"OrchardPreview") if small else node
	plant(preview,UP*.106,.972 if small else 2.11 if id=="giantTree" else 1.523,"cherry" if small else "oak")
	if not small:
		disc(node,.106,.239,.193,IRON)
		disc(node,.254,.25,.062,brass)
		for j in 5:
			var p:=radial(j*1.257)*.49
			k.ball(node,p+UP*.233,Vector3(.112,.329,.112),blue)
			plant(node,p+UP*.12,.674)
	else:
		for j in 8:
			var v:=radial(j*2.412)
			k.ball(preview,v*.346+UP*(.87+.12*sin(j)),Vector3(.102,.123,.109),HOT if j%2 else GOLD)

func habitat(node,id:String):
	if id=="fishPond":
		disc(node,.0,.45,.134,"8d966e")
		var fill:=k.group(node,"Basin")
		disc(node,.097,.393,.032,"7b5946")
		disc(fill,.123,.393,.03,WATER_BLUE)
		for j in 14:
			k.ball(node,radial(j*TAU/14.)*.42+UP*.117,Vector3(.215,.088+.076*absf(sin(j)),.168),"b6977e" if j%3 else "dfc6a2")
		flower(fill,UP*.163-X*.225,.086,Color("f69bb2"),UP)
		var fish:=k.group(fill,"Swim",UP*.154)
		k.ball(fish,X*.173,Vector3(.068,.023,.168),HOT)
		k.ball(fish,X*.179+Z*.09,Vector3(.088,.014,.052),GOLD)
		return
	disc(node,.001,.443,.076,"775339")
	disc(node,.069,.43,.031,GREEN)
	match id:
		"beehive":
			for j in 3:
				var y:=.106+j*.165
				rounded_box(node,UP*(y+.078),Vector3(.583,.157,.534),[GOLD,WHITE,GOLD][j])
				k.box(node,UP*(y+.078)+Z*.263,Vector3(.123,.046,.027),OAK)
			rounded_box(node,UP*.63,Vector3(.73,.106,.655),TURQUOISE)
			k.box(node,UP*.164+Z*.314,Vector3(.434,.042,.162),WOOD)
			flower(node,UP*.46+Z*.28,.062,WHITE)
		"mushroomLog":
			var root:=UP*.256+X*.091
			k.rod(node,root-Z*.363,root+Z*.363,.163,OAK)
			for i in 3: k.rod(node,root+Z*(.362+.004*i),root+Z*(.366+.004*i),.135-.037*i,WOOD if i%2 else "c99155")
			var caps:=k.group(node,"Caps",root+UP*.134)
			for j in 10:
				var p:=-UP*.134+Z*(j-5)*.062+X*rand_pattern(j)*.14
				var top:=p+UP*(.15+.06*sin(j))
				k.rod(caps,p,top,.021,WHITE)
				k.ball(caps,top,Vector3(.139,.075,.139),HOT if j%3 else "cd7843")
				for dot in 3:
					k.ball(caps,top+UP*.033+radial(2.094*dot)*.031,Vector3(.018,.011,.018),WHITE)
			k.instance_fittings(caps)
		"wormBin":
			for i in 3: rounded_box(node,UP*(.184+i*.156),Vector3(.687,.175,.67),[WOOD,IRON,WOOD][i])
			rounded_box(node,UP*.606,Vector3(.776,.066,.753),GREEN)
			k.box(node,UP*.686,Vector3(.206,.088,.079),OAK)
			plant(node,X*.291+UP*.084,.488,"fern")
		"butterflyGarden":
			for j in 5: plant(node,radial(j*2.412)*.24+UP*.079,.838,"lupines" if j%2 else "bush")
		_:
			var y:=.133 if id=="hedgehogHouse" else .884
			if y>.2:
				k.rod(node,UP*.085,UP*(y+.06),.067,WOOD)
				plant(node,-X*.124+UP*.076,.921,"fern")
			var home:=k.group(node,"Nest",UP*y)
			rounded_box(home,UP*.214,Vector3(.457,.46,.397),WHITE if id=="birdBox" else WOOD)
			for j in [-1.,1.]:
				var roof:=rounded_box(home,X*j*.153+UP*.476,Vector3(.39,.074,.54),HOT if id=="birdBox" else IRON)
				roof.rotation.z=-j*.43
			var face:=UP*(.132 if y<.2 else .271)+Z*.203
			var d:=Vector3(.24,.24,.033) if y<.2 else Vector3(.207,.063,.033) if id=="batBox" else Vector3(.163,.163,.037)
			k.ball(home,face,d,DARK)
			if id=="birdBox": k.rod(home,face-UP*.138,face-UP*.138+Z*.138,.026,brass)
			if y<.2: plant(node,UP*.12+X*.279,.777,"fern")

const WATER_BLUE="51bcc2"
func rand_pattern(i:int)->float: return sin(float(i*312+10)*.39474)

func pennants(parent:Node3D,w:float,fancy:bool):
	for s in [-1.,1.]:
		var v:Vector3=X*s*(w*.5-.067)
		k.rod(parent,v,v+UP, .027,WOOD)
		k.ball(parent,v+UP,Vector3.ONE*.098,brass)
	var last:=-X*(w*.5-.067)+UP*.967
	var n:=maxi(5,int(7.*w))
	for i in range(1,n+1):
		var t:=float(i)/n
		var p:=X*(t-.5)*(w-.134)+UP*(.967-.113*sin(t*PI))
		k.rod(parent,last,p,.007,OAK)
		var c:String=[HOT,GOLD,GREEN,AIR,"6372b4","9c599a"][i%6] if fancy else [HOT,WHITE,TURQUOISE][i%3]
		var flag:=rounded_box(parent,(p+last)*.5-UP*.078,Vector3(.113,.158,.015),c,.006)
		flag.rotation.z=(p-last).angle_to(X)*signf(p.y-last.y)
		k.ball(parent,(p+last)*.5-UP*.157,Vector3(.111,.082,.015),c)
		last=p

func bowl(node,p:Vector3,r:float):
	k.lathe(node,p,[.0,.0,r*.677,.0,r*.729,r*.21,r*.911,r*.79,r,r*.81,r,r*.97,r*.883,r*.97,r*.842,r*.771,r*.701,r*.16,.0,r*.16],HOT,24)
	disc(node,r*.719,r*.873,r*.072,"54432d",p)

func furnishing(node:Node3D,id:String,d:Vector2):
	match id:
		"pot","houseplant","pottedtree","topiary","hangingplant":
			bowl(node,Vector3.ZERO,.296)
			if id=="topiary":
				k.rod(node,UP*.19,UP*.667,.04,OAK)
				for j in 9:
					var p:=UP*(.44+.039*j)+radial(2.4*j)*(.206-.015*j)
					plant(node,p,.653,"fern")
			else: plant(node,UP*.235,.771 if id=="pottedtree" else 1.166,"oak" if id=="pottedtree" else "fern" if id=="houseplant" else "bush")
		"flowerbed","trough":
			rounded_box(node,UP*.081,Vector3(d.x-.08,.157,d.y-.09),HOT if id=="trough" else WHITE,.047)
			rounded_box(node,UP*.154,Vector3(d.x-.15,.043,d.y-.16),OAK)
			for j in ceili(d.x*4.):
				plant(node,X*(j*.218-.44*d.x+.11)+UP*.164,.863,"lupines" if j%2 else "bush")
		"cratestack":
			for n in 3:
				var p:=Vector3(-.13+.026*n,.274+n*.39,.132-.172*n)
				var c:=k.model(node,"crate",p-UP*.203,.454,n*.843)
				c.rotation.z=.023*rand_pattern(n)
		"birdbath","catfountain":
			k.lathe(node,Vector3.ZERO,[.0,.0,.289,.0,.29,.039,.19,.103,.111,.12,.057,.39,.141,.45,.389,.519,.421,.593,.379,.616,.329,.578,.0,.49],WHITE,36)
			disc(node,.539,.365,.049,brass)
			disc(node,.584,.35,.021,AIR)
			if id=="catfountain": cat(node,UP*.61,.58)
			else: flower(node,UP*.615+X*.181,.104,Color("ef7088"),UP)
		"stones","pawstones":
			for i in 3:
				var p:=X*(i-1)*.298+Z*.169*cos(i*3.143)
				var stone:=k.ball(node,p,Vector3(.427,.112,.459),"d1b491")
				stone.rotation.y=i*2.412
				if id=="pawstones":
					k.ball(node,p+UP*.05,Vector3(.132,.031,.115),OAK)
					for j in 3:k.ball(node,p+UP*.047+X*(j-1)*.065-Z*.089,Vector3(.05,.026,.064),OAK)
		"catstatue","catbench":
			if id=="catbench": build(node,"bench");cat(node,Vector3(.244,.291,.11),.661)
			else: disc(node,.0,.276,.134,WHITE);cat(node,UP*.14,1.)
		"bunting","rainbowbunting": pennants(node,d.x,id=="rainbowbunting")
		"rug","roundrug","bigrug","hallrunner","patternrug":
			var mat:=TURQUOISE if id!="patternrug" else HOT
			if id=="roundrug":
				disc(node,.009,.469,.011,mat)
				disc(node,.018,.391,.007,WHEAT)
				disc(node,.024,.363,.005,mat)
				flower(node,UP*.034,.21,WHITE,UP)
			else:
				for j in 3: rounded_box(node,UP*(.017+.006*j),Vector3(d.x-.121-.069*j,.009,d.y-.094-.069*j),mat if j%2==0 else "f0b968",.004)
				for i in range(-3,4):
					var v:=X*(i*.094*d.x)
					rounded_box(node,v+UP*.037,Vector3(.057,.007,.057),WHITE,.003).rotation.y=PI*.25
				for j in ceili(d.y*12.):
					for v in [-1.,1.]:
						var p:Vector3=X*v*(d.x*.5-.037)+UP*.021+Z*(j*.077-d.y*.46+.041)
						k.box(node,p,Vector3(.109,.012,.031),WHEAT)
		"armchair","cushions":
			if id=="armchair":
				rounded_box(node,UP*.227,Vector3(.711,.328,.743),TURQUOISE,.128)
				rounded_box(node,UP*.562-Z*.246,Vector3(.759,.586,.245),TURQUOISE,.109)
				for v in [-1.,1.]:
					rounded_box(node,UP*.398+X*v*.306,Vector3(.162,.341,.694),TURQUOISE,.083)
			for j in 2:
				var pillow:=k.ball(node,Vector3(.177*(2*j-1),.453 if id=="armchair" else .113,.045),Vector3(.443,.217,.383),GOLD if j else HOT)
				pillow.rotation=Vector3(-.357,.67*j,.154+j*.26)
		"stool","diningtable","sidetable","table":
			var stool:=id=="stool"
			var h:=.353 if stool else .551
			var round_top:=stool or id=="sidetable"
			var w:=.412 if round_top else d.x-.19
			for j in 4:
				var p:=Vector3(.36*w*(1-2*(j%2)),0,(.15 if round_top else .28)*(1-2*int(j/2)))
				k.rod(node,p*1.13,p+UP*h,.032,timber)
			if round_top: disc(node,h,.296 if stool else .383,.079,WOOD)
			else: rounded_box(node,UP*h,Vector3(d.x-.08,.097,d.y-.089),WOOD)
			if not stool:
				bowl(node,UP*(h+.059),.1)
				plant(node,UP*(h+.137),.458)
		"bookshelf","wallshelf":
			var w:=d.x-.146
			var count:=1 if id=="wallshelf" else 4
			for i in count:
				var p:=UP*(.063+i*.31)
				rounded_box(node,p,Vector3(w,.052,.294),WOOD)
				for j in floori(w/.08)-1:
					var a:float=.163+.043*rand_pattern(j+i*40)
					var color:String=[WHITE,HOT,IRON,TURQUOISE,GOLD][(j*2+i)%5]
					rounded_box(node,p+X*(j*.081-w*.5+.107)+UP*(a*.5+.025),Vector3(.076,a,.16),color,.012)
			if count>1:
				for j in [-1.,1.]: rounded_box(node,X*w*.48*j+UP*.639,Vector3(.067,1.271,.303),timber)
				rounded_box(node,UP*1.263,Vector3(w+.042,.087,.341),WOOD)
		"coatstand":
			disc(node,.0,.278,.069,OAK)
			k.rod(node,UP*.066,UP*1.3,.04,WOOD)
			for j in 5:
				var end:=radial(j*2.413)*.218+UP*1.239
				k.rod(node,UP*1.084,end,.026,WOOD)
				k.ball(node,end,Vector3.ONE*.083,brass)
			k.ball(node,UP*.841+Z*.157,Vector3(.327,.678,.139),TURQUOISE)
		"clock","wallclock":
			var off:=.0 if id=="wallclock" else .81
			if off>0.:
				rounded_box(node,UP*.453,Vector3(.393,.872,.266),WOOD,.059)
				rounded_box(node,UP*.326+Z*.139,Vector3(.268,.469,.026),OAK)
				k.ball(node,UP*.262+Z*.172,Vector3(.17,.174,.066),brass)
			var clock:=k.group(node,"Face",UP*(off+.193))
			clock.rotation.x=PI*.5
			disc(clock,.0,.264,.113,OAK)
			disc(clock,.099,.239,.046,brass)
			disc(clock,.13,.213,.023,WHITE)
			k.rod(clock,UP*.16,UP*.16-Z*.177,.016,IRON)
			k.rod(clock,UP*.16,UP*.16+X*.092+Z*.039,.013,IRON)
		"picture","photoframe","mirror","curtains","pennant":
			if id=="curtains":
				k.rod(node,X*-.627+UP*.42,X*.627+UP*.42,.021,brass)
				for s in [-1.,1.]:
					for j in 5:
						k.ball(node,X*(.263+.053*j)*s,Vector3(.112,.858,.112),TURQUOISE if j%2 else "49948b")
			elif id=="pennant":
				rounded_box(node,Vector3.ZERO,Vector3(.398,.568,.036),HOT)
				flower(node,Z*.041,.135,brass)
			else:
				rounded_box(node,Vector3.ZERO,Vector3(.767,.549,.083),WOOD)
				rounded_box(node,Z*.043,Vector3(.694,.48,.03),brass)
				rounded_box(node,Z*.06,Vector3(.641,.424,.016),"a2c9c3" if id=="mirror" else WHITE)
				if id!="mirror": flower(node,Z*.086,.146,GREEN)
		"festoon","fairylights","paperlanterns","glasslanterns","stringlights":
			pennants(node,1.,true)
		_: lamp(node,id)

const WHEAT="e8b976"

func cat(node,p:Vector3,size:float):
	var sitter:=k.group(node,"Sun cat",p)
	sitter.scale=Vector3.ONE*size
	k.ball(sitter,UP*.196,Vector3(.323,.448,.327),brass)
	k.ball(sitter,UP*.487,Vector3(.437,.373,.362),brass)
	for s in [-1.,1.]:
		var ear:=k.ball(sitter,Vector3(.129*s,.621,.0),Vector3(.112,.215,.142),brass)
		ear.rotation.z=-s*.269
		k.ball(sitter,Vector3(s*.084,.5,.161),Vector3(.035,.049,.034),DARK)
		k.ball(sitter,Vector3(s*.086,.053,.126),Vector3(.14,.12,.174),brass)
	k.ball(sitter,Vector3(0,.45,.18),Vector3(.05,.029,.02),OAK)
	k.ball(sitter,Vector3(.152,.198,-.079),Vector3(.096,.396,.102),brass).rotation.z=-.495

func lamp(node,id:String):
	var h:float={"lamppost":1.396,"parklamp":1.473,"solarlamppost":1.493,"floorlamp":1.14,"tablelamp":.263,
		"goldlantern":.56,"pathlight":.32,"solarstake":.453,"glowpod":.167,"uplight":.106,"porchlight":.215,"lantern":.23}.get(id,.237)
	var r:=.109 if h>.5 else .085
	disc(node,.0,r*1.34,.071,IRON)
	k.lathe(node,Vector3.ZERO,[r,.054,r,.138,r*.76,.182,.027,.21,.023,h,r*.81,h+.057],brass,20)
	var p:=UP*h
	var element:=k.group(node,"Glass",p)
	k.ball(element,UP*.159,Vector3(1.76,2.316,1.76)*r,light)
	for j in 5:
		var dir:=radial(j*1.256)
		k.rod(element,dir*r*.782+UP*.039,dir*r*1.12+UP*.284,.009,brass)
	k.lathe(element,Vector3.ZERO,[r*1.35,.262,r*1.38,.29,.033,.38,.0,.41],IRON if id!="goldlantern" else brass,20)
	k.ball(element,UP*.415,Vector3.ONE*.053,brass)
	if id.begins_with("solar"):
		rounded_box(element,UP*.435,Vector3(.286,.028,.243),"294485").name="Sunplate"

func bulb(parent:Node3D,id:String,top:Vector3,lit:Material,index:int):
	var size:=.026 if id=="fairylights" else .067 if id=="festoon" else .081
	var s:=size*1.97
	var p:=top-UP*(s+.025*sin(index*1.563))
	k.rod(parent,top,p+UP*s*.38,.007,IRON,false)
	k.rod(parent,p+UP*s*.283,p+UP*s*.507,.024,brass,false)
	if id=="paperlanterns":
		k.ball(parent,p,Vector3(s*1.3,s*1.45,s*1.3),lit,false)
		for j in 5:
			var y:=(j-2)*.247
			var r:=sqrt(1.-pow(y/.731,2.))*s*.65
			disc(parent,p.y+y*s,r,.007,HOT,Vector3(p.x,0,p.z))
		k.rod(parent,p-UP*s*.66,p-UP*s*1.084,.013,HOT,false)
	elif id=="glasslanterns":
		rounded_box(parent,p,Vector3(.132,.189,.132),lit,.025)
		for j in 4:
			var corner:=radial(.785+PI*.5*j)*.086
			k.rod(parent,p+corner-UP*.105,p+corner+UP*.105,.006,IRON,false)
		disc(parent,-.107,.107,.029,IRON,p)
		disc(parent,.092,.116,.031,brass,p)
	else: k.ball(parent,p,Vector3(s,1.136*s,s),lit,false)

# Combine an assembly of opaque pieces under one moving joint. The shader
# can work in the joint's space, so wood grain turns with the blades.
# This accepts only plain solid finishes. Materials on complex models stay
# intact, as do lights and other nodes outside this mount.
func forge(mount:Node3D,paint:ShaderMaterial,radius:=48.)->MeshInstance3D:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count:=0
	var inverse:=mount.global_transform.affine_inverse()
	for part in mount.find_children("*","MeshInstance3D",true,false):
		var mat:Material=part.material_override
		if not mat is StandardMaterial3D or mat.albedo_color.a<.999: continue
		var xf:Transform3D=inverse*part.global_transform
		var n:=xf.basis.inverse().transposed()
		st.set_color(mat.albedo_color)
		st.set_uv(Vector2(mat.roughness,mat.metallic))
		for s in part.mesh.get_surface_count():
			var a:Array=part.mesh.surface_get_arrays(s)
			var vertices:PackedVector3Array=xf*a[Mesh.ARRAY_VERTEX]
			var normals:PackedVector3Array=a[Mesh.ARRAY_NORMAL]
			for i in vertices.size():
				st.set_normal((n*normals[i]).normalized())
				st.add_vertex(vertices[i])
			var indices:PackedInt32Array=a[Mesh.ARRAY_INDEX]
			if indices.is_empty():
				for i in vertices.size(): st.add_index(i+count)
			else:
				for index in indices: st.add_index(index+count)
			count+=vertices.size()
		part.free()
	if count==0: return null
	var fixed:=k.mesh(mount,st.commit(),Vector3.ZERO,paint)
	fixed.set_layer_mask_value(4,true)
	fixed.visibility_range_end=radius
	return fixed
