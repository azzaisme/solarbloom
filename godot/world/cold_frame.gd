extends Node3D
## Fern leaves a broken corner in her cold frame for pollinators. The gap
## in the lid and the bee's flight path share one local coordinate system.
const Leaves=preload("res://plants/garland.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const WHITE="ffefc9"
const PAINT="538972"
const HOME=Vector3(.252,.326,-.011)
const GAP=Vector3(.362,.298,.18)
const OVER=Vector3(.367,.461,.216)
const FLIGHT=2.43
const INSIDE=3.228
var game
var k
var f
var fruit:=[]
var bee:Dictionary
var glass:StandardMaterial3D
var ripe:=false
var beginning:=INF
var active:=false
var touched:=false

func beam(root:Node3D,a:Vector3,b:Vector3,size:float,paint):
	var v:=b-a
	var beam_part:MeshInstance3D=f.rounded_box(root,(a+b)*.5,Vector3(size,size,v.length()+.002),paint,.003)
	beam_part.quaternion=Quaternion(Z,v.normalized())

func pane(points:Array):
	var shape:=SurfaceTool.new()
	shape.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(2,points.size()):
		for p in [points[0],points[i-1],points[i]]:shape.add_vertex(p)
	shape.generate_normals()
	k.mesh(self,shape.commit(),Vector3.ZERO,glass,false)

func top(x:float,z:float)->Vector3:
	return Vector3(x,.381-z*.46,z)

func setup(owner):
	game=owner
	k=game.k
	f=game.factory
	var frame:Node3D=k.group(self,"Mortised larch")
	glass=k.paint(Color("a4eee644")).duplicate()
	glass.roughness=.172
	glass.cull_mode=BaseMaterial3D.CULL_DISABLED
	f.rounded_box(frame,Y*.061,Vector3(.967,.11,.631),PAINT,.016)
	f.rounded_box(frame,Y*.104,Vector3(.917,.032,.576),"62402c",.012)
	for s in [-1.,1.]:
		var x:float=.449*s
		var z:float=.29*s
		beam(frame,top(x,-.30),top(x,.306),.042,WHITE)
		beam(frame,top(-.452,z),top(.452,z),.038,WHITE)
		f.rounded_box(frame,Z*z+Y*.134,Vector3(.913,.052,.039),WHITE,.008)
		for t in [-1.,1.]:
			var p:=Vector3(x,.061,.29*t)
			beam(frame,p,top(x,p.z),.038,WHITE)
			f.disc(frame,top(x,p.z).y+.009,.01,.014,f.brass,p-Y*.061)
		pane([Vector3(x,.12,-.29),top(x,-.29),top(x,.29),Vector3(x,.12,.29)])
		pane([Vector3(-.45,.12,z),top(-.45,z),top(.45,z),Vector3(.45,.12,z)])
		var hinge:=Vector3(.279*s,.537,-.287)
		k.rod(frame,hinge-X*.044,hinge+X*.044,.021,f.brass)
		f.rounded_box(frame,hinge-Z*.029-Y*.046,Vector3(.057,.109,.008),f.brass,.002)
	beam(frame,top(.0,-.29),top(.0,.29),.029,WHITE)
	pane([top(-.447,-.29),top(.0,-.29),top(.0,.29),top(-.447,.29)])
	# A cut-out polygon. Splinters lie on the two remaining sides. Even
	# from below there is no invisible panel the bee must fly through.
	pane([top(.0,-.29),top(.447,-.29),top(.447,.023),top(.341,.096),
		top(.309,.095),top(.26,.147),top(.241,.206),top(.176,.29),top(.0,.29)])
	var crack:StandardMaterial3D=k.bright("d5f7ec",.113)
	for line in [[.31,.095,.221,.043,.164,.036,.082,-.062],[.267,.152,.142,.128,.081,.139,.02,.145],
			[.343,.095,.329,.035,.343,.014,.327,-.037],[.212,.24,.125,.226,.107,.192,.071,.207]]:
		for j in 3:
			k.rod(self,top(line[j*2],line[2*j+1])+Y*.002,top(line[j*2+2],line[j*2+3])+Y*.002,.0026-.00053*j,crack,false)
	for front in [-1.,1.]:
		var u:Vector3=X*.094*front+Y*.121+Z*.328
		k.rod(frame,u,u+Z*.044,.015,f.brass)
	k.rod(frame,Vector3(-.111,.121,.372),Vector3(.111,.121,.372),.021,f.brass)
	for i in 45:
		var spot:=Vector3(.442*sin(i*2.63),.12,.268*cos(i*.962))
		k.ball(frame,spot,Vector3(.047,.017,.036),"664831" if i%3 else "85553e")
	f.forge(frame,k.shader("world/cast",{"age":.426}))
	plants()
	bee=game.visitors.visitor("bumblebee",.824)
	bee.model.reparent(self,false)
	bee.model.hide()

func plants():
	var plant:=Leaves.new(873)
	for i in 3:
		var base:=Vector3(-.291+.292*i,.121,-.078)
		var final:=base+Y*(.25+.027*sin(4.*i))
		var stem:=plant.arc(base,base+Y*.128+X*.062,final-X*.038,final,15)
		plant.stem(stem,.009,.004,Color("608226"),-44.,1.,7,.0,.0)
		for j in 9:
			var v:=Z.rotated(Y,2.39*j+2.3*i)
			var dir:=v-Y*.19
			plant.leaflet(stem[j+4],dir,-40.,.065+.034*sin(i+j),.009)
		for side in [-1.,1.]:
			var joint:Vector3=stem[6 if side<.0 else 10]
			var hold:=joint+Vector3(side*.056,-.014,.095)
			plant.stem(plant.arc(joint,joint+Y*.044,hold+Y*.031,hold,7),.004,.003,Color("598426"),-40.,1.,5,.0,.0)
			var pod:Node3D=k.group(self,"Truss",hold)
			var skin:StandardMaterial3D=k.paint("649731").duplicate()
			skin.roughness=.361
			var flower:Node3D=k.group(self,"Blossom",hold)
			for n in 5:
				var d:=Z.rotated(Y,TAU*n/5.)
				var a:MeshInstance3D=k.ball(flower,d*.023,Vector3(.021,.014,.043),"fff163")
				a.rotation.y=n*TAU/5.
				var b:MeshInstance3D=k.ball(pod,d*.021-Y*.009,Vector3(.012,.012,.046),"498131")
				b.rotation.y=n*TAU/5.
				b.rotation.x=.327
			k.ball(pod,-Y*.051,Vector3(.112,.103,.115),skin)
			k.ball(flower,Vector3.ZERO,Vector3.ONE*.026,"ef9228")
			fruit.append({"pod":pod,"flower":flower,"skin":skin,"delay":(2.-i)*.311+.053*side})
	plant.bake(self,"Tomato plants",Leaves.growth(-57.))

func ripen(duration:float):
	for truss in fruit:
		var t:float=duration-truss.delay
		var grow:=smoothstep(.0,2.11,t)
		var red:=smoothstep(1.092,3.429,t)
		truss.pod.visible=grow>.009
		truss.pod.scale=Vector3.ONE*(.01+.99*grow)
		truss.flower.visible=grow<.78
		truss.flower.scale=Vector3.ONE*(1.-.99*smoothstep(.0,.78,grow))
		truss.skin.albedo_color=Color("77942f").lerp(Color("fca629"),minf(red*1.971,1.)).lerp(Color("d33b21"),smoothstep(.374,1.,red))

func approach(t:float)->Vector3:
	var from:=Vector3(-.91,.713,.977)
	if t<FLIGHT:
		var u:=smoothstep(.0,FLIGHT,t)
		return from.bezier_interpolate(Vector3(.267,1.11,1.34),Vector3(.843,.536,.083),OVER,u)+Y*.057*sin(9.*t)*(1.-u)
	if t<INSIDE:
		var u:=smoothstep(FLIGHT,INSIDE,t)
		var under:=GAP+Vector3(-.017,-.069,-.081)
		if u<.46:return OVER.lerp(GAP,u/.46)
		return GAP.bezier_interpolate(under,HOME+X*.031-Y*.056,HOME,(u-.46)/.54)
	return HOME+Y*.014*sin((t-INSIDE)*4.)

func buzz(t:float,dt:float):
	var insect:Node3D=bee.model
	insect.show()
	var p:=approach(t)
	var delta:=p-insect.position
	insect.position=p
	if delta.length()>.0001 and t<INSIDE:insect.rotation.y=lerp_angle(insect.rotation.y,atan2(delta.x,delta.z),1.-exp(-dt*17.1))
	if t>=INSIDE:insect.rotation.y=lerp_angle(insect.rotation.y,2.546,1.-exp(-dt*6.1))
	insect.rotation.x=.21+.184*smoothstep(FLIGHT-.19,FLIGHT+.23,t)
	game.visitors.play(bee,"follow" if t<INSIDE else "idle",1.17,dt,t)

func set_fruit(on:bool):
	ripe=on
	if not active:ripen(12. if on else -1.)

func enter():
	active=true
	beginning=INF
	visible=true
	bee.model.hide()
	ripen(-1.)

func fly(clock:float):
	beginning=clock
	touched=false

func read(clock:float,dt:float):
	if clock<beginning:return
	var elapsed:=clock-beginning
	buzz(elapsed,dt)
	ripen(elapsed-INSIDE)
	if elapsed>=INSIDE and not touched:
		touched=true
		game.sounds.emit("seed",-21.,1.139)

func leave(earned:bool):
	active=false
	bee.model.hide()
	set_fruit(earned or ripe)

func tick(t:float,dt:float):
	if active:return
	var range_sq:float=game.cam.position.distance_squared_to(global_position)
	visible=range_sq<1638.
	var here:bool=ripe and range_sq<167. and game.sun.day>.4 and not game.climate.snow.active
	bee.model.visible=here
	if not here:return
	# Head out through the same gap and circle back to the flowers.
	var cycle:=fposmod(t,14.6)
	buzz(7.3-absf(cycle-7.3),dt)
