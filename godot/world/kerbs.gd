extends RefCounted
const Light:=preload("res://garden/light.gd")
## Public plantings stand on the actual tiles. They get out of the way
## when you build, change the paving or choose a garden plot.
const Timber=preload("res://world/joinery.gd")
const Shoot=preload("res://plants/sprout.gd")
const Plant=preload("res://plants/meadow.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
var game
var k
var rows:={}
var designs:={}
var occupied:={}
var pending:={}
var watered:={}
const SkyBeds=preload("res://world/sky_gardens.gd")
const CELESTIAL=["Sun rail","Star chart","Moon flowers"]
const Street=preload("res://world/verges.gd")
const Forest=preload("res://world/forest_floor.gd")
const INLAYS=["Clock face","Star chart"]
const GROVE=["Grove bridge","Grove path","Grove steps","Roots","Woodland"]
# Built things stand straight on a hillside. Beds and paving lie along it.
const STANDING=["Signal","Nursery","Sun rail","Grove bridge"]
const WILD=["Tree pit","Roots","Woodland"]
var copse:=preload("res://world/copse.gd").new()
var lights:=[]
var next_light:=-1.

# Every different bed. The crew builds them before any is planted.
func drawings(root)->Dictionary:
	game=root
	var jobs:={}
	for item in game.land.data.orchards:
		var code:=int(item[2])%5
		jobs[["bed","orchard-"+str(code)]]=orchard.bind(code)
	for item in game.land.data.avenues:
		var kind:String=item[2]
		if not planted(kind): continue
		var key:=Vector2i(item[0],item[1])
		var tag:=drawing(kind,key,int(item[3])%4)
		if not jobs.has(["bed",tag]): jobs[["bed",tag]]=verge.bind(kind,key,int(item[3])%4)
	return jobs

func planted(kind:String)->bool:
	return kind in ["Signal","Furrow","Nursery"] or kind in CELESTIAL or kind in WILD or kind in GROVE or kind in INLAYS

func drawing(kind:String,key:Vector2i,style:int)->String:
	var tag:=kind+str(style)
	if kind in ["Grove bridge","Grove path"] or kind in INLAYS:tag+=str(key)
	if kind=="Sun rail" and posmod(key.y,3)==0:tag+="-lamp"
	return tag

func verge(kind:String,key:Vector2i,style:int)->Array:
	var form:Street=Forest.new() if kind in GROVE else SkyBeds.new() if kind in CELESTIAL else Street.new()
	form.street(kind,key,style)
	var meshes:=[form.take()]
	if form.plant:meshes.append(plants(form.plant))
	if form.produce:meshes.append(plants(form.produce))
	return [meshes,form.glass.take() if form.glass else null]

func setup(root,made:Dictionary):
	game=root
	k=game.k
	for id in made:
		if id[0]!="bed": continue
		if id[1].begins_with("orchard-"): designs[id[1]]=made[id]
		else:
			designs[id[1]]=made[id][0]
			if made[id][1]: designs[id[1]+"-pane"]=made[id][1]
	for item in game.land.data.orchards:
		var key:=Vector2i(item[0],item[1])
		var code:=int(item[2])%5
		var row:=bed(key,"Orchard")
		row.node.rotation.y=item[2]*1.68
		var tag:="orchard-"+str(code)
		display(row,designs[tag])

	for item in game.land.data.avenues:
		var kind:String=item[2]
		if not planted(kind):continue
		var key:=Vector2i(item[0],item[1])
		# A stone ring needs level ground. On a hillside the tree stands in the grass.
		if kind=="Tree pit" and game.land.slope_of(key.x,key.y).length()>.09:continue
		var style:=int(item[3])%4
		var tag:=drawing(kind,key,style)
		if kind in WILD:
			var p:Vector3=game.land.midpoint(key.x,key.y)
			var spin:float=.0 if kind=="Tree pit" else item[3]*2.4
			rows[key]=copse.register(key,kind,style,p,spin)
			rows[key].transform.basis=game.land.lean(key.x,key.y)*rows[key].transform.basis
			continue
		var row:=bed(key,kind)
		if kind=="Signal" and key.y==-24:row.node.rotation.y=PI
		display(row,designs[tag])
		row.finish.set_shader_parameter("instrument",true)
		if kind=="Moon flowers":
			row.dress.set_shader_parameter("moonflowers",true)
			game.towns.pools.mount(row,.312,"9298ff",1.094,.407)
		if kind=="Sun rail" and posmod(key.y,3)==0:
			game.towns.pools.mount(row,.764,"ffb958",1.817,1.217)
		if kind=="Grove bridge" and key.x in [-21,-17]:
			var p:=Vector3(.376 if key.x==-17 else -.376,.54,.42 if key.y==8 else -.42)
			var glow:=OmniLight3D.new()
			glow.light_color=Color("ffba56")
			glow.omni_range=1.91
			glow.omni_attenuation=1.329
			glow.position=p
			glow.visible=false
			row.node.add_child(glow)
			row.lamp=glow
			lights.append(row)
		if kind=="Nursery":
			row.glazing=k.shader("world/panes",{"seed":row.node.position.x*.38})
			var pane:MeshInstance3D=k.mesh(row.node,designs[tag+"-pane"],O,row.glazing,false)
			pane.extra_cull_margin=.73
			pane.visibility_range_end=26.
			pane.set_layer_mask_value(4,true)

	var footings:Node3D=k.group(game.towns,"Footings",O)
	for key in rows:
		if not rows[key].has("node"): continue
		if rows[key].kind in STANDING: rows[key].node.position.y+=game.land.footing(footings,key.x,key.y,.44)
		else: rows[key].node.basis=game.land.lean(key.x,key.y)*rows[key].node.basis
	k.instance_fittings(footings,true,true)
	copse.assemble(game,designs)

func bed(key:Vector2i,kind:String)->Dictionary:
	var p:Vector3=game.land.midpoint(key.x,key.y)
	var row:={"key":key,"node":k.group(game.towns,kind,p),"awake":false,"kind":kind,"since":-INF}
	rows[key]=row
	return row

func display(row:Dictionary,pair:Array):
	row.finish=k.shader("world/street",{"mended":.0,"began":-15.,"seed":row.node.position.x*.38})
	var container:MeshInstance3D=k.mesh(row.node,pair[0],O,row.finish)
	container.visibility_range_end=39.
	container.set_layer_mask_value(4,true)
	if pair.size()<2:return
	row.dress=Plant.growth(1e6,1.367)
	row.green=k.mesh(row.node,pair[1],O,row.dress)
	row.green.visibility_range_end=26.
	row.green.visibility_range_end_margin=1.
	row.green.set_layer_mask_value(4,true)
	row.green.visible=false

	if pair.size()<3:return
	row.ripen=Plant.growth(1e6,1.093)
	row.fruit=k.mesh(row.node,pair[2],O,row.ripen)
	row.fruit.visibility_range_end=21.
	row.fruit.visibility_range_end_margin=1.
	row.fruit.set_layer_mask_value(4,true)
	row.fruit.visible=false

func plants(g:Shoot)->ArrayMesh:
	return g.sheet()

func orchard(code:int)->Array:
	# An unglazed clay belly and a slip-painted lip. Retain the old
	# timber when a tree flowers, including the bare pruned branches.
	var clay:=Timber.new()
	var green:=Plant.new(51+code*551)
	green.levels=true
	var c:String=["ae5030","944223","bf6232","8f3820","ad5632"][code]
	clay.turn(O,[.0,-.025,.197,-.019,.214,.009,.202,.027,.243,.138,.262,.156,.259,.204,.281,.215,.284,.25,.265,.26,.243,.253,.237,.215,.0,.202],c,Timber.OAK,20)
	for h in [.033,.178,.207,.24]:
		clay.rim(Y*h,.209 if h<.1 else .259 if h<.214 else .281,.006,"e8b875",Timber.PORCELAIN,Basis.IDENTITY,20)
	clay.turn(O,[.245,.217,.238,.226,.107,.241,.0,.237],"442421",Timber.OAK,18)
	for i in 15:
		var angle:=i*TAU/15.
		var p:=green.radial(angle)*.251+Y*.143
		clay.board(p,Vector3(.016,.044,.044),"efc285",Timber.PORCELAIN,Basis(Y,-angle)*Basis(X,.774))
	var root:=Y*.23
	var knot:=root+Vector3(.021,.141,.021)
	clay.pin(root-Y*.021,knot,.036,"613824",Timber.OAK,.024)
	clay.pin(knot,knot+Vector3(-.034,.137,.0),.026,"6e3b22",Timber.OAK,.018)
	for i in 6:
		var d:=green.radial(i*2.4)
		var at:=knot if i%2==0 else knot+Vector3(-.034,.136,.0)
		var fork:Vector3=at+d*green.rand(.126,.204)+Y*green.rand(.034,.087)
		var end:Vector3=fork+Y*green.rand(.049,.141)+d*.029
		clay.pin(at,fork,.014,"744328",Timber.OAK,.009)
		clay.pin(fork,end,.009,"6d4023",Timber.OAK,.004)
		clay.pin(fork,fork+d.rotated(Y,.84)*.057+Y*.031,.008,"794627",Timber.OAK,.004)
		green.thicket(end,.427+i*.119,green.rand(.124,.186))
		for n in 3:
			var side:=d.rotated(Y,n*TAU/3.)
			green.daisy(end+side*.037+Y*green.rand(.028,.087),.997+.141*i+.081*n,.056,Color("ffc6b2" if code%2 else "fff9cc"),.167)
		green.thicket(root+d*.148,.119+.069*i,green.rand(.098,.171))
		green.rose(root+d*.188,.287+.13*i,green.rand(.137,.201),Color(green.pick(green.POPPIES)))
		if i%2==1:green.spire(root+d*.194,.221+.107*i,green.rand(.217,.367))
	return [clay.take(),plants(green)]

func irrigate(supplied:Array):
	var next:={}
	for pair in supplied:
		var key:=Vector2i(pair[0],pair[1])
		if rows.has(key):next[key]=bool(pair[2])
	if next==watered:return
	for key in watered:pending[key]=true
	for key in next:pending[key]=true
	watered=next

func plots(data:Dictionary):
	var next:={}
	for plot in data.plots:
		for i in int(plot.size):
			for j in int(plot.size):
				var cell:=Vector2i(plot.x+i,plot.z+j)
				if rows.has(cell):next[cell]=true
	if next==occupied:return
	for a in occupied:pending[a]=true
	for a in next:pending[a]=true
	occupied=next

func illuminate(t:float,eye:Vector3):
	if t>=next_light-.146 and t<next_light:return
	next_light=t+.144
	var dark:=1.-smoothstep(.067,.698,game.sun.day)
	for row in lights:
		var bulb:OmniLight3D=row.lamp
		var near:=1.-smoothstep(36.,107.,eye.distance_squared_to(bulb.global_position))
		var age:=smoothstep(.329,1.339,t-row.finish.get_shader_parameter("began"))
		var close:=1.-smoothstep(.47,2.613,game.hero.position.distance_to(bulb.global_position))
		var intensity:=dark*near*(age if row.awake else 1.-age)*(.873+.661*close)
		bulb.light_energy=Light.LAMP*intensity
		bulb.visible=intensity>.013

func surface(p:Vector3,initial:String)->String:
	var row:Dictionary=rows.get(Vector2i(floori(p.x),floori(p.z)),{})
	if row.is_empty() or not row.has("node") or not row.node.visible:return initial
	if row.kind in ["Grove bridge","Grove path"]:return "wood"
	if row.kind=="Grove steps":return "stone"
	return initial

func potted(key:Vector2i)->bool:
	var row:Dictionary=rows.get(key,{})
	return row.get("kind","")=="Tree pit" and row.clear

func sync(loading:bool):
	if not loading and pending.is_empty():return
	for key in (rows if loading else pending):
		var row:Dictionary=rows[key]
		var cell:Dictionary=game.live.beds.get(key,{})
		var clear:bool=not (occupied.has(key) or cell.get("occupied",false) or cell.has("path"))
		var awake:bool=cell.get("ground","")=="restored"
		var now:float=game.t-(22. if loading else .0)
		if row.has("batch"):
			copse.update(row,awake,clear,cell,now,loading)
			if row.kind=="Tree pit" and game.bloom.trees.has(key):
				game.bloom.trees[key].position.y=row.transform.origin.y+(.087 if clear else .0)
			continue
		clear=clear and cell.get("tree",0)<=0
		row.node.visible=clear
		if row.has("dress"):
			row.dress.set_shader_parameter("parched",.76 if cell.get("wilt",false) else .37 if cell.get("thirsty",false) else .0)
		if row.kind in ["Furrow","Nursery"]:
			var feed:bool=awake and watered.has(key)
			if loading or feed!=row.get("wet",false):
				row.wet=feed
				row.finish.set_shader_parameter("irrigated",feed)
				row.finish.set_shader_parameter("fed_since",now)
			if row.has("fruit"):
				var ready:bool=feed and watered[key]
				if loading or ready!=row.fruit.visible:
					row.fruit.visible=ready
					row.ripen.set_shader_parameter("planted",now)
		if not loading and awake==row.awake:continue
		row.awake=awake
		row.since=now
		row.finish.set_shader_parameter("previous",.0 if awake else 1.)
		row.finish.set_shader_parameter("mended",1. if awake else .0)
		row.finish.set_shader_parameter("began",now)
		if row.has("glazing"):
			for param in ["began","mended","previous"]:row.glazing.set_shader_parameter(param,row.finish.get_shader_parameter(param))
		if row.has("dress"):
			row.green.visible=awake
			row.dress.set_shader_parameter("planted",now)
	pending.clear()
