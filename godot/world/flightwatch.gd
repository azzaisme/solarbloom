extends Node3D
## Read the job that is in flight. Changing a hub's role only changes its
## next departure. The elbow of each route stays above the actual rooftops.
const UP:=Vector3.UP
var game
var hub:=""
var layer:=""
var pins:={}
var details:PackedStringArray=[]
var path:ArrayMesh
var footprint:=PlaneMesh.new()

func setup(g):
	game=g
	var mesh:=SurfaceTool.new()
	mesh.begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for i in 35:
		for side in 2:
			var q:=Vector2(i/34.,side)
			mesh.set_uv(q)
			mesh.add_vertex(Vector3(q.x,q.y,0.))
	path=mesh.commit()
	hide()

func select(id:String):
	if id==hub and layer==game.layer:return
	for pin in pins.values(): pin.root.queue_free()
	pins.clear()
	details.clear()
	layer=game.layer
	hub=id
	visible=hub!=""

func pin_for(id:String)->Dictionary:
	if pins.has(id):return pins[id]
	var k=game.k
	var root:Node3D=k.group(self,"Landing "+id)
	var ink:ShaderMaterial=k.shader("world/flightline",{"ground":true})
	var stamp:MeshInstance3D=k.mesh(root,footprint,Vector3.ZERO,ink,false)
	var mat:ShaderMaterial=k.shader("world/flightline",{"ground":false})
	var ribbon:MeshInstance3D=k.mesh(root,path,Vector3.ZERO,mat,false)
	var pin:={"root":root,"landing":stamp,"ink":ink,"thread":ribbon,"mat":mat,"tone":"","place":Vector3.INF}
	pins[id]=pin
	return pin

func mark(unit:Dictionary,t:float):
	var data:Dictionary=unit.state
	var pin:=pin_for(data.id)
	var tone:String="a5edff" if data.mode=="returning" else "ffd05f" if data.get("cargo",[]) else game.fleet.GLOW[unit.role]
	if pin.tone!=tone:
		pin.tone=tone
		pin.mat.set_shader_parameter("thread",Color(tone))
		pin.ink.set_shader_parameter("thread",Color(tone))
	pin.root.show()
	var width:float=data.get("span",1.)
	var pos:=Vector3(data.tx,0,data.tz)
	var lift:float=game.indicator_lift(floori(data.tx),floori(data.tz))
	game.intent.align_mark(pin.landing,pos.x,pos.z,lift,width)
	pos.y=maxf(pin.landing.position.y,game.gridview.clearance(pos))+.157
	pin.place=pos
	var start:Vector3=unit.root.position-UP*.057
	var chord:=pos-start
	var length:=chord.length()
	pin.thread.visible=length>.312
	if not pin.thread.visible:return
	var high:=clampf(.117*length,.09,1.219)
	for step in [0.18,0.36,0.5,0.64,0.82]:
		var p:=start.lerp(pos,step)
		var top:=maxf(game.surface(p.x,p.z),game.gridview.clearance(p))
		high=maxf(high,(top+.135-p.y)/(4.*step*(1.-step)))
	pin.thread.custom_aabb=AABB(start,Vector3.ZERO).expand(pos).expand((start+pos)*.5+UP*high).grow(.237)
	pin.mat.set_shader_parameter("turns",maxf(1.,length/.469))
	pin.mat.set_shader_parameter("seconds",.0 if game.voyage.reduced or game.option("still",false) else t)
	pin.mat.set_shader_parameter("start",start)
	pin.mat.set_shader_parameter("end",pos)
	pin.mat.set_shader_parameter("rise",high)

func caption(data:Dictionary)->String:
	if data.mode=="returning":return "Flying home"
	if data.get("state")=="waitingEnergy":return "Waiting for power"
	if data.get("leg")=="pickup":return "Fetching a basket"
	if data.get("leg")=="delivery":
		var basket:Array=data.get("cargo",[])
		var count:=0
		for item in basket: count+=int(item.n)
		if basket.size()==1:
			var label:="%d %s aboard"%[count,str(basket[0].item).capitalize()]
			if label.length()<20:return label
		return "%d items aboard"%count
	if data.mode=="working":return data.role.capitalize()+" at work"
	if data.mode=="flying":return data.role.capitalize()+" on the way"
	return "Home at the hub" if data.state=="docked" else "Between jobs"

func tick(t:float):
	if hub=="":return
	if layer!=game.layer or not game.gridview.constructed.has(hub):
		game.gridview.view("")
		return
	visible=not (game.hidden or game.tour.showing or game.studio.active or game.dialogue.active or game.voyage.active)
	if not visible:return
	var count:=0
	var away:=0
	var seen:={}
	var labels:PackedStringArray=[]
	for unit in game.fleet.ships.values():
		var data:Dictionary=unit.state
		if data.home!=hub:continue
		count+=1
		if data.mode in ["returning","working","flying"]:
			away+=1
			if data.has("tx") and data.get("destination")==game.layer and unit.root.visible:
				seen[data.id]=true
				mark(unit,t)
			if labels.size()<2: labels.append(caption(data))
	for id in pins.keys():
		if not game.fleet.ships.has(id):
			pins[id].root.queue_free()
			pins.erase(id)
		elif not seen.has(id):pins[id].root.hide()
	details=["Flights   ·   %d of %d"%[away,count]]
	if labels.is_empty():
		for unit in game.fleet.ships.values():
			if unit.state.home==hub:
				labels.append(caption(unit.state))
				break
	details.append_array(labels)
