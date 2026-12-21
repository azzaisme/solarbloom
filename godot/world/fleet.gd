extends Node3D
## A contact sheet of eyes belongs to a single pilot. Sharing the visor
## material would make every drone blink at once. Tools stay with the job
## in flight, including when Bloombot changes the hub's next assignment.
const UP=Vector3.UP
const FWD=Vector3.BACK
const KIT={
	"restorer":[],
	"gardener":["gardener-kit","gardener-pot"],
	"scout":["scout-lens","scout-wings","scout-periscope"],
	"courier":["courier-rotor","courier-parcel"],
	"harvester":["harvester-basket","harvester-arms","harvester-fruit"],
	"spark":["spark-tail","spark-bolt"]}
const GLOW={"restorer":"79e9ea","gardener":"42ccff","scout":"cffda8","courier":"ffb249","harvester":"ffc16b","spark":"fff261"}
var ships:={}
var game
var k
var layer:=""
const PERCH=Vector3(.067,1.346,.338)
var perch:Node3D
var night_light:StandardMaterial3D

func setup(world):
	game=world
	k=game.k
	# A cradle on the fixed frame, outside the panel's sweep.
	perch=k.group(self,"Sun perch",Vector3(5.5,0,5.5))
	night_light=k.bright("ffe79b",.62)
	var a:=Vector3(.061,.126,.338)
	k.rod(perch,a,a+UP*.922,.037,"594534")
	k.rod(perch,a,a+UP*.219,.058,"966938")
	k.rod(perch,a+UP*.856,a+UP*.916,.063,"d7a353")
	game.factory.disc(perch,.973,.107,.052,"81522e",Vector3(a.x,0,a.z))
	game.factory.disc(perch,1.025,.074,.086,night_light,Vector3(a.x,0,a.z))
	game.factory.disc(perch,1.102,.147,.033,"dfa747",Vector3(a.x,0,a.z))
	game.factory.disc(perch,1.132,.113,.016,"465157",Vector3(a.x,0,a.z))
	for i in 4:
		var p:=a+FWD.rotated(UP,i*PI*.5)*.078
		k.rod(perch,p+UP*.89,p+UP*.996,.008,"674637")

func enamel(model:Node3D):
	for part in model.find_children("*","MeshInstance3D",true,false):
		for i in part.mesh.get_surface_count():
			var mat=part.mesh.surface_get_material(i)
			if not mat: continue
			var id:String=mat.resource_name.to_lower()
			if "shell" in id or "gold" in id:
				part.set_surface_override_material(i,k.shader("play/enamel",{
					"clay":Color("e6a448" if "gold" in id else "dbc7ac" if "low" in id else "f8e7d0"),"metal":.9 if "gold" in id else .0}))

func hatch(data:Dictionary)->Dictionary:
	var key:String=data.id
	var pivot:Node3D=k.group(self,"Helper "+key)
	var suit:Node3D=k.group(pivot,"Gimbal")
	# In the reference mesh +X is the nose. The pilot aims along +Z.
	var body:Node3D=k.model(suit,"island/drone",UP*.029,.58,-PI*.5)
	enamel(body)
	var shell:MeshInstance3D=body.find_child("visor_eyes",true,false)
	var eyes:=StandardMaterial3D.new()
	eyes.metallic=.13
	eyes.roughness=.31
	eyes.albedo_color=Color("142125")
	eyes.emission_enabled=true
	eyes.emission=Color.WHITE
	eyes.emission_operator=BaseMaterial3D.EMISSION_OP_MULTIPLY
	eyes.metallic_specular=.16
	eyes.texture_repeat=false
	eyes.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if shell: shell.material_override=eyes
	var chute:Node3D=k.group(pivot,"Soft charge")
	var glow=k.bright(GLOW[data.role],1.7)
	var lance:=CylinderMesh.new()
	lance.top_radius=.026
	lance.bottom_radius=.19
	lance.height=1.
	var mist:StandardMaterial3D=glow.duplicate()
	mist.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mist.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	mist.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mist.albedo_color.a=.079
	var rays:MeshInstance3D=k.mesh(chute,lance,Vector3.ZERO,mist,false)
	var dew:=[]
	for i in 8: dew.append(k.ball(chute,Vector3.ZERO,Vector3.ONE*.028,glow,false))
	chute.hide()
	var mask:=[]
	for side in ["L","R"]:
		var leaf:=body.find_child("leaf_"+side,true,false)
		if leaf: mask.append([leaf,leaf.rotation])
	var tip:=body.find_child("antenna",true,false)
	var arm:Node3D=k.group(body,"Tools")
	var unit:={"root":pivot,"suit":suit,"body":body,"mask":mask,"tip":tip,"arm":arm,
		"signal":-500.,"blink":game.t+fposmod(hash(key)*.031,4.),"state":data,"eyes":eyes,"visor":shell,
		"phase":fposmod(hash(key)*.344,TAU),"role":"","start":true,"bank":.0,"dart":Vector3.ZERO,"equipment":{},
		"glow":glow,"mist":mist,"dew":dew,"rays":rays,"chute":chute,"rise":-20.,"received":-20.,"last_face":-1}
	ships[key]=unit
	return unit

func dress(unit:Dictionary,role:String):
	for part in unit.equipment.values(): part.queue_free()
	unit.equipment={}
	unit.role=role
	unit.eyes.emission_texture=load("res://art/island/drone-eyes-"+role+".png")
	var color:=Color(GLOW[role])
	unit.glow.emission=color
	unit.glow.albedo_color=color
	unit.mist.emission=color
	unit.mist.albedo_color=Color(color,.079)
	for part in KIT[role]:
		unit.equipment[part]=k.model(unit.arm,"island/"+part,Vector3.ZERO)
		enamel(unit.equipment[part])

func sync(data:Dictionary):
	var present:={}
	for ship in data.ships:
		var id:String=ship.id
		present[id]=true
		var unit:Dictionary=ships[id] if ships.has(id) else hatch(ship)
		if unit.role!=ship.role: dress(unit,ship.role)
		if unit.state.state=="asleep" and ship.state!="asleep":
			unit.rise=game.t
			unit.signal=game.t
		if ship.get("cargo",[]).size()>0 and not unit.state.get("cargo",[]):
			unit.received=game.t
		if unit.state.get("cargo",[]) and not ship.get("cargo",[]):
			celebrate(id)
		if unit.state.mode=="working" and ship.mode!="working": unit.signal=game.t
		unit.state=ship
		if game.layer!=layer: unit.start=true
	for id in ships.keys():
		if not present.has(id):
			ships[id].root.queue_free()
			ships.erase(id)
	layer=game.layer

func celebrate(id:String):
	if not ships.has(id): return
	var unit:Dictionary=ships[id]
	unit.signal=game.t
	var pos:Vector3=unit.root.position
	if pos.distance_squared_to(game.hero.position)>88.: return
	game.sounds.emit("seed",-17.,1.61)
	for j in 7:
		var arm:=FWD.rotated(UP,j*2.4)
		game.vfx.spark(pos-UP*.21+arm*.091,game.t+j*.042,.5,arm*.214+UP*.174,.082,true)

func work(unit:Dictionary,t:float):
	var target:Dictionary=unit.state
	var origin:Vector3=unit.root.position
	var p:=Vector3(target.get("tx",target.x),.0,target.get("tz",target.z))
	p.y=game.surface(p.x,p.z)+.071
	var down:=p-origin
	var gap:=down.length()
	if gap<.29 or gap>3.4:
		unit.chute.hide()
		return
	unit.chute.show()
	unit.chute.quaternion=unit.root.quaternion.inverse()*Quaternion(Vector3.DOWN,down/gap)
	unit.rays.position.y=-gap*.5
	unit.rays.scale=Vector3(1.,gap,1.)
	for i in unit.dew.size():
		var u:=fposmod(t*1.38+i*.185,1.)
		unit.dew[i].position=Vector3(sin(7.*u+i*3.)*.138*u,-gap*u,cos(7.*u+i*3.)*.138*u)
		unit.dew[i].scale=Vector3.ONE*(.018+.008*(1.+cos(u*12.+i)))

func animate(unit:Dictionary,t:float,dt:float):
	var hero:Vector3=game.hero.position
	var data:Dictionary=unit.state
	var ship:Node3D=unit.root
	var clock:float=t+unit.phase
	var asleep:bool=data.state=="asleep"
	var landing:bool=data.state in ["asleep","docked","waitingEnergy"]
	var working:bool=data.mode=="working"
	var following:bool=data.state=="following"
	var old:bool=data.get("old",false)
	var idle:bool=data.mode=="idle"
	var point:=Vector3(data.x,.0,data.z)
	var delta:=point-hero
	delta.y=.0
	ship.visible=delta.length_squared()<34.*34. or old
	if not ship.visible:
		unit.start=true
		return
	var yaw:float=game.hero.body.rotation.y
	var shoulder:=old and following and delta.length_squared()<2.25
	var wake:float=t-unit.rise
	var wave:=.0 if game.voyage.reduced else 1.
	if shoulder:
		point=hero+Vector3(.61+.056*sin(clock*1.21)*wave,1.09,-.215).rotated(UP,yaw)
	elif asleep:
		# Settle on the old tracker's brass pivot, clear of its tilt.
		point+=UP*game.surface(point.x,point.z)+PERCH
	else:
		if idle and not landing:
			point+=Vector3(.26*sin(clock*.873),0,.116*sin(clock*1.746))*wave
		point.y=game.surface(point.x,point.z)+(.69 if working else 1.209 if landing else 1.247)
	point.y+=.191*sin(PI*smoothstep(.0,.793,wake))*wave
	if unit.start or ship.position.distance_squared_to(point)>81.:
		ship.position=point
		unit.dart=Vector3.ZERO
		ship.rotation.y=yaw if shoulder else .346
		unit.start=false
	var d:=point-ship.position
	var rate:=clampf(dt,.0,.094)
	var speed:=10.7 if shoulder else 11.8
	# Critically damped translation avoids a jerk on the fixed sim tick.
	var v:Vector3=unit.dart
	var impulse:Vector3=(v-d*speed)*rate
	var decay:=exp(-speed*rate)
	var arrived:=point+(-d+impulse)*decay
	unit.dart=(v-impulse*speed)*decay
	if not asleep:
		var lead:=Vector3(v.x,0,v.z).limit_length(2.8)*.218
		for side in [Vector3.ZERO,lead,Vector3(.21,0,0),Vector3(-.21,0,0),FWD*.213,-FWD*.213]:
			var sky:Vector3=arrived+side
			arrived.y=maxf(arrived.y,game.surface(sky.x,sky.z)+.46)
			var ceiling:float=game.gridview.clearance(sky)
			if ceiling>-INF: arrived.y=maxf(arrived.y,ceiling+(.53 if data.get("cargo",[]).size() else .284))
		if old and wake<1.1: arrived.y=maxf(arrived.y,PERCH.y+.14*sin(wake*PI/1.1))
	ship.position=arrived
	var horizontal:=Vector2(v.x,v.z).length()
	var look:float=yaw
	if asleep: look=1.02
	elif shoulder:
		var toward:float=atan2(hero.x-arrived.x,hero.z-arrived.z)
		look=lerp_angle(yaw,toward,.12+.88*smoothstep(.61,.93,sin(clock*1.51)))
	elif horizontal>.115: look=atan2(v.x,v.z)
	else: look=atan2(hero.x-arrived.x,hero.z-arrived.z)+.116*sin(clock*1.17)*wave
	var lean:=clampf(angle_difference(ship.rotation.y,look),-.75,.75)
	ship.rotation.y=lerp_angle(ship.rotation.y,look,1.-exp(-rate*(6.4 if not asleep else 2.32)))
	var beat:float=t-unit.signal
	var cheer:=smoothstep(.0,.176,beat)*(1.-smoothstep(.179,.585,beat))
	var suit:Node3D=unit.suit
	var roll:float=clampf(horizontal*.23,.0,1.)*lean*.418
	suit.position.y=(.006 if landing else .036)*sin(3.21*clock)*wave+.117*cheer*wave
	suit.rotation=Vector3((.27 if asleep or working else .06)+clampf(horizontal*.074,.0,.237)-.219*cheer,.0,-roll*wave)
	var flap:float=.107*wave*sin(clock*(.75 if landing else 6.3))+.32*cheer+(.32 if asleep else .0)
	for pair in unit.mask:
		pair[0].rotation=pair[1]+Vector3(flap*(-1. if pair[0].name=="leaf_L" else 1.),0.,0.)
	if unit.tip: unit.tip.rotation.z=(.17*sin(4.3*clock)+horizontal*.044)*wave
	var face:=6 if asleep else 2 if beat<1.48 else 5 if working and unit.role=="restorer" else 3+int(t*5.)%2 if working else 1 if horizontal>.27 else 0
	if t>unit.blink:
		if t-unit.blink<.119 and not asleep: face=7
		else: unit.blink=t+3.43+.75*sin(clock*.728)
	if unit.last_face!=face:
		unit.eyes.uv1_offset=Vector3(face/8.,.0,.0)
		unit.last_face=face
	unit.eyes.emission_energy_multiplier=.42 if asleep else 1.51 if beat>1.2 else 2.162
	var gear:Dictionary=unit.equipment
	if gear.has("courier-parcel"):
		var bag:Node3D=gear["courier-parcel"]
		bag.visible=data.get("cargo",[]).size()>0
		var lag:float=t-unit.received
		bag.position.y=-.087*exp(-lag*4.)*sin(12.52*lag)
		bag.rotation.z=-clampf(horizontal*.065,.0,.19)*wave
	if gear.has("scout-periscope"): gear["scout-periscope"].rotation.y=sin(clock*.964)*.65*wave
	if gear.has("gardener-pot"): gear["gardener-pot"].rotation.z=-.41 if working else .0
	if gear.has("spark-tail"): gear["spark-tail"].rotation.x=.347*sin(clock*3.8)*wave
	if working and not shoulder: work(unit,t)
	else: unit.chute.hide()

func tick(t:float,dt:float):
	visible=game.playing and not game.voyage.active
	if not visible: return
	perch.visible=game.layer=="g"
	night_light.emission_energy_multiplier=(1.85-.82*game.sun.day)*(1.+.09*sin(t*2.04))
	for ship in ships.values(): animate(ship,t,dt)
