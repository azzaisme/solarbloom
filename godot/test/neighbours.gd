extends "res://test/nature.gd"
const PLATE={
	"fox":[.984,.199,1.01],"otter":[.931,.154,.712],"badger":[.814,.108,.743],
	"fawn":[.961,.204,.874],"hedgehog":[.68,.111,.935],"heron":[1.389,.316,-.869],
	"owl":[.763,.157,-1.436],"magpie":[.63,.104,.761],"swallowtail":[.47,.014,.418],
	"bumblebee":[.286,.027,.743],"squirrel":[.699,.133,-.713],"butterfly":[.349,.016,.568],
	"frog":[.311,.037,.615],"kingfisher":[.46,.089,.713],"songbird":[.496,.095,.862],
	"pigeon":[.612,.107,.87],"cat":[.702,.101,-.911],"rabbit":[.795,.166,-.896]}
const SAVES={"pigeon":"green-hall","cat":"sunbeam","rabbit":"frosty-morning"}
func spot(tag:String)->Dictionary:
	for row in game.habitat.animals.values():
		if row.id==tag and (row.data.type=="visitor" or tag in SAVES):
			if tag=="rabbit" and (not row.data.stops or row.home.z<4.): continue
			if tag=="pigeon" and row.home.distance_to(Vector3(game.hero.position.x,.0,game.hero.position.z))<1.32: continue
			return row
	return {}

func begin():
	await arrive("logbook")
	pass_time(.831)
	expect(game.habitat.animals.values().any(func(row):return row.data.type=="visitor"),"Visited here")
	for id in PLATE:
		if draw and args.size()>1 and not id in args and not id+"-other" in args: continue
		var plate:Array=PLATE[id]
		reopen(SAVES.get(id,"met-"+id))
		game.hidden=true
		await process_frame
		pass_time(.523)
		var row:=spot(id)
		expect(not row.is_empty(),"Same place for "+id)
		if row.is_empty(): continue
		var animal:Node3D=row.body
		print(id," at ",animal.position," turned ",animal.rotation.y," next ",row.next-game.t," ",row.data.stops.size())
		await portrait(id,animal,plate[0],plate[1],(.724 if id in ["squirrel","cat","owl","rabbit"] else .324) if id!="swallowtail" else .976,plate[2])
		await portrait(id+"-other",animal,plate[0]*1.17,plate[1],.556,-plate[2])
		var motion=row.instinct
		var before:Transform3D=animal.transform
		var rig:Skeleton3D=motion.rig
		var head:int=motion.joint.head
		var joint:=rig.get_bone_global_pose(head)
		# Even a motionless stare can be the same pose twice. Sample
		# through a full pause and into the first turn or stride.
		var turns:=false
		for step in 6:
			pass_time(.421)
			if not rig.get_bone_global_pose(head).is_equal_approx(joint):
				turns=true
				break
		expect(turns,id+" head responds")
		expect(animal.transform.is_finite(),id+" pose")
		if not draw:
			pass_time(2.38)
			expect(is_instance_valid(animal),"Still here "+id)
			if is_instance_valid(animal):
				expect(rig.get_bone_global_pose(head).basis.determinant()>.63,"Preserve "+id+" volume")
				if not row.data.stops.is_empty(): expect(animal.transform!=before,"Move "+id)
	finish("Neighbours")
