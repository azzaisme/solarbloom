extends "res://test/arrange.gd"
func begin():
	await arrive("seed")
	var target:String=game.action.id.trim_prefix("planter:")
	key(KEY_E)
	expect(game.ledger.book.get("id","").begins_with("grow:"),"Inspect the planter")
	choose("Feed the soil")
	choose_word("A trellis")
	choose("Choose seeds")
	await photo("sow")
	choose("Radish")
	pour(.51)
	var rec:Dictionary=game.growing.life.get(target,{})
	expect(rec.has("mesh"),"A new plant")
	if rec.is_empty(): finish("Beds");return
	expect(rec.row.fed and rec.row.trellis,"Amendments")
	expect(rec.clock<2.,"Cotyledon stage")
	pour(1.)
	game.field.active=false
	game.cam.place(Vector3(6.547,1.694,12.7),Vector3(5.5,.787,11.49),38.)
	await photo("seed")
	var path:=OS.get_environment("GARDEN_CASES")
	if path=="": path="/tmp/sb-cases"
	var later=game.link.call_sim({"op":"load","save":FileAccess.get_file_as_string(path.path_join("ripe.json"))})
	game.enter(0,later)
	pour(1.01)
	rec=game.growing.life[target]
	expect(rec.clock>=10. and rec.row.ripe and rec.crop_count==4,"Fruit at load")
	game.field.active=false
	game.cam.place(Vector3(6.547,1.694,12.7),Vector3(5.5,.787,11.49),38.)
	await photo("ripe")
	key(KEY_E)
	pour(.348)
	expect(game.harvest.pieces.size()>=3,"Pick a handful")
	expect(not game.growing.life[target].has("mesh"),"Empty bed")
	game.cam.place(Vector3(6.938,1.353,13.536),Vector3(5.5,.65,11.96),39.)
	await photo("toss")
	pour(1.23)
	expect(game.harvest.pieces.is_empty(),"In the backpack")
	expect(game.info.pack.get("food",0)==2,"Food yield")
	# Public garden structures retain unique silhouettes after pruning.
	for kind in ["garden","orchard","cafe","playground","arbour","meadow","parklet","bikes","splash","bandstand","mooring","stalls","crates","reeds","dipping","picnic","hut","greenhouse"]:
		var node:=Node3D.new()
		game.add_child(node)
		var plot:={"id":kind,"type":kind,"size":2,"progress":.25}
		var display:={"node":node}
		game.growing.gardens.make(display,plot,true)
		game.growing.gardens.develop(display,plot,true)
		expect(node.get_child_count()>0,"Draw "+kind)
		node.free()
	finish("Beds")
