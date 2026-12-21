extends "res://test/arrange.gd"
const UP=Vector3.UP

func take(row:Dictionary,suffix:String):
	var label:String=row.district+suffix
	if not draw or not args.has(label): return
	game.field.active=false
	var aim:Vector3=row.node.position
	var h:=.521
	var view:=Vector3(1.693,1.446,3.408)
	match row.gate.kind:
		"hedge":
			if row.district=="saltwind": view=Vector3(3.03,1.601,2.39)
			else: view=row.node.basis*view
		"bridge","lockBridge": view=Vector3(3.628,2.504,4.667)
		"climb": view=Vector3(-1.421,1.581,2.972)
		"water": view=Vector3(3.147,2.846,-4.652)
		"cliff":
			aim-=Vector3.RIGHT
			view=Vector3(.43,2.846,3.53)
	if suffix=="-close":
		view*=.603
		h=.766
	game.cam.place(aim+view,aim+UP*h,41.)
	await photo(label)

func begin():
	await arrive("roots-mastRow")
	var gates:Dictionary=game.crossings.gates
	expect(game.veil.blocked(Vector3(7.5,.621,.059)),"Camera stops before the thorns")
	expect(game.veil.blocked(Vector3(-16.071,-2.98,26.5)),"Camera stops at Saltwind’s western edge")
	if draw and args.has("rail-dry"):
		reopen("first-morning")
		game.field.active=false
		game.cam.place(Vector3(7.8,1.39,12.81),Vector3(5.,.283,15.846),47.)
		await photo("rail-dry")
		reopen("roots-mastRow")
	expect(gates.size()==10,"Every crossing has a model")
	hold("use",2.71)
	expect(not gates["g-mastRow"].open,"Pruning too early")
	expect(gates["g-mastRow"].bank.visible,"The knot is intact")
	for row in gates.values():
		var id:String=row.district
		if draw and not Array(args).any(func(name):return name.begins_with(id+"-")): continue
		reopen("gate-"+id)
		expect(not row.open and row.last==.0,id+" shut")
		expect(game.action.id=="gate:"+row.id,id+" usable")
		await take(row,"-before")
		if row.has("bank"):
			expect(row.ready and row.share>.999,id+" ready")
			await take(row,"-close")
			var sec:float=game.action.hold
			game.control("use",true)
			pour(sec*.72)
			expect(row.binding.visible and not row.open and row.glass.get_shader_parameter("cut")>.53,id+" turns")
			pour(sec*.28+.062)
			game.control("use",false)
		else: key(KEY_E)
		pour(row.duration*.399)
		expect(row.open and row.last>.29 and row.last<.73,id+" moving "+str(row.last))
		await take(row,"-during")
		pour(row.duration*.672+1.691)
		expect(row.open and row.last==1.,id+" open")
		if row.has("bank"):
			expect(not row.bank.visible and not row.binding.visible and row.verge.visible,id+" healthy roots")
		if row.gate.kind=="cliff":
			expect(is_zero_approx(row.frames[0][0].rotation.z),"Wing bridge drops behind the glider")
		if row.has("wreck"):expect(not row.wreck.visible,id+" rubble cleared")
		if row.gate.kind in ["lockBridge","bridge"]:
			expect(row.frames[-1][0].visible,id+" rail")
			expect(row.frames[-2][0].position.is_equal_approx(row.frames[-2][2]),id+" beam height")
		if id=="mastRow": expect(not game.veil.blocked(Vector3(7.5,.633,.01)),"Camera can follow through an open gate")
		await take(row,"-after")
		reopen("open-"+id)
		expect(row.open and row.last==1.,id+" saved state")
	reopen("roots-mastRow")
	for row in gates.values():
		expect(not row.open and row.last==.0,row.id+" closes")
		if row.has("bank"):
			expect(row.bank.visible and row.binding.visible and not row.verge.visible,row.id+" tangled again")
	reopen("gate-mastRow")
	expect(game.awake and game.live.restored.size()>70,"Fountain was restored")
	expect(game.planting.flowers.size()>0,"A wild garden")
	var before:int=game.planting.flowers.size()
	if draw and args.has("rail"):
		game.field.active=false
		game.cam.place(Vector3(7.8,1.39,12.81),Vector3(5.,.283,15.846),47.)
		await photo("rail")
	reopen("first-morning")
	expect(not game.awake and game.fountain.began==INF and game.pond.began==INF,"First morning fountain is dry")
	expect(game.live.restored.is_empty() and game.ready_count==0,"No work carried over")
	expect(game.planting.flowers.is_empty(),"No leftover pollinator targets")
	expect(game.props.clock==INF and game.props.trellis.began==INF,"The fallen pergola")
	expect(game.bloom.births.is_empty() and game.bloom.years.is_empty(),"No old trees")
	expect(game.terrain.root_times[6]==game.terrain.NEVER,"Old soil")
	reopen("gate-mastRow")
	expect(game.planting.flowers.size()==before,"Opening the same garden twice keeps the same number of flowers")
	finish("Crossing")
