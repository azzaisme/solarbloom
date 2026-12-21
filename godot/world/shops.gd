extends RefCounted
## Only walkable aprons on the same shelf can bring a shop back. A pulse
## on top of a cliff mustn't open a canopy four metres below it.
const Form=preload("res://world/market_stall.gd")
const NEIGHBOURS=[Vector2i.LEFT,Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN]
var game
var designs:={}
var stalls:={}
var aprons:={}
var dirty:={}

func setup(root):
	game=root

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
	var row:={"key":key,"doors":[],"open":false,"since":-INF}
	var best:=-INF
	var yaw:=.0
	for delta in NEIGHBOURS:
		var n:Vector2i=key+delta
		var c:Array=game.land.at(n.x,n.y)
		if c.size()>4 or int(c[3])&1 or absf(game.land.base(n.x,n.y)-at.y)>.012: continue
		row.doors.append(n)
		if not aprons.has(n):aprons[n]=[]
		aprons[n].append(row)
		var score:float=(1. if c[1] in [0,2] else .0)+absf(delta.y)*.637+(1. if delta.y==signi(14-key.y) else .0)
		if score>best:
			best=score
			yaw=atan2(float(delta.x),float(delta.y))
	row.model=model(game.towns,at,dye%Form.TRADES.size(),yaw+tilt*.308,false)
	var source:=OmniLight3D.new()
	source.light_color=Color("ffad58")
	source.omni_range=1.863
	source.omni_attenuation=1.33
	source.visible=false
	game.k.put(row.model,source,Vector3(-.187,1.026,.347))
	lamps.append([key,source])
	stalls[key]=row
	return row.model

func changed(key:Vector2i):
	if aprons.has(key):
		for row in aprons[key]:dirty[row.key]=true

func sync(loading:bool):
	if dirty.is_empty() and not loading:return
	var rang:=false
	for key in (stalls if loading else dirty):
		var row:Dictionary=stalls[key]
		var awake:=false
		for door in row.doors:
			var cell:Dictionary=game.live.beds.get(door,{})
			if cell.get("ground","")=="restored" and not cell.blocked:
				awake=true
				break
		if awake==row.open and not loading:continue
		var mat:ShaderMaterial=row.model.material_override
		var age:float=clampf((game.t-row.since)/1.897,.0,1.)
		var current:=lerpf(mat.get_shader_parameter("previous"),1. if row.open else .0,age)
		game.land.update_tile(key.x,key.y,game.t-(12. if loading else .0),1. if awake else .0,.0,.0)
		row.open=awake
		row.since=-15. if loading else game.t
		mat.set_shader_parameter("previous",current)
		mat.set_shader_parameter("began",row.since)
		mat.set_shader_parameter("mended",1. if awake else .0)
		if not loading and not rang and awake and row.model.position.distance_to(game.hero.position)<9.:
			game.sounds.clocks.append([game.t+.866,"seed",-13.,1.397])
			game.sounds.clocks.append([game.t+1.092,"seed",-15.,1.756])
			rang=true
	light_strings(loading)
	dirty.clear()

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
		source.light_energy=energy*.838
		source.visible=energy>.014
