extends "res://test/arrange.gd"
func begin():
	await arrive("allotment")
	game.field.active=false
	var placed:=0
	for rec in game.growing.life.values():
		if not rec.has("mesh"): continue
		placed+=1
		expect(rec.mesh.get_meta("leaves")>3 and rec.row.ripe,"Leaves "+str(rec.row.parents[0].id))
	expect(placed==14,"All crops in the scene")
	game.cam.place(Vector3(9.48,3.894,16.93),Vector3(6.588,.762,12.037),51.)
	await photo("beds")
	game.cam.place(Vector3(4.42,1.767,12.55),Vector3(5.698,.899,10.41),44.)
	await photo("trellis")
	game.cam.place(Vector3(6.552,1.741,15.92),Vector3(5.53,.682,14.22),47.)
	await photo("flowers")
	finish("Allotment")
