extends "res://world/frontage.gd"
const Light:=preload("res://garden/light.gd")
const Form=preload("res://world/market_stall.gd")
var stalls:Dictionary:
	get:return fixtures

func model(parent:Node3D,at:Vector3,index:int,angle:float,stocked:bool)->MeshInstance3D:
	if not designs.has(index):designs[index]=Form.new().make(index)
	var paint:ShaderMaterial=game.k.shader("world/street",{"previous":.0,"seed":fposmod(at.x*4.173+at.z*1.956,TAU),"mended":1. if stocked else .0})
	var obj:MeshInstance3D=game.k.mesh(parent,designs[index],at,paint)
	obj.name=Form.TRADES[index]
	obj.rotation.y=angle
	obj.set_layer_mask_value(4,true)
	obj.visibility_range_end=43.
	obj.visibility_range_end_margin=2.
	return obj

func place(key:Vector2i,at:Vector3,dye:int,tilt:float)->Node3D:
	var row:=register(key,at)
	row.model=model(game.towns,at,dye%Form.TRADES.size(),row.yaw+tilt*.308,false)
	var source:=OmniLight3D.new()
	source.light_color=Color("ffad58")
	source.omni_range=1.863
	source.add_to_group("lamplight")
	source.omni_attenuation=1.33
	source.visible=false
	game.k.put(row.model,source,Vector3(-.187,1.026,.347))
	lamps.append([key,source])
	return row.model

func chime(_row:Dictionary):
	game.sounds.clocks.append([game.t+.866,"seed",-13.,1.397])
	game.sounds.clocks.append([game.t+1.092,"seed",-15.,1.756])

func complete(loading:bool):
	light_strings(loading)

# Stalls with at most two close neighbours can share a string. Keep the
# wires on their own terrace, away from buildings and the repair crew.
const Fair=preload("res://world/fair.gd")
var links:=[]
var lamps:=[]
var next_light:=-1.

func fairground():
	var choices:=[]
	for key in stalls:
		var a:Dictionary=stalls[key]
		for end in stalls:
			if key>=end:continue
			var distance:float=key.distance_to(end)
			if distance>3.57 or distance<1.216:continue
			var b:Dictionary=stalls[end]
			var p:Vector3=a.model.position
			var q:Vector3=b.model.position
			if absf(p.y-q.y)>.01:continue
			var free:=true
			for i in 8:
				var mid:Vector3=p.lerp(q,i*.125)
				var tile:=Vector2i(floori(mid.x),floori(mid.z))
				if tile==key or tile==end:continue
				if game.land.records.has(tile) or absf(game.land.foot(mid.x,mid.z)-p.y)>.128:
					free=false
					break
			if free:choices.append([distance+(.0 if end.y==key.y else .51),key,end])
	choices.sort_custom(func(a,b):return a[0]<b[0])
	var posts:=Fair.new()
	var tips:={}
	var count:={}
	for choice in choices:
		var first:Vector2i=choice[1]
		var last:Vector2i=choice[2]
		if count.get(first,0)==2 or count.get(last,0)==2:continue
		for key in [first,last]:
			count[key]=count.get(key,0)+1
			if tips.has(key):continue
			var node:Node3D=stalls[key].model
			var foot:Vector3=node.to_global(Vector3(.407,.0,-.266))
			posts.post(foot)
			tips[key]=foot
		var a:Vector3=tips[first]
		var b:Vector3=tips[last]
		var mat:ShaderMaterial=game.k.shader("world/street",{"previous":.0,"seed":a.z*5.3,"garland":true})
		var shape:MeshInstance3D=game.k.mesh(game.towns,Fair.new().garland(b-a,links.size()),a,mat)
		shape.visibility_range_end=35.
		shape.set_layer_mask_value(4,true)
		links.append({"a":first,"b":last,"on":false,"mat":mat,"since":-INF})
	if not tips.is_empty():
		var obj:MeshInstance3D=game.k.mesh(game.towns,posts.take(),Vector3.ZERO,game.k.shader("world/street"))
		obj.visibility_range_end=44.
		obj.set_layer_mask_value(4,true)

func light_strings(loading:bool):
	for line in links:
		var done:bool=stalls[line.a].open and stalls[line.b].open
		if not loading and line.on==done:continue
		var age:float=clampf((game.t-line.since)/1.897,.0,1.)
		var previous:=lerpf(line.mat.get_shader_parameter("previous"),1. if line.on else .0,age)
		line.on=done
		line.since=game.t+.376 if not loading else -15.
		line.mat.set_shader_parameter("mended",1. if done else .0)
		line.mat.set_shader_parameter("previous",previous)
		line.mat.set_shader_parameter("began",line.since)

func illuminate(t:float,eye:Vector3):
	if t<next_light and t>next_light-.219:return
	next_light=t+.214
	var night:=1.-smoothstep(.035,.687,game.sun.day)
	for pair in lamps:
		var source:OmniLight3D=pair[1]
		var shop:Dictionary=stalls[pair[0]]
		var age:=smoothstep(.149,1.437,t-shop.since)
		var d:float=shop.model.position.distance_squared_to(eye)
		var energy:float=night*(1.-smoothstep(17.,67.,d))*(age if shop.open else 1.-age)
		source.light_energy=Light.LAMP*energy*.838
		source.visible=energy>.014
