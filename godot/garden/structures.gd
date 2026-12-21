extends Node3D

const Ground = preload("res://garden/terrain.gd")
const Kit = preload("res://garden/kit.gd")
const Arbor = preload("res://garden/arbor.gd")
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
var lantern:StandardMaterial3D
var glass:MeshInstance3D
var glow_card:MeshInstance3D
var glow_scale:=1.
var wood:StandardMaterial3D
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
			var a=child.mesh.surface_get_arrays(0)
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

func hedge():
	var batch:=[]
	var mat:=kit.shader("garden/heritage")
	var timber:=[]
	briars=kit.shader("garden/heritage",{"opening":1e6 if live_island else -100.})
	for row in ground.plan.hedges:
		var origin:=Vector3(row[0],-.046,row[1])
		var yaw:float=row[2]
		var cell:=Vector2i(int(row[0]),-1 if row[1]<8 else 16) if yaw==.0 else Vector2i(-1 if row[0]<8 else 16,int(row[1]))
		if passages.has(cell): continue
		var inward:=Vector3(0,0,1 if row[1]<8 else -1) if yaw==0. else Vector3(1 if row[0]<8 else -1,0,0)
		var offset:=Vector3.RIGHT.rotated(UP,yaw)
		timber.append(kit.model(self,"park/thorn"+str(int(row[3])),origin,row[4],yaw))
		var mid:=origin+offset*.5
		var height:float=.55+.45*row[5]
		var k:=int(row[5]*100.)%4
		var stem:=mid+inward*.14+UP*height
		batch.append(kit.model(self,"park/briar"+str(k),stem,.83+.38*row[5],yaw))
		batch.append(kit.model(self,"park/briar"+str((k+1)%4),mid+inward*.28,1.25-.32*row[5],yaw))
		batch.append(kit.model(self,"park/briar"+str((k+3)%4),mid+inward*.21+UP*height*.5,1.07,yaw+PI))
		for side in [-1.,1.]:
			var c:Vector3=stem+inward*.09+UP*.25+offset*.23*side
			batch.append(kit.model(self,"park/trailer"+str((k+int(side)+4)%4),c,1.04,atan2(inward.x,inward.z)))
		batch.append(kit.model(self,"park/spray"+str(k),stem+inward*.24+UP*(.24+row[5]*.09),2.2-row[5]*.46,k))
		batch.append(kit.model(self,"park/spray"+str((k+1)%4),mid+inward*.52+UP*.28,1.7,k+1))
		ground.stamp(mid,.92,.92,.86)
		if timber.size()>=6: bank_draw(timber,mat)
		if batch.size()>=32: bank_draw(batch,briars)
	if timber.size()>0: bank_draw(timber,mat)
	if batch.size()>0: bank_draw(batch,briars)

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

func setup(floor_mesh:Ground,tools:Kit):
	kit=tools
	ground=floor_mesh
	trim=kit.paint("ecc875").duplicate()
	trim.metallic=.42
	trim.roughness=.33
	hedge()
	add_child(trellis)
	trellis.name="Pergola"
	trellis.build(kit)
	for p in trellis.posts:
		obstacle(p,.18,.18,1.27,"Column",.02)
		ground.stamp(p,.26,.26,.85)
	obstacle(Vector3(4,0,8),4.44,2.37,1.64,"Rafters",.09,false)
	obstacle(trellis.south_lintel.position,4.3,.09,.10,"South lintel",.018)
	lintel_bounds=obstacles.back()
	obstacle(trellis.loose_post.position,1.25,.165,.2,"Broken post",.07)
	shaft_bounds=obstacles.back()
	fallen_joinery()
	var shed:=Vector3(3.5,0,3.5)
	pigment=kit.shader("garden/heritage",{"stems":.0})
	potting_shed=kit.model(self,"park/potting-shed",shed)
	for m in potting_shed.find_children("*","MeshInstance3D",true,false): m.material_override=pigment
	obstacle(shed,2.85,2.91,1.91,"Shed",.1)
	ground.stamp(shed,2.47,2.43,.91)
	kit.model(self,"workbench",Vector3(5.5,0,3.5),.65,PI*.5)
	obstacle(Vector3(5.5,0,3.5),.57,.82,.82,"Workbench",.065)
	kit.model(self,"bandstand",Vector3(12,0,3),.58)
	obstacle(Vector3(12,0,3),1.87,1.87,2.08,"Bandstand",.915)
	ground.stamp(Vector3(12,0,3),1.69,1.69,.9)
	kit.model(self,"barrel",Vector3(1.5,0,1.5),.62)
	obstacle(Vector3(1.5,0,1.5),.48,.48,.72,"Barrel",.23)
	ground.stamp(Vector3(1.5,0,1.5),.55,.54,.79)
	wood=kit.paint("875029").duplicate()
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
		kit.box(self,pot+UP*.084,Vector3(.263,.168,.263),"cdbba4")
		kit.box(self,pot+UP*.168,Vector3(.292,.03,.292),TILE)
		kit.box(self,pot+UP*.184,Vector3(.24,.014,.24),"543b28")
		obstacle(pot,.23,.23,.31,"Planter")
		ground.stamp(pot,.29,.29,.68)
	var post:=Vector3(4.5,0,12.5)
	var lamp:=kit.model(self,"lamp-post",post,.44)
	# A little rail across the old finial, just wide enough for two feet.
	kit.rod(self,post+UP*1.127,post+UP*1.164,.018,"87542b",false)
	kit.rod(self,post+Vector3(0,1.16,-.064),post+Vector3(0,1.16,.064),.015,trim,false)
	obstacle(post,.21,.21,1.22,"Lamp",.098)
	ground.stamp(post,.39,.4,.74)
	lantern=kit.bright("ffcd81",.0)
	for piece in lamp.find_children("*","MeshInstance3D",true,false):
		for j in piece.mesh.get_surface_count():
			var id:String=piece.mesh.surface_get_material(j).resource_name.to_lower()
			if "lit" in id: piece.set_surface_override_material(j,lantern)
			elif "gold" in id: piece.set_surface_override_material(j,kit.paint("a36530"))
	glow_card=kit.mesh(self,QuadMesh.new(),post+UP*.965,kit.shader("play/dew",{"tint":Color("ffbf67"),"soft":1.,"strength":1.}),false)
	glow_card.scale=Vector3.ONE*1.39
	light=kit.put(self,OmniLight3D.new(),post+UP*.968)
	light.light_color=Color("ffb052")
	light.omni_range=3.46
	light.light_energy=0
	solar()
	salvage()
	obstacle(Vector3(8,0,8),2.38,2.38,1.51,"Fountain",1.19)
	ground.stamp(Vector3(8,0,8),1.869,1.869,.91)

func repair(t:float,source:=Vector3(5,0,9)):
	if clock<INF: return
	clock=t
	trellis.restore(t,source)

func update(now:float,day:float,sun:Vector3):
	trellis.seek(now)
	if now>=clock and (lintel_bounds.walk or shaft_bounds.walk): fallen_joinery()
	panel.quaternion=Quaternion(UP,sun.normalized())
	var k:=smoothstep(.0,1.33,now-clock)
	light.light_energy=lerpf(.0,1.94,k*(1.-day))
	var lit:=k*(1.-day)
	lantern.emission_energy_multiplier=lit*2.5
	lantern.albedo_color=Color("b48858").lerp(Color("fee1a5"),lit+.19*k)
	glow_card.visible=lit>.01
	glow_card.material_override.set_shader_parameter("strength",1.87*lit*glow_scale)
	wood.albedo_color=Color("634126").lerp(Color("995329"),k)
	for b in benches:
		b[0].position=b[1]-UP*.05*(1.-k)
		b[0].rotation.y=.12*(1.-k)
