extends Node3D
## One transaction at a time. Green marks are computed from the same command
## that commits the build. Dragging changes only the proposed footprint.
const UP=Vector3.UP
const HERE=Vector2(-999.,-999.)
var game
var forms
var tool:={}
var sheet:={}
var default_arm:=.0
var default_pitch:=.0
var cursor:=HERE
var origin:=HERE
var last:={}
var ghost:Node3D
var marks:=[]
var cable:Node3D
var when:=-1.
var revision:=-1
var mode:=""
var fill:=false
var running:=false
var last_input:=HERE
var delay:=.0
var last_check:=.0
var is_pad:=false
var last_place:={}
var axis:=Vector2.ZERO
var focus:={}
var prices:=""
var fact:=""
var success:=false
var sky:=false
var soft:StandardMaterial3D
var wrong:StandardMaterial3D
var last_ink:=0

func tint(ink:Color)->StandardMaterial3D:
	var s:=StandardMaterial3D.new()
	s.albedo_color=ink
	s.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	s.emission_enabled=true
	s.emission=Color(ink,1.)
	s.emission_energy_multiplier=.16
	s.roughness=.43
	s.cull_mode=BaseMaterial3D.CULL_DISABLED
	return s

func setup(g):
	game=g
	forms=g.factory
	soft=tint(Color("64ffe393"))
	wrong=tint(Color("fb825c82"))
	cable=game.k.group(self,"Proposed wire")
	hide()

func equip(data:Dictionary):
	if not game.building:
		default_arm=game.cam.arm
		default_pitch=game.cam.pitch
		game.cam.arm=maxf(5.52,game.cam.arm)
		game.cam.pitch=maxf(.589,game.cam.pitch)
	game.building=true
	game.release_all()
	game.keys.pointer=false
	game.keys.pending=""
	game.tool_label=data.name
	origin=HERE
	cursor=HERE
	tool=data
	mode=""
	fill=false
	show()
	last={}
	sheet={}
	if ghost: ghost.queue_free()
	ghost=null
	var id:String=data.id
	if id not in ["wire","pipe","road","remove"] and not id.begins_with("ground:") and not id.begins_with("edging:"):
		if id.begins_with("furniture:"): ghost=game.house.craft.furniture(self,id.get_slice(":",1),Vector3.ZERO)
		else: ghost=forms.build(self,id.get_slice(":",1) if id.contains(":") else id)
		ghost.hide()
		for n in ghost.find_children("*","GeometryInstance3D",true,false):
			n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			n.set_layer_mask_value(4,false)
	last_ink=0
	check(true)

func end(send:=true):
	if not game.building: return
	if send: game.link.call_sim({"op":"putAway"})
	game.building=false
	game.cam.arm=default_arm
	game.cam.pitch=default_pitch
	game.release_all()
	tool={}
	sheet={}
	mode=""
	if ghost: ghost.queue_free()
	ghost=null
	hide()
	game.intent.show()
	game.gridview.view("")

func point()->Vector2:
	if cursor!=HERE: return cursor
	var target:Dictionary=game.focus_cell
	if target.is_empty(): return Vector2(game.pose.x,game.pose.z)
	var offset:=Vector2.ZERO
	if tool.get("edge",false): offset=Vector2.from_angle(-PI*.5+float(tool.rot)*PI*.5)*.467
	return Vector2(target.x+.5,target.z+.5)+offset

func plan(op:String)->Dictionary:
	var target:=point()
	var cmd:={"op":op,"x":snappedf(target.x,.005),"z":snappedf(target.y,.005),"turn":tool.rot,"on":fill}
	if origin!=HERE and origin.distance_squared_to(target)>.035 and tool.drag:
		cmd.extent={"x":origin.x,"z":origin.y}
	return cmd

func check(force:=false):
	if not game.building: return
	var cmd:=plan("preview")
	if not force and last==cmd and game.t-when<.56: return
	last=cmd
	when=game.t
	var data:Dictionary=game.link.call_sim(cmd)
	if not data.has("preview"):
		if data.has("error"): game.notice(data.error)
		return
	sheet=data.preview
	success=sheet.done>0
	var bits:=[]
	for chip in sheet.price:
		bits.append(chip.name+"  "+str(int(chip.have))+" / "+str(int(chip.total)))
	prices="   ·   ".join(bits)
	fact=game.caption(sheet.get("summary",""))
	draw_preview()

func aim(pos:Vector2):
	var key:Vector2i=game.intent.intersect(pos,42.)
	if key.x<-990: return
	cursor=game.intent.fine if tool.edge or tool.id=="remove" else Vector2(key)+Vector2(.5,.5)
	game.keys.pointer=true

func about_to_place(down:bool):
	if down:
		origin=point()
		if tool.drag: return
	elif not tool.drag or origin==HERE: return
	var cmd:=plan("place")
	origin=HERE
	game.request(cmd)
	if game.building: check(true)

func control(id:String,down:bool):
	if id in ["use","pulse"]:
		about_to_place(down)
		return
	if not down: return
	match id:
		"pause","cancel":
			if origin!=HERE: origin=HERE;check(true)
			else: end()
		"build": game.request({"op":"build"})
		"remove": game.request({"op":"remove"})
		"rotate","rotateBack":
			tool.rot=posmod(int(tool.rot)+(1 if id=="rotate" else -1),4)
			check(true)
		"slotPrev","slotNext": game.request({"op":"cycle","on":id=="slotNext"})
		"fill": fill=not fill;check(true)
		"view","water","power":
			var key:="power" if id=="view" and mode=="" else "water" if id=="view" and mode=="power" else "" if id=="view" else id
			mode=key if mode!=key else ""
			game.gridview.view(mode)
		"field","help","map":
			end()
			game.control(id,true)
		"zoom": game.orbit(Vector2.ZERO,.49 if game.cam.arm<6.88 else -5.)

func tick(dt:float):
	if not game.building: return
	if game.keys.move().length_squared()>.0:
		cursor=HERE
	if game.keys.use_pad and game.keys.controller>=0:
		var joy:Vector2=game.keys.stick(Vector2(game.keys.axis(JOY_AXIS_RIGHT_X),game.keys.axis(JOY_AXIS_RIGHT_Y)))
		if joy.length()>.32:
			delay-=dt
			if delay<=0.:
				var rel:=joy.rotated(-game.cam.yaw).normalized()
				cursor=point()+Vector2(roundf(rel.x),roundf(rel.y))
				delay=.153
		else: delay=.0
	check()
	if ghost and ghost.visible: ghost.position.y=game.surface(focus.x,focus.z)+.063+.021*sin(game.t*3.)

func draw_preview():
	var n:=0
	var single:bool=sheet.points.size()==1
	for obj in cable.get_children(): obj.queue_free()
	if ghost: ghost.hide()
	for p in sheet.points:
		var ok:bool=p.get("reason","")==""
		var middle:=Vector2(p.x+p.w*.5,p.z+p.d*.5)
		if p.has("edge"):
			var edge=p.edge
			var horizontal:bool=edge.dir=="h"
			var a:=Vector3(edge.x,game.surface(edge.x,edge.z)+.143,edge.z)
			game.k.rod(cable,a,a+(Vector3.RIGHT if horizontal else Vector3.BACK),.047,soft if ok else wrong,false)
			continue
		for x in range(p.x,p.x+p.w):
			for z in range(p.z,p.z+p.d):
				if n>=marks.size():
					var mat:ShaderMaterial=game.k.shader("play/focus",{"secondary":1.})
					mat.render_priority=5
					marks.append(game.k.mesh(self,PlaneMesh.new(),Vector3.ZERO,mat,false))
				var tile:MeshInstance3D=marks[n]
				game.intent.align_mark(tile,x+.5,z+.5,game.indicator_lift(x,z)+.044,.973)
				tile.material_override.set_shader_parameter("ready",1. if ok else .0)
				tile.show()
				n+=1
		if p.has("end"):
			var a:=Vector3(middle.x,game.surface(middle.x,middle.y)+.598,middle.y)
			var b:=Vector3(p.end.x,game.surface(p.end.x,p.end.z)+.598,p.end.z)
			if a.distance_to(b)>.01: game.k.rod(cable,a,b,.016,soft if ok else wrong,false)
		if single and ghost:
			focus={"x":middle.x,"z":middle.y}
			ghost.show()
			ghost.position=Vector3(middle.x,game.surface(middle.x,middle.y)+.063,middle.y)
			ghost.rotation.y=tool.rot*-PI*.5
			if last_ink!=(1 if ok else 2):
				last_ink=1 if ok else 2
				for piece in ghost.find_children("*","GeometryInstance3D",true,false):
					piece.material_override=soft if ok else wrong
	for i in range(n,marks.size()): marks[i].hide()
