extends Node3D
## Four towers of Spire Square. Each has an inhabited face with its
## own floor spacing, glass, planter colour and working through lift.
const Balcony=preload("res://plants/sky_boxes.gd")
const Seed=preload("res://plants/sprout.gd")
const Fliers=preload("res://wildlife/fliers.gd")
const Car=preload("res://world/tower_lift.gd")
const ID=preload("res://sim/roof_view.gd").ID
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const IVORY="f0d5aa"
const CAP="fff0cf"
const SHADE="b18a65"
const OXIDE="88452b"
const GOLD="e8a343"
const BRONZE="773f27"
const TEAL="224344"
const BLUE="38666e"
const NIGHT="152f37"
const PALETTE={
	"glass":["318f88","427e73",["ff7689","fcbb69","fff4c2"]],
	"twins":["4e819a","25647b",["d492f3","ffe1e9","fffcdc"]],
	"exchange":["60a3a2","ae5231",["ffe783","ff9a5b","fffcbd"]],
	"heights":["6e9986","617345",["ebb4f6","ff9197","efddf2"]]}
var game
var k
var f
var front:ShaderMaterial
var towers:={}
var glass:Dictionary
var car:Car
var active:=false
var planted:=false
var brought:=INF
var woken:=INF
var top:=.0
var tiles:={}
var roof_origin:Vector2i
var flock:=[]
var birds:=Fliers.new()
var deck:Node3D
var arrived:=-100.
var active_shot:=false
var camera_pose:=Vector3.ZERO
var exit_eye:=Vector3.ZERO
var exit_at:=Vector3.ZERO

func setup(root,beat:Callable):
	game=root
	k=root.k
	f=root.factory
	front=k.shader("world/coping")
	for tower in game.land.data.towers:
		await make(tower)
		await beat.call()

func make(t:Dictionary):
	var h:float=t.height
	var base:Vector3=game.land.midpoint(t.x,t.z)+Vector3(.5*(t.w-1.),.0,.5*(t.d-1.))
	var n:=maxi(2,floori(h/1.55))
	var body:Node3D=k.group(self,t.name,base)
	body.rotation.y={"e":PI*.5,"s":.0,"n":PI,"w":-PI*.5}[t.face]
	var pane:ShaderMaterial=k.shader("world/atrium",{"tint":Color(PALETTE[t.id][0])})
	var pier:Node3D=k.group(body,"Sunstone and copper")
	var facade:=SurfaceTool.new()
	facade.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ivy:=Balcony.new(t.id.hash())
	var cab:=Car.new()
	var row:={"id":t.id,"base":body,"pane":pane,"lift":cab,"height":h,"levels":n}
	towers[t.id]=row
	if t.id=="glass":
		glass=row
		car=cab
		roof_origin=Vector2i(t.x,t.z)
		top=base.y+h
		garden(base)
	cab.setup(body,game,h,n,front)
	for j in n+1:
		await game.rest()
		var y:=h*j/n
		var edge:=j==0 or j==n
		# Galleries wrap the corners. The top is kept level with the beds.
		var r:=2.057 if edge else 2.013
		f.rounded_box(pier,Y*(y-(.22 if j==0 else .134 if edge else .033)),Vector3(r*2.,.482 if j==0 else .226 if edge else .157,r*2.),IVORY,.068)
		f.rounded_box(pier,Y*(y-(.036 if edge else -.041)),Vector3(2.*r+.068,.056,2.*r+.068),CAP,.022)
		if j:
			f.rounded_box(pier,Y*(y-(.247 if edge else .129)),Vector3(4.,.064,4.),PALETTE[t.id][1],.025)
		if j==n: break
		for side in 4:
			var dir:=Z.rotated(Y,PI*.5*side)
			var axis:=X.rotated(Y,PI*.5*side)
			var origin:=dir*1.904+Y*(y+.023)
			var bay_h:=h/n-(.24 if j==n-1 else .125)
			for b in 6:
				var start:=origin+axis*((b-3)*.637)
				glazing(facade,start,dir,axis*.642,bay_h,13*j+7*side+b)
				if b and (b!=3 or side!=0):
					var rail:MeshInstance3D=k.box(pier,start+dir*.021+Y*(bay_h*.5),Vector3(.036,bay_h,.07),TEAL)
					rail.rotation.y=side*PI*.5
			var lintel:MeshInstance3D=k.box(pier,origin+dir*.035+Y*bay_h*.756,Vector3(3.849,.035,.044),GOLD if j==n-1 else TEAL)
			lintel.rotation.y=side*PI*.5
		for s:float in [-1.,1.]:
			var p:=X*s*1.319+Y*y+Z*2.
			if j: balcony(pier,ivy,p,PALETTE[t.id][2],j)
			else:
				f.rounded_box(pier,p+Y*.194+Z*.032,Vector3(.933,.496,.219),SHADE,.032)
				f.rounded_box(pier,p+Y*.428+Z*.067,Vector3(.977,.097,.279),IVORY)
				for v in 4: k.box(pier,p+X*(v-1.5)*.154+Y*.237+Z*.144,Vector3(.041,.242,.028),BLUE)
	# Catch the low winter light on a half-round pilaster and brass flash.
	for side in 4:
		var p:Vector3=(X+Z).rotated(Y,side*PI*.5)*1.887
		f.rounded_box(pier,p+Y*h*.5,Vector3(.209,h,.209),IVORY,.059)
		k.rod(pier,p*1.038,p*1.038+Y*(h-.014),.039,f.brass)
		f.rounded_box(pier,p+Y*.388,Vector3(.336,.812,.335),IVORY,.044)
		f.rounded_box(pier,p+Y*.796,Vector3(.335,.081,.336),PALETTE[t.id][1],.034)
		f.rounded_box(pier,p+Y*(h-.394),Vector3(.29,.379,.29),CAP,.047)
		var rim:Node3D=k.group(pier,"Upper landing")
		rim.rotation.y=side*PI*.5
		for s:float in [-1.,1.]:
			var a:=Vector3((.687 if side==0 else .0)*s,h,1.984)
			var b:=Vector3(1.928*s,h,1.984)
			for post in 5:
				var q:=a.lerp(b,post/4.)
				k.rod(rim,q,q+Y*.412,.018 if post%2 else .035,TEAL)
			for high:float in [.118,.372]:
				k.rod(rim,a+Y*high,b+Y*high,.018 if high<.2 else .034,f.brass)
		if t.id!="glass": crown(rim,t,h,side)
	var windows:MeshInstance3D=k.mesh(body,facade.commit(),Vector3.ZERO,pane)
	windows.visibility_range_end=200.
	windows.set_layer_mask_value(4,true)
	var whole:MeshInstance3D=f.forge(pier,front,202.)
	whole.name="Galleries"
	row.plant=Seed.growth()
	row.flowers=ivy.bake_later(body,"Balcony gardens",row.plant)
	row.flowers.visibility_range_end=202.
	row.flowers.hide()

# Gardens hang from every gallery, on the same plants as the houses.
var draped:=[]
var healed:=.0
# The gardens come back with the ground around a tower, as they do on the houses.
func wake(loading:bool):
	var all:=0
	for tower in towers.values():
		var near:=0
		for d in [Vector2i(-3,0),Vector2i(3,0),Vector2i(0,-3),Vector2i(0,3)]:
			var key:Vector2i=Vector2i(floori(tower.base.position.x),floori(tower.base.position.z))+d
			if game.live.beds.get(key,{}).get("ground","")=="restored": near+=1
		tower.green=near>=2
		if tower.green: all+=1
	healing=float(all)/maxf(1.,towers.size())
	if loading: healed=healing
var healing:=.0
func drape(homes):
	for tower in towers.values():
		var sets:={}
		var rng:=RandomNumberGenerator.new()
		rng.seed=hash(tower.id)
		for j in range(1,tower.levels+1):
			var y:float=tower.height*j/tower.levels
			for side in 4:
				var wall:=Basis(Y,PI*.5*side)
				for b in 6:
					if side==0 and b in [2,3] and j<tower.levels: continue
					if rng.randf()>.72: continue
					var tag:=["blossom" if rng.randf()<.3 else "curtain",rng.randi()%2]
					if not sets.has(tag): sets[tag]=[]
					sets[tag].append(Transform3D(wall*Basis.from_scale(Vector3.ONE*rng.randf_range(.85,1.3)),wall*Vector3((b-2.5)*.66,.0,2.09)+Y*(y+.02)))
		for side in 4:
			for s in [-1.,1.]:
				var wall:=Basis(Y,PI*.5*side)
				var tag:=["climber",rng.randi()%2]
				if not sets.has(tag): sets[tag]=[]
				sets[tag].append(Transform3D(wall*Basis.from_scale(Vector3(1.2,tower.height*rng.randf_range(.35,.8),1.)),wall*Vector3(1.6*s,.05,2.08)))
		if tower.id!="glass":
			for i in 9:
				var tag:=["shrub",i%2]
				if not sets.has(tag): sets[tag]=[]
				var a:=i*TAU/9.
				sets[tag].append(Transform3D(Basis(Y,a).scaled(Vector3.ONE*rng.randf_range(.8,1.4)),Vector3(sin(a)*1.55,tower.height+.02,cos(a)*1.55)))
		for tag in sets:
			var many:=MultiMesh.new()
			many.transform_format=MultiMesh.TRANSFORM_3D
			many.use_custom_data=true
			many.mesh=homes.sprigs[tag][0]
			many.instance_count=sets[tag].size()
			for i in many.instance_count:
				many.set_instance_transform(i,sets[tag][i])
				many.set_instance_custom_data(i,Color(-10.,.0,1.,.0))
			var leaves:=MultiMeshInstance3D.new()
			leaves.multimesh=many
			leaves.material_override=homes.paints[tag]
			leaves.set_layer_mask_value(4,true)
			leaves.visibility_range_end=90.
			leaves.visible=planted
			tower.base.add_child(leaves)
			draped.append([tower,leaves])

func glazing(st:SurfaceTool,point:Vector3,normal:Vector3,axis:Vector3,h:float,i:int):
	var lit:=.5+.5*sin(i*52.149)
	var color:=Color(lit,.5+.5*cos(i*13.327),.0)
	for uv:Vector2 in [Vector2.ZERO,Vector2.UP,Vector2.RIGHT,Vector2.RIGHT,Vector2.UP,Vector2(1.,-1.)]:
		st.set_color(color)
		st.set_normal(normal)
		st.set_uv(Vector2(uv.x,-uv.y))
		st.add_vertex(point+uv.x*axis-Y*uv.y*h)

func balcony(parent:Node3D,ivy:Balcony,p:Vector3,palette:Array,floor_n:int):
	f.rounded_box(parent,p+Vector3(.0,-.017,.212),Vector3(1.143,.152,.639),CAP,.059)
	for s:float in [-1.,1.]:
		var support:=p+X*s*.411
		k.rod(parent,support-Y*.371-Z*.077,support-Y*.068+Z*.414,.044,TEAL)
		k.rod(parent,support+Z*.429,support+Y*.436+Z*.429,.028,TEAL)
	f.rounded_box(parent,p+Y*.172+Z*.306,Vector3(.957,.224,.325),OXIDE,.051)
	f.rounded_box(parent,p+Y*.284+Z*.306,Vector3(.998,.067,.366),"cc7544",.034)
	k.box(parent,p+Y*.319+Z*.307,Vector3(.878,.014,.252),"523924")
	k.rod(parent,p+Z*.471+Y*.398-X*.464,p+Z*.471+Y*.398+X*.464,.018,f.brass)
	ivy.grow_box(p+Y*.321+Z*.36,palette,.268*floor_n+.19*p.x)

func crown(parent:Node3D,t:Dictionary,h:float,i:int):
	if t.id=="twins":
		k.rod(parent,Vector3(-1.41,h,1.41),Vector3(-1.41,h+.781,1.41),.092,IVORY)
		k.ball(parent,Vector3(-1.41,h+.813,1.41),Vector3.ONE*.231,f.brass)
		f.rounded_box(parent,Vector3(.0,h+.371,.878),Vector3(2.8,.461,.369),TEAL,.052)
	elif t.id=="heights":
		var p:=Vector3(-1.11,h,1.11)
		for j in 4:
			k.rod(parent,p+Y*.227*j,p+Y*(.219+.227*j),.24-.041*j,TEAL if j%2 else GOLD)
		k.rod(parent,p+Y*.826,p+Y*1.192,.04,TEAL)
		k.ball(parent,p+Y*1.201,Vector3.ONE*.151,CAP)
	elif i==0:
		k.lathe(parent,Y*h,[1.376,.0,1.344,.154,1.18,.393,.86,.631,.398,.769,.21,.791,.016,.798],PALETTE[t.id][1])
		k.lathe(parent,Y*h,[1.379,.093,1.391,.126,1.38,.166,1.32,.172],f.brass)
		k.rod(parent,Y*(h+.70),Y*(h+1.051),.059,TEAL)
		k.ball(parent,Y*(h+1.127),Vector3.ONE*.221,f.brass)

func garden(base:Vector3):
	deck=k.group(self,"Glass Tower roof",Vector3(base.x,top,base.z))
	f.rounded_box(deck,-Y*.039,Vector3(4.004,.073,4.004),"6d5132",.026)
	for x in 4:
		for z in 4:
			var key:=roof_origin+Vector2i(x,z)
			var soil:ShaderMaterial=k.shader("world/seedbed",{"turf":preload("res://art/meadow-grass.png")})
			var p:=Vector3(x-1.5,-.018,z-1.5)
			# Plain blocks butt together, so no line shows between two squares.
			var bed:MeshInstance3D=k.shape(deck,k.cube,p,Vector3(1.,.041,1.),soil)
			bed.visibility_range_end=94.
			tiles[key]={"soil":soil,"green":false,"birth":INF,"damp":1.}

func patch(key:Vector2i,cell:Dictionary,loading:bool):
	if not tiles.has(key): return
	var row:Dictionary=tiles[key]
	var live:bool=cell.ground in ["restored","growing"]
	if live!=row.green or loading:
		row.birth=game.t-(5. if loading else .0) if live else INF
		row.green=live
	row.damp=.52 if cell.wilt else .81 if cell.thirsty else 1.

func sync(data:Dictionary,loading:bool):
	var state:Dictionary=data.tower
	var roof:bool=game.layer==ID
	active=state.running
	planted=state.planted
	if loading or active!=(woken!=INF): woken=game.t-(10. if loading else .0) if active else INF
	if loading or planted!=(brought!=INF): brought=game.t-(34. if loading else .0) if planted else INF
	for tower in towers.values():
		tower.base.visible=not tower.id in state.skipped
		tower.flowers.visible=planted
		tower.plant.set_shader_parameter("planted",brought if planted else 1e6)
	deck.visible=glass.base.visible
	if loading:
		active_shot=false
		arrived=-100.
		car.reset(roof)
		for q in tiles.values():
			q.green=false
			q.birth=INF
			q.soil.set_shader_parameter("lush",.0)
	if not active_shot and not loading: car.reset(roof)

func clearance(p:Vector3)->float:
	for tower in towers.values():
		if not tower.base.visible: continue
		var b:Vector3=tower.base.position
		if absf(p.x-b.x)<2.156 and absf(p.z-b.z)<2.156:
			return b.y+tower.height
	return -INF

func board(trip:Dictionary,begin:bool)->Vector3:
	if begin: camera_pose=game.cam.position
	active_shot=true
	return car.rider(trip,begin)

func land():
	active_shot=false
	car.reset(game.layer==ID)
	arrived=game.t
	game.cam.yaw=.17 if game.layer==ID else .753
	game.cam.pitch=.612 if game.layer==ID else .33
	exit_eye=game.cam.position
	exit_at=game.cam.focus

func camera(dt:float):
	var hero:Vector3=game.hero.position
	var cam=game.cam
	if active_shot:
		var center:=hero+Y*.478
		var dist:=hero.distance_to(car.cab.global_position)
		var swing:=.0 if game.option("motion",false) else .41*sin(car.u*PI)
		var side:=Vector3(1.,.372,.577).rotated(Y,swing)
		var scale_by:=2.04+car.u*.903+sin(car.u*PI)*1.063
		var eye:=center+side*scale_by
		if dist>1.047:
			# If called from around the corner use the chase camera until
			# there is a clear line of sight to the doors.
			var s:=smoothstep(1.047,2.762,dist)
			eye=eye.lerp(cam.position,s)
		camera_pose=camera_pose.lerp(eye,1.-exp(-8.384*dt))
		cam.place(camera_pose,center,42.8+smoothstep(1.047,2.762,dist)*9.36)
		exit_eye=camera_pose
		exit_at=center
	elif game.t-arrived<.81:
		var done:=smoothstep(.0,.81,game.t-arrived)
		cam.place(exit_eye.lerp(cam.position,done),exit_at.lerp(cam.focus,done),lerpf(42.8,cam.fov,done))

func tick(t:float):
	var power:=smoothstep(.0,2.11,t-woken)
	var mended:=smoothstep(.14,4.67,t-brought)
	healed=move_toward(healed,healing,.008)
	front.set_shader_parameter("repaired",mended)
	front.set_shader_parameter("derelict",1.-maxf(mended,healed))
	for pair in draped: pair[1].visible=planted or pair[0].get("green",false)
	var i:=0
	for tower in towers.values():
		if not tower.base.visible: continue
		var lift:Car=tower.lift
		var main:bool=tower.id=="glass"
		var dist:float=tower.base.position.distance_squared_to(game.hero.position)
		tower.pane.set_shader_parameter("power",power)
		if dist<68.*68. or game.dialogue.active:
			if main and not active_shot: lift.reset(game.layer==ID)
			lift.service(power,not active,t-woken if active else .0,2.24*i,main and active)
		i+=1
	fly(t,power)
	for row in tiles.values():
		var dt:float=t-row.birth
		var lush:float=smoothstep(.0,.976,dt)
		row.soil.set_shader_parameter("lush",lush*row.damp)
		row.soil.set_shader_parameter("wave",1.-smoothstep(.1,1.52,dt))

# The swallows spiral down while the warm evening insects are up.
# Normal play keeps the flock above the balconies. Atlas calls them
# down to the car during the scene, including a replay.
func circuit(a:float,i:int)->Vector3:
	var width:=3.82+.207*i
	var sweep:=.163*sin(a*1.93+.241*i)
	var z:=sin(a)*width+.83*sin(a*2.+.217*i)
	var y:=.21+.358*i+sin(a*2.1+i*4.09)*.914
	return Vector3(cos(a)*(width+sweep),y,z)

func fly(t:float,power:float):
	var here:Vector3=game.hero.position
	var near:bool=game.layer==ID or here.distance_squared_to(glass.base.position)<54.*54.
	var in_view:bool=active and near and deck.visible and not game.dialogue.active
	if not in_view:
		for q in flock: q.body.hide()
		return
	if flock.is_empty():
		for j in (3 if game.compact else 7): flock.append(birds.make(k,deck))
	for i in flock.size():
		var q:Dictionary=flock[i]
		var actor:Node3D=q.body
		actor.visible=true
		var stamp:=t-woken+3.724*i
		var a:=stamp*(.741-.016*i)+sin(stamp*1.419)*.083
		var p:=circuit(a,i)
		var delta:=p.direction_to(circuit(a+.017,i))
		var bank:=.246-.382*sin(a*1.28+i)
		var effort:=.087+.886*smoothstep(-.496,.549,cos(stamp*1.961))
		var toward:=1.-smoothstep(1.09+.26*i,4.36+.29*i,t-woken)
		actor.position=p+Vector3(9.16,2.387,-4.6)*toward
		actor.rotation=Vector3(-asin(delta.y),atan2(delta.x,delta.z),bank)
		Fliers.beat(q,stamp,bank,effort*power)
