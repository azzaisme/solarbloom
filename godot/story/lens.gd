extends RefCounted
## A camera rig for the people in a particular conversation. The side
## chosen for the first shot stays put through all the reverse angles.
const UP=Vector3.UP
const Z=Vector3.BACK
var room
var cam
var saved:={}
var start:={}
var change:=.0
var focus:={}
var side:=Vector3.ZERO
var wide:=false
var last_actor:=""
var choose_again:=true
var for_item:=false

func begin(space):
	room=space
	cam=room.game.cam
	saved={"place":cam.transform,"at":cam.focus,"fov":cam.fov,"macro":cam.macro_lens.visible,"shot":cam.shot}
	wide=room.players.size()>3
	focus={}
	change=.0
	for_item=false
	choose_again=true
	last_actor=""
	from_here()

func from_here():
	start={"at":cam.focus,"eye":cam.position,"fov":cam.fov}
	change=room.clock

func finish():
	if saved:
		cam.transform=saved.place
		cam.focus=saved.at
		cam.fov=saved.fov
		cam.shot=saved.shot
		cam.close_focus(saved.macro)
		saved={}
	room=null

func switch(shot:Dictionary):
	if shot==focus: return
	from_here()
	focus=shot

func floor_cost(at:Vector3,r:float,v:Vector3)->float:
	var end:=at+v*r+UP*r*.21
	var cost:=.0
	for i in range(2,10):
		var p:=at.lerp(end,.1*i)
		cost+=maxf(.0,room.floor_at(p)+.165-p.y)*4.
		if not cam.clear_to(p): cost+=1.1
	return cost

func angle(at:Vector3,across:Vector3,r:float)->Vector3:
	var perp:=across.cross(UP).normalized()
	if perp.length_squared()<.1: perp=Vector3(.37,0,.93).normalized()
	var one:=floor_cost(at,r,perp)
	var other:=floor_cost(at,r,-perp)
	if absf(one-other)<.413:
		return perp if (saved.place.origin-at).dot(perp)>.0 else -perp
	return perp if one<other else -perp

func sit_by_sea(from:float):
	from_here()
	side=Vector3(.281*from,.0,.96).normalized()

func frame()->Dictionary:
	var local:Dictionary=room.game.places.shot(room)
	if local:return local
	if room.stage_fx.post:
		var shot:Dictionary=room.stage_fx.post.aim(room,focus)
		if shot:return shot
	if room.id=="great-bloom":
		var shot:Dictionary=room.stage_fx.finale.shot(focus)
		if shot:return shot
	var bot:Vector3=room.place("bloombot")
	var other:Vector3=room.place(room.partner("bloombot"))
	var centre:=bot.lerp(other,.5)+UP*.259
	var axis:=(other-bot)*Vector3(1,0,1)
	var field:=37.7
	var range_to:=maxf(2.596,(axis.length()+1.36)*1.032)
	var pitch:=.167
	var turn:=.0
	var shallow:=true
	if choose_again:
		side=angle(centre,axis,range_to)
		choose_again=false
	if room.players.size()==1:
		var toward:Vector3=room.place(room.frame.get("look",{}))-bot
		toward.y=.0
		if toward.length()>.14: side=toward.normalized().rotated(UP,.43)
		centre=bot+UP*.242
		range_to=2.15
	elif wide:
		centre=Vector3(8.,.49,8.)
		range_to=10.67
		field=47.
		side=Vector3(.256,.0,.966).normalized()
		pitch=.616
		shallow=false
	else:
		var speaker:=room.speaking as String
		if speaker!="": last_actor=speaker
		var toward:=.195 if last_actor=="bloombot" else -.193
		turn=clampf(toward,-.24,.24)
		centre=centre.lerp(other+UP*.266,.086)
		if room.view.get("kind","")=="reply":
			centre.y-=.076
			range_to*=1.083
		if room.players["bloombot"].sitting:
			centre.y-=.087
		if absf(other.y-bot.y)>.48:
			pitch=.328
			range_to+=absf(other.y-bot.y)*1.38
	if not focus.is_empty():
		var target:Vector3=room.place(focus.look)
		var close:Dictionary=focus.get("close",{})
		if close.get("follow",false): target=bot
		var alone:bool=focus.get("alone",false)
		var w:bool=focus.get("wide",false)
		centre=target if alone or w else centre.lerp(target,.42)
		centre.y+=float(close.get("height",.58 if alone else .35))
		var distance:float=clampf(23.-float(focus.get("closer",12.)),2.34,25.)
		range_to=distance if alone else maxf(6.3,minf(18.,bot.distance_to(target)*.83))
		field=float(close.get("lens",43. if alone else 54.))
		pitch=deg_to_rad(float(close.get("pitch",14. if alone else 27.)))
		turn=deg_to_rad(float(focus.from))-atan2(side.x,side.z) if focus.has("from") else .0
		shallow=alone and range_to<4.
		if w:
			range_to=maxf(range_to,15.2)
			pitch=.547
		if w and target.x>53. and target.x<58. and room.id in ["fog-basin-fills","fog-dry-basin"]:
			# The live flume drops into the low eastern pool. Follow the
			# advancing water and then rise to see the clearing fog.
			var seconds:float=room.clock-change
			var dry:bool=room.id=="fog-dry-basin"
			var f:=1. if room.reduced else smoothstep(.0,4. if dry else 7.,seconds)
			var entry:=1. if room.reduced else smoothstep(.11,2.817,seconds)
			var at:=Vector3(62.34,-1.378,47.452).lerp(Vector3(65.267,-2.438,47.271),entry)
			var eye:=Vector3(67.74,1.141,43.51).lerp(Vector3(72.928,-.354,45.246),entry)
			eye+=Vector3(3.842,7.5,-4.45)*f
			if dry:
				at=Vector3(57.4,-.349,47.76).lerp(Vector3(60.682,-1.67,47.56),f)
				eye=Vector3(43.283,4.58,41.736).lerp(Vector3(45.142,9.548,35.17),f)
			return {"at":at,"eye":eye,"fov":48.4,"blur":false,"gift":false}
		if room.id=="great-bloom" and target.x>112.:
			return room.game.causeway.shot(target.x>134.,room.clock-change,room.reduced)
		if target.x>112.:
			# A sightline from the coast. That shore is beyond the
			# playable island, and the camera stays on this side.
			centre=target
			range_to=69.
			turn=-PI*.5-atan2(side.x,side.z)
			pitch=.16
			field=21.
	# The heart belongs in the sky. Follow the birds up as the flocks
	# cross and come back to the fountain as they peel away.
	var flock:float=room.clock-room.stage_fx.effects.get("bird-heart",-INF)
	if flock>=.0 and flock<6.:
		var ease:=smoothstep(.0,1.34,flock)*(1.-smoothstep(4.81,6.,flock)) if not room.reduced else 1.
		centre=centre.lerp(Vector3(8.,5.788,8.),ease)
		turn=lerp_angle(turn,-atan2(side.x,side.z),ease)
		pitch=lerpf(pitch,-.293,ease)
		field=lerpf(field,41.,ease)
		range_to=lerpf(range_to,8.631,ease)
	var showcase:bool=room.presenting!="" and room.gift and room.gift.visible and focus.is_empty() and not wide
	if showcase:
		centre=room.gift.global_position+UP*.043
		range_to=1.617
		field=35.
		pitch=.298
		turn=.137
		shallow=true
	var eye:=centre+(side.rotated(UP,turn)*cos(pitch)+UP*sin(pitch))*range_to
	eye.y=maxf(eye.y,minf(centre.y+range_to*.45,room.floor_at(eye)+.086))
	return {"at":centre,"eye":eye,"fov":field,"blur":shallow,"gift":showcase}

func aim():
	var composition:=frame()
	if composition.gift!=for_item:
		from_here()
		for_item=composition.gift
	var f:=1. if room.reduced or room.replay and change==.0 else smoothstep(.0,.78 if change==.0 else .53,room.clock-change)
	if start.at.distance_to(composition.at)>17.: f=1.
	if room.id=="great-bloom" and (focus.is_empty() or composition.gift):f=1.
	if room.id=="garden-climbs" and room.stage_fx.post:f=1.
	var follow:=Vector3(composition.at)
	var eye:=Vector3(composition.eye)
	if f<1.:
		follow=start.at.lerp(follow,f)
		eye=start.eye.lerp(eye,f)
	if eye.distance_squared_to(follow)<.03: eye+=Z*.527
	cam.place(eye,follow,lerpf(start.fov,composition.fov,f))
	cam.macro_lens.visible=composition.blur and not room.game.compact
	if cam.macro_lens.visible:
		cam.optics.set_shader_parameter("distance_to_film",eye.distance_to(follow))
		cam.optics.set_shader_parameter("aperture",1.81*f)
