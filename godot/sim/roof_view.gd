extends RefCounted
## The simulation measures tiles from each layer's north-west corner.
## The camera, robots and all meshes share one physical island. Convert
## only the layer-local fields at the boundary, never the saved data.
const ID="tower-glass-roof"
var on_roof:=false
var origin:=Vector2.ZERO

func local_request(payload:Dictionary)->Dictionary:
	if not on_roof or payload.get("op","") not in ["step","pulse","preview","place","face"]: return payload
	if not payload.has("x"): return payload
	var local:=payload.duplicate(true)
	move(local,-1)
	if local.has("extent"): move(local.extent,-1)
	return local

func move(p:Dictionary,sign_x:=1):
	if p.has("x") and p.has("z"):
		p.x+=sign_x*origin.x
		p.z+=sign_x*origin.y

func project(reply:Dictionary):
	# The camera returns a list of portrait poses. Only play snapshots
	# carry a single pose measured in the active layer.
	if on_roof and reply.get("preview") is Dictionary:
		for plan in reply.preview.points:move(plan)
	if not reply.get("pose") is Dictionary: return
	if reply.has("island") and reply.island.has("tower"):
		var t:Dictionary=reply.island.tower
		origin=Vector2(t.x,t.z)
	on_roof=reply.pose.roofId==ID
	if on_roof: move(reply.pose)
	for tile in reply.get("tiles",[]):
		if tile.layer==ID: move(tile)
	for source in ["island","networks"]:
		if not reply.has(source): continue
		var data:Dictionary=reply[source]
		for group in ["machines","rooms","power","lamps"]:
			for item in data.get(group,[]):
				if item.get("roofId","")==ID: move(item)
		if on_roof and data.has("farm"):
			for group in ["beds","habitats"]:
				for plant in data.farm[group]: move(plant)
	if not on_roof: return
	if reply.has("focus"):
		move(reply.focus)
		for q in reply.focus.get("targets",[]):
			q[0]+=origin.x
			q[1]+=origin.y
	if reply.get("action") is Dictionary: move(reply.action)
	if reply.has("air"):
		for ship in reply.air.ships:
			move(ship)
			if ship.has("tx"):
				ship.tx+=origin.x
				ship.tz+=origin.y
	if reply.has("info"):
		var data:Dictionary=reply.info
		if data.has("pin") and data.pin.get("roofId","")==ID: move(data.pin)
		for p in data.get("trail",[]): move(p)
	for e in reply.get("events",[]):
		if e.get("body") is Dictionary and (e.kind in ["bot.act","bot.pulse"] or e.body.get("roofId","")==ID):
			move(e.body)
