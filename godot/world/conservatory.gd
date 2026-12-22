extends RefCounted
## Space in the conservatory is local to the model. Each opening has one
## basis shared by the jamb, moving sash, planter and visiting bumblebees.
const Hardware=preload("res://world/instruments.gd")
const Plant=preload("res://plants/meadow.gd")
const O=Vector3.ZERO
const Y=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
const I=Basis.IDENTITY
var game
var shell:MeshInstance3D
var body:Node3D
var row:Dictionary
var spec:Dictionary
var windows:=[]
var sizes:={}
var glass:ShaderMaterial
var trim:ShaderMaterial
var leaves:ShaderMaterial
var level:=-1.
var since:=-INF
var bees:=[]
var last_tick:=-INF

func setup(g,site:Dictionary):
	game=g
	row=site
	spec=game.land.data.vents
	body=row.body
	shell=body.find_children("*","MeshInstance3D",true,false)[0]
	var bays:=Hardware.new()
	var seeds:=Plant.new(7481)
	glass=g.k.shader("world/sash")
	trim=g.k.shader("world/street",{"instrument":true})
	for a in spec.panels:
		var left:=Vector3(a.hinge[0],spec.y0,a.hinge[1])
		var along:=Vector3(a.along[0],.0,a.along[1])
		var out:=Vector3(a.out[0],.0,a.out[1])
		var axes:=Basis(along,Y,out)
		var w:float=a.width
		var h:float=spec.height
		var center:=left+along*w*.5+Y*h*.5
		var seat:=left+out*float(spec.out)
		var pivot:Node3D=g.k.group(body,"Sash",seat)
		var key:=roundi(1000.*w)
		if not sizes.has(key):sizes[key]=sash(w,h)
		part(pivot,sizes[key][0],O,trim)
		part(pivot,sizes[key][1],Vector3(w*.5,h*.5,.0),glass,false)
		var index:=windows.size()
		var place:=center+along*w*.107-Y*.036
		windows.append({"base":axes,"mid":center,"pivot":pivot,"through":place,
			"closed":seat,"w":w,"order":index/float(spec.panels.size()-1)})
		bays.frame=Transform3D(axes,left)
		reveal(bays,w,h)
		plant_window(seeds,left,along,out,w,index)
	var surround:=part(body,bays.take(),O,trim)
	surround.name="Window seats"
	leaves=Plant.growth(1e6,1.717)
	var plants:=seeds.bake_later(body,"Summer inside",leaves,false)
	plants.set_layer_mask_value(4,true)
	plants.visibility_range_end=19.
	pose(-INF)
	for i in 6:
		var bee:Dictionary=game.visitors.visitor("bumblebee",.86)
		bee.model.reparent(body,false)
		bees.append(bee)

func part(parent:Node3D,mesh:Mesh,at:Vector3,material:Material,casts:=true)->MeshInstance3D:
	var obj:MeshInstance3D=game.k.mesh(parent,mesh,at,material,casts)
	obj.set_layer_mask_value(4,true)
	obj.visibility_range_end=35.
	return obj

func sash(w:float,h:float)->Array:
	var rail:=Hardware.new()
	var bar:float=spec.bar
	for x in [bar*.5,w-bar*.5]:
		rail.board(Vector3(x,.5*h,.0),Vector3(bar,h,.044),"f1ce8d",Hardware.PORCELAIN)
	for y in [bar*.5,h-bar*.5,h*.641]:
		rail.board(Vector3(.5*w,y,.0),Vector3(w,.038,.048),"e7b974",Hardware.BRASS)
	rail.board(Vector3(w*.5,h*.813,.0),Vector3(.021,h*.307,.039),"9b652e",Hardware.BRASS)
	rail.board(Vector3(.5*w,.073,.018),Vector3(w,.029,.032),"399592",Hardware.ENAMEL)
	for y in [.141,h-.141]:
		rail.pin(Vector3(.01,y-.041,.04),Vector3(.01,y+.036,.04),.024,Hardware.GOLD,Hardware.BRASS)
	var handle:=Vector3(w-.029,.363,.027)
	rail.pin(handle,handle+Z*.035,.014,Hardware.BRONZE,Hardware.BRASS)
	rail.bead(handle+Z*.032,Vector3(.038,.084,.039),Hardware.GOLD,Hardware.BRASS)
	var sheet:=QuadMesh.new()
	sheet.size=Vector2(w-bar,h-bar)
	return [rail.take(),sheet]

func reveal(rail:Hardware,w:float,h:float):
	# Recess the planters inside a timber bay, in the room behind the sill.
	rail.board(Vector3(w*.5,h*.5,-.931),Vector3(w+.178,h+.179,.051),"295146",Hardware.ENAMEL)
	for j in 7:
		rail.board(Vector3((j+.5)*w/7.,h*.5,-.891),Vector3(w*.138,h+.124,.041),"304436" if j%2 else "314c3b",Hardware.OAK)
	for h0 in [.12,.656]:
		rail.board(Vector3(w*.5,h0,-.862),Vector3(w,.048,.056),"a97035",Hardware.BRASS)
	rail.pin(Vector3(w*.5,h,-.455),Vector3(w*.5,h-.076,-.455),.007,"634521",Hardware.IRON)
	rail.bead(Vector3(w*.5,h-.107,-.455),Vector3(.076,.107,.076),"ffde80",Hardware.LAMP)
	rail.disk(Vector3(w*.5,h-.081,-.455),.065,.028,"9d682b",Hardware.BRASS)
	for x in [.0,w]:
		rail.board(Vector3(x,h*.5,-.426),Vector3(.037,h+.086,.959),"3d6355",Hardware.ENAMEL)
		rail.board(Vector3(x,h*.5,.049),Vector3(.04,h+.086,.034),Hardware.IVORY,Hardware.PORCELAIN)
	for y in [.0,h]:
		rail.board(Vector3(w*.5,y,-.421),Vector3(w+.036,.03,.935),"bf8040",Hardware.BRASS)
		rail.board(Vector3(w*.5,y,.053),Vector3(w+.039,.044,.078),Hardware.IVORY,Hardware.PORCELAIN)
	rail.board(Vector3(w*.5,-.054,-.481),Vector3(w+.018,.129,.396),"a55530",Hardware.OAK)
	rail.board(Vector3(w*.5,.018,-.477),Vector3(w-.025,.033,.353),"3d2721",Hardware.OAK)

func plant_window(plant:Plant,base:Vector3,along:Vector3,out:Vector3,w:float,i:int):
	var at:=base+along*(.52*w)-out*.47+Y*.024
	var start:=.06+i*.061
	for j in 12:
		var d:=plant.radial(2.4*j+i)
		var extent:=plant.rand(.137,w*.64)
		var tip:=Y*plant.rand(.189,.379)+d*extent
		plant.blade(at,tip,.061,Color(plant.pick(plant.LEAF_COLORS)),start+j*.024,.871,1,.114,.209,6)
	var end:=at+along*.048+out*.06+Y*.382
	var t:=plant.stem(plant.arc(at,at+Y*.25,end-out*.036,end,6),.011,.007,Color("6a8a2f"),start,.619,5,.0,.091)
	for j in 5:
		var origin:=at+plant.radial(2.4*j)*.092
		var tip:=origin+Y*plant.rand(.15,.287)+plant.radial(j)*.079
		var tint:=Color(["ffa64d","e64248","ff7b98","f66e4a","ffd45f"][j])
		var finish:=plant.stem([origin,tip],.008,.006,Color("5b8522"),start,.52,4,.0,.05)
		plant.daisy(tip,finish+.126,.058,tint,.067)
	plant.daisy(end,t,.093,Color(["ff6e7e","ffca46","fffce9","ff9769"][i%4]),.091)

func pose(t:float):
	var now:float=row.since
	var opened:=clampf((t-now)/float(spec.seconds),.0,1.)
	if now!=since:
		since=now
		var alive:bool=now<INF
		leaves.set_shader_parameter("planted",now if alive else 1e6)
		trim.set_shader_parameter("mended",1. if alive else .0)
		trim.set_shader_parameter("began",now if alive else -20.)
		glass.set_shader_parameter("restored",alive)
	if opened==level:return
	level=opened
	for window in windows:
		var delay:float=window.order*(1.-spec.each)
		var fraction:=smoothstep(delay,delay+spec.each,level)
		window.open=fraction
		window.pivot.basis=window.base*Basis(Y,-fraction*deg_to_rad(spec.swing))

# The six pollinators start on the flowers and return to the next flower
# along their wall. They only cross the wall on its normal, past the free
# edge of the glass. The trip outside has room for a banking turn.
func blossom(window:Dictionary)->Vector3:
	return window.mid+window.base.x*(.02*window.w+.048)-window.base.z*.41+Y*.098

func run(a:Dictionary,b:Dictionary,u:float)->Vector3:
	var out:Vector3=a.base.z
	var start:Vector3=a.through
	var end:Vector3=b.through
	var dir:Vector3=a.base.x
	var bow:=Y*.147
	var leg:=out*.684
	if u<.113:
		var e:=u/.113
		var perch:=blossom(a)
		return perch.bezier_interpolate(perch+bow*.63,start-out*.245,start,e)
	if u<.268:
		var e:float=(u-.113)/.155
		return start.bezier_interpolate(start+out*.356,start+out*.494,start+leg,e)
	if u<.579:
		var e:float=(u-.268)/.311
		var crest:Vector3=start.lerp(end,e)
		crest+=out*(.684+.888*sin(e*PI))
		crest+=dir*.257*sin(e*TAU)*sin(e*PI)
		return crest+Y*sin(e*PI)*(.407+.155*sin(e*8.+start.z*7.))
	if u<.744:
		var e:float=(u-.579)/.165
		return (end+leg).bezier_interpolate(end+out*.522,end+out*.352,end,e)
	if u<.866:
		var e:float=(u-.744)/.122
		var perch:=blossom(b)
		return end.bezier_interpolate(end-out*.241,perch+bow*.707,perch,e)
	return blossom(b)

func pollinate(t:float):
	var dt:=clampf(t-last_tick,.0,.097)
	var just_started:=t-last_tick>.38 or t<last_tick
	last_tick=t
	var nearby:=body.global_position.distance_squared_to(game.cam.global_position)<294.
	var visit:bool=level>.999 and nearby and game.sun.day>.168 and not game.visitors.frost
	for i in bees.size():
		var bee:Dictionary=bees[i]
		var model:Node3D=bee.model
		var visible_last:=model.visible
		model.visible=visit
		if not visit:continue
		var travel:=5.338+.271*i
		var first:=i*3
		var clock:=maxf(.0,(t-since-float(spec.seconds)-i*.314)/travel)
		var place:=int(floor(clock))%3
		var phase:=fposmod(clock,1.)
		var a:Dictionary=windows[first+place]
		var b:Dictionary=windows[first+(place+1)%3]
		var p:=run(a,b,phase)
		var d:=run(a,b,phase+.004)-p
		var at_rest:=phase>=.863 or clock<.001
		if at_rest:d=b.base.z
		var yaw:=atan2(d.x,d.z)
		model.position=p
		var turn:=wrapf(yaw-model.rotation.y,-PI,PI)
		if just_started or not visible_last:turn=.0
		model.rotation.y=lerp_angle(model.rotation.y,yaw,1.-exp(-dt*(5. if at_rest else 17.))) if visible_last else yaw
		model.rotation.z=lerpf(model.rotation.z,clampf(-turn*.526,-.65,.65),1.-exp(-dt*7.4))
		var dip:=.531+.158*sin(t*9.1) if at_rest else clampf(.14-d.normalized().y*.68,-.356,.692)
		model.rotation.x=lerpf(model.rotation.x,dip,1.-exp(-dt*15.))
		bee.pollen=move_toward(bee.pollen,1. if at_rest else .43,dt*(1.182 if at_rest else .093))
		for pad in bee.packets:
			pad[0].scale=pad[1]*maxf(.01,bee.pollen)
			pad[2].scale=pad[3]*maxf(.01,bee.pollen*bee.pollen)
		game.visitors.play(bee,"idle" if at_rest else "follow",.976+.038*i,dt,t+i*2.31)
