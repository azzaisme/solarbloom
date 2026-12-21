extends RefCounted
## A garden is isolated inside its own instance. This adapter does not change
## the game state and saves never become code.
var projection:=preload("res://sim/roof_view.gd").new()
var instance
var problem:=""
var last_us:=0
var total_us:=0
var calls:=0
var high_us:=0
var slow_calls:=0

func boot()->bool:
	if OS.has_feature("web"):
		instance=JavaScriptBridge.get_interface("SolarIsland")
		if not instance:
			problem="The browser couldn’t load the island rules. Please reload the page."
		return instance!=null
	if not ClassDB.class_exists("SolarSimulation"):
		problem="The island library could not load. Extract the entire archive before running Solarbloom."
		return false
	instance=ClassDB.instantiate("SolarSimulation")
	if instance.load_island(FileAccess.get_file_as_string("res://sim/island.txt"))!="ready":
		problem="The island could not start. Rebuild the game data with the matching game version."
		return false
	return true

func call_sim(request:Dictionary)->Dictionary:
	if not instance: return {"error":problem}
	var start:=Time.get_ticks_usec()
	var response=instance.request(JSON.stringify(projection.local_request(request),"",false,true))
	last_us=Time.get_ticks_usec()-start
	total_us+=last_us
	calls+=1
	if last_us>16000: slow_calls+=1
	high_us=maxi(high_us,last_us)
	var reply=JSON.parse_string(response) if response is String else null
	if not reply is Dictionary:
		problem="The garden stopped responding."
		return {"error":problem}
	if reply.has("error"):
		problem=reply.error
		printerr("Solarbloom  ",problem," ",reply.get("stack",""))
	else: projection.project(reply)
	return reply
