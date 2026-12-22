extends "res://test/arrange.gd"
## Changes ground during play and checks that beds, kerbs and turf follow.
func change(x: int, z: int, path) -> void:
	var cell: Dictionary = game.live.beds[Vector2i(x, z)].duplicate()
	if path == null:
		cell.erase("path")
		cell.erase("pattern")
	else:
		cell.path = path[0]
		cell.pattern = path[1]
		cell.look = 0
	var t := Time.get_ticks_usec()
	game.live.patch(cell, false)
	var first := (Time.get_ticks_usec() - t) / 1000.
	# The rest is done on other threads. Follow it the way the game does.
	var begun := Time.get_ticks_msec()
	var long := .0
	var idle := 0
	while idle < 3 and Time.get_ticks_msec() - begun < 8000:
		t = Time.get_ticks_usec()
		game.planting.update(game.t)
		game.props.update(game.t, 1., Vector3.UP)
		long = maxf(long, (Time.get_ticks_usec() - t) / 1000.)
		var busy: bool = game.terrain.cutting >= 0 or not game.terrain.moved.is_empty() or game.terrain.recut or game.props.masons >= 0 or not game.planting.brew.is_empty() or not game.planting.replant.is_empty()
		idle = 0 if busy else idle + 1
		OS.delay_msec(4)
	worst = maxf(worst, maxf(first, long))
	print("CHANGE ", x, ",", z, " ", path, " patch ", first, " ms, longest step ", long, " ms, done in ", Time.get_ticks_msec() - begun, " ms")
var worst := .0
func turf(i: int) -> int:
	var n := 0
	for part in game.planting.patches.get(i, []):
		if part[0].name.begins_with("Lawn") and part[0].visible: n += 1
	return n
func begin():
	await arrive("weather-sunset")
	var G = game.terrain
	var kerb0: int = game.props.kerbs.mesh.get_faces().size()
	expect(G.soil(7.5, 10.5) < .2 and turf(167) == 0, "A path starts as path")
	expect(G.soil(11.5, 11.5) > .8 and turf(187) == 1, "A bed starts as bed")
	change(7, 10, ["grass", "park-lawn"]); change(8, 10, ["grass", "park-lawn"]); change(7, 11, ["grass", "park-lawn"])
	expect(G.soil(7.5, 10.5) > .6, "Path laid with grass becomes bed")
	expect(turf(167) == 1 and game.planting.understorey.extras.has(167), "Grass grows on it")
	expect(game.props.kerbs.mesh.get_faces().size() != kerb0, "Kerbs move")
	expect(game.gridview.paint.has(Vector2i(7, 10)), "The chosen style shows")
	change(11, 11, ["paving", "cobbles"]); change(11, 12, ["paving", "cobbles"]); change(12, 12, ["paving", "cobbles"])
	expect(G.soil(11.95, 11.95) < .3 and turf(187) == 0, "A bed laid with cobbles becomes path")
	change(4, 9, ["soil", "tilled-soil"])
	expect(G.is_bed(148) and turf(148) == 0, "Dug soil is a bare bed")
	for c in [[7, 10], [8, 10], [7, 11], [11, 11], [11, 12], [12, 12], [4, 9]]: change(c[0], c[1], null)
	expect(G.laid.is_empty() and turf(187) == 1 and turf(167) == 0 and turf(148) == 1, "Lifting it brings back the first layout")
	expect(game.props.kerbs.mesh.get_faces().size() == kerb0, "Kerbs return")
	expect(not game.planting.understorey.extras.has(167), "No turf left behind")
	print("LONGEST WAIT IN ANY FRAME ", worst, " ms")
	finish("reshape")
