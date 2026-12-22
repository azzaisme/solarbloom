extends "res://test/borough.gd"
## Save pairs of the same view before repair, in daylight and at night.
const VIEWS={
	"radio":["mast",14.5,-13.5,1.063,Vector3(1.404,.477,2.861)],
	"poles":["mast",13.42,-13.5,.826,Vector3(-2.907,.592,3.222)],
	"row":["mast",18.76,-25.16,.832,Vector3(4.14,1.765,3.92)],
	"lane":["mast",21.28,-26.376,.177,Vector3(-1.321,.666,1.154)],
	"homebird":["homing",-18.5,25.5,.579,Vector3(1.302,.783,1.028)],
	"turn":["homing",-18.5,25.5,.768,Vector3(.914,.396,-1.462)],
	"wing":["homing",-21.5,16.5,.872,Vector3(1.093,.439,.441)],
	"breast":["homing",-21.5,16.5,.966,Vector3(.42,.52,.818)],
	"theway":["homing",-26.5,25.5,.623,Vector3(-.431,.744,1.683)],
	"feather":["homing",-27.5,20.5,.651,Vector3(.399,.641,1.753)],
	"salt":["sealock",-9.5,36.5,.427,Vector3(.617,.596,1.247)],
	"high":["high",-9.5,36.5,.616,Vector3(.497,.476,-1.584)],
	"low":["low",-9.5,36.5,.616,Vector3(.497,.476,-1.584)],
	"tideclock":["sealock",-9.5,36.5,.616,Vector3(.497,.476,-1.584)],
	"tideward":["sealock",-9.5,36.5,.616,Vector3(.497,.476,1.584)],
	"sailor":["sealock",1.5,41.5,.649,Vector3(-1.321,.756,-1.785)],
	"lanterns":["sealock",-7.5,31.5,.61,Vector3(.731,.893,-1.793)],
	"gauge":["cistern",55.5,33.5,.393,Vector3(.519,.54,-1.213)],
	"turbine":["cistern",55.5,33.5,.24,Vector3(.497,.831,1.012)],
	"porcelain":["cistern",55.5,33.5,.389,Vector3(1.399,.609,.686)],
	"valves":["cistern",55.5,32.5,.361,Vector3(-.539,.617,-1.344)],
	"dock":["sealock",-9.5,36.5,.673,Vector3(.737,.542,-1.786)],
	"crest":["cistern",55.5,33.5,.303,Vector3(1.106,1.014,-.152)],
	"basin":["cistern",55.5,33.5,.498,Vector3(1.382,.325,.044)],
	"intake":["cistern",55.5,32.5,.24,Vector3(-.757,.72,1.073)],
	"harbour":["sealock",-8.,40.,1.138,Vector3(-3.123,1.096,4.097)],
	"wet":["cistern",55.5,33.5,.318,Vector3(.617,.692,1.249)],
	"toadstools":["elder",-27.5,-.5,.274,Vector3(.572,.421,.967)],
	"fern":["greenhouse",-51.5,-11.5,.533,Vector3(-.744,.641,1.116)],
	"ivy":["elder",-28.5,-.5,.42,Vector3(-.64,.392,1.237)],
	"nut":["elder",-20.78,7.165,.414,Vector3(1.076,.361,.832)],
	"across":["elder",-18.67,8.,.39,Vector3(-3.071,1.376,1.162)],
	"root":["elder",-21.54,4.416,.423,Vector3(-.742,.421,1.343)],
	"stones":["elder",-19.31,-.487,.337,Vector3(-.643,.842,1.708)],
	"altar":["elder",-19.,7.8,.58,Vector3(.125,1.476,3.27)],
	"wood":["elder",-18.29,.4,1.29,Vector3(-1.089,1.117,4.933)],
	"potted":["clock",46.5,18.5,.396,Vector3(-.62,.297,.977)],
	"linden":["mast",1.5,-12.5,.463,Vector3(.967,.476,1.201)],
	"cherry":["hall",17.5,17.5,.427,Vector3(-.742,.427,1.357)],
	"tower":["clock",65.,5.,1.245,Vector3(4.27,6.87,6.44)],
	"dial":["clock",65.,9.7,.362,Vector3(1.821,1.411,1.473)],
	"chimes":["clock",67.5,.5,.829,Vector3(-.799,.333,1.437)],
	"mantel":["clock",69.5,11.5,.8,Vector3(-.753,.477,1.638)],
	"pendulum":["clock",58.5,10.5,.731,Vector3(-.719,.346,1.486)],
	"meridian":["clock",65.,5.,1.419,Vector3(2.11,13.818,2.34)],
	"dawn":["clock",58.5,14.5,.773,Vector3(-.83,.431,2.077)],
	"hydro":["crystal",14.5,-41.5,.461,Vector3(.65,.44,1.6)],
	"veg":["crystal",15.5,-45.45,.226,Vector3(-1.299,.667,.93)],
	"farm":["crystal",14.479,-47.433,1.116,Vector3(3.501,5.087,5.413)],
	"nursery":["greenhouse",-52.5,-1.71,.674,Vector3(.811,.194,1.432)],
	"window":["greenhouse",-47.6,3.403,.835,Vector3(-1.938,.611,2.047)],
	"rows":["greenhouse",-48.311,-5.682,.512,Vector3(2.473,.631,1.423)],
	"stump":["greenhouse",-46.5,-11.5,.428,Vector3(-.653,.261,1.375)],
	"frame":["greenhouse",-49.014,-8.592,1.064,Vector3(-3.24,1.018,4.58)],
	"celeste":["observatory",59.5,-51.5,.698,Vector3(-.941,.497,1.313)],
	"globe":["observatory",59.5,-51.5,.849,Vector3(.491,.267,.73)],
	"astrolabe":["observatory",57.5,-80.5,.673,Vector3(1.129,.409,-1.272)],
	"map":["observatory",61.,-65.,.471,Vector3(-1.917,9.974,1.062)],
	"starsign":["observatory",59.6,-62.02,.193,Vector3(1.131,1.281,1.271)],
	"nocturne":["observatory",56.089,-66.91,.187,Vector3(-1.215,.718,.892)],
	"sundial":["observatory",59.5,-51.5,.541,Vector3(-.751,.479,1.731)],
	"stars":["observatory",61.,-65.,1.52,Vector3(-3.938,6.607,7.222)],
	"floor":["observatory",61.,-61.53,.223,Vector3(-1.477,1.028,1.409)],
	"panel":["spire",-44.5,-57.5,.811,Vector3(1.364,.486,2.108)],
	"array":["spire",-45.5,-62.5,1.218,Vector3(.461,1.428,-.746)],
	"bud":["spire",-45.5,-62.5,1.037,Vector3(1.181,.394,.816)],
	"glassline":["spire",-53.5,-61.48,.431,Vector3(.741,.628,1.38)],
	"bars":["spire",-53.5,-68.127,.69,Vector3(-2.164,.848,-3.4)],
	"field":["spire",-73.,-55.7,.93,Vector3(3.569,.957,3.327)],
	"iris":["spire",-45.5,-62.5,.872,Vector3(-.662,1.341,-1.479)],
	"crown":["spire",-44.5,-57.5,.914,Vector3(.163,1.341,-1.871)],
	"lantern":["spire",-53.5,-62.576,.497,Vector3(-1.171,.315,-1.206)],
	"edge":["spire",-45.5,-63.037,.427,Vector3(-1.321,.79,2.006)],
	"strip":["spire",-50.,-64.,2.188,Vector3(-4.014,4.32,7.46)]
}

func pictures():
	if not draw:return
	for kind in ["bare","green","night","gold","read"]:
		var last:=""
		for id in VIEWS:
			var a:Array=VIEWS[id]
			var tag:String=kind+"-"+id
			if not args.has(tag):continue
			var next:String=("telescope-mastRow" if kind=="bare" else kind+"-"+a[0])
			if next!=last:
				reopen(next)
				last=next
			await view(tag,a[1],a[2],a[3],a[4],48.)

	if args.has("lift-off"):
		reopen("green-homing")
		key(KEY_E)
		pour(.131)
		await view("lift-off",-18.5,25.5,.787,Vector3(.181,.66,-1.376),43.)

func catchment():
	var gardens=game.towns.kerbs
	var pos:=Vector2i(17,-46)
	if draw and not (args.has("fed") or args.has("dry")):return
	for stage in ["dry","fed","dry"]:
		reopen("terrace-"+stage)
		pour(4.73)
		var row:Dictionary=gardens.rows[pos]
		var wet:bool=stage=="fed"
		expect(row.awake and row.green.visible and row.node.visible,"The row flowers in either case")
		expect(gardens.watered.has(pos)==wet,"Water travels from the tank to the planted row")
		expect(row.fruit.visible==wet and row.finish.get_shader_parameter("irrigated")==wet,"Only a supplied row fruits")
		expect(not gardens.watered.has(Vector2i(18,-53)),"No water over the next hill")
		print(stage," ",gardens.watered.size()," beds supplied")
		await view(stage,17.46,-45.42,.213,Vector3(.795,.313,.831),48.)
		if stage=="fed":
			expect(game.action.name=="Tomato and greens","The harvest is visible before gathering")
			hold("use",game.action.hold+.06)
			pour(.286)
			var basket:Dictionary=JSON.parse_string(game.link.call_sim({"op":"save"}).text).salvage.basket
			expect(basket.tomato==1 and not row.fruit.visible,"Take the tomato off the vine")
			expect(game.harvest.pieces.any(func(g):return g[5]=="tomato"),"The tomato drops to the ground")
			await view("picked",17.46,-45.42,.293,Vector3(.814,.419,1.042))
	if draw:return
	gardens.plots({"plots":[{"size":2,"x":16,"z":-46}]})
	gardens.sync(false)
	expect(not gardens.rows[pos].node.visible,"A garden plot takes precedence")
	gardens.plots({"plots":[]})
	gardens.sync(false)
	expect(gardens.rows[pos].node.visible,"Remove a garden plot and find the old furrow")

func roots_on_paving():
	var beds=game.towns.kerbs
	var p:=Vector2i(1,-13)
	var row:Dictionary=beds.rows[p]
	var group:Dictionary=beds.copse.lots[row.batch]
	var item:Dictionary=game.live.beds[p].duplicate(true)
	var here:Vector3=row.transform.origin
	game.bloom.update(game.t,here)
	expect(row.kind=="Tree pit" and item.get("tree",0)>0,"Planter from the real street")
	expect(row.awake and row.slot>=0 and row.growth_slot>=0,"The planter has foliage")
	if not game.bloom.trees.has(p):
		expect(false,"A young tree on Mast Row")
		return
	var tree:MeshInstance3D=game.bloom.trees[p]
	var count_before:int=group.base.visible.size()
	expect(absf(tree.position.y-here.y-.087)<.001,"The planting hole is above the paving")
	var grass:=item.duplicate(true)
	grass.path="grass"
	game.live.patch(grass,false)
	beds.sync(false)
	expect(row.slot<0 and row.growth_slot<0 and not row.clear,"A new path removes one flower bed")
	expect(absf(tree.position.y-here.y)<.001,"The tree has both feet in the grass")
	expect(group.base.visible.size()==count_before-1,"Only one tile dropped out of the batch")
	for other in group.base.visible:
		var at:Vector3=group.base.mesh.get_instance_transform(other.slot).origin
		expect(at.distance_to(other.transform.origin)<.002,"Other planters stay in place")
	game.live.patch(item,false)
	beds.sync(false)
	expect(group.base.visible.size()==count_before and row.growth_slot>=0,"The edging and foliage return")
	expect(absf(tree.position.y-here.y-.087)<.001,"A trodden path can become a raised bed again")

func moss():
	var garden=game.towns.kerbs
	var board:Dictionary=garden.rows[Vector2i(-21,7)]
	var path:Dictionary=garden.rows[Vector2i(-19,3)]
	var stone:Dictionary=garden.rows[Vector2i(-20,0)]
	var p:Vector3=board.node.position
	expect(garden.surface(p,"dirt")=="wood","The crossing sounds hollow")
	expect(garden.surface(path.node.position,"dirt")=="wood","Landing planks")
	expect(garden.surface(stone.node.position,"grass")=="stone","Stepping stones")
	expect(board.awake and board.green.visible,"A living acorn light")
	var plot:={"plots":[{"size":1,"x":-21,"z":7}]}
	garden.plots(plot)
	garden.sync(false)
	expect(garden.surface(p,"dirt")=="dirt","The sound follows the ground after building")
	garden.plots({"plots":[]})
	garden.sync(false)
	expect(garden.surface(p,"dirt")=="wood","Planks are back underfoot")
	var ground:int=0
	for item in garden.rows.values():
		if item.kind in ["Roots","Woodland"] and item.awake and item.clear:
			ground+=1
			expect(item.growth_slot>=0 and item.slot>=0,"Leaf and earth batches stay in step")
	expect(ground>400,"There is life on both banks")
	expect(garden.lights.size()==4,"Four lamps to find the crossing")
	reopen("night-elder")
	pour(1.)
	garden.illuminate(game.t+.26,p)
	for row in garden.lights:
		expect(row.awake and row.lamp.visible and row.lamp.light_energy>.36,"A restored lamp casts light on the bridge")
	garden.illuminate(game.t+.53,p+Vector3(20,4,3))
	expect(not board.lamp.visible,"Lamps outside the camera range do no lighting work")

func all_closed_clocks()->bool:
	for row in game.towns.fittings.fixtures.values():
		if row.type=="Timepiece" and row.open:return false
	return true

func clock_street():
	reopen("green-clock")
	var kinds:={}
	var count:=0
	var hours:=0
	for row in game.towns.fittings.fixtures.values():
		if row.type!="Timepiece":continue
		expect(row.open and row.model.material_override.get_shader_parameter("instrument"),"Serviceable mechanisms")
		if not kinds.has(row.model.mesh):
			var uv:PackedVector2Array=row.model.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV]
			var parts:={}
			for tag in uv:parts[roundi(tag.y)]=true
			if parts.has(7) and parts.has(8) and parts.has(10):hours+=1
			else:expect(parts.has(9) and parts.has(11),"The bell has an escapement and a clapper")
			kinds[row.model.mesh]=true
		count+=1
	expect(count==65 and kinds.size()==6 and hours==4,"Two chimes and four clock cases")
	expect(not all_closed_clocks(),"The plaza is awake")

func sun_avenue():
	reopen("green-spire")
	var grove=game.towns.kerbs
	var designs:={}
	var slots:=0
	var boxes:=0
	for row in game.towns.fittings.fixtures.values():
		if row.type!="Heliostat":continue
		expect(row.open and row.parts[0].visible,"Pollen bed beneath a collector")
		slots+=1
		if designs.has(row.model.mesh):continue
		designs[row.model.mesh]=true
		var shutters:={}
		for tag in row.model.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV]:
			if tag.y>=13.:shutters[tag.y]=true
		expect(shutters.size() in [8,10],"Separate hinges on each solar leaf")
	expect(slots==89 and designs.size()==6,"Six collector patterns across Spire Heights")
	var rail:={}
	for row in grove.rows.values():
		if row.kind=="Sun rail":
			boxes+=1
			if row.node.visible and row.awake:
				expect(row.green.visible,"Growing beside an illuminated rail")
				rail=row
	expect(boxes==25 and rail.has("node"),"Both sides of the Spire")
	if rail.is_empty():return
	grove.plots({"plots":[{"x":rail.key.x,"z":rail.key.y,"size":1}]})
	grove.sync(false)
	expect(not rail.node.visible,"Give way to a kitchen garden")
	grove.plots({"plots":[]})
	grove.sync(false)
	expect(rail.node.visible,"The gutter and plants reappear")
	reopen("night-spire")
	expect(game.sun.day<.2 and rail.awake,"Lanterns at night")
	var lights=game.towns.pools
	var watch:Vector3=game.towns.fittings.fixtures[Vector2i(-46,-63)].model.position+Vector3.UP
	lights.update(game.t+.2,watch,game.sun.day)
	expect(lights.lights.size()==5,"Budget for the whole island")
	expect(lights.lights[0].visible and lights.lights[0].position.distance_to(watch)<.5,"Warm spill under a lit collector")
	lights.update(game.t+.4,watch,1.)
	expect(lights.lights.all(func(l):return not l.visible),"No local lights at noon")
	lights.update(game.t+.6,watch+Vector3(100.,63.,0),.0)
	expect(lights.lights.all(func(l):return not l.visible),"Lights released outside the avenue")
	reopen("telescope-mastRow")
	expect(not rail.awake and not rail.green.visible,"The next garden starts dry")

func vega():
	reopen("night-observatory")
	var beds=game.towns.kerbs
	var moon:=0
	var stars:=0
	var working:=0
	for row in beds.rows.values():
		if row.kind=="Moon flowers":
			moon+=1
			expect(row.dress.get_shader_parameter("moonflowers")==true,"A night-opening calyx")
		elif row.kind=="Star chart":stars+=1
	for row in game.towns.fittings.fixtures.values():
		if row.type!="Orrery":continue
		working+=1
		expect(row.open and row.parts[0].visible,"Vega’s sky instruments")
	expect(working==52 and moon==26 and stars==52,"Chart pins and night beds around the dome")
	expect(game.forage.star_chart==0 and not game.forage.nearest_star.is_empty(),"A new star lens")
	reopen("gold-observatory")
	expect(game.forage.star_chart==0x55555,"Each box lights its own star")
	reopen("survey-vega")
	expect(game.action.get("id")=="vega:"+game.forage.nearest_star,"Waypoint and needle agree")
	key(KEY_E)
	pour(.34)
	expect(game.info.get("trail",[]).size()>1,"Touch the pointer to draw a path")
	reopen("survey-all-stars")
	expect(game.forage.star_chart==(1<<20)-1 and game.forage.nearest_star.is_empty(),"Complete ring and parked arrows")
	reopen("telescope-mastRow")
	expect(game.forage.star_chart==-1 and game.forage.nearest_star.is_empty(),"No discovery hint before the Star Lens")

func stations():
	var n:=0
	for id in ["sealock","cistern"]:
		reopen("green-"+id)
		for row in game.towns.fittings.fixtures.values():
			if row.type!=("Tide gauge" if id=="sealock" else "Flume"):continue
			n+=1
			expect(row.open and row.parts[0].visible,"Flowering river fittings")
			var uv:PackedVector2Array=row.model.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV]
			var moving:={}
			for v in uv:moving[roundi(v.y)]=true
			expect(moving.has(17) if id=="sealock" else (moving.has(18) and moving.has(19)),"Driven hands and paddles")
	expect(n==27,"12 tide gauges and 15 stations on the flume")
	for id in ["high","low","cistern"]:
		reopen("read-"+id)
		expect(game.action.get("id")=="gauge:"+("cistern" if id=="cistern" else "saltwind"),"Panel available")
		key(KEY_E)
		expect(game.ledger.book.get("id")=="water-mark","Read by the bank")

func homeward():
	var fittings=game.towns.fittings
	var address:Array=game.land.data.door
	var doorstep:=Vector3(address[0]+.5,.0,address[1]+.5)
	var vanes:=0
	for row in fittings.fixtures.values():
		if row.type!="Homing":continue
		vanes+=1
		var p:Vector3=row.model.position
		p.y=.0
		expect((doorstep-p).normalized().dot(row.model.basis.z)>.99999,"The arrow keeps its bearing")
	expect(vanes==175,"One pointer at each backstreet bollard")
	reopen("green-homing")
	var row:Dictionary=fittings.fixtures[Vector2i(-19,25)]
	expect(row.open and row.parts[0].visible,"The bird has a garden")
	expect(game.action.get("id")=="homing","Find the path home")
	key(KEY_E)
	pour(.128)
	expect(game.t-row.model.material_override.get_shader_parameter("first_beat")<.2,"Wings open in reply")
	var way:Array=game.info.get("trail",[])
	expect(way.size()>2,"Leaves lead through the alleys")
	if way.size()>2:
		var end:Dictionary=way.back()
		var q:=Vector3(end.x,.0,end.z)
		print("Homing ",q," from ",row.key," points ",way.size())
		expect(q.distance_to(doorstep)<2.1,"The last leaf is by the front door")
	reopen("telescope-mastRow")
	expect(not row.open and not row.parts[0].visible and row.model.material_override.get_shader_parameter("first_beat")<.0,"No stray wing beats after loading")

func furniture():
	var population:={}
	for row in game.towns.fittings.fixtures.values():
		population[row.type]=population.get(row.type,0)+1
		expect(not row.open,"Dormant "+row.type)
	expect(population.Timepiece==65,"Clock street cases")
	expect(all_closed_clocks(),"Worn brass before the tower opens")
	expect(population.Graft==95 and population.Coppice==52,"Two different traditions of keeping wood alive")
	expect(population.Radio==13 and population.Standpipe==38,"Telegraph and terrace fixtures")
	var allotments:={}
	for row in game.towns.kerbs.rows.values():
		allotments[row.kind]=allotments.get(row.kind,0)+1
	expect(allotments.Signal==24 and allotments.Furrow==104 and allotments.Nursery==50,"Lane strips, furrows, frames")
	expect(allotments["Clock face"]==18 and allotments["Tree pit"]==640,"Planting holes stay clear of obstacles and slopes")
	reopen("green-mast")
	roots_on_paving()
	for row in game.towns.fittings.fixtures.values():
		if row.type!="Radio":continue
		if row.doors.any(func(d):return game.live.restored.has(d)):
			expect(row.open and row.model.material_override.get_shader_parameter("mended")==1.,"An extended mast")
	reopen("green-greenhouse")
	var seedlings:=0
	for row in game.towns.fittings.fixtures.values():
		if row.type=="Graft" and row.open:
			seedlings+=1
			expect(row.parts.size()==1 and row.parts[0].visible,"A cutting grafted above the plant tag")
	expect(seedlings==95,"Fern takes care of all the cuttings")
	var count:=0
	for row in game.towns.kerbs.rows.values():
		if row.kind!="Nursery" or not row.node.visible:continue
		count+=1
		expect(row.awake and row.green.visible,"The nursery flowers")
		expect(row.glazing.get_shader_parameter("began")==row.finish.get_shader_parameter("began"),"Glass follows its frame")
	expect(count>19,"Frames clear of tree trunks")
	expect(allotments["Grove bridge"]==10 and allotments["Grove path"]==8 and allotments["Grove steps"]==9,"All the timber and stone routes")
	expect(allotments.Roots==202 and allotments.Woodland==228,"Coppices, snags and ferns")
	reopen("green-elder")
	moss()
	var hollows:=0
	for row in game.towns.fittings.fixtures.values():
		if row.type=="Coppice" and row.open:
			hollows+=1
			expect(row.parts.size()==2 and row.parts[0].visible and row.parts[1].visible,"Fern leaves inside the hollow and fungi outside")
		if row.type=="Graft":expect(not row.open and not row.parts[0].visible,"Moving between saves resets the nursery")
	expect(hollows==52,"Old wood returns to life, including the stumps against the cliff")
	clock_street()
	sun_avenue()
	vega()
	stations()
	homeward()
	print("Cuttings ",seedlings," hollows ",hollows)
	print("Appointments ",population," ",allotments)

func begin():
	await arrive("telescope-mastRow")
	if not draw:furniture()
	await pictures()
	await catchment()
	finish("Avenues")
