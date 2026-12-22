extends Node3D
## Match the walker's actual sealed chunks, including small backstreets.
## Each hedge runs on just the edge shared with a visible garden.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const Climber=preload("res://plants/climber.gd")
const Kit=preload("res://garden/kit.gd")
var k:Kit
var game
var land
var hedges:={}
var fade:={}
var stock:=[]
var known:={}
var solids:={}
var blossom:ShaderMaterial
var wall:Node3D
var glow:StandardMaterial3D
var open_park:=false

func setup(g):
	game=g
	k=g.k
	land=g.land
	for variant in [1,3,6,7]:
		var obj:=k.model(self,"park/thorn"+str(variant),O)
		var piece:MeshInstance3D=obj.find_children("*","MeshInstance3D",true,false)[0]
		stock.append(piece.mesh)
		obj.free()
	for b in land.data.borders:
		var edge:={"inside":b.inside,"outside":b.outside,"tiles":b.run,"near":[]}
		hedges[b.inside+"/"+b.outside]=edge
	south()

func south():
	# A storm railing on the high edge. Follow the current ramp. The two
	# original stair cells next to it now stop at a sheer drop.
	wall=k.group(self,"Sea wall")
	var forms=game.factory
	var works=game.works
	var creeper:=Climber.new(7021)
	creeper.levels=true
	var last:=-5
	for xx in land.data.railing:
		var x:=int(xx)
		var p:=Vector3(x+.5,.0,15.931)
		for y in [.053,.443]:
			forms.rounded_box(wall,p+Y*y,Vector3(.997,.093,.185),"e4c397",.016)
			forms.rounded_box(wall,p+Y*(y+.046),Vector3(.997,.02,.182),"ffe0b6",.008)
		for i in 4:
			var at:=p+X*(i*.211-.312)
			k.lathe(wall,at,[.071,.087,.063,.134,.039,.168,.053,.274,.028,.336,.055,.386,.049,.43],"f5d2a7",9)
		var cap:=[x+1]
		if last!=x-1: cap.append(x)
		last=x
		for part in cap:
			var at:=Vector3(float(part),-.06,p.z)
			forms.rounded_box(wall,at+Y*.278,Vector3(.162,.576,.237),"d6a976",.017)
			forms.rounded_box(wall,at+Y*.557,Vector3(.204,.099,.255),"ffdeb2",.023)
			if part in [0,8,10,16]:
				works.lip(wall,at+Y*.619,.094,.012,Y,"c98739")
				var finial:=k.lathe(wall,at,[.073,.602,.089,.622,.052,.664,.083,.676,.079,.704,.0,.737],"a26632",16)
				finial.name="Seat for a gull"
		if x in [1,3,4,10,13,15]:
			var base:=p+X*.213-Z*.079
			var steps:=Climber.arc(base,base-Z*.324+Y*.343,base-Z*.221+Y*.673,p+Y*.517,14)
			steps.append_array(Climber.arc(p+Y*.516,p+Y*.491+Z*.321,p+Y*.297+Z*.397,p+Y*.107+Z*.222-X*.234,14))
			var t:=creeper.stem(steps,.018,.006,Climber.STEM,absf(x-8.)*.179,1.042,7,.0,.118)
			for j in range(2,steps.size()):
				var d:=Climber.radial(2.398*j)
				var birth:=lerpf(t-1.05,t,float(j)/steps.size())
				creeper.leaflet(steps[j],d+Y*.36,birth,creeper.rand(.096,.235),.16,.096)
				if j in [10,12,15,16,19]:
					creeper.daisy(steps[j]+Y*.07,birth+.17,.069,Color("ffb5c0") if j%2 else Color("fff2c2"))
	blossom=Climber.growth()
	creeper.bake_later(wall,"Sea wall wild roses",blossom)
	k.instance_fittings(wall,true,true)
	glow=k.bright("ffcb61",.0)
	for x in [8.,10.]:
		var light:=k.group(wall,"Stair light",Vector3(x,.541,15.928))
		k.lathe(light,O,[.075,.054,.128,.113,.122,.147,.08,.167],"6e5536",8)
		k.lathe(light,O,[.079,.152,.123,.336],glow,8)
		for i in 4:
			var v:=X.rotated(Y,i*.5*PI+PI*.25)
			k.rod(light,v*.074+Y*.152,v*.123+Y*.336,.019,"6a492d")
		k.lathe(light,O,[.118,.331,.158,.36,.113,.384,.053,.442,.0,.451],"276661",8)
		k.ball(light,Y*.45,Vector3(.086,.063,.086),"c58e33")

func make(row:Dictionary):
	var by_type:={}
	var start:=O
	row.node=k.group(self,"Behind the brambles")
	# Keep local clusters small so long, winding borders can be culled.
	for v in row.tiles:
		var cell:=Vector2i(v[0],v[1])
		var step:=Vector2i(v[2],v[3])
		var offset:=Vector3(step.x,0,step.y)
		var high:Vector3=land.midpoint(cell.x,cell.y)
		var low:Vector3=land.midpoint(cell.x+step.x,cell.y+step.y)
		var sc:=absi(cell.x*131+cell.y*47+step.x*19+step.y)
		var y:=low.y+clampf(high.y-low.y,-.17,.12)
		var diff:=high.y-low.y
		var center:Vector3=high+offset*(.307 if absf(diff)<.18 else .518)
		center.y=y-.052
		var direction:=Vector3(-step.y,0,step.x)
		var turn:=Basis(Y,atan2(-direction.z,direction.x))
		var w:=.78+.061*sin(sc*.302)
		var key:=Vector3i(floori(cell.x/9.),floori(cell.y/9.),sc%stock.size())
		var origin:Vector3=center-direction*.503
		if by_type.is_empty(): start=origin
		if not by_type.has(key): by_type[key]=[]
		by_type[key].append(Transform3D(turn.scaled_local(Vector3(.997,w,.788)),origin))
		row.near.append([cell,cell+step,Vector4(center.x,center.z,y+1.78,float(step.x))])
	for r in game.crossings.gates.values():
		if r.district==row.inside: start=r.node.position
	row.ink=k.shader("world/thicket",{"start":Vector2(start.x,start.z)})
	for key in by_type:
		var placements:Array=by_type[key]
		var multi:=MultiMesh.new()
		multi.transform_format=MultiMesh.TRANSFORM_3D
		multi.mesh=stock[key.z]
		multi.instance_count=placements.size()
		for j in placements.size(): multi.set_instance_transform(j,placements[j])
		var line:=MultiMeshInstance3D.new()
		line.multimesh=multi
		line.material_override=row.ink
		line.visibility_range_end=46.
		line.visibility_range_end_margin=3.
		line.set_layer_mask_value(4,true)
		row.node.add_child(line)

func add_post(cell:Vector2i,sill:Vector4):
	if not solids.has(cell): solids[cell]=[]
	solids[cell].append(sill)

func sync(data:Dictionary,loading:bool):
	if loading:
		open_park=false
		blossom.set_shader_parameter("planted",1e6)
	var appeared:={}
	for id in data.areas:
		if not data.areas[id].get("sealed",false) and data.areas[id].fog!="hidden": appeared[id]=true
	if appeared==known and not loading: return
	known=appeared
	solids.clear()
	for id in hedges:
		var row:Dictionary=hedges[id]
		var standing:=appeared.has(row.outside) and not appeared.has(row.inside)
		if standing:
			if not row.has("node"): make(row)
			row.ink.set_shader_parameter("release",1e6)
			row.node.show()
			fade.erase(id)
			for edge in row.near:
				add_post(edge[0],edge[2])
				add_post(edge[1],edge[2])
		elif row.has("node"):
			if loading:
				row.node.hide()
				fade.erase(id)
			elif row.node.visible and not fade.has(id):
				row.ink.set_shader_parameter("release",game.t+.248)
				fade[id]=game.t+2.98
	for i in 16:
		for v in [Vector2i(i,-1),Vector2i(-1,i),Vector2i(16,i)]:
			if game.props.passages.has(v) and game.props.passages[v] in data.gates: continue
			var pos:=Vector2i(clampi(v.x,0,15),clampi(v.y,0,15))
			var p:=Vector4((v.x+pos.x+1)*.5,(v.y+pos.y+1)*.5,1.943,float(pos.x-v.x))
			add_post(v,p)
			add_post(pos,p)

func blocked(p:Vector3)->bool:
	var cell:=Vector2i(floori(p.x),floori(p.z))
	if not solids.has(cell): return false
	for q in solids[cell]:
		if p.y>q.z or p.y<q.z-2.364: continue
		if absf(p.x-q.x)<(.677 if q.w==.0 else .409) and absf(p.z-q.y)<(.677 if q.w!=.0 else .409): return true
	return false

func update(t:float):
	for id in fade.keys():
		if t>fade[id]:
			hedges[id].node.hide()
			fade.erase(id)
	if open_park!=game.awake:
		open_park=game.awake
		blossom.set_shader_parameter("planted",game.fountain.began+1.113 if open_park else 1e6)
	glow.emission_energy_multiplier=1.37*clampf(1.-game.sun.day,.0,1.) if open_park else .0
