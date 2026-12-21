extends Node3D
## Ten crossings share the simulation's gate and opening state. Each changes
## in place and can be reassembled if a previous garden is loaded.
const Kit=preload("res://garden/kit.gd")
const Bank=preload("res://plants/brambles.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const SEA="236863"
const BONE="f9d7a8"
const STONE="c3936d"
const WOOD="864826"
const DARK="49312a"
const GOLD="de9c3a"
const RED="bd4228"
var game
var k:Kit
var w
var f
var land
var friend:=preload("res://world/bridge_friend.gd").new()
var gates:={}
var ripple:=[]

func setup(g):
	game=g
	land=g.land
	k=g.k
	f=g.factory
	w=g.works
	for district in land.data.regions:
		var gate:Dictionary=district.gate
		var entry:Array=gate.cells[0]
		var end:Array=gate.cells[-1]
		var first:=Vector2(entry[0],entry[1])
		var last:=Vector2(end[0],end[1])
		var p:Vector3=land.midpoint(entry[0],entry[1])
		p+=Vector3((last.x-first.x)*.5,.0,(last.y-first.y)*.5)
		var root:=k.group(self,gate.id,p)
		var row:={"id":gate.id,"district":district.id,"gate":gate,"node":root,"opening":INF,"open":false,
			"fixed":k.group(root,"Footing"),"signal":k.bright("f9cf6f",.0),"locked":[],"last":-1.,
			"a":0.,"share":0.,"ready":false,"duration":1.2,"frames":[]}
		gates[gate.id]=row
		match gate.kind:
			"hedge":
				if first.x==last.x: root.rotation.y=PI*.5 if first.x<.0 else -.5*PI
				if first.y<0 or first.x==16. or first.x==-1.:
					root.position+=root.basis.z*.518
				hedge(row,gate.has("plug"))
			"bridge": span(row,false)
			"lockBridge": span(row,true)
			"water": beacons(row)
			"climb": ruins(row,float(gate.cells.size()))
			"cliff": perch(row)
		k.instance_fittings(row.fixed,true,true)
		for piece in root.find_children("*","GeometryInstance3D",true,false):
			piece.visibility_range_end=63.
			piece.visibility_range_end_margin=3.
			piece.set_layer_mask_value(4,true)
		if gate.id=="g-glasshouse":friend.den(game,row)
		pose(row,.0)
		game.towns.things["gate:"+gate.id]=row.node

func hedge(row:Dictionary,plug:bool):
	var locked:Node3D=k.group(row.node,"Clasp")
	row.binding=locked
	var plant:=Bank.new(row.id.hash())
	plant.knot(1.07,plug)
	row.wood=Bank.growth(-50.)
	row.bank=plant.bake(row.node,"Old runners",row.wood)
	row.tip=plant.finish
	var buds:=Bank.new(3142+row.id.hash())
	buds.patch(1.01,.685 if plug else .32)
	row.flowers=Bank.growth()
	row.verge=buds.bake(row.node,"Where the roots still live",row.flowers)
	row.verge.hide()
	row.marks=[]
	row.dull=k.paint("654539")
	row.living=k.bright("c4ff6c",1.064)
	row.duration=1.417
	var y:=.794
	var at:=Vector3(.0,y,.493 if plug else .339)
	for s in [-1.,1.]:
		var cord:Node3D=k.group(locked,"Turn the key",at)
		if s<.0:
			cord.rotation.y=PI
			cord.position.z=-at.z
		var p:=Vector3(.0,.0,.036)
		k.rod(cord,-Z*.062,p,.402,SEA)
		w.lip(cord,p,.188,.022,Z,GOLD)
		w.lip(cord,p+Z*.007,.156,.007,Z,BONE)
		k.rod(cord,p-Y*.083,p+Y*.042+Z*.019,.021,GOLD)
		for side in [-1.,1.]:
			var leaf:=k.ball(cord,p+Vector3(side*.054,.027,.024),Vector3(.071,.135,.031),"a5ca4a")
			leaf.rotation.z=-side*.881
		for j in 3:
			var point:=Vector3((j-1)*.207,.27-absf(j-1.)*.056,.003)
			k.rod(cord,point-Z*.026,point+Z*.013,.119,GOLD)
			row.marks.append([k.ball(cord,point+Z*.016,Vector3(.091,.094,.063),row.dull,false),j])
		for j in 4:
			var d:=Y.rotated(Z,.7854+j*PI*.5)
			k.rod(cord,d*.193,d*.583-Z*.179,.035,DARK)
			for i in 4:
				var one:=k.ball(cord,d*(.213+.09*i)-Z*(.008+.04*i),Vector3(.048,.038,.048),GOLD)
				one.rotation.z=j*PI*.5
		row.locked.append(cord)
	# The thin shimmer and the clasp face the approach from both sides.
	row.glass=k.shader("world/graft")
	var screen:=QuadMesh.new()
	screen.size=Vector2(2.178,1.663)
	k.mesh(locked,screen,at+Z*.061,row.glass,false)
	k.mesh(locked,screen,(at+Z*.061)*Vector3(1.,1.,-1.),row.glass,false)
	flower_mark(row,.0)

func flower_mark(row:Dictionary,share:float):
	row.share=share
	row.glass.set_shader_parameter("live",share)
	for bulb in row.marks:
		bulb[0].material_override=row.living if share+.00001>=(bulb[1]+1.)/3. else row.dull

func prune(row:Dictionary,a:float):
	row.binding.visible=a<.41
	row.bank.visible=a<.94
	row.verge.visible=row.open
	var stop:float=lerpf(row.tip,-.012,smoothstep(.044,.964,a))
	row.wood.set_shader_parameter("growth_stop",stop)
	row.glass.set_shader_parameter("loosen",smoothstep(.0,.441,a))
	for i in row.locked.size():
		var key:Node3D=row.locked[i]
		key.position.y=.794+.131*sin(PI*minf(1.,a*2.5))-.964*smoothstep(.132,.446,a)
		key.rotation.x=signf(key.position.z)*a*3.146

func piling(parent:Node3D,p:Vector3,height:float,mat,light:Material):
	k.lathe(parent,p,[.085,-.157,.105,.0,.081,.076,.074,height-.103,.087,height-.053,.0,height-.025],mat,12)
	for y in [.045,height-.187,height-.091]: w.lip(parent,p+Y*y,.083,.016,Y,GOLD)
	k.lathe(parent,p+Y*(height-.049),[.094,.0,.116,.044,.073,.069,.063,.084,.0,.093],GOLD,12)
	k.ball(parent,p+Y*(height+.059),Vector3(.133,.166,.133),light,false)

func cable(parent:Node3D,a:Vector3,b:Vector3,slack:float,thickness:float,mat):
	var prev:=a
	var n:=ceili(8.*a.distance_to(b))
	for i in range(1,n+1):
		var r:=i/float(n)
		var q:=a.lerp(b,r)-Y*(r*(1.-r)*4.*slack)
		k.rod(parent,prev,q,thickness,mat)
		prev=q

func beacons(row:Dictionary):
	# The old moat has no deck. Pairs of bollards and paired buoys mark
	# the lane over the water that the hover upgrade lets you cross.
	for side in [-1.,1.]:
		for end in [-1.,1.]:
			var p:=Vector3(.947*side,.0,end*1.589)
			piling(row.fixed,p,.516,SEA,row.signal)
			if end<0:
				var buoy:=k.group(row.node,"Float",Vector3(side*.887,.0,.0))
				k.lathe(buoy,O,[.074,-.103,.119,-.073,.112,.043,.087,.074,.0,.089],RED,14)
				w.lip(buoy,Y*.034,.107,.014,Y,BONE)
				k.ball(buoy,Y*.076,Vector3(.148,.086,.148),row.signal,false)
				ripple.append([buoy,side])
		for i in 5:
			var p:=Vector3(.831*side,.0,(i-2)*.537)
			k.ball(row.fixed,p,Vector3(.061,.021,.061),row.signal,false)

func span(row:Dictionary,lift:bool):
	row.duration=2.457 if lift else 2.728
	var reach:=1. if lift else 2.
	var rack:Node3D=row.fixed
	for side in [-1.,1.]:
		for end in [-1.,1.]:
			var pier:=Vector3(end*(reach+.058),.0,.967*side)
			f.rounded_box(rack,pier-Y*.319,Vector3(.433,.847,.361),STONE,.044)
			piling(rack,pier,1.733 if lift else .81,SEA if lift else WOOD,row.signal)
			if lift:
				var axle:=pier+Y*1.335
				k.rod(rack,axle-Z*.136,axle+Z*.136,.109,DARK)
				var pul:=k.group(row.node,"Winch",axle+Z*(side*.119))
				row.locked.append(pul)
				w.lip(pul,O,.166,.023,Z,GOLD)
				for r in 6:
					k.rod(pul,O,Y.rotated(Z,r*TAU/6.)*.166,.024,RED)
				k.instance_fittings(pul)
				k.rod(rack,pier+X*.154*end-Z*.001+Y*1.333,pier+X*.154*end+Y*.249,.022,"9d7448")
				k.rod(rack,pier-X*.154*end+Y*1.333,pier-X*.154*end-Y*.452,.017,GOLD)
				var counter:=f.rounded_box(row.node,axle+X*.154*end,Vector3(.174,.311,.149),SEA,.036) as Node3D
				row.frames.append([counter,.0,counter.position,false])
	for side in [-1.,1.]:
		var beam:Node3D=k.group(row.node,"Stringer",Vector3(.0,-.095,.79*side))
		f.rounded_box(beam,O,Vector3(reach*2.11,.181,.182),DARK,.031)
		for i in 7:
			var x:=reach*(i-3)/3.
			k.rod(beam,Vector3(x,.0,.074*side),Vector3(x,.0,.104*side),.068,GOLD)
		k.instance_fittings(beam)
		row.frames.append([beam,.0,beam.position,true])
	var count:=8 if lift else 16
	var width:=reach*2./count
	for i in count:
		var x:=(i-(count-1.)*.5)*width
		var p:=Vector3(x,-.022,.0)
		var plank:Node3D=k.group(row.node,"Board",p)
		var paint:String=["b5713d","995125","ae6d42","935438","b9743e"][(i*3+1)%5]
		f.rounded_box(plank,O,Vector3(width-.009,.088,1.999),paint,.013)
		for s in [-1.,1.]:
			k.ball(plank,Vector3(.0,.041,s*.784),Vector3(.042,.016,.042),DARK,false)
			f.rounded_box(plank,Vector3(.0,.052,s*.937),Vector3(width-.009,.055,.147),GOLD if lift else DARK,.014)
			if i%3==0 and not lift: k.rod(plank,Vector3(.0,.083,.923*s),Vector3(.0,.104,.923*s),.062,row.signal)
		k.instance_fittings(plank)
		var index:=mini(i,count-i-1)
		row.frames.append([plank,.116+index*.076+(i%2)*.026,p,true])
	var balustrade:=k.group(row.node,"Rope rails")
	for s in [-1.,1.]:
		var r:float=.927*s
		piling(balustrade,Vector3(.0,.044,r),.615,SEA,row.signal)
		for side in [-1.,1.]:
			cable(balustrade,Vector3(.0,.614,r),Vector3(side*reach,.686,r),.074 if lift else .141,.035,"cc9059")
			cable(balustrade,Vector3(.0,.366,r),Vector3(side*reach,.445,r),.069 if lift else .134,.023,"ae7d55")
	k.instance_fittings(balustrade,true,true)
	row.frames.append([balustrade,.735,O,true])
	if lift: return
	var wreck:Node3D=k.group(row.node,"Rotten tongue")
	for i in 5:
		var side:=1. if i%2 else -1.
		var p:=Vector3(side*(1.849-(i/2)*.211),-.084,.047*sin(i))
		var joist:Node3D=f.rounded_box(wreck,p,Vector3(.195,.084,1.845-i*.139),WOOD,.012)
		joist.rotation=Vector3(sin(i*12.17)*.22,side*i*.04,side*i*.147)
	for side in [-1.,1.]:
		var at:=Vector3(.0,-.285,.724*side)
		for end in [-1.,1.]:
			var stump:Node3D=f.rounded_box(wreck,at+X*(end*1.37),Vector3(1.45,.176,.159),DARK,.023)
			stump.rotation.z=end*.229
			cable(wreck,Vector3(1.98*end,.641,.963*side),at+X*.981*end,.215,.032,"ab7654")
	row.wreck=wreck

func mend(row:Dictionary,a:float):
	if row.gate.kind=="lockBridge":
		var u:=smoothstep(.08,.91,a)
		for gear in row.locked: gear.rotation.z=signf(gear.position.x)*u*TAU*1.126
		for item in row.frames:
			var y:float=-.607+u*.607 if item[3] else -.841*u-.199
			item[0].position=item[2]+Y*y
			item[0].visible=item[3]==false or u>.04
		return
	row.wreck.visible=a<.259
	row.wreck.position.y=-smoothstep(.0,.276,a)*.761
	for item in row.frames:
		var b:=smoothstep(item[1],item[1]+.21,a)
		var board:Node3D=item[0]
		board.visible=b>.012
		if not board.visible: continue
		board.position=item[2]+Y*(.718*sin(b*PI*.864)+.851)*(1.-b)
		board.rotation.z=(1.-b)*.342*signf(item[2].x)
		board.rotation.x=(1.-b)*.62

func ruins(row:Dictionary,width:float):
	var broken:=k.group(row.node,"Fallen skybridge")
	row.wreck=broken
	for i in 5:
		var asset:Node3D=f.rounded_box(broken,Vector3(.0,.058+.087*i,.014*sin(i)),Vector3(width*.93,.146,.331),BONE if i%2==0 else STONE,.023)
		asset.rotation=Vector3(.121*sin(i),.07*cos(i*7.),.225*sin(i*13.))
	for side in [-1.,1.]:
		var tip:=Vector3(side*width*.464,.0,.0)
		f.rounded_box(row.fixed,tip+Y*.243,Vector3(.184,.61,.361),STONE,.029)
		piling(row.fixed,tip+Y*.461,.516,SEA,row.signal)
		k.rod(broken,tip+Y*.59,Vector3(.0,.254,.02),.043,WOOD)
		cable(row.fixed,tip+Y*.82,tip-Z*.288+Y*.431,.168,.033,GOLD)
	for i in 4:
		f.rounded_box(row.fixed,Vector3(.0,.006,i*.24-.36),Vector3(width*.853,.066,.23),WOOD,.009)

func perch(row:Dictionary):
	var landing:Vector3=row.node.position
	var departure:=landing-X*2.
	for area in land.data.regions:
		for spot in area.perches:
			if spot.to==row.gate.cells[0]: departure=land.midpoint(spot.x,spot.z)
	# A narrow break through the windward ridge. The two broken wings of
	# the grating hinge up behind the first flight for anyone on foot.
	row.duration=1.119
	for side in [-1.,1.]:
		var seat:=Vector3(-1.+.5*side,-.032,.5)
		var gull:=k.group(row.node,"Wing bridge",seat)
		row.frames.append([gull,side])
		for i in 10:
			var at:=Vector3(-.251*side,.0,.195*(i-4.5))
			f.rounded_box(gull,at,Vector3(.496,.076,.186),SEA if i%2 else "317578",.016)
			var pin:=k.ball(gull,at+Y*.037,Vector3(.268,.012,.019),GOLD)
			pin.rotation.y=i*.11*side
		for j in [-1.,1.]:
			var post:Vector3=Z*(j*.925)
			k.rod(gull,post,post-X*side*.488,.106,BONE)
			k.rod(row.fixed,seat+post-Z*.082,seat+post+Z*.082,.119,GOLD)
			var cable_end:Vector3=seat+post-Y*1.643+X*side*.212
			k.rod(row.fixed,seat+post,cable_end,.114,STONE)
			w.lip(row.fixed,cable_end+Y*.135,.091,.024,Y,GOLD)
		k.instance_fittings(gull,true,true)
	for p in [departure,landing]:
		var marker:Node3D=k.group(row.fixed,"Wind rose",p-landing)
		var side:=1. if p==landing else -1.
		k.lathe(marker,O,[.0,-.041,.586,-.041,.58,.021,.431,.038,.0,.038],SEA,32)
		w.lip(marker,Y*.041,.417,.018,Y,GOLD)
		for j in 8:
			var d:=X.rotated(Y,j*PI/4.)
			var feather:=k.ball(marker,d*.265+Y*.042,Vector3(.196,.026,.053),row.signal if j%2==0 else BONE)
			feather.rotation.y=j*PI/4.
		var post:=Vector3(.0,.02,side*.651)
		piling(marker,post,.822,WOOD,row.signal)
		var wind:=k.group(row.node,"Wind vane",p-landing+post+Y*1.117)
		row.locked.append(wind)
		k.rod(marker,post+Y*.888,post+Y*1.127,.033,GOLD)
		k.rod(wind,-X*.347,X*.252,.019,GOLD)
		k.ball(wind,X*.24,Vector3(.204,.08,.041),GOLD)
		for s in [-1.,1.]:
			var leaf:=k.ball(wind,Vector3(-.238,.048*s,.0),Vector3(.255,.057,.021),RED)
			leaf.rotation.z=.32*s

func reading(world:Dictionary):
	for state in world.hedges:
		var gate:Dictionary=gates[state.id]
		gate.ready=state.ready
		flower_mark(gate,minf(1.,state.share/maxf(.001,state.target)))

func sync(world:Dictionary,loading:bool):
	if loading:friend.settle()
	reading(world)
	for row in gates.values():
		var opened:bool=row.id in world.gates
		if not loading and opened==row.open: continue
		row.open=opened
		row.opening=game.t-6. if loading and opened else game.t if opened else INF
		row.last=-1.
		if row.has("flowers"):
			row.flowers.set_shader_parameter("planted",row.opening+.44 if opened else 1e6)
			game.bloom.dye(row.flowers,{})
		pose(row,1. if loading and opened else .0)

func pose(row:Dictionary,u:float):
	if row.last==u: return
	row.last=u
	row.signal.albedo_color=Color("815337").lerp(Color("ffdb69"),u)
	row.signal.emission_energy_multiplier=u*1.283
	match row.gate.kind:
		"hedge": prune(row,u)
		"bridge","lockBridge": mend(row,u)
		"cliff":
			for pair in row.frames: pair[0].rotation.z=pair[1]*(1.-smoothstep(.06,.96,u))*1.423
		"climb":
			row.wreck.visible=u<.978
			row.wreck.position.y=-.82*smoothstep(.0,.931,u)
			row.wreck.rotation.x=.311*u

func celebrate(id:String):
	if id=="g-glasshouse":friend.return_to_bank(game)
	if not gates.has(id): return
	var row:Dictionary=gates[id]
	var p:Vector3=row.node.position
	if game.hero.position.distance_squared_to(p)>144.: return
	match row.gate.kind:
		"hedge":
			game.sounds.emit("leaf-01",-6.,.59)
			game.sounds.clocks.append([game.t+.32,"leaf-03",-7.,.738])
			for i in 37:
				var a:=X.rotated(Y,i*2.413)
				game.vfx.spark(p+Y*(.384+.018*i)+a*.398,game.t+i*.027,.782,a*.769+Y*.224,.143,true)
		"bridge","lockBridge":
			game.hero.act("assemble",game.t,1.163)
			for i in 8:
				game.sounds.clocks.append([game.t+.412+i*.219,"copper",-13.,.733+.074*i])
		_: game.sounds.emit("event",-9.,.94)

func update(t:float):
	friend.cross(t)
	for row in gates.values():
		if row.open: pose(row,clampf((t-row.opening)/row.duration,.0,1.))
		if row.node.position.distance_squared_to(game.hero.position)>2025.: continue
		if row.gate.kind=="hedge" and not row.open:
			var tensing:float=game.hold_progress() if game.use_id=="gate:"+row.id else .0
			row.glass.set_shader_parameter("cut",tensing)
			row.binding.rotation.z=.133*tensing*sin(t*18.)
			row.binding.position.y=.029*tensing
			for key in row.locked: key.rotation.z=1.572*smoothstep(.34,1.,tensing)
		elif row.gate.kind=="cliff":
			for vane in row.locked: vane.rotation.y=.48*sin(t*.78)+.096*cos(t*1.69)
	for item in ripple:
		var sign_x:float=item[1]
		item[0].position.y=-.023+.026*sin(t*3.141+sign_x)
		item[0].rotation.z=.118*cos(t*2.144+sign_x)
