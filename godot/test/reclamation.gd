extends "res://test/borough.gd"
## A view down each of the real harvest lanes. Keep the same coordinates
## and perspective while material is taken and while the dig site refills.
const PICKUPS=["pk-s1","pk-s2","pk-s4","pk-e1","pk-e3","cp-s4","cp-g9","mr-c1","sw-t1","sw-u1","om-g1","eg-c1","dg-rubble1","dg-sand1","dg-quarry1","dg-paving1","dg-spoil1"]
func see(id:String,key:String):
	if not draw or key not in args:return
	var row:Dictionary=game.live.piles[id]
	var p:Vector3=row.p
	var d:=Vector3(-.832,.633,1.103)
	if id=="cp-s4":d=Vector3(-.839,.473,.984)
	if id=="sw-t1":d=Vector3(1.172,.614,.847)
	await view(key,p.x,p.z,.19,d,47.)

func begin():
	await arrive("telescope-mastRow")
	var piles:Dictionary=game.live.piles
	var marks:Dictionary=game.live.markers
	expect(piles.size()==246,"All permanent piles and dig sites")
	var designs:={}
	var materials:={}
	for row in piles.values():materials[row.kind]=true
	for kind in materials:
		var item=game.harvest.item(kind)
		expect(item.get_child_count()>=2,"An individual pick-up and glint for "+kind)
		item.free()
	expect(materials.size()==10,"Every salvage material has a pick-up")
	for id in piles:
		var row:Dictionary=piles[id]
		expect(row.total==game.land.data.piles[id].units,"Capacity for "+id)
		expect(row.model.has_meta("stock"),"Material for "+id)
		designs[row.model.get_meta("style")]=true
	expect(designs.size()==16,"Eleven kinds of salvage and five kinds of dig site")
	for id in PICKUPS:
		await see(id,id)
	if draw and "motor" in args:
		var p:Vector3=piles["cp-s4"].p
		await view("motor",p.x,p.z,.229,Vector3(.382,.512,1.238),45.)
	if draw and not args.has("dug") and not args.has("sand") and not args.has("half") and not args.has("returning"):
		finish("Reclamation")
		return
	reopen("sleeping-sand")
	var spot:Dictionary=piles["dg-sand1"]
	var body:Node3D=spot.model
	var mark:Node3D=marks[spot.id]
	var paint:ShaderMaterial=body.get_meta("stock")
	expect(not body.visible and not mark.visible and game.live.absent.size()==7,"Sleeping fountain")
	reopen("reserved-sand")
	expect(not body.visible and not piles["dg-rubble1"].model.visible,"Wait for Bloombot and keep the solar panel")
	reopen("one-reserved")
	expect(body.visible and not piles["dg-rubble1"].model.visible,"Site appears when Bloombot steps off")
	reopen("dig-here")
	expect(game.live.absent.is_empty() and body.visible and mark.visible,"Awake")
	expect(game.action.get("id")=="pile:dg-sand1","Face the dig site")
	await see(spot.id,"sand")
	for i in 6:
		hold("use",.672)
		expect(spot.remaining==10-i*2,"Take two, dig "+str(i))
		expect(is_equal_approx(float(paint.get_shader_parameter("before")),(12-i*2)/12.),"Take begins at the previous level")
		expect(is_equal_approx(float(paint.get_shader_parameter("after")),spot.remaining/12.),"Visible stock follows each take")
		pour(.532)
		if i==2:
			reopen("half-sand")
			expect(spot.remaining==6 and body.visible and mark.visible,"Half full on reload")
			expect(paint.get_shader_parameter("before")==.5,"No pickup replay on reload")
			await see(spot.id,"half")
	expect(spot.remaining==0 and body.visible and not mark.visible,"The empty scoop stays in the world")
	expect(game.info.pack.get("sand")==12,"Six takes match the pack")
	await see(spot.id,"dug")
	reopen("out-of-sand")
	expect(spot.remaining==0 and body.visible and not mark.visible,"Dug out on reload")
	pour(6.)
	expect(spot.remaining==1 and body.visible and mark.visible,"One unit returned on the real refill clock")
	await see(spot.id,"returning")
	reopen("storm-sand")
	expect(spot.remaining==12 and mark.visible,"Storm fills the shore")
	reopen("sleeping-sand")
	expect(not body.visible and not mark.visible,"Changing save slots removes all dormant sites")
	finish("Reclamation")
