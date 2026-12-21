extends SceneTree
const EngineBridge=preload("res://sim/engine.gd")
var passed:=0
var failed:=0
var link:=EngineBridge.new()
var data:={}
var info:={}
var action
var focus

func _initialize():
	call_deferred("run")
func expect(v:bool,why:String):
	if not v:
		failed+=1
		printerr("FAIL ",why)
	else: passed+=1

func ask(op:String,fields:Dictionary={})->Dictionary:
	fields.op=op
	data=link.call_sim(fields)
	expect(not data.has("error"),op)
	if data.has("info"): info=data.info
	if data.has("action"): action=data.action
	if data.has("focus"): focus=data.focus
	return data

func run():
	if not link.boot():
		printerr(link.problem)
		quit(1)
		return
	var a:=ask("new")
	print("Spawn ",a.get("pose"),"   ",action,"  ",link.last_us," µs")
	expect(a.get("intro",false),"First crossing")
	expect(action and action.id=="pile:sw-s1","The first glint lies in reach")
	ask("intro")
	ask("use",{"id":action.id,"held":.01})
	expect(not info.pack.get("scrap",0.),"Early release")
	ask("use",{"id":action.id,"held":1.})
	expect(info.pack.scrap==3,"Half of the first crate")
	var save:=ask("save")
	expect(save.header.pages==1,"Page tucked away")
	ask("use",{"id":action.id,"held":1.})
	expect(info.pack.scrap==6,"Second handful")
	ask("load",{"save":save.text})
	expect(action and info.pack.scrap==3 and not data.intro,"Reopen midway through crate")
	ask("use",{"id":action.id,"held":1.})
	var frames:=0
	var start:=Time.get_ticks_usec()
	for j in 40:
		ask("step",{"seconds":.05,"dz":-1.})
		frames+=1
		if j==15: print("Beach ",data.pose,"  ",focus," ",action)
	expect(data.pose.z<44.,"Walk off the planks")
	ask("pulse")
	for i in 160:
		ask("step",{"seconds":1./60.})
		frames+=1
	print("Native frame mean ",(Time.get_ticks_usec()-start)/frames," μs   Peak ",link.high_us," μs   Slow (>16 ms) ",link.slow_calls," of ",link.calls)
	print("Here ",data.pose,"  ",action," ",focus," ",info.goal)
	ask("bag")
	expect(data.menu.id=="pack","Backpack")
	ask("close")
	ask("guide")
	print("After guide ",info.get("pin")," ",info.get("trail",[]).size()," points")
	print(passed," simulation checks passed. ",failed," failed.")
	quit(1 if failed>0 else 0)
