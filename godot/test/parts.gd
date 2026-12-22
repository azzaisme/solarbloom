extends "res://test/chart.gd"
const GROUPS={
	"electric":"solar charger battery gridBattery relay windTurbine droneHub bioDigester assembler crate",
	"water":"pump reservoir reservoirGarden desalination condenser chest planter cultivator compostBin pollinator",
	"habitat":"hedgehogHouse birdBox batBox wormBin mushroomLog beehive butterflyGarden fishPond orchard motherTree",
	"yard":"bench pot flowerbed stones trough birdbath bunting cratestack barrel topiary",
	"house":"armchair stool diningtable sidetable bookshelf coatstand roundrug hallrunner bigrug patternrug",
	"room":"houseplant pottedtree cushions clock rug catstatue catbench pawstones catfountain giantTree",
	"night":"lamppost solarlamppost pathlight lantern solarstake uplight porchlight tablelight glowpod floorlamp",
	"wall":"picture photoframe wallshelf pennant mirror curtains hangingplant wallclock stringlights tablelamp",
	"lights":"goldlantern rainbowbunting festoon fairylights paperlanterns glasslanterns bed desk parklamp table"
}
const POINT=Vector3(1.,90.,1.)
func begin():
	await start()
	game.stage(36.)
	game.field.hide()
	game.intent.hide()
	game.coast.lite=true
	game.sun.dawn=.0
	game.sun.day=1.
	game.stage(40.)
	var library=preload("res://world/fabricate.gd").new()
	library.setup(game)
	var prop=game.k.group(game,"Workshop",POINT)
	var board=game.k.box(prop,Vector3(0,-.112,0),Vector3(50.,.216,56.),"f3dbc1")
	expect(board.is_inside_tree(),"Stage")
	game.cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	game.cam.size=6.69
	game.cam.place(POINT+Vector3(1.32,8.74,14.),POINT+Vector3.UP*.61,36.)
	var idx:=0
	for key_id in GROUPS:
		var stage:Node3D=game.k.group(prop,"Table"+str(idx))
		idx+=1
		var ids:String=GROUPS[key_id]
		var j:=0
		for id in ids.split(" "):
			var p:=Vector3((j%5-2)*2.289,.0,(j/5-.5)*4.89)
			var span:=Vector2(2.,1.) if id in ["diningtable","bunting","rainbowbunting","bench","catbench","trough","patternrug","bigrug","hallrunner"] else Vector2.ONE
			var m:Node3D=library.build(stage,id,p,span)
			m.rotation.y=-.264
			var duplicate:Node3D=library.build(stage,id,-p,span)
			expect(m.get_child_count()>0 and m.get_child_count()==duplicate.get_child_count(),"Built "+id)
			duplicate.free()
			var panel=m.find_child("Photovoltaic panel",true,false)
			if panel: panel.quaternion=Quaternion(Vector3.UP,Vector3(.17,.87,.48).normalized())
			j+=1
		await photo(key_id)
		stage.free()
	library.dispose()
	print(passed," workshop shelf checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)
