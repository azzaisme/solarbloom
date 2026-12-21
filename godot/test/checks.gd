extends RefCounted
## End-to-end checks against the playable scene. No asset substitutes.
var failed:=PackedStringArray()
var passed:=0
var game
const UP=Vector3.UP

func expect(condition:bool,label:String):
	if condition:
		passed+=1
	else:
		failed.append(label)
		printerr("FAIL ",label)

func tick(span:float):
	var remaining:=span
	while remaining>.00001:
		var dt:=minf(.087,remaining)
		game.advance(dt)
		remaining-=dt

func key(code:Key,state:bool=true):
	var e:=InputEventKey.new()
	e.keycode=code
	e.pressed=state
	game._input(e)

func button(id:JoyButton,state:=true):
	var e:=InputEventJoypadButton.new()
	e.button_index=id
	e.pressed=state
	game._input(e)

func pressed(code:Key):
	key(code)
	key(code,false)

func click(at:Vector2):
	var event:=InputEventMouseButton.new()
	event.button_index=MOUSE_BUTTON_LEFT
	event.position=at
	for held in [true,false]:
		event.pressed=held
		game._input(event)

func check_opening():
	var mode:bool=game.compact
	button(JOY_BUTTON_DPAD_RIGHT)
	expect(mode!=game.compact and game.pond.surface.get_shader_parameter("reflect_bank")==mode,"Water and shadows change together")
	pressed(KEY_F2)
	expect(game.compact==mode,"Can return to the original profile")
	var height:float=game.hud.size.y
	click(Vector2(98,height-47))
	tick(.25)
	expect(game.tour.showing and game.cam.shot==0,"Follow the vine by clicking the prompt")
	pressed(KEY_ESCAPE)
	tick(.115)
	expect(not game.tour.showing and game.cam.shot==-1,"Escape returns control during a tour")
	expect(not game.demo and not game.awake and game.terrain.seen==0,"Stop before the tour fires without spreading a wave")
	expect(game.props.panel.basis.y.dot(game.sun.direction)>.999,"Cells face the incident sun")
	# Compare both edges of the selector to the actual ramp, including the steep middle section.
	for i in [216,232,248]:
		game.vfx.indicate(i,.0,game.t,false)
		var q:MeshInstance3D=game.vfx.focus[0]
		for side in [-1.,1.]:
			var edge:=q.to_global(Vector3(0.,0.,side*.499*q.mesh.size.y))
			expect(absf(edge.y-game.terrain.level(edge.x,edge.z)-.027)<.001,"Selector contacts ramp "+str(i))
	game.sync(.0)

func pond_checks():
	tick(2.86)
	var water=game.pond
	expect(water.frog.visible and water.landed and water.on_pad,"Frog reaches an open lily pad")
	var seat:int=water.seat
	water.splash(water.frog.position,game.t,true)
	tick(.48)
	expect(water.croak.current_animation=="follow","Stirring the pond starts the frog's jump")
	tick(.62)
	expect(water.seat!=seat and water.landed,"Frog makes a second landing")
	expect(water.frog.position.distance_to(water.frog_pads[water.seat])<.006,"Feet rest on the second pad")
	var before:float=game.t
	for i in 4:
		var inside:=true
		for j in 191:
			var sample:=float(j)*.113
			var p:Vector3=water.swim(i,sample+4.,before+sample)
			if p.y+.091*(1.37-.119*i)>water.SURFACE or p.y<game.terrain.level(p.x,p.z)+.044: inside=false
		expect(inside,"Fish swim below the surface and above the floor "+str(i))

func walk(p:Vector3)->bool:
	for counter in 166:
		var pos:Vector3=game.hero.position
		var d:Vector3=(p-pos)*Vector3(1,0,1)
		if d.length()<.084: return true
		var local:Vector3=d.normalized().rotated(UP,-game.cam.yaw)
		game.advance(minf(.087,d.length()/1.53),Vector2(local.x,local.z))
	return false

func go(x:float,z:float):
	var dest:=Vector3(x,0,z)
	var arrived:=walk(dest)
	if not arrived: printerr("At ",game.hero.position," wanted ",dest)
	expect(arrived,"Walk to "+str(dest))

func hold():
	key(KEY_SPACE)
	tick(1.66)
	key(KEY_SPACE,false)
	tick(1.26)

func gather(kind:String,blocks:int):
	var obj:Dictionary=game.nearby()
	expect(obj.get("id")=="gather" and obj.pile.kind==kind,"Near a "+kind+" pile")
	if obj.get("id")!="gather": return
	var before:int=game.harvest.bin[kind]
	var center:Vector3=obj.pile.p
	key(KEY_E)
	tick(.197)
	expect(game.harvest.pieces.size()==3,"Three separate pickups in the air")
	if game.harvest.pieces.size():
		var part=game.harvest.pieces[0]
		expect(part[0].position.y>.217,"Item arcs into the air")
		tick(.47)
		expect(part[0].position.y<.12,"Item touches the ground")
		expect(game.harvest.bin[kind]==before,"No credit until it reaches Bloombot")
		tick(.60*(blocks-1)-.31)
	key(KEY_E,false)
	tick(1.54)
	expect(game.harvest.bin[kind]==before+blocks*3,"Inventory matches landed pickups")
	expect(obj.pile.remaining==0,"Pile used up")
	expect(not obj.pile.model.visible,"Empty pile is gone")
	expect(game.props.open_at(center),"Pile collision released")
	expect(game.terrain.root_times[obj.pile.index]<game.t,"Ground under the pile recovers")

func supports():
	var arbor=game.props.trellis
	expect(arbor.posts.size()==10,"All ten posts")
	expect(arbor.tracking.size()==10,"One tracked tip per post")
	expect(arbor.count[0]>1000 and arbor.count[1]>1200 and arbor.count[2]>1700,"Stem, leaf and petal components")
	var foreground:=0
	for i in 10:
		var track:Array=arbor.tracking[i]
		var previous:float=track[0].w
		var base:Vector3=arbor.posts[i]
		var dist:=.0
		var valid:=true
		var grip:=true
		var travel:=0.
		var prev_angle:=0.
		var over_rail:=false
		for j in track.size():
			var v:Vector4=track[j]
			var p:=Vector3(v.x,v.y,v.z)
			if j>0:
				var q:Vector4=track[j-1]
				var d:=p.distance_to(Vector3(q.x,q.y,q.z))
				if v.w<=previous or d>.12: valid=false
				if j<=108 and absf(d-(v.w-previous)*.6)>.0003: valid=false
				dist+=d
			var rel:=p-base
			var angle:=atan2(rel.x,rel.z)
			if j>0 and j<=108: travel+=absf(angle_difference(angle,prev_angle))
			prev_angle=angle
			if j<=108:
				if rel.y<.128:
					grip=grip and maxf(absf(rel.x),absf(rel.z))>.107
				elif rel.y>.24 and rel.y<1.12:
					var radius:=Vector2(rel.x,rel.z).length()
					grip=grip and radius>.052 and radius<.104
			if v.y>1.399 and absf(base.z-v.z)>.26: over_rail=true
			previous=v.w
		expect(valid and dist>2.33,"Continuous leader clock on post "+str(i))
		expect(grip and travel>TAU*1.66,"Spirals outside plinth and grips post "+str(i))
		expect(over_rail,"Runner grows past the lip and over rafter "+str(i))
		var n=arbor.climbers[i][0]
		expect(n.scale.is_equal_approx(Vector3.ONE),"Vine size remains fixed "+str(i))
		expect(not n.visible,"No living vine before repair "+str(i))
		if track[-1].w>6.: foreground+=1
	expect(foreground>=3,"Opposing long and short roof runners")
	expect(arbor.holds.size()>=18,"Both ends of the nine rafters have a grip")
	for hold in arbor.holds:
		var clear:=true
		var below:=false
		for v in hold[1]:
			var offset:Vector3=v-hold[0]
			if maxf(absf(offset.y),absf(offset.x))<.035: clear=false
			if offset.y<-.035: below=true
		expect(clear and below and hold[2]<hold[3],"Runner wraps under and outside the timber "+str(hold[0]))
	expect(arbor.study_flower()>0,"A close view of an outward raceme is available")
	expect(arbor.racemes.size()>=80 and arbor.racemes.size()%2==0,"There are racemes on the rafters and side beams")
	for i in range(0,arbor.racemes.size(),2):
		var shoulder=arbor.racemes[i]
		var tip=arbor.racemes[i+1]
		expect(shoulder[0]==tip[0] and shoulder[3]==tip[3] and shoulder[1].y>tip[1].y and shoulder[2]<tip[2],"Flowering travels down cluster "+str(i/2))

func follow_growth():
	var arbor=game.props.trellis
	var before:int=game.terrain.seen
	var charge:float=game.charge
	expect(game.hud.live_vine,"Player pulse offers the live camera")
	for i in 10:
		var path:Array=arbor.tracking[i]
		var correct:=true
		for j in range(3,path.size(),7):
			var v:Vector4=path[j]
			var point:Vector3=arbor.tip_at(i,arbor.began+.72+arbor.waits[i]+v.w)
			correct=correct and point.distance_to(Vector3(v.x,v.y,v.z))<.0001
		expect(correct,"Camera and tip light share actual ring coordinates "+str(i))
	button(JOY_BUTTON_DPAD_LEFT)
	tick(.18)
	expect(game.tour.subject==arbor and game.cam.shot==10,"Controller can join the current growth")
	var low:float=game.cam.focus.y
	tick(1.41)
	expect(game.cam.focus.y>low+.2,"Live lens follows the leader up the shaft")
	var anchor:int=arbor.study_flower()
	tick(arbor.petal_at(anchor)-game.t)
	expect(game.cam.focus.distance_to(arbor.flower_center(anchor))<.002,"Lens moves to an opening flower")
	expect(game.terrain.seen==before and game.charge>=charge and not game.awake and not game.demo,"Live inspection leaves the garden and inventory alone")
	pressed(KEY_T)
	tick(.25)
	expect(not game.tour.showing and game.cam.shot==-1,"Leave live view without losing progress")

func run(instance)->bool:
	game=instance
	game.set_process(false)
	game.can_input=true
	supports()
	expect(game.terrain.plan.seed==4176460351,"Original browser garden seed")
	expect(game.terrain.cells.size()==256,"Sixteen by sixteen plan")
	expect(game.props.crates.size()==8,"Eight salvage piles")
	expect(not game.awake and not game.pond.water.visible,"No water on load")
	expect(game.planting.flowers.is_empty(),"No unmatched flower targets on load")
	expect(game.target==165,"Starting tile is within reach")
	expect(not game.props.open_at(Vector3(8,0,8)) and not game.props.open_at(Vector3(2.5,0,12)),"Fountain and pond collision")
	expect(game.props.open_at(Vector3(4,0,8)),"Clear path under pergola")
	expect(not game.props.open_at(Vector3(4,0,8.94)),"Column collision")
	expect(not game.props.open_at(Vector3(4.52,0,9.28)),"Fallen lintel blocks passage")
	expect(not game.props.open_at(Vector3(3.52,0,9.05)),"Loose shaft blocks passage")
	expect(game.hero.body.find_child("AnimationPlayer",true,false).has_animation("pulse"),"Playable Bloombot animation rig")
	check_opening()
	var before:=game.hero.position as Vector3
	button(JOY_BUTTON_A,true)
	tick(.11)
	button(JOY_BUTTON_A,false)
	expect(game.terrain.seen==1,"Controller tap lights one patch")
	expect(game.vfx.last==game.t,"Pulse triggered on release")
	pressed(KEY_SPACE)
	expect(game.vfx.held_since==INF and game.terrain.seen==1,"Pulse cooldown")
	tick(1.05)
	expect(game.ready_count==1,"Green patch only counts after the advancing front")
	expect(game.planting.native_ages.has(149),"The adjacent bench planter takes root without counting as a free tile")
	key(KEY_SPACE)
	tick(.52)
	expect(game.strength()>.29 and game.strength()<.38,"Partial charge")
	tick(1.2)
	expect(game.vfx.focus[1].visible and game.strength()==1.,"Hold preview")
	key(KEY_SPACE,false)
	tick(2.7)
	expect(game.hero.position==before,"No movement while pulsing")
	expect(game.terrain.seen>1 and game.ready_count==game.terrain.seen,"Wave scheduled and arrived")
	expect(game.props.trellis.began<INF,"Local pulse repairs the trellis")
	expect(game.props.open_at(Vector3(4.52,0,9.28)),"Can walk under the raised lintel")
	expect(game.props.open_at(Vector3(3.52,0,9.05)),"Lifted shaft clears path")
	expect(not game.props.open_at(Vector3(3,0,8.94)),"Reseated shaft retains its collision")
	expect(not game.awake and not game.pond.water.visible,"Local growth leaves fountain and pond dry")
	expect(game.planting.flowers.size()>0,"Blooming flowers become nectar targets")
	for i in 10:
		var climb=game.props.trellis.climbers[i]
		var s:float=climb[1].get_shader_parameter("planted")
		expect(s>=game.props.clock+.719 and climb[0].scale==Vector3.ONE,"Post mended before growth "+str(i))
	follow_growth()
	var hit_time:=game.t as float
	pressed(KEY_F1)
	tick(.29)
	expect(game.t==hit_time and game.hud.show_guide,"Controls pause the clock")
	pressed(KEY_F1)
	pressed(KEY_C)
	expect(game.cam.shot==0,"Photo camera")
	go(7.43,11.65)
	expect(game.cam.shot==-1,"Movement leaves the fixed view")
	go(8.42,10.29)
	expect(not game.can_wake(),"Resources required")
	gather("scrap",2)
	go(8.58,11.55)
	go(10.67,11.51)
	hold()
	go(11.78,11.52)
	gather("scrap",4)
	go(11.41,12.61)
	gather("seeds",2)
	go(11.36,14.82)
	hold()
	go(13.39,13.13)
	hold()
	go(14.56,10.73)
	hold()
	go(12.41,9.12)
	hold()
	go(10.47,8.79)
	go(9.86,8.15)
	expect(game.nearby().get("id")=="fountain","Can approach the fountain")
	expect(game.ready_count>=30 and game.harvest.bin.scrap==18 and game.harvest.bin.seeds==6,"Thirty plots and correct delivery inventory")
	expect(game.can_wake(),"Eligible to deliver")
	pressed(KEY_E)
	expect(game.awake and game.harvest.bin.scrap==6 and game.harvest.bin.seeds==2,"Parts spent once")
	expect(game.pond.feed.size()>40 and not game.pond.water.visible,"Charged pipe in a dry park")
	tick(.26)
	expect(game.hud.live_spring,"Offer to follow the spring on delivery")
	pressed(KEY_T)
	tick(.36)
	expect(game.tour.well_at==game.pond.began and game.cam.shot==11 and not game.demo,"Follow the live water without an extra pulse")
	pressed(KEY_ESCAPE)
	expect(not game.tour.showing and game.cam.shot==-1,"Leave the spring camera without stopping the pump")
	tick(1.)
	expect(game.fountain.bowls[0][0].visible and not game.fountain.bowls[1][0].visible,"Only the crown fills first")
	tick(.98)
	expect(game.fountain.bowls[1][0].visible and not game.fountain.bowls[2][0].visible,"Middle bowl catches the leading spill")
	tick(1.32)
	expect(game.fountain.bowls[2][0].visible and not game.pond.water.visible,"Lower basin before spring")
	button(JOY_BUTTON_DPAD_LEFT)
	tick(.1)
	expect(game.tour.at==game.fountain.began and game.cam.focus.x<7.,"Late join keeps up with the pressure front")
	expect(game.pond.feed.any(func(drop): return drop[0].visible),"Feed reaches the ground while the pump is running")
	tick(1.9)
	var low:float=game.pond.water.position.y
	expect(game.pond.water.visible and low<-.16,"Water enters the bed first")
	tick(4.2)
	expect(game.pond.water.position.y>low and game.pond.school[0][0].visible,"Water rises, koi arrive")
	expect(game.pond.feed.is_empty() and game.cam.focus.x<3.,"Glints fade as water reaches the lilies")
	pond_checks()
	tick(1.)
	expect(not game.demo and not game.tour.showing and game.cam.shot==-1,"Frog lands, then the camera returns control")
	var wave_start:float=game.fountain.began
	pressed(KEY_E)
	expect(game.fountain.began==wave_start and game.harvest.bin.scrap==6,"Cannot pay twice")
	pressed(KEY_N)
	tick(2.51)
	expect(game.sun.day<.01 and game.props.light.light_energy>1.,"Dusk and lamp")
	button(JOY_BUTTON_Y)
	tick(2.53)
	expect(game.sun.day>.99,"Day restored from controller")
	game.watch()
	tick(18.)
	expect(game.ready_count==219,"All 216 originally free tiles and three cleared piles restored")
	expect(game.props.trellis.ready_at()<game.t,"No dormant late climbers")
	expect(game.planting.growing.is_empty(),"All local growth clocks finish")
	print("%d checks passed. %d failed."%[passed,failed.size()])
	for s in failed: print(" - ",s)
	return failed.is_empty()
