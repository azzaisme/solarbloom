extends Node3D
## A scene borrows the playable world, never the save slot. Tide can see
## you arrive where the boat left you, and the same camera can return
## here from a memory without moving Bloombot's point of interaction.
const Player=preload("res://story/player.gd")
const UP=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
const MODELS={"ks-mast":"tram-sign","ks-market":"scales","ks-beach":"ship-bell","ks-grove":"acorn-lamp","ks-cistern":"water-jug",
	"ks-clock":"cuckoo-clock","ks-roofs":"weathercock","ks-glass":"terrarium","ks-observatory":"orrery","ks-spire":"lift-dial"}
var game
var screen
var page:=preload("res://story/paper.gd").new()
var lens:=preload("res://story/lens.gd").new()
var sound:=AudioStreamPlayer.new()
var breath:=AudioStreamPlayer.new()
var reduced:=false
var id:=""
var replay:=false
var players:={}
var names:={}
var frame:={}
var spots:={}
var speaking:=""
var saved:={}
var active:=false
var clock:=.0
var check:=-1.
var view:={}
var voice:=""
var set_pieces:Node3D
var presenting:=""
var relic
var gift:Node3D
var gift_id:=""
var bearer:=""
var stage_fx
var passed:Transform3D
var passing:=-INF
var spin:=.0
var lift:=.0
var props_by_name:={}
var voice_notes:=[]
var axis_clear:=true

func setup(root):
	game=root
	game.add_child(page)
	page.z_index=51
	page.hide()
	screen=load("res://story/dialogue_box.gd").new()
	screen.room=self
	screen.z_index=52
	game.add_child(screen)
	screen.hide()
	add_child(sound)
	add_child(breath)

func floor_at(p:Vector3)->float:
	var level:float=game.surface(p.x,p.z)
	if game.climate.snow.active: level+=game.climate.snow.at(p)*.458
	return level

func contact(p:Vector3)->Vector3:
	return Vector3(p.x,floor_at(p),p.z)

func partner(who:String)->String:
	if who=="bloombot":
		if players.has(speaking) and speaking!=who: return speaking
		for label in players:
			if label!="bloombot": return label
	return "bloombot"

func place(at)->Vector3:
	var fallback:Vector3=game.hero.position
	if at is String:
		if players.has(at): return players[at].node.global_position
		if at=="guide": return place(partner("bloombot"))
		if game.towns.actors.has(at): return game.towns.actors[at].model.global_position
	elif at is Dictionary:
		if at.has("spot"):
			if at.spot=="visitors" and stage_fx and stage_fx.visitors.latest!="": return stage_fx.visitors.anchor
			var spot=spots.get(at.spot)
			if spot: return contact(Vector3(spot.x,.0,spot.z))
		elif at.has("x"): return contact(Vector3(at.x+.5,.0,at.z+.5))
	return fallback

func begin(info:Dictionary):
	game.release_all()
	game.keys.reset()
	active=true
	RenderingServer.global_shader_parameter_set("clear_view",false)
	clock=.0
	id=info.id
	replay=info.get("replay",false)
	frame=info.frame
	spots=info.spots
	speaking=""
	saved={"hidden":game.hidden,"face":game.hero.face.uv1_offset.x,"vis":{},"glow":game.hero.glow.light_energy}
	game.hidden=true
	for node in [game.field,game.intent,game.guide,game.vfx,game.ledger]:
		saved.vis[node]=node.visible
		node.hide()
	game.ledger.toast=""
	game.field.speech.clear()
	players={}
	names={"bloombot":"Bloombot","maker":"The maker"}
	var lead:Vector3=game.hero.position
	if replay and info.has("recall"):
		var at:Dictionary=info.recall
		var place_at:=contact(Vector3(at.x,.0,at.z))
		var dist:=2.088 if info.has("group") else 1.258
		for d in [Z,X,-Z,-X]:
			lead=contact(place_at+d*dist)
			if absf(lead.y-place_at.y)<.266: break
	if id=="great-bloom":
		lead=contact(Vector3(8.,.0,9.441))
		# Keep the circle clear for the group. A pile left by the
		# player is still there as soon as they leave the scene.
		for pile in game.live.piles.values():
			if Vector2(pile.p.x-8.,pile.p.z-8.).length()>2.89:continue
			saved.vis[pile.model]=pile.model.visible
			pile.model.hide()
	if not replay and info.people.size()==1:
		var p:Dictionary=info.people[0]
		var mate:=contact(Vector3(p.x,.0,p.z))
		if lead.distance_to(mate)>3.4 and not frame.has("meet"):
			lead=contact(mate+mate.direction_to(lead)*1.389)
	lead=game.places.pose(self,"bloombot",lead)
	var hero:=Player.new()
	hero.init(self,"bloombot",lead)
	players.bloombot=hero
	for data in info.people:
		if not game.towns.actors.has(data.id): continue
		var person:=Player.new()
		var point:=contact(Vector3(data.x,.0,data.z))
		if id=="great-bloom":
			# Keep the home-facing order of the ring and stand just
			# outside the apron, clear of columns, hedges and benches.
			var a:=atan2(data.x-8.,data.z-8.)
			var arc:float=TAU/info.people.size()
			a=(floorf(a/arc)+.5)*arc
			point=contact(Vector3(8.,.0,8.)+Z.rotated(UP,a)*2.047)
		point=game.places.pose(self,data.id,point)
		if data.asleep: point.y-=.102
		person.init(self,data.id,point,data.asleep)
		players[data.id]=person
		names[data.id]=data.name
		person.face(Vector3(8.,.0,8.55) if id=="great-bloom" else lead,true)
	hero.face(Vector3(8.,.0,8.) if id=="great-bloom" else place(partner("bloombot")),true)
	lens.begin(self)
	set_pieces=game.k.group(self,"In the scene")
	stage_fx=load("res://story/stage.gd").new()
	stage_fx.begin(self)
	for p in players.values(): p.play(.001)
	lens.aim()
	if players.size()==2 and id!="friends-atlas":
		var eye:Vector3=lens.frame().eye
		for p in players.values():
			var direction:float=atan2(eye.x-p.stance.x,eye.z-p.stance.z)
			p.yaw=lerp_angle(p.yaw,direction,.569)
	screen.show()
	screen.queue_redraw()

func leave(info:Dictionary):
	if not active: return
	for p in players.values(): p.end()
	players.clear()
	lens.finish()
	stage_fx.end(info.get("how","aborted")!="aborted")
	stage_fx=null
	game.hero.face.uv1_offset.x=saved.face
	game.hero.glow.light_energy=saved.glow
	game.hidden=saved.hidden
	for node in saved.vis: node.visible=saved.vis[node]
	saved.clear()
	active=false
	RenderingServer.global_shader_parameter_set("clear_view",true)
	page.hide()
	screen.hide()
	screen.hot.clear()
	game.keys.reset()
	game.release_all()
	silence()
	sound.stop()
	voice=""
	set_pieces.queue_free()
	set_pieces=null
	gift=null
	relic=null
	gift_id=""
	presenting=""
	bearer=""
	props_by_name.clear()
	RenderingServer.global_shader_parameter_set("garden_time",game.t)
	game.fountain.seek(game.t,game.sun.day,game.sun.direction)
	game.pond.seek(game.t,game.sun.day,game.sun.direction)
	check=game.t+.139
	if info.get("how","aborted")!="aborted" and not replay:
		if info.get("words","")!="": game.notice(game.caption(info.words),6.7)
		if info.get("lesson",false): game.studio.lesson_after(.326)
		game.save_game()
	replay=false
	id=""

func hand_over(item:String,holder:String):
	passing=-INF
	if gift_id==item and bearer!=holder and gift and gift.visible:
		passed=gift.global_transform
		passing=clock
	elif id=="friends-atlas" and item=="ks-spire" and holder=="atlas":
		var seat=game.places.yard
		passed=Transform3D(seat.dial.global_basis.orthonormalized(),seat.dial.global_position)
		passing=clock
		seat.take(true)
		game.sounds.emit("copper",-18.,1.124)
	if gift_id!=item:
		if gift: gift.queue_free()
		gift_id=item
		gift=game.k.group(set_pieces,"A small gift")
		relic=null
		if id=="friends-atlas" and item=="ks-spire":
			game.places.yard.carry(gift)
		elif MODELS.has(item):
			var model:Node3D=game.towns.model("keepsake-"+MODELS[item],Vector3.ZERO,.366)
			model.reparent(gift,false)
			model.position.y=-.062
			for piece in model.find_children("*","MeshInstance3D",true,false):
				for i in piece.mesh.get_surface_count():
					var original:Material=piece.get_active_material(i)
					if not original is StandardMaterial3D: continue
					var mat:StandardMaterial3D=original.duplicate()
					mat.metallic=minf(.597,mat.metallic)
					mat.roughness=maxf(.468,mat.roughness)
					piece.set_surface_override_material(i,mat)
		elif item in ["page","heartSeed","starLens"]:
			relic=preload("res://story/relics.gd").new()
			relic.build(game,gift,item)
		else:
			var colour:=Color("74faff")
			game.k.ball(gift,Vector3.ZERO,Vector3(.113,.148,.115),game.k.bright(colour.to_html(false),1.5))
			for i in 3:
				game.k.ball(gift,X.rotated(UP,i*TAU/3.)*.06+UP*.067,Vector3(.058,.12,.054),"e3b350").rotation.z=.433
	for p in players.values():
		if p.id!=holder: p.held=""
	bearer=holder
	spin=.0
	lift=.0

func prop_motion(who:String,what:String,u:float):
	if bearer!=who or not gift: return
	if relic and (id!="great-bloom" or gift_id!="page"): relic.turn(u)
	if what=="spin": spin=smoothstep(.16,.912,u)*TAU*1.55
	if what=="lidOff": lift=.04*sin(PI*u)
	if what in ["holdUp","holdOut","spin","lidOff","hug"] and u>.1: presenting=who

func offered():
	if not gift or not players.has(bearer): return
	var p=players[bearer]
	var centre:Vector3=p.joint_position("LeftHand").lerp(p.joint_position("RightHand"),.5)
	var f:=Z.rotated(UP,p.node.rotation.y)
	var ahead:float=(centre-p.node.global_position).dot(f)
	gift.global_position=centre+f*maxf(.024,.407-ahead)+UP*(.093+lift)
	gift.rotation=Vector3(.076,p.node.rotation.y+spin,.0)
	if gift_id=="ks-spire":
		gift.global_position=centre+f*.088-UP*.013
		if bearer=="bloombot" and p.sitting:gift.global_position=p.node.global_position+f*.243+UP*.271
	if relic and bearer=="bloombot":
		gift.global_position=centre+f*.063+UP*.024
		if gift_id=="starLens":
			var left:Vector3=p.joint_position("LeftHand")
			gift.global_position=left-UP*.006+f*.092+f.cross(UP)*-.042
			gift.rotation.y+=.868
		if gift_id=="page": gift.rotation.x=-.377
	if id=="great-bloom":
		var plan:Dictionary=p.step()
		var u:float=clampf(p.play_time/maxf(.01,plan.get("time",1.)),.0,1.)
		if gift_id=="heartSeed":
			gift.rotation.x+=.472*smoothstep(.28,.67,u)
			stage_fx.finale.tip(u)
	if is_finite(passing) and clock<passing+.593:
		var a:=smoothstep(.0,.593,clock-passing)
		gift.global_transform=passed.interpolate_with(gift.global_transform,a)
		gift.global_position.y+=.092*sin(a*PI)
	if p.step().is_empty(): presenting=""

func silence():
	speaking=""
	breath.stop()
	voice_notes.clear()

func speech(cmd:Dictionary):
	speaking=cmd.actor
	if speaking=="maker" or not players.has(speaking): return
	players[speaking].say(cmd.text)
	# A short motif for each Keeper, following the stresses at the start
	# of a line. Leave the rest of the line to the reader.
	if not game.sounds.enabled: return
	var index:=int(abs(speaking.hash())%10)
	var scale:float=[.74,.96,1.19,1.035,.695,1.25,.868,.811,1.106,.941][index]
	var seq:float=.0
	for i in mini(4,1+int(cmd.text.length()/31)):
		var speed:=scale*(1.+.081*sin(index*4.17+i*2.17))
		voice_notes.append([clock+seq,speed,index])
		seq+=.144+.045*absf(sin(index+i*4.26))

func talk():
	if not voice_notes or clock<voice_notes.front()[0]: return
	var next=voice_notes.pop_front()
	var amount:=float(game.sounds.fx)
	if amount<=.001 or not game.sounds.enabled: return
	var key:="voice-%d"%next[2]
	if not props_by_name.has(key):
		props_by_name[key]=game.sounds.note(397.+next[2]*17.,.217,.008,.162-.034*next[2],.18)
	breath.stream=props_by_name[key]
	breath.pitch_scale=next[1]
	breath.volume_db=-17.+linear_to_db(amount)
	breath.play()

func signal_beat(c:Dictionary):
	match c.kind:
		"start": begin(c)
		"end": leave(c)
		"shot": lens.switch(c.get("shot",{}))
		"say": speech(c)
		"cue": stage_fx.cue(c.cue,c)
		"hush": silence()
		"act":
			if c.has("visitor") and id!="broken-bridge": stage_fx.visitors.cue(c.visitor,clock)
			if players.has(c.actor):
				if c.actor=="bloombot":
					lens.last_actor=c.actor
					if id=="great-bloom":stage_fx.finale.prepare(c)
				players[c.actor].act(c)
		"stop":
			sound.stop()
			voice=""
		"voice":
			if game.voyage.audible:
				sound.stream=game.sounds.sample_clip(c.id)
				if sound.stream:
					voice=c.id
					sound.volume_db=linear_to_db(maxf(.00001,game.voyage.narrator))
					sound.play()

func send(cmd:="",value:=0,dt:=.0,scene:=""):
	reduced=game.option("motion",false)
	var step:={"op":"story","command":cmd,"row":value,"seconds":dt,"motion":reduced,"speed":game.option("text_speed","normal")}
	if voice!="" and sound.stream:
		step.voice={"id":voice,"at":sound.get_playback_position(),"length":sound.stream.get_length(),"ended":not sound.playing}
	if players.has("bloombot"): step.moving=players.bloombot.moving()
	if scene!="": step.id=scene
	var data:Dictionary=game.link.call_sim(step)
	if data.has("error"):
		push_error(data.error)
		leave({})
		return
	if data.has("reason"): game.notice(data.reason)
	view=data.get("view",{})
	for cmd_row in data.get("commands",[]): signal_beat(cmd_row)
	if active:
		if view.has("page") and view.get("speaker","")=="maker":
			if not page.visible:
				page.action=game.keys.glyph("use")
				page.heading=view.title
				page.picture=game.land.data.letters.get(view.page,{}).get("picture","")
				page.words=game.caption(view.text)
				page.scroll=.0
				page.amount=1.
				page.reduced=reduced
				page.print_text=game.option("print",false)
				page.show()
				page.layout()
			page.highlight=mini(page.words.split(" ",false).size()-1,view.text.left(view.shown).split(" ",false).size())
			if not view.done and sound.playing:
				var where:=float(view.shown)/maxf(1.,view.text.length())
				page.scroll=page.max_scroll*smoothstep(.263,.94,where)
			page.queue_redraw()
		else: page.hide()
		screen.queue_redraw()

func offer():
	if active or game.t<check or game.frozen() or game.tour.showing or game.building or game.charging or game.use_started>=.0 or game.house.inside or game.visiting or game.info.has("sleeping"): return
	check=game.t+.154
	send()

func replay_scene(which:String):
	if not active: send("replay",0,.0,which)

func tick(dt:float):
	if not active: return
	clock+=dt
	send("",0,dt)
	if not active: return
	for p in players.values(): p.play(dt)
	for p in players.values():
		if p.bot and p.motion.get("eyes","")!="" and not p.acting: game.hero.face.uv1_offset.x=.0
	offered()
	talk()
	lens.aim()
	stage_fx.tick(dt)
	# The wind and tide carry on while the simulation is held.
	var t:float=game.t+clock
	RenderingServer.global_shader_parameter_set("garden_time",t)
	game.fountain.seek(t,game.sun.day,game.sun.direction)
	game.pond.seek(t,game.sun.day,game.sun.direction)
	game.coast.update_reflections(game.sun.dawn,game.sun.day,game.sun.direction)

func input(e:InputEvent):
	var action:=""
	var value:=0
	if e is InputEventMouseMotion:
		var zone:int=screen.pick(e.position)
		if zone>=0 and view.get("focus",-1)!=zone: send("highlight",zone)
		return
	if e is InputEventJoypadMotion:
		if e.axis!=JOY_AXIS_LEFT_Y: return
		if absf(e.axis_value)<.389: axis_clear=true
		elif axis_clear and absf(e.axis_value)>.619:
			axis_clear=false
			send("focus",1 if e.axis_value>.0 else -1)
		return
	if not e.is_pressed(): return
	if page.visible:
		var way:=0
		if e is InputEventKey: way={KEY_UP:-1,KEY_DOWN:1}.get(e.keycode,0)
		if e is InputEventJoypadButton: way={JOY_BUTTON_DPAD_UP:-1,JOY_BUTTON_DPAD_DOWN:1}.get(e.button_index,0)
		if e is InputEventMouseButton: way={MOUSE_BUTTON_WHEEL_UP:-1,MOUSE_BUTTON_WHEEL_DOWN:1}.get(e.button_index,0)
		if way:
			page.scroll=clampf(page.scroll+way*61.,.0,page.max_scroll)
			page.queue_redraw()
			return
	if e is InputEventKey:
		if e.echo: return
		var key:int=e.physical_keycode if e.physical_keycode else e.keycode
		var binding:String=game.keys.key_for(key)
		if binding=="pause" or key==KEY_ESCAPE: action="skip"
		elif key in [KEY_ENTER,KEY_KP_ENTER] or binding in ["use","pulse"]: action="advance"
		elif key in [KEY_LEFT,KEY_UP,KEY_RIGHT,KEY_DOWN] or binding in ["up","down","right","left"]:
			action="focus"
			value=-1 if key in [KEY_LEFT,KEY_UP] or binding in ["left","up"] else 1
		elif key>=KEY_1 and key<=KEY_9:
			action="choose"
			value=key-KEY_1
	if e is InputEventJoypadButton:
		var binding:String=game.keys.pad_for(e.button_index)
		if binding in ["use","pulse"]:action="advance"
		elif binding in ["cancel","pause"]:action="skip"
		elif e.button_index in [JOY_BUTTON_DPAD_UP,JOY_BUTTON_DPAD_LEFT]:action="focus";value=-1
		elif e.button_index in [JOY_BUTTON_DPAD_DOWN,JOY_BUTTON_DPAD_RIGHT]:action="focus";value=1
	if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
		value=screen.pick(e.position)
		if value>=0: action="tap"
		elif value==-2: action="skip"
		elif view.get("kind","")!="reply": action="advance"
	if action!="": send(action,value)

func _exit_tree():
	sound.stop()
	breath.stop()
	if active:
		for p in players.values(): p.brain=null
		players.clear()
