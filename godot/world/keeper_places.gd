extends Node3D
## These places persist beyond the scene and are shared with the camera
## and the arrival, memory, save and replay paths.
const X=Vector3.RIGHT
const UP=Vector3.UP
const Z=Vector3.BACK
var game
var k
var f
var flower:=preload("res://plants/clock_flower.gd").new()
var frame:=preload("res://world/cold_frame.gd").new()
var yard:=preload("res://world/yard.gd").new()
var hill:=preload("res://wildlife/hill.gd").new()
var sites:={}

func setup(root):
	game=root
	k=game.k
	f=game.factory
	add_child(flower)
	add_child(frame)
	add_child(yard)
	add_child(hill)

func foot(at:Dictionary)->Vector3:
	return Vector3(at.x,game.land.foot(at.x,at.z),at.z)

func sync(data:Dictionary,loading:bool):
	if sites.is_empty():
		hill.setup(game,data.hill)
		yard.setup(game,data)
		frame.position=foot(data.coldframe)
		frame.setup(game)
		flower.position=foot(data.flower)
		flower.setup(game)
	if loading or data.fruit!=sites.get("fruit"):frame.set_fruit(data.fruit)
	if loading or data.open!=sites.get("open"):
		flower.set_bloom(data.open)
	hill.healthy=data.lamps
	yard.sync(data,loading)
	game.towns.letters.sync(data)
	sites=data

func tick(t:float,dt:float):
	if not sites:return
	game.towns.letters.tick(t,game.option("motion",false))
	flower.tick(t)
	frame.tick(t,dt)
	hill.tick(dt)

func enter(room):
	if room.id=="broken-bridge":game.crossings.friend.enter(game)
	if room.id=="patch-vega":hill.enter()
	if room.id=="friends-atlas":yard.begin()
	if room.id=="patch-tock":flower.enter()
	if room.id=="patch-fern":frame.enter()
	if room.id in ["friends-fern","meet-fern"]:frame.visible=true
	if room.id=="friends-tock":flower.visible=true

func advance(room,dt:float):
	if room.id=="broken-bridge":game.crossings.friend.approach(room.clock)
	if room.id=="fog-dry-basin":game.towns.letters.tick(room.clock,room.reduced)
	if room.id=="patch-vega":hill.tick(dt)
	if room.id=="patch-tock":flower.read(room.clock)
	if room.id=="patch-fern":frame.read(room.clock,dt)

func leave(room,earned:bool):
	if room.id=="broken-bridge":game.crossings.friend.leave()
	if room.id=="fog-dry-basin":game.towns.letters.leave(earned)
	if room.id=="patch-vega":
		hill.healthy=earned or hill.healthy
		hill.leave()
	if room.id=="friends-atlas":yard.leave(earned)
	if room.id=="patch-tock":flower.leave(earned)
	if room.id=="patch-fern":frame.leave(earned)

func pose(room,who:String,from:Vector3)->Vector3:
	if room.id=="broken-bridge":
		return room.contact(game.crossings.gates["g-glasshouse"].node.global_position+Vector3(2.813,.0,-.408))
	if room.id=="patch-vega":
		return room.contact(hill.target+(Vector3(.593,.0,.091) if who=="bloombot" else Vector3(-.561,.0,.273)))
	var spot:String=room.frame.get("meet",{}).get("spot","")
	if room.id=="friends-tock":spot="flower"
	if room.id=="meet-fern":spot="coldframe"
	if not spot:return from
	var mark:Vector3=room.place({"spot":spot})
	if who!="bloombot":
		if room.frame.has("meetKeeper"):return room.place(room.frame.meetKeeper)
		match spot:
			"flower":return room.contact(mark+Vector3(.609,.0,-.194))
			"coldframe":return room.contact(mark-X*.946-Z*.106)
			"overlook":return room.contact(mark-X*.786)
	else:
		match spot:
			"flower":return room.contact(mark+Vector3(-1.885 if room.id=="patch-tock" else -.907,.0,.166))
			"coldframe":return room.contact(mark+X*(.861 if room.id=="meet-fern" else 1.911)+Z*.169)
			"lawn":return room.contact(room.place({"spot":"lawnBloombot"})+Z*.936)
			"overlook":return room.contact(mark+X*1.916)
			"bench":return room.contact(room.place({"spot":"benchBotFront"})-X*.454+Z*.187)
	return from

func shot(room)->Dictionary:
	if room.id=="broken-bridge":return game.crossings.friend.shot(room)
	if room.id=="fog-dry-basin":
		var letters=game.towns.letters
		var age:float=room.clock-letters.since
		if letters.staged and age<1.487:
			var p:Vector3=letters.letter.global_position
			var u:=1. if room.reduced else smoothstep(.0,1.592,age)
			return {"at":p,"eye":p+Vector3(.296,.134,1.343).lerp(Vector3(.142,.097,.813),u),
				"fov":40.7,"gift":false,"blur":true}
	if room.id=="patch-vega":
		var p:Vector3=hill.target
		var q:float=room.clock
		var back:=smoothstep(2.62,4.361,q)
		var tip:=smoothstep(6.825,9.455,q)
		if room.reduced:back=1.;tip=.0
		var between:=p+UP*(.284+.258*tip)
		var far:=between+Vector3(.416,.241,-2.224)+Vector3(.467,.0,-.7)*tip
		return {"at":p.lerp(between,back),"eye":(p+Vector3(.071,.143,-.224)).lerp(far,back),
			"fov":38.+6.*back,"gift":false,"blur":tip<.54}
	if room.id=="friends-atlas":
		var base:Vector3=yard.bench.global_position
		var at:Vector3=base+UP*.486+X*.233
		var near:=.0
		if room.bearer=="atlas" and room.gift and room.gift.visible:
			near=smoothstep(.0,.68,room.clock-room.passing)
			at=at.lerp(room.gift.global_position+UP*.114,near*.594)
		var view:=Vector3(3.174,.489,.054).lerp(Vector3(2.116,.241,-.199),near)
		return {"at":at,"eye":at+view,"fov":38.1,"gift":true,"blur":true}
	if room.id in ["patch-fern","meet-fern","friends-fern"]:
		if room.gift and room.gift.visible:return {}
		var mid:=frame.position+UP*.457
		var eye:=frame.position+Vector3(.231,1.217,2.794)
		var close:=.0
		var hover:=.0
		if room.id=="patch-fern":
			var age:float=room.clock-frame.beginning
			close=smoothstep(.0,.781,age)*(1.-smoothstep(6.471,7.519,age))
			hover=smoothstep(.799,2.257,age)*(1.-smoothstep(3.28,5.112,age))
			if room.reduced:
				close=1. if age>.0 and age<6.46 else .0
				hover=.0
		var aim:=mid.lerp(frame.position+Vector3(.093,.235,.042),close)
		aim+=Vector3(.216,.206,.087)*hover
		var macro:=frame.position+Vector3(.346,.916,1.047)+Vector3(.113,-.067,-.229)*hover
		return {"at":aim,"eye":eye.lerp(macro,close),"fov":41.9-.61*close,"gift":false,"blur":true}
	if room.id in ["patch-tock","friends-tock"]:
		var p:=flower.position
		var since:float=room.clock-flower.since
		var at:=p+UP*.537
		var eye:=at+Vector3(-.163,.261,2.426)
		var look:=smoothstep(4.637,7.471,since)*(1.-smoothstep(12.781,15.998,since)) if room.id=="patch-tock" and not room.reduced else .0
		if room.gift and room.gift.visible: return {}
		return {"at":at.lerp(p+Vector3(.022,.584,.041),look),
			"eye":eye.lerp(p+Vector3(.216,1.617,1.16),look),
			"fov":39.3-4.*look,"gift":false,"blur":true}
	return {}
