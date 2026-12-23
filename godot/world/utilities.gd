extends Node3D
const Light:=preload("res://garden/light.gd")
## React to actual machines, networks and decorations. A utility view adds
## travelling charge and hydraulic flow markers on the same physical lines.
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
var game
var k
var forms
var constructed:={}
var tracks:={}
var motion:={}
var power:={}
var bounds:={}
const HEIGHTS={"assembler":1.767,"solar":1.23,"droneHub":1.46,"windTurbine":3.191,"core":.0,"charger":.189,"relay":1.58,"reservoir":.81,"desalination":1.58,"condenser":1.291,"crate":.67,"chest":.657,"pump":1.047,"planter":.488,"gardenLamp":1.12}
var cables:={}
var gardens:={}
var moving_drops:=[]
var line_nodes:=[]
var lines:Node3D
var fences:Node3D
var pipes:Node3D
var paint:={}
var power_view:Node3D
var water_view:Node3D
var current:=""
var watch:=preload("res://world/flightwatch.gd").new()
var pulses:=[]
var stages:={}
var came:={}
var lights:=[]
var lamp_sources:={}
var last_edges:=[]
var last_pipes:=[]
var last_wires:=[]
var models:={}
var meters:={}
var pipe_water:={}
var connection_age:={}
var all:={}
var clock:=.0
var glows:={}
var last_layer:=""
var outdoor:Node3D
var inner:Node3D
var room:Node3D
var relay_bulbs:=[]
var networks:=[]
var tank_levels:={}
var assemblies:={}
var stores:={}
var red:Material
var blue:Material
var green:Material

func setup(g):
	game=g
	k=g.k
	forms=g.factory
	outdoor=k.group(self,"Fountain Island")
	inner=k.group(self,"Interior fittings")
	lines=k.group(self,"Power network")
	fences=k.group(outdoor,"Garden edging")
	pipes=k.group(outdoor,"Irrigation")
	power_view=k.group(self,"Line loads")
	water_view=k.group(self,"Water flow")
	add_child(watch)
	watch.setup(game)
	red=k.bright("ff6547",1.5)
	blue=k.bright("37d9ff",1.74)
	green=k.bright("9cffaf",1.72)
	view("")

func view(mode:String,hub:=""):
	current=mode
	watch.select(hub if mode=="flights" else "")
	power_view.visible=mode=="power"
	water_view.visible=mode=="water"

func lift_floors():
	for sheet in paint.values(): sheet.queue_free()
	paint.clear()

func set_floor(key:Vector2i,row:Dictionary):
	if not row.has("path") or not row.has("pattern"):
		if paint.has(key):
			paint[key].queue_free()
			paint.erase(key)
		return
	var name_tag:="lay-"+str(row.pattern)+"-"+str(int(row.get("look",0)))
	var file:="res://art/island/"+name_tag+".png"
	if not ResourceLoader.exists(file): return
	if paint.has(key):
		if paint[key].get_meta("file")==name_tag: return
		paint[key].queue_free()
	var inside:bool=game.bloom.park(key)
	var mat:Material
	if inside:
		mat=k.shader("garden/laid",{"pattern":load(file),"state":game.terrain.map,"verge":game.terrain.shape,
			"bed":1. if row.path in ["grass","soil"] else 0.,"living":1. if row.path=="grass" else 0.})
	else:
		mat=StandardMaterial3D.new()
		mat.albedo_texture=load(file)
		mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		mat.roughness=.891
	var sheet:MeshInstance3D=k.mesh(outdoor,PlaneMesh.new(),Vector3.ZERO,mat,false)
	game.intent.align_mark(sheet,key.x+.5,key.y+.5,.042 if not inside else .009,1.)
	sheet.scale*=.5
	if row.get("row","x")=="z": sheet.rotate_object_local(UP,PI*.5)
	sheet.set_meta("file",name_tag)
	paint[key]=sheet

func clearance(p:Vector3)->float:
	var h:float=bounds.get(Vector2i(floori(p.x),floori(p.z)),-INF)
	return maxf(h,game.spires.clearance(p))

func position_of(p:Dictionary)->Vector3:
	var x:float=p.x+p.get("size",1.)*.5
	var z:float=p.z+p.get("size",1.)*.5
	return Vector3(x,game.surface(x,z),z)

func surface_point(x:float,z:float,up:float)->Vector3:
	return Vector3(x,game.surface(x,z)+up,z)

func clear(root:Node3D):
	for child in root.get_children(): child.queue_free()

func dispose(id:String):
	if constructed.has(id): constructed[id].queue_free()
	constructed.erase(id)
	tracks.erase(id)
	motion.erase(id)
	stages.erase(id)
	came.erase(id)
	lights=lights.filter(func(entry):return entry.id!=id)
	lamp_sources.erase(id)
	meters.erase(id)

func device(node:Node3D,body:Dictionary,id:String,loading:bool):
	var kind:String=body.type
	var panel=node.find_child("Photovoltaic panel",true,false)
	var sunplate=node.find_child("Sunplate",true,false)
	if panel: tracks[id]=panel
	if sunplate: tracks[id]=sunplate
	if kind=="clock":
		motion[id]={"name":"Time","joint":node,"hands":[node.get_node("Time/Hour"),node.get_node("Time/Minute"),node.get_node("Pendulum")]}
	if kind in ["battery","gridBattery","charger"]:
		motion[id]={"name":"Cells","joint":node.get_node("Cells"),"lit":-1}
		if kind=="charger":
			motion[id].dock=node.get_node("Dock")
			motion[id].stream=node.get_node("Induction")
	if kind=="crate":
		motion[id]={"name":"Lid","joint":node.get_node("Hinge"),"bar":node.get_node("Fullness"),"stock":node.get_node("Stock"),"used":-1,"opened":-INF}
	if kind=="droneHub":
		motion[id]={"name":"Wind","joint":node.get_node("Windsock"),"ring":node.get_node("Signal"),"phase":body.get("x",.0)}
	if kind=="assembler":
		motion[id]={"name":"Press","joint":node.get_node("Press"),"crank":node.get_node("Crank"),"beacon":node.get_node("Running"),"spin":.0}
	if kind in ["desalination","reservoir"]:motion[id]=forms.hydraulic.attach(node)
	if kind=="pump":
		motion[id]={"name":"Plunger","joint":node.get_node("Plunger"),"dial":node.get_node("Dial/Needle"),"spin":.0}
	for part in ["Rotor","Swim"]:
		var joint=node.find_child(part,true,false)
		if joint: motion[id]={"name":part,"joint":joint,"start":joint.position,"spin":.0,"speed":.0}
	if kind=="relay":motion[id]=forms.electrical.attach_flower(node,body.get("golden",false))
	if kind=="bioDigester":motion[id]=forms.electrical.attach_hopper(node)
	if body.get("project",{}).get("stage",3)<3:
		for side in [-1.,1.]:
			for face in [-1.,1.]:
				var foot:=Vector3(side*.414*body.size,.02,face*.414*body.size)
				k.rod(node,foot,foot+UP*1.08,.039,forms.WOOD)
				if side<0: k.rod(node,foot+UP*.161,foot+X*body.size*.828+UP, .029,forms.WOOD)
				k.ball(node,foot+UP*1.098,Vector3.ONE*.096,forms.light)
	if not loading: came[id]=[game.t,node.position.y]

func lamp(node:Node3D,id:String,glow:float,color:Color):
	var mount:=node.find_child("Glass",true,false)
	if mount==null: return
	var lamp_mat:StandardMaterial3D=forms.light.duplicate()
	lamp_mat.albedo_color=color
	lamp_mat.emission=color
	for bulb in mount.find_children("*","MeshInstance3D",true,false):
		if bulb.material_override==forms.light: bulb.material_override=lamp_mat
	var point:=OmniLight3D.new()
	point.position=UP*.159
	point.light_color=color
	point.omni_range=3.1
	point.light_size=.087
	point.distance_fade_enabled=true
	point.distance_fade_begin=9.
	point.distance_fade_length=5.39
	point.add_to_group("lamplight")
	Light.fitting(mount)
	mount.add_child(point)
	point.light_energy=Light.LAMP*glow*1.26
	lamp_sources[id]={"light":point,"paint":lamp_mat}
	lamps_at(id,glow)

func lamps_at(id:String,glow:float):
	glows[id]=glow
	if not lamp_sources.has(id): return
	lamp_sources[id].light.light_energy=Light.LAMP*glow*1.481
	lamp_sources[id].paint.emission_energy_multiplier=Light.GLASS*glow*3.491

func bloom_link(body:Dictionary):
	for id in [body.from,body.to]:
		if motion.get(id,{}).get("name","")=="Relay":
			motion[id].arrival=game.t+(.0 if id==body.from else body.travel)

func live(entry:Dictionary)->bool:
	return entry.get("wireLive",false) and entry.get("powered",false)

func refresh(data:Dictionary,loading:bool):
	all=data
	var on_ground:bool=game.layer=="g"
	inner.visible=not on_ground
	outdoor.visible=on_ground
	var reset:bool=last_layer!=game.layer
	if reset or loading: view("")
	last_layer=game.layer
	var needed:={}
	var mills:={}
	var attached:=[]
	bounds.clear()
	var previous:=power
	power={}
	for p in data.power:
		power[p.id]=p
		if p.has("lamp"): attached.append([p.id,p.lamp])
		if live(previous.get(p.id,{}))!=live(p): last_wires=[]
	for m in data.machines:
		if m.roofId!=game.layer or m.type=="core": continue
		var top:float=position_of(m).y+HEIGHTS.get(m.type,1.062)
		for ix in int(m.size):
			for iz in int(m.size): bounds[Vector2i(m.x+ix,m.z+iz)]=top
		if m.get("starter",false) and m.type=="solar": continue
		var id:String=m.id
		if m.type=="windTurbine":mills[Vector2i(m.x,m.z)]=id
		var stage:=[m.type,m.size,m.get("tier",1.),m.get("project",{}).get("stage",3.),game.layer,m.x,m.z,m.get("golden",false)]
		needed[id]=m
		# The same machine id and tile can occur in two independent saves.
		# Recreate its moving parts on load so a lid or float cannot inherit
		# the contents of the previous garden.
		if not loading and stages.get(id,[])==stage: continue
		dispose(id)
		var part:Node3D=forms.build(outdoor if on_ground else inner,m.type,position_of(m),Vector2.ONE*m.size,int(stage[2]))
		device(part,m,id,loading)
		if on_ground: game.land.plinth(part,int(m.x),int(m.z),int(m.size),int(m.size),part.position.y)
		constructed[id]=part
		stages[id]=stage
	# Fold in the tips if another mill is built close alongside this one.
	# Removing one restores the full span without losing the rotor phase.
	for p in mills:
		var gap:=3
		for dir in [Vector2i.LEFT,Vector2i.RIGHT]:
			for step in range(1,3):
				if mills.has(p+dir*step):gap=mini(gap,step)
		motion[mills[p]].joint.scale=Vector3.ONE*minf(1.,.461*gap)
	for d in data.rooms:
		if d.roofId!=game.layer: continue
		var id:String=d.key
		needed[id]=d
		if constructed.has(id): continue
		var span:=Vector2(d.span[0],d.span[1])
		var point:=surface_point(d.x+span.x*.5,d.z+span.y*.5,.026)
		var node:Node3D=forms.build(outdoor if on_ground else inner,d.kind,point,span if int(d.rot)%2==0 else Vector2(span.y,span.x))
		node.rotation.y=-d.rot*PI*.5
		if on_ground and int(d.rot)%2==0: game.land.plinth(node,int(d.x),int(d.z),int(span.x),int(span.y),point.y)
		forms.mementos.foot(node,d.kind)
		constructed[id]=node
		device(node,{"type":d.kind,"size":1.},id,loading)
	for l in data.lamps:
		if l.roofId!=game.layer: continue
		var id:String=l.key
		glows[id]=l.glow
		if constructed.has(id) and not lamp_sources.has(id):
			var tint:Color={"amber":Color("ffb557"),"rose":Color("ffa382"),"green":Color("adffac"),"cream":Color("ffefc8")}.get(l.def.tone,Color("ffd27b"))
			lamp(constructed[id],id,l.glow,tint)
		else: lamps_at(id,l.glow)
	for id in constructed.keys():
		if not needed.has(id): dispose(id)
	models=needed
	if data.edges!=last_edges:
		last_edges=data.edges
		edging()
	if reset: last_pipes=[null]
	var layout:=[data.wires,attached]
	if layout!=last_wires or reset:
		last_wires=layout
		powerlines()
	power_readings(data)

func power_readings(data:Dictionary):
	var dirty:=false
	if data.pipes!=last_pipes:
		last_pipes=data.pipes
		irrigation()
	for entry in data.get("power",[]):
		if live(power.get(entry.id,{}))!=live(entry): dirty=true
		power[entry.id]=entry
	if dirty: powerlines()
	for lamp_state in data.get("lamps",[]):
		lamps_at(lamp_state.key,lamp_state.glow)
	if data.has("meters"): meters=data.meters
	networks=data.lines
	tank_levels={}
	assemblies={}
	stores={}
	for supply in data.get("stores",[]): stores[supply.id]=supply
	for job in data.assemblies:
		job.sampled=game.t
		assemblies[job.id]=job
	for tank in data.vessels: tank_levels[tank.id]=tank

func edging():
	clear(fences)
	for entry in last_edges:
		var e:Dictionary=entry[0]
		var piece:Dictionary=entry[1]
		var step:=X if e.dir=="h" else Z
		var p:=surface_point(e.x+step.x*.5,e.z+step.z*.5,.0)
		for j in int(piece.h):
			var count:=1 if piece.mat=="timber" else 3
			for i in count:
				var q:=p+step*((i+.5)/count-.5)+UP*(.056+.116*j)
				var col:Color=Color({"stone":"aea089","timber":"995c33","brick":"b2603b"}[piece.mat]).lightened(.086*absf(sin(i+q.x*9.42+q.z)))
				var part=forms.rounded_box(fences,q,Vector3(.995/count,.113,.133),col,.015)
				if e.dir=="v": part.rotation.y=PI*.5
			if piece.mat=="timber":
				for s in [-1.,1.]: k.ball(fences,p+step*.372*s+UP*(.119+j*.116),Vector3(.037,.031,.037),forms.brass,false)
	k.instance_fittings(fences)

func irrigation():
	clear(pipes)
	clear(water_view)
	moving_drops=[]
	pipe_water={}
	for p in last_pipes:
		var key:=Vector2i(p.x,p.z)
		pipe_water[key]=p.wet
		var a:=surface_point(p.x+.5,p.z+.5,.101)
		var dirs:=[]
		for adj in p.links: dirs.append(Vector3(adj[0]-p.x,.0,adj[1]-p.z))
		for adj in p.machines: dirs.append(Vector3(adj[0],.0,adj[1]))
		if not dirs: dirs=[X*.57,-X*.57]
		k.ball(pipes,a,Vector3(.166,.146,.166),forms.brass)
		k.ball(pipes,a+UP*.057,Vector3(.104,.074,.104),blue if p.wet else forms.IRON)
		for v in dirs:
			var b:=surface_point(a.x+v.x*.5,a.z+v.z*.5,.101)
			k.rod(pipes,a,b,.053,"bc713e")
			k.rod(pipes,a.lerp(b,.61),a.lerp(b,.82),.063,forms.brass)
			k.rod(water_view,a+UP*.186,b+UP*.186,.043,blue if p.wet else red,false)
			for out in p.flow:
				if not p.wet or out[0]!=v.x or out[1]!=v.z: continue
				var drop=k.ball(water_view,a,Vector3.ONE*.139,forms.light,false)
				var target:=surface_point(a.x+v.x,a.z+v.z,.101)
				moving_drops.append([drop,a+UP*.186,target+UP*.186])
	k.instance_fittings(pipes)

func powerlines():
	clear(lines)
	clear(power_view)
	pulses.clear()
	relay_bulbs.clear()
	var grouped:={}
	for m in all.machines:
		if m.roofId==game.layer: grouped[m.id]=m
	for p in all.rooms:
		if p.roofId==game.layer: grouped[p.key]=p
	for node in power.values():
		if not grouped.has(node.id) and node.roofId==game.layer: grouped[node.id]=node
	for pair in all.wires:
		if not grouped.has(pair[0]) or not grouped.has(pair[1]): continue
		var a:Dictionary=grouped[pair[0]]
		var b:Dictionary=grouped[pair[1]]
		var start:=position_of(a)+UP*contact(a)
		var end:=position_of(b)+UP*contact(b)
		if start.distance_to(end)<.014: continue
		var real:=live(power.get(pair[0],{})) and live(power.get(pair[1],{}))
		var show_light:String=power.get(pair[0],{}).get("lamp",power.get(pair[1],{}).get("lamp",""))
		var key:String=pair[0] if power.get(pair[0],{}).has("lamp") else pair[1]
		var lead:=X if absf(start.x-end.x)<absf(start.z-end.z) else Z
		var span:=start.distance_to(end)
		var segments:=maxi(5,ceili(span/.164))
		var sag:=minf(span*.057,.351)
		var prev:=start
		var vine=forms.Plant.new(absi(hash(pair)))
		var points:=PackedVector3Array([prev])
		for i in range(1,segments+1):
			var f:=float(i)/segments
			var point:=start.lerp(end,f)-UP*(sag*f*(1.-f)*4.)
			k.rod(lines,prev,point,.012,forms.IRON,false)
			k.rod(power_view,prev+UP*.091,point+UP*.091,.023,green if real else red,false)
			if i<segments:
				var phase:=i*1.681
				var side:Vector3=lead*cos(phase)+UP*sin(phase)
				var top:=point+side*.017
				points.append(top)
				vine.leaflet(top,(side-UP*.524).normalized(),i*.062,.104+sin(i*1.37)*.036,.061)
				if i%7==2:
					var climb:PackedVector3Array=vine.arc(top,top+lead*.07,top-UP*.158,top+lead*.073-UP*.285,8)
					vine.stem(climb,.007,.002,Color("7c9042"),i*.062,.489,5,.0,.68)
					for j in 4:
						vine.leaflet(climb[j*2],(lead*(1.-2.*float(j%2))-UP*.61).normalized(),i*.062+.137*j,.128,.182)
			prev=point
		points.append(end)
		vine.stem(points,.007,.003,Color("738a39"),.0,2.71,5)
		vine.bake(lines,"Climbing ivy",forms.Plant.growth(game.t-1.37),false)
		if show_light!="":
			var lit:StandardMaterial3D=forms.light.duplicate()
			relay_bulbs.append(["pole:"+key,lit])
			var amount:=maxi(2,ceili(span/(.23 if show_light=="fairylights" else .517)))
			for j in amount:
				var f:=(j+.5)/amount
				var pos:=start.lerp(end,f)-UP*(sag*f*(1.-f)*4.)
				forms.bulb(lines,show_light,pos,lit,j)
		if real:
			for f in [0.,.5]:
				var bead=k.ball(power_view,start,Vector3.ONE*.139,forms.light,false)
				pulses.append([bead,start,end,sag,f,pair[0]])
	for m in grouped.values():
		if not m.has("id") or m.get("type")=="core": continue
		var p:=position_of(m)+UP*(contact(m)+.16)
		k.ball(power_view,p,Vector3.ONE*.176,green if live(power.get(m.id,{})) else red,false)
	k.instance_fittings(lines,true)

func contact(m:Dictionary)->float:
	return {"relay":1.39,"solar":.467,"windTurbine":.351,"charger":.34,"battery":.71,"assembler":1.1,"gridBattery":1.24}.get(m.get("type",""),.653)

func tick(t:float,dt:float):
	clock+=dt
	for id in tracks:
		var eye:Node3D=tracks[id]
		eye.quaternion=Quaternion(UP,(eye.get_parent().global_basis.inverse()*game.sun.direction).normalized())
	for id in motion:
		var item:Dictionary=motion[id]
		var n:Node3D=item.joint
		match item.name:
			"Rotor":forms.electrical.drive(item,game.info.get("weather",{}).get("wind",.0),dt,game.voyage.reduced)
			"Relay":forms.electrical.unfold(item,power.get(id,{}),t,game.voyage.reduced)
			"Hopper":forms.electrical.digest(item,power.get(id,{}),dt,game.voyage.reduced)
			"Cells": forms.dispatch.meter(item,power.get(id,{}),game,t)
			"Lid": forms.dispatch.update_crate(item,stores.get(id,{}),game,t,dt)
			"Wind": forms.dispatch.wind(item,power.get(id,{}),game,t,dt)
			"Press": forms.dispatch.form(item,assemblies.get(id,{}),game,dt)
			"Waterline": forms.hydraulic.update(item,tank_levels.get(id,{}),t,dt,game.voyage.reduced)
			"Plunger":
				var stroke:=.076
				var speed:=4.316
				var active:bool=power.get(id,{}).get("powered",false)
				if tank_levels.has(id): active=tank_levels[id].moving
				if active and not game.voyage.reduced: item.spin+=dt*speed
				n.position=UP*stroke*sin(item.spin)
				item.dial.rotation.z=-1.52+.181*sin(item.spin) if active else 2.3
			"Swim": n.rotation.y=t*.795
			"Time": forms.mementos.timepiece(item.hands,game.info,t)
	for id in came.keys():
		var part:Node3D=constructed[id]
		var age:float=t-came[id][0]
		part.position.y=came[id][1]+maxf(.0,.24-age)*.47+.082*exp(-absf(age-.25)*12.)*absf(sin((age-.25)*17.))
		if age>=.793:
			part.position.y=came[id][1]
			came.erase(id)
	for bulb in relay_bulbs:
		bulb[1].emission_energy_multiplier=Light.GLASS*glows.get(bulb[0],.0)*2.416
	if current=="water":
		for item in moving_drops:
			item[0].position=item[1].lerp(item[2],fposmod(t*1.658,1.))
	if current=="power":
		for item in pulses:
			var f:=fposmod(item[4]+t*.427,1.)
			item[0].position=item[1].lerp(item[2],f)+UP*(.091-item[3]*4.*f*(1.-f))

func about(pt:Vector2)->PackedStringArray:
	# Read the grid under the blueprint rather than combining the figures
	# of disconnected grids at opposite ends of the island.
	var close:=4.51
	var nearest:Dictionary={}
	var detail:PackedStringArray=[]
	if current=="flights":return watch.details
	if current=="power":
		for item in power.values():
			if item.roofId!=game.layer: continue
			var delta:=pt.distance_to(Vector2(item.x,item.z)+Vector2.ONE*item.size*.5)
			if delta<close:
				close=delta
				nearest=item
		var meter:Dictionary=meters.get(nearest.get("network",""),{})
		if meter.is_empty(): return ["No nearby grid","Aim at a machine or relay."]
		var supply:float=meter.supply
		var demand:float=meter.demand
		detail.append("Grid  ·  %.1f / %.1f W"%[supply,demand])
		if meter.capacity>0.:
			detail.append("Battery  ·  %d%%  %s"%[roundi(meter.stored*100./meter.capacity),"charging" if meter.batteryFlow>.01 else "in use" if meter.batteryFlow<-.01 else ""])
		if game.option("numbers",false):
			var flow:float=meter.batteryFlow
			if meter.capacity>.0:
				detail.append("%d / %d W·s"%[roundi(meter.stored),roundi(meter.capacity)])
				if absf(flow)>.01:
					var seconds:=ceili((meter.capacity-meter.stored)/flow if flow>.0 else -meter.stored/flow)
					detail.append("%s ~%d s"%["Full in" if flow>.0 else "Empty in",maxi(1,seconds)])
			if supply>demand+.05: detail.append("%.1f W surplus"%(supply-demand))
		detail.append("%.1f W short"%(demand-meter.served) if meter.served+.05<demand else "All needs met" if demand>.01 else "No power requested")
	elif current=="water":
		for net in networks:
			for key in net.tiles:
				var p:=str(key).split(",")
				var delta:=pt.distance_to(Vector2(float(p[0])+.5,float(p[1])+.5))
				if delta<close:
					nearest=net
					close=delta
		if nearest.is_empty(): return ["No nearby pipes","Build on the bank."]
		detail.append("Flow  ·  %d / %d wet"%[nearest.filled,nearest.count])
		if nearest.total: detail.append("%d / %d pumps working"%[nearest.pumps,nearest.total])
		if nearest.tanks: detail.append("%d / %d tanks filling"%[nearest.feeding,nearest.tanks])
		if game.option("numbers",false) and nearest.get("capacity",.0)>.0:
			detail.append("%d / %d stored"%[roundi(nearest.amount),roundi(nearest.capacity)])
		if not nearest.total and not nearest.tanks: detail.append("Add a pump or tank.")
	return detail
