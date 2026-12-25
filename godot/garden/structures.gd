extends Node3D
const Light:=preload("res://garden/light.gd")

const Ground = preload("res://garden/terrain.gd")
const Kit = preload("res://garden/kit.gd")
const Arbor = preload("res://garden/arbor.gd")
const Meadow = preload("res://plants/meadow.gd")
const UP = Vector3.UP
const BRASS="cf9639"
const TILE="efe5cc"
var kit:Kit
var ground:Ground
var trellis:=Arbor.new()
var depot:=preload("res://world/depot.gd").new()
var potting_shed:Node3D
var benches:=[]
var crates:={}
var obstacles:=[]
var passages:={}
var briars:ShaderMaterial
var lintel_bounds:Dictionary
var shaft_bounds:Dictionary
var panel:Node3D
var light:OmniLight3D
var bollards:=[]
var kerbstone:ShaderMaterial
var kerbs:MeshInstance3D
var lantern:StandardMaterial3D
var glass:MeshInstance3D
var glow_card:MeshInstance3D
var glow_scale:=1.
var wood:ShaderMaterial
var clock:=INF
var pages:=[]
var live_island:=false
var trim:StandardMaterial3D
var pigment:ShaderMaterial
var shader_time:=0.

func obstacle(center:Vector3,w:float,d:float,top:float,label:String,rounding:float=0.,walk:bool=true):
	obstacles.append({"p":center,"r":Vector2(w,d)*.5,"h":top,"name":label,"round":rounding,"walk":walk})

func surface_distance(p:Vector3,b:Dictionary)->float:
	var v:Vector2=Vector2(p.x-b.p.x,p.z-b.p.z).abs()-b.r+Vector2.ONE*b.round
	return v.max(Vector2.ZERO).length()+minf(0.,maxf(v.x,v.y))-b.round

func open_at(p:Vector3)->bool:
	if p.x<.71 or p.x>15.29 or p.z<.71 or p.z>15.67: return false
	if Ground.pond_dist(Vector2(p.x,p.z))<.13: return false
	for b in obstacles:
		if b.walk and surface_distance(p,b)<.172: return false
	return true

# Low pieces block Bloombot only while they pass through the space it
# occupies. Take the section below the aerial from the animated post itself.
func fallen_joinery():
	var lintel:=trellis.south_lintel
	var lowest:=lintel.position.y-lintel.scale.y*.5
	lintel_bounds.p=lintel.position
	lintel_bounds.h=lowest+lintel.scale.y
	lintel_bounds.bottom=lowest
	lintel_bounds.walk=lowest<.84
	var post:=trellis.loose_post
	var base:=post.position
	var axis:=post.transform.basis.y
	var span:=minf(1.25,maxf(.0,.89-base.y)/maxf(.001,axis.y))
	shaft_bounds.p=base+axis*span*.5
	shaft_bounds.r.x=absf(axis.x)*span*.5+.082
	shaft_bounds.h=base.y+axis.y*span+.096
	shaft_bounds.walk=absf(axis.x)>.01

# Merge the fixed hedge into cullable sections. Its linear vertex colours
# and flexible leaves share the same material as all the other sections.
func bank_draw(nodes:Array,material:ShaderMaterial):
	var verts:=PackedVector3Array()
	var normals:=PackedVector3Array()
	var colors:=PackedColorArray()
	var indices:=PackedInt32Array()
	for n in nodes:
		for child in n.find_children("*","MeshInstance3D",true,false):
			var transform_local:Transform3D=child.global_transform
			var a=kit.mould(child.mesh)
			var offset:=verts.size()
			verts.append_array(transform_local*a[Mesh.ARRAY_VERTEX])
			colors.append_array(a[Mesh.ARRAY_COLOR])
			var basis:=transform_local.basis.orthonormalized()
			for normal in a[Mesh.ARRAY_NORMAL]: normals.append(basis*normal)
			for k in a[Mesh.ARRAY_INDEX]: indices.append(offset+k)
		n.free()
	nodes.clear()
	var fields:=[]
	fields.resize(Mesh.ARRAY_MAX)
	fields[Mesh.ARRAY_VERTEX]=verts
	fields[Mesh.ARRAY_COLOR]=colors
	fields[Mesh.ARRAY_NORMAL]=normals
	fields[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields)
	kit.mesh(self,mesh,Vector3.ZERO,material).name="Bramble bank"

# Leafy canes cover the thorns on the garden side. They wake outwards from
# the fountain, and use the same leaves and flowers as the beds.
func dress(green:Meadow,mid:Vector3,inward:Vector3,along:Vector3,height:float):
	var wave:=Vector2(mid.x-8.,mid.z-8.).length()*.154
	for n in 14:
		var foot:=mid+along*(n-6.5)*.077+inward*green.rand(.02,.24)
		var top:=foot+UP*height*green.rand(.4,1.35)+inward*green.rand(.12,.42)+along*green.rand(-.16,.16)
		var cane:=green.arc(foot,foot+UP*height*.5,top-inward*.1+UP*.09,top,10)
		var from:=wave+green.rand(.0,.4)
		green.stem(cane,.0085,.003,Color("5d6b2c"),from,.62,5,.0,.3)
		for j in range(1,11):
			var when:=from+green.length_of(cane.slice(0,j+1))/.62
			for hand in ([-1.,1.] if j%2 else [1.]):
				var ray:Vector3=(inward*green.rand(.25,1.)+along*hand*green.rand(.35,1.)+UP*green.rand(-.35,.6)).normalized()
				var long:=green.rand(.12,.2)
				green.blade(cane[j],ray*long,long*green.rand(.3,.38),Color(green.pick(["3f7d2b","4f8f2c","639a2b","77a932","45832f"])),when,.7,1,green.rand(.06,.17),.3+j*.02,5,Vector3.ZERO,.03*j)
		if n%4==1:
			var tone:=Color(green.pick(["f0579a","fff8ea","f8607c","ee82cc"]))
			green.rays(cane[-1],(inward+UP*.7).normalized(),green.rand(.062,.085),8,.23,.15 if tone.s<.2 else .5,tone,Color("ffb91f"),.24,from+height/.62+.4,.3)

func hedge():
	var mat:=kit.shader("garden/heritage")
	var timber:=[]
	briars=Meadow.growth(1e6 if live_island else -100.)
	var plot:=[]
	var rows:=0
	for row in ground.plan.hedges:
		var origin:=Vector3(row[0],-.046,row[1])
		var yaw:float=row[2]
		var cell:=Vector2i(int(row[0]),-1 if row[1]<8 else 16) if yaw==.0 else Vector2i(-1 if row[0]<8 else 16,int(row[1]))
		if passages.has(cell): continue
		var inward:=Vector3(0,0,1 if row[1]<8 else -1) if yaw==0. else Vector3(1 if row[0]<8 else -1,0,0)
		var offset:=Vector3.RIGHT.rotated(UP,yaw)
		timber.append(kit.model(self,"park/thorn"+str(int(row[3])),origin,row[4],yaw))
		var mid:=origin+offset*.5
		plot.append([mid,inward,offset.normalized(),.55+.45*row[5]])
		ground.stamp(mid,.92,.92,.86)
		if timber.size()>=6: bank_draw(timber,mat)
		rows+=1
		if rows%4==0:
			grow_hedge(plot,6199+rows,"Hedge%d"%rows)
			plot=[]
	if timber.size()>0: bank_draw(timber,mat)
	grow_hedge(plot,6203+rows/4*4,"Hedge end")

# A stretch of hedge grows on another core, and is planted once the rest stands.
var stretches:=[]
func grow_hedge(plot:Array,code:int,label:String):
	var green:=Meadow.new(code)
	green.levels=true
	stretches.append([green,label,Meadow.hire(func():
		for part in plot: dress(green,part[0],part[1],part[2],part[3])
		green.press())])

func plant_hedges():
	for part in stretches:
		WorkerThreadPool.wait_for_task_completion(part[2])
		part[0].bake(self,part[1],briars)
	stretches.clear()

func solar():
	var center:=Vector3(5.5,.0,5.5)
	var foot:=kit.group(self,"Sun tracker",center)
	# A low, flared clutch leaves clearance for the far corner at dusk.
	var verdigris:=kit.shader("world/patina",{"paint":Color("286962"),"running":.67})
	var bronze:=kit.shader("world/patina",{"paint":Color("c77a3c"),"brass":.59,"running":.615})
	kit.lathe(foot,Vector3.ZERO,[.0,.014,.356,.014,.393,.041,.395,.073,.366,.104,.273,.115,.235,.141,.193,.166,.193,.197,.0,.197],verdigris,16)
	kit.lathe(foot,Vector3.ZERO,[.178,.182,.184,.242,.152,.279,.099,.316,.082,.522,.094,.597,.076,.653],TILE,28)
	for band in [[.062,.397,.028,bronze],[.114,.295,.017,trim],[.183,.21,.032,bronze],[.232,.197,.028,verdigris],[.289,.143,.014,trim],[.46,.104,.052,verdigris],[.533,.105,.03,trim]]:
		kit.rod(foot,UP*band[0],UP*(band[0]+band[2]),band[1],band[3])
	for i in 8:
		var v:=Vector3.RIGHT.rotated(UP,TAU*i/8.)
		kit.rod(foot,v*.338+UP*.086,v*.338+UP*.119,.025,trim,false)
		kit.rod(foot,v*.122+UP*.294,v*.084+UP*.515,.011,bronze,false)
		if i%2==0:kit.rod(foot,v*.269+UP*.105,v*.181+UP*.221,.028,bronze)
	kit.ball(foot,UP*.66,Vector3(.206,.206,.206),"584b43")
	kit.instance_fittings(foot)
	panel=kit.group(foot,"Photovoltaic panel",UP*.66)
	# The hinges and heat sink are visible from beneath the arbor. The
	# rotating assembly shares the cell's normal and clears the pedestal.
	var patina:=kit.paint("276260")
	var gasket:=kit.paint("433933")
	kit.box(panel,Vector3(0,.068,0),Vector3(.986,.076,.686),TILE)
	kit.box(panel,Vector3(0,.096,0),Vector3(.992,.014,.692),trim,false)
	kit.box(panel,Vector3(0,.108,0),Vector3(.936,.012,.633),gasket,false)
	kit.box(panel,Vector3(0,.026,0),Vector3(.908,.013,.605),patina,false)
	for side in [-1.,1.]:
		var shift:Vector3=Vector3.RIGHT*.217*side
		kit.box(panel,shift+UP*.011,Vector3(.036,.039,.643),trim)
		kit.rod(panel,Vector3.ZERO,shift,.084,gasket)
		kit.rod(panel,shift,shift*1.17,.114,trim)
		kit.rod(panel,shift*1.17,shift*1.24,.063,patina)
		for j in [-1.,1.]:
			var end:=Vector3(.44*side,.018,j*.274)
			kit.rod(panel,end+UP*.01,end-UP*.016,.034,trim,false)
			kit.rod(panel,shift-UP*.03,shift+Vector3(0,.0,j*.23),.025,TILE,false)
		for j in 5:
			var p:=Vector3((.284+.033*j)*side,.012,0)
			kit.box(panel,p,Vector3(.013,.024,.412-.031*j),"73948a",false)
	var wire:=preload("res://plants/sprout.gd").arc(Vector3(.319,.01,.16),Vector3(.27,-.152,.209),Vector3(.15,-.132,.15),Vector3(.115,0,0),11)
	for j in range(1,wire.size()):
		kit.rod(panel,wire[j-1],wire[j],.013,"66391b",false)
	var deep_blue:=kit.paint("204d87").duplicate()
	deep_blue.roughness=.28
	deep_blue.metallic=.21
	for i in 6:
		for j in 4:
			kit.box(panel,Vector3((i-2.5)*.152,.116,(j-1.5)*.151),Vector3(.144,.012,.141),deep_blue)
	kit.instance_fittings(panel)
	obstacle(center,.75,.73,.97,"Solar",.067)
	ground.stamp(center,.78,.78,.79)

func salvage():
	for row in ground.plan.piles:
		var index:=int(row.z)*16+int(row.x)
		var p:=ground.center(index)
		var size:float={"small":.90,"medium":1.15,"large":1.45}[row.size]
		var units:int={"small":6,"medium":12,"large":24}[row.size]
		var yaw:float=row.yaw
		if row.model=="broken-pot":
			yaw=sin(yaw)*.49
		if row.model=="rubble-pile":
			size=minf(1.21,size)
			yaw=(yaw-PI)*.29
		var node:Node3D=depot.place(kit,self,row,p,minf(size,1.21),yaw,pigment)
		var id:String=row.id
		node.name=id
		obstacle(p,.61*size,.55*size,.56,id,.14)
		crates[id]={"p":p,"model":node,"index":index,"kind":row.material,"remaining":units,"total":units,"id":id,"yaw":yaw}
		ground.stamp(p,.69*size,.58*size,.58)
	for p in [Vector3(4.5,0,13.5),Vector3(14.5,0,9.5)]:
		if live_island and p.z>10: continue
		if not live_island:pages.append(kit.model(self,"journal-page-post",p,.7,-2.09 if p.z>10 else -2.61))
		obstacle(p,.49,.36,.74,"Journal",.1)
		ground.stamp(p,.63,.66,.53)

# Rest is called between the longer pieces of work, so the title can be drawn.
func setup(floor_mesh:Ground,tools:Kit,rest:=func(): pass):
	kit=tools
	ground=floor_mesh
	trim=kit.paint("ecc875").duplicate()
	trim.metallic=.42
	trim.roughness=.33
	trellis.sow()
	hedge()
	await rest.call()
	add_child(trellis)
	trellis.name="Pergola"
	trellis.build(kit)
	for p in trellis.posts:
		obstacle(p,.23,.23,1.27,"Column",.02)
		ground.stamp(p,.33,.33,.85)
	obstacle(Vector3(4,0,8),4.44,2.37,1.64,"Rafters",.09,false)
	obstacle(trellis.south_lintel.position,4.3,.09,.10,"South lintel",.018)
	lintel_bounds=obstacles.back()
	obstacle(trellis.loose_post.position,1.25,.165,.2,"Broken post",.07)
	shaft_bounds=obstacles.back()
	await rest.call()
	fallen_joinery()
	await rest.call()
	var shed:=Vector3(3.5,0,3.5)
	pigment=kit.shader("garden/heritage",{"stems":.0,"weathering":1.})
	potting_shed=kit.model(self,"park/potting-shed",shed)
	for m in potting_shed.find_children("*","MeshInstance3D",true,false): m.material_override=pigment
	obstacle(shed,2.85,2.91,1.91,"Shed",.1)
	ground.stamp(shed,2.47,2.43,.91)
	kit.model(self,"workbench",Vector3(5.5,0,3.5),.65,PI*.5)
	obstacle(Vector3(5.5,0,3.5),.57,.82,.82,"Workbench",.065)
	await rest.call()
	kit.model(self,"bandstand",Vector3(12,0,3),.58)
	gild(Vector3(12,0,3),.58)
	obstacle(Vector3(12,0,3),1.87,1.87,2.08,"Bandstand",.915)
	ground.stamp(Vector3(12,0,3),1.69,1.69,.9)
	kit.model(self,"barrel",Vector3(1.5,0,1.5),.62)
	obstacle(Vector3(1.5,0,1.5),.48,.48,.72,"Barrel",.23)
	ground.stamp(Vector3(1.5,0,1.5),.55,.54,.79)
	await rest.call()
	wood=kit.finish(kit.paint("875029"),false,Vector3(1.,.3,.4)).duplicate()
	for row in ground.plan.props:
		if row.prop!="bench": continue
		var p:=Vector3(row.at[0]+.5,0.,row.at[1]+.5)
		var seat:=kit.model(self,"bench",p-UP*.05,.58,.12)
		for part in seat.find_children("*","MeshInstance3D",true,false):
			for j in part.mesh.get_surface_count():
				if "kraft" in part.mesh.surface_get_material(j).resource_name.to_lower():
					part.set_surface_override_material(j,wood)
		benches.append([seat,p])
		obstacle(p,.836,.38,.54,"Bench",.07)
		ground.stamp(p,.74,.53,.89)
		var pot:=p+Vector3(.57,0,-.04)
		# A round stone urn with a rolled lip.
		kit.lathe(self,pot,[.092,-.01,.095,.018,.084,.03,.082,.04,.112,.072,.134,.112,.139,.142,.133,.158,.147,.166,.151,.178,.146,.189,.13,.191,.122,.182],"dccab2",32)
		kit.lathe(self,pot,[.126,.176,.06,.186,.0,.189],"4c3423",24)
		obstacle(pot,.23,.23,.31,"Planter")
		ground.stamp(pot,.29,.29,.68)
	await rest.call()
	var post:=Vector3(4.5,0,12.5)
	var lamp:=kit.model(self,"lamp-post",post,.44)
	# A little rail across the old finial, just wide enough for two feet.
	kit.rod(self,post+UP*1.127,post+UP*1.164,.018,"87542b",false)
	kit.rod(self,post+Vector3(0,1.16,-.064),post+Vector3(0,1.16,.064),.015,trim,false)
	obstacle(post,.21,.21,1.22,"Lamp",.098)
	ground.stamp(post,.39,.4,.74)
	Light.fitting(lamp)
	lantern=kit.bright("ffab4a",.0)
	for piece in lamp.find_children("*","MeshInstance3D",true,false):
		for j in piece.mesh.get_surface_count():
			var id:String=piece.mesh.surface_get_material(j).resource_name.to_lower()
			if "lit" in id: piece.set_surface_override_material(j,lantern)
			elif "gold" in id: piece.set_surface_override_material(j,kit.paint("a36530"))
	glow_card=kit.mesh(self,QuadMesh.new(),post+UP*.965,kit.shader("play/dew",{"tint":Color("ffbf67"),"soft":1.,"strength":1.}),false)
	glow_card.scale=Vector3.ONE*1.39
	light=kit.put(self,OmniLight3D.new(),post+UP*.968)
	light.light_color=Color("ffc88a")
	light.omni_range=4.6
	light.add_to_group("lamplight")
	light.light_energy=0
	await rest.call()
	path_lights()
	await rest.call()
	solar()
	salvage()
	obstacle(Vector3(8,0,8),2.38,2.38,1.51,"Fountain",1.19)
	ground.stamp(Vector3(8,0,8),1.869,1.869,.91)
	plant_hedges()

func repair(t:float,source:=Vector3(5,0,9)):
	if clock<INF: return
	clock=t
	trellis.restore(t,source)

func update(now:float,day:float,sun:Vector3):
	if ground.recut:
		if masons>=0: masonry()
		else:
			ground.recut=false
			hire()
	elif masons>=0: masonry()
	trellis.seek(now)
	if now>=clock and (lintel_bounds.walk or shaft_bounds.walk): fallen_joinery()
	panel.quaternion=Quaternion(UP,sun.normalized())
	var k:=smoothstep(.0,1.33,now-clock)
	light.light_energy=Light.LAMP*lerpf(.0,3.1,k*(1.-day))
	var lit:=k*(1.-day)
	# A mended lamp keeps a warm glow by day.
	lantern.emission_energy_multiplier=maxf(Light.GLASS*lit*3.1,k*.85)
	for lamp in bollards: lamp.light_energy=Light.LAMP*maxf(lit*1.9,k*.35)
	kerbstone.set_shader_parameter("lit",lit)
	lantern.albedo_color=Color("b48858").lerp(Color("ffcf86"),maxf(lit,.8*k))
	glow_card.visible=lit>.01
	glow_card.material_override.set_shader_parameter("strength",1.87*lit*glow_scale)
	wood.set_shader_parameter("tint",Color("634126").lerp(Color("a3622f"),k))
	for b in benches:
		b[0].position=b[1]-UP*.05*(1.-k)
		b[0].rotation.y=.12*(1.-k)

func path_lights():
	var walk:=kit.group(self,"Garden lanterns")
	Meadow.posts.clear()
	for site in [Vector2(2.67,9.79),Vector2(4.86,9.76),Vector2(9.02,10.25),Vector2(10.91,6.85),Vector2(5.97,6.89),Vector2(1.21,13.61)]:
		var p:=Vector3(site.x,0,site.y)
		ground.stamp(p,.28,.28,.6)
		Meadow.posts.append(site)
		kit.lathe(walk,p,[.121,-.046,.121,.041,.114,.054,.08,.067,.063,.105,.044,.28,.081,.309,.084,.327,0.,.327],"453533",20)
		kit.lathe(walk,p,[.088,.312,.093,.326,.086,.344,.077,.353,.068,.353],"df9b39",20)
		kit.lathe(walk,p,[.069,.341,.076,.375,.077,.468,.07,.497],lantern,20)
		kit.lathe(walk,p,[.091,.487,.098,.503,.088,.519,.054,.542,.022,.549,.014,.574,0.,.581],"cb8532",20)
		for a in 4:
			var q:=p+Vector3(.076,0,0).rotated(UP,a*PI*.5)
			kit.rod(walk,q+UP*.341,q+UP*.497,.01,"553623",false)
		var lamp:=OmniLight3D.new()
		kit.put(self,lamp,p+UP*.43)
		lamp.light_color=Color("ffbf7a")
		lamp.omni_range=3.7
		lamp.add_to_group("lamplight")
		lamp.omni_attenuation=1.25
		lamp.distance_fade_enabled=true
		lamp.distance_fade_begin=16.
		lamp.distance_fade_length=5.
		bollards.append(lamp)
	edging()
	kit.instance_fittings(walk)
	Light.fitting(walk)

# A stone kerb follows every bed along the paths, in the same curves as the
# ground beneath it. Doorways, seats and water stay open.
# Kerbs are cut again on another thread, then swapped for the old ones whole.
var masons:=-1
var cutlist:=[]
var beds:=PackedByteArray()
var walks:=PackedByteArray()
func survey():
	beds.resize(256)
	walks.resize(256)
	for i in 256:
		beds[i]=int(ground.is_bed(i))
		walks[i]=int(ground.is_walk(i))

func hire():
	survey()
	Ground.readers+=1
	masons=WorkerThreadPool.add_task(func(): cutlist=quarry())

func masonry():
	if not WorkerThreadPool.is_task_completed(masons): return
	_exit_tree()
	set_kerbs(cutlist)

func _exit_tree():
	if masons<0: return
	WorkerThreadPool.wait_for_task_completion(masons)
	Ground.readers-=1
	masons=-1

func edging():
	kerbstone=kit.shader("garden/kerb",{"state":ground.map})
	survey()
	set_kerbs(quarry())

func set_kerbs(arrays:Array):
	var mesh:=ArrayMesh.new()
	if arrays.size() and arrays[Mesh.ARRAY_VERTEX]!=null: mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	if kerbs: kerbs.mesh=mesh
	else: kerbs=kit.mesh(self,mesh,Vector3.ZERO,kerbstone)
	kerbs.name="Kerbs"

func quarry()->Array:
	const N=128
	var side:=16./N
	var links:={}
	var spots:={}
	var corners:=PackedFloat32Array()
	corners.resize((N+1)*(N+1))
	for z in N+1:
		for x in N+1: corners[z*(N+1)+x]=Ground.soil(x*side,z*side)-.5
	# Trace the line halfway between bed and path, one small square at a time.
	for z in range(1,N-1):
		for x in range(1,N-1):
			var c:=[Vector2(x,z)*side,Vector2(x+1,z)*side,Vector2(x+1,z+1)*side,Vector2(x,z+1)*side]
			var v:=[]
			for q in [Vector2i(x,z),Vector2i(x+1,z),Vector2i(x+1,z+1),Vector2i(x,z+1)]: v.append(corners[q.y*(N+1)+q.x])
			if (v[0]>.0)==(v[1]>.0) and (v[1]>.0)==(v[2]>.0) and (v[2]>.0)==(v[3]>.0): continue
			var cuts:=[]
			for e in 4:
				var f:=(e+1)%4
				if (v[e]>.0)==(v[f]>.0): continue
				var key:Vector3i=[Vector3i(x,z,0),Vector3i(x+1,z,1),Vector3i(x,z+1,0),Vector3i(x,z,1)][e]
				spots[key]=c[e].lerp(c[f],v[e]/(v[e]-v[f]))
				cuts.append(key)
			for n in range(0,cuts.size()-1,2):
				links.get_or_add(cuts[n],[]).append(cuts[n+1])
				links.get_or_add(cuts[n+1],[]).append(cuts[n])
	var used:={}
	var lines:=[]
	var starts:=links.keys().filter(func(k): return links[k].size()==1)+links.keys()
	for begin in starts:
		if used.has(begin): continue
		var line:=PackedVector2Array()
		var here=begin
		while here!=null:
			used[here]=true
			line.append(spots[here])
			var next=null
			for k in links[here]:
				if not used.has(k): next=k
			here=next
		if line.size()>8 and line[0].distance_to(line[-1])<.2: line.append(line[0])
		lines.append(line)
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=909
	for line in lines:
		var run:=PackedVector2Array()
		for p in even(line,.06):
			if edged(p): run.append(p)
			else:
				lay(st,run,rng)
				run=PackedVector2Array()
		lay(st,run,rng)
	return st.commit_to_arrays()

func even(line:PackedVector2Array,step:float)->PackedVector2Array:
	# Two passes of averaging take out the last of the grid.
	for n in 3:
		var calm:=line.duplicate()
		for i in range(1,line.size()-1): calm[i]=(line[i-1]+line[i]*2.+line[i+1])*.25
		line=calm
	var out:=PackedVector2Array([line[0]])
	var left:=step
	for i in range(1,line.size()):
		var a:=line[i-1]
		while a.distance_to(line[i])>=left:
			a=a.move_toward(line[i],left)
			out.append(a)
			left=step
		left-=a.distance_to(line[i])
	return out

func outward(p:Vector2)->Vector2:
	const E=.05
	return -Vector2(Ground.soil(p.x+E,p.y)-Ground.soil(p.x-E,p.y),Ground.soil(p.x,p.y+E)-Ground.soil(p.x,p.y-E)).normalized()

func edged(p:Vector2)->bool:
	var out:=outward(p)
	var inner:=false
	var outer:=false
	for d in [.2,.4,.6]:
		var a:Vector2=p-out*d
		var b:Vector2=p+out*d
		inner=inner or bed(ground.index(Vector3(a.x,0,a.y)))
		var j:=ground.index(Vector3(b.x,0,b.y))
		outer=outer or (j>=0 and walkway(j))
	return inner and outer and Ground.pond_dist(p)>.05

# Cut a run of kerb into stones with a hair of space between them.
func lay(st:SurfaceTool,run:PackedVector2Array,rng:RandomNumberGenerator):
	if run.size()<4: return
	var first:=0
	while first<run.size()-1:
		var last:=mini(run.size()-1,first+rng.randi_range(6,9))
		if run.size()-1-last<4: last=run.size()-1
		stone(st,run.slice(first,last+1),Color("dccab2").lerp(Color("ecdec8"),rng.randf()).srgb_to_linear())
		first=last

const KERB=[[-.075,-.03],[-.075,.082],[-.066,.097],[-.05,.104],[.04,.104],[.058,.096],[.068,.08],[.072,.05],[.072,.05],[.074,.034],[.074,.034],[.076,-.02]]
func stone(st:SurfaceTool,line:PackedVector2Array,tone:Color):
	var n:=KERB.size()
	var rings:=[]
	for i in line.size():
		var out:=outward(line[i])
		var ahead:=Vector2(-out.y,out.x)
		if ahead.dot(line[mini(i+1,line.size()-1)]-line[maxi(i-1,0)])<.0: ahead=-ahead
		var p:=line[i]
		var ends:=[[p,1.]]
		# Each end is rounded over.
		if i==0: ends=[[p+ahead*.004,.86],[p+ahead*.012,.97],[p+ahead*.022,1.]]
		elif i==line.size()-1: ends=[[p-ahead*.022,1.],[p-ahead*.012,.97],[p-ahead*.004,.86]]
		for e in ends:
			var ring:=PackedVector3Array()
			for k in n:
				var o:Vector2=e[0]+out*KERB[k][0]*e[1]
				ring.append(Vector3(o.x,KERB[k][1]*e[1],o.y))
			rings.append([ring,out])
	var flip:=1.
	var a0:Vector3=rings[0][0][4]
	var toward:Vector3=rings[1][0][4]-a0
	var across:Vector3=rings[0][0][5]-rings[0][0][4]
	if across.cross(toward).y<.0: flip=-1.
	for r in rings.size()-1:
		for k in n-1:
			var q:=[rings[r][0][k],rings[r][0][k+1],rings[r+1][0][k+1],rings[r+1][0][k]]
			if q[0].distance_to(q[1])<.0001: continue
			var normal:Vector3=(q[1]-q[0]).cross(q[3]-q[0]).normalized()*flip
			var brass:=1. if k==8 else .0
			var faces:=[0,1,2,0,2,3] if flip<.0 else [0,2,1,0,3,2]
			for f in faces:
				st.set_color(tone)
				st.set_uv2(Vector2(brass,0.))
				st.set_normal(soft(k+(1 if f in [1,2] else 0),rings[r+(1 if f>=2 else 0)][1]))
				st.add_vertex(q[f])
	for r in [0,rings.size()-1]:
		var ring:PackedVector3Array=rings[r][0]
		var face:Vector3=(ring[4]-rings[1 if r==0 else r-1][0][4]).normalized()
		for k in range(1,n-1):
			var tri:=[ring[0],ring[k],ring[k+1]]
			if (tri[1]-tri[0]).cross(tri[2]-tri[0]).dot(face)>.0: tri=[ring[0],ring[k+1],ring[k]]
			for v in tri:
				st.set_color(tone*Color(.8,.8,.8))
				st.set_uv2(Vector2.ZERO)
				st.set_normal(face)
				st.add_vertex(v)

# The normal at one corner of the kerb's section, shared by its two faces.
func soft(k:int,out:Vector2)->Vector3:
	var from:Array=KERB[maxi(0,k-1)]
	var to:Array=KERB[mini(KERB.size()-1,k+1)]
	var side:float=from[1]-to[1]
	var rise:float=to[0]-from[0]
	return Vector3(out.x*side,rise,out.y*side).normalized()

func bed(i:int)->bool:
	return i>=0 and beds[i]>0

func walkway(i:int)->bool:
	return walks[i]>0

# Gold ribs run down the bandstand's dome from the finial to a ring at the eaves.
const DOME:=[[.14,3.235],[.36,3.215],[.6,3.165],[.83,3.09],[1.05,2.99],[1.24,2.885],[1.37,2.79],[1.455,2.68],[1.5,2.55]]
func gild(at:Vector3,scale_m:float):
	var ribs:=kit.group(self,"Gilding",at)
	var gold:=kit.paint("d8982c").duplicate()
	gold.metallic=.3
	gold.roughness=.36
	for i in 8:
		var v:=Vector3.RIGHT.rotated(Vector3.UP,(i+.5)*TAU/8.)
		for j in DOME.size()-1:
			var a:Vector3=(v*DOME[j][0]+Vector3.UP*DOME[j][1])*scale_m
			var b:Vector3=(v*DOME[j+1][0]+Vector3.UP*DOME[j+1][1])*scale_m
			kit.rod(ribs,a,b,.021,gold)
	for i in 48:
		var a:=Vector3.RIGHT.rotated(Vector3.UP,i*TAU/48.)*1.585
		var b:=Vector3.RIGHT.rotated(Vector3.UP,(i+1)*TAU/48.)*1.585
		kit.rod(ribs,(a+Vector3.UP*2.47)*scale_m,(b+Vector3.UP*2.47)*scale_m,.018,gold)
	kit.instance_fittings(ribs,true)
