extends "res://test/jetty.gd"
## Find the shore birch in a new game, using the same walk and pulse commands
## as the player. Only the final growth poses use time-compressed stage events.
const KEY=Vector2i(11,40)
const Eye=Vector3(11.735,-.36,44.5)
const Focus=Vector3(11.5,-.947,40.5)

func tray(m:String):
	game.cam.place(Eye+Vector3(-.4,.33,.4),Focus+Vector3(0,.09,0),48.)
	game.stage(game.t)
	game.field.hide()
	game.intent.hide()
	await photo(m)

func first_leaves():
	var species:=["oak-standard","birch-standard","pine-standard","willow-standard","cherry-standard","oak-umbrella","oak-coastal","birch-columnar","cherry-fruit"]
	for look in species:
		for v in 3:
			var tag:String=look.replace("-","")+str(v)
			var tree:=preload("res://plants/sapling.gd").new(tag.hash()+491)
			tree.levels=true
			tree.radiant=true
			tree.grow(Vector3.ZERO,look.split("-")[0],1.,.0,.0,look.split("-")[1])
			expect(tree.far.size()>0 and tree.far.size()<tree.middle.size() and tree.middle.size()<tree.indices.size(),"Three views of "+tag)
			for lod in [tree.middle,tree.far]:
				var fits:bool=lod.size()%3==0
				for idx in lod:
					if idx<0 or idx>=tree.positions.size():
						fits=false
						break
				expect(fits,"Every triangle refers to a growing vertex in "+tag)
			var groups:=tree.drop_origins()
			for i in range(1,5):
				expect(groups[i].size()>groups[i-1].size(),"More living tips at stage "+str(i)+" for "+tag)
			expect((tree.fruit_count>0)==(look=="cherry-fruit"),"Orchard cherry sets fruit")

func begin():
	if DisplayServer.get_name()=="headless":first_leaves()
	if args.size() and DisplayServer.get_name()!="headless":
		draw=true
		folder=args[0]
		DirAccess.make_dir_recursive_absolute(folder)
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	game.new_game(0)
	game.voyage.skip()
	game.voyage.skip()
	hold("use",.75)
	hold("use",.75)
	game.cam.yaw=0.
	game.keys.steer=Vector2.UP
	pour(1.9)
	game.keys.steer=Vector2.RIGHT
	pour(.8)
	game.keys.steer=Vector2.ZERO
	pour(.1)
	var link=game.link
	var archive=game.archive
	archive.folder="user://nursery-"+str(Time.get_ticks_usec())
	expect(archive.write(2,link.call_sim({"op":"save"})),"Before pulse")
	await tray("before")
	game.request({"op":"pulse","x":11,"z":40})
	pour(.81)
	await tray("roots")
	pour(3.1)
	var bed:Dictionary=game.live.beds.get(KEY,{})
	expect(bed.get("ground","")=="restored","Restored")
	expect(bed.get("tree",0)==1,"Real tree")
	expect(not game.bloom.meadows.has(KEY),"The beach stays sand")
	expect(game.bloom.trees.has(KEY),"New trunk")
	if bed.is_empty() or not game.bloom.trees.has(KEY):
		printerr(bed," ",game.pose," ",game.focus_cell)
		game.leave(1)
		return
	var body=game.bloom.trees[KEY]
	var trunk=body.mesh
	print(bed,"   ",body.position)
	expect(archive.write(2,link.call_sim({"op":"save"})),"Second save")
	var open:Dictionary=archive.reopen(2,link)
	var saved=false
	for tile in open.get("tiles",[]):
		if tile.x==11 and tile.z==40: saved=tile.get("tree",0)==1
	expect(saved and not archive.recovered,"Tree age survives loading")
	var write:=FileAccess.open(archive.path(2),FileAccess.WRITE)
	write.store_string("torn")
	write.close()
	open=archive.reopen(2,link)
	expect(archive.recovered and not open.has("error"),"Recover after a truncated save")
	expect(archive.write(2,link.call_sim({"op":"save"})),"Save after recovery")
	expect(not archive.read(archive.path(2)+".prev").is_empty(),"Last healthy copy retained")
	expect(archive.put_away(2) and archive.preview(2).is_empty(),"Set garden aside")
	var dir:String=ProjectSettings.globalize_path(archive.folder)
	for file in DirAccess.get_files_at(dir): DirAccess.remove_absolute(dir.path_join(file))
	DirAccess.remove_absolute(dir)
	var prev:=.0
	var twigs:=0
	var leaves:Array=game.bloom.nursery[body.get_meta("type")][2]
	for j in range(1,5):
		var view:=bed.duplicate()
		view.tree=j
		game.live.patch(view,false)
		game.t+=4.
		game.bloom.update(game.t,game.hero.position)
		expect(game.bloom.trees[KEY].mesh==trunk,"Same tree")
		var next:float=body.material_override.get_shader_parameter("growth_stop")*body.scale.x
		expect(next>prev,"Branches keep growing")
		prev=next
		twigs=leaves[j].size()
		# A tree on the beach is a palm, and a palm keeps its leaves.
		var loose:int=game.bloom.detached.size()
		game.bloom.blossom(KEY,game.t,true)
		if str(body.get_meta("type")).begins_with("palm"):
			expect(twigs==0 and game.bloom.detached.size()==loose,"No leaves fall from a palm")
			await tray("step"+str(j))
			continue
		var start:Vector3=body.transform.affine_inverse()*game.bloom.detached.back()[1]
		var attached:bool=false
		for point in leaves[j]:
			if point.distance_squared_to(start)<.00001:attached=true
		expect(attached,"A falling leaf starts at a living tip")
		print("Stage ",j," twigs ",twigs)
		await tray("step"+str(j))
	var dead:=bed.duplicate()
	dead.ground="polluted"
	dead.erase("tree")
	game.live.patch(dead,false)
	expect(not game.bloom.trees.has(KEY) and not game.bloom.meadows.has(KEY),"Neglected tree and grass die back")
	print(passed," nursery checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)
