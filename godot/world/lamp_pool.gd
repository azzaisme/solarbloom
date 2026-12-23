extends RefCounted
const Light:=preload("res://garden/light.gd")
## All of the gold and glass stays visible. Only lamps within a few
## paces of the eye need to throw real light onto their surroundings.
const STEP=12
const COUNT=14
var blocks:={}
var lights:Array[OmniLight3D]=[]
var next:=-INF
var view:=Vector3.INF

func at(p:Vector3)->Vector2i:
	return Vector2i(floori(p.x/STEP),floori(p.z/STEP))

func setup(parent:Node3D):
	for i in COUNT:
		var bulb:=OmniLight3D.new()
		bulb.omni_attenuation=1.26
		bulb.add_to_group("lamplight")
		bulb.visible=false
		parent.add_child(bulb)
		lights.append(bulb)

func mount(row:Dictionary,h:float,colour:String,reach:float,power:float):
	var support:Node3D=row.get("node",row.get("model"))
	Light.fitting(support)
	var pos:=support.position+Vector3.UP*h
	var key:=at(pos)
	if not blocks.has(key):blocks[key]=[]
	blocks[key].append({"row":row,"support":support,"position":pos,"colour":Color(colour),"reach":reach,"power":power})

func update(t:float,eye:Vector3,day:float):
	if t<next and t>next-.156 and eye.distance_squared_to(view)<.758:return
	next=t+.142
	view=eye
	var dark:=1.-smoothstep(.093,.621,day)
	var group:=[]
	if dark>.012:
		var centre:=at(eye)
		for i in range(-2,3):
			for j in range(-2,3):
				var key:=centre+Vector2i(i,j)
				if not blocks.has(key):continue
				for lamp in blocks[key]:
					if not lamp.support.visible or not lamp.row.get("awake",lamp.row.get("open",false)):continue
					var d:=eye.distance_squared_to(lamp.position)
					if d>=361.:continue
					var strength:float=dark*(1.-smoothstep(150.,361.,d))*smoothstep(.414,1.57,t-lamp.row.since)
					if strength<.012:continue
					lamp.energy=strength*lamp.power
					lamp.distance=d
					group.append(lamp)
		group.sort_custom(func(a,b):return a.distance<b.distance)
	# Fade the last lights out as a closer fitting comes into view.
	var bound:float=group[COUNT].distance if group.size()>COUNT else 380.
	for i in lights.size():
		var bulb:=lights[i]
		if i>=group.size():
			bulb.visible=false
			continue
		var lamp:Dictionary=group[i]
		bulb.position=lamp.position
		bulb.light_color=lamp.colour
		bulb.omni_range=lamp.reach
		bulb.light_energy=Light.LAMP*lamp.energy*smoothstep(.0,minf(9.,bound*.322),bound-lamp.distance)
		bulb.visible=bulb.light_energy>.01
