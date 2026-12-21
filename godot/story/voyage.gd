extends Node
## The arrival runs on the same clock, world, animated character and camera as
## play. It can be advanced offline with seek() for editing and testing.
const Panels=preload("res://story/panels.gd")
const Tide=preload("res://coast/tide.gd")
const Life=preload("res://coast/life.gd")
const Hero=preload("res://play/hero.gd")
const Pose=preload("res://play/pose.gd")
const Letter=preload("res://story/letter.gd")
const UP=Vector3.UP
const TITLES=["City","Fog","Workshop","Tide","Bay","Island","Jetty","Wake","Rise","Clamber","Discover","Read","Look up"]
const VOICE=[0,1,2,3,-1,4,-1,5,-1,-1,-1,6,-1]
const LENGTHS=[11.6564,17.1828,19.737,10.356,4.,9.009,3.4,4.319,4.4,5.6,2.6,51.966,3.6]
const VOICES=[
	preload("res://art/intro/V01.ogg"),preload("res://art/intro/V02.ogg"),preload("res://art/intro/V03.ogg"),
	preload("res://art/intro/V04.ogg"),preload("res://art/intro/V05.ogg"),preload("res://art/intro/V06.ogg"),preload("res://art/intro/V07.ogg")]
const SOUND={
	"sleepy":preload("res://art/intro/sleepy-01.ogg"), "effort1":preload("res://art/intro/effort-01.ogg"),
	"effort2":preload("res://art/intro/effort-03.ogg"),"gasp":preload("res://art/intro/gasp-01.ogg"),
	"ask":preload("res://art/intro/question-01.ogg"),"coo":preload("res://art/intro/coo-01.ogg"),
	"wood":preload("res://art/intro/step-wood-01.ogg"), "hull":preload("res://art/intro/step-wood-02.ogg"),
	"fold":preload("res://art/sound/leaf-02.ogg"), "wing":preload("res://art/sound/bird-02.ogg")}
const SOUNDS=[
	[5,4.65,"wing",-15.,1.09],[7,.063,"hull",-1.,.588],[7,.227,"wood",-9.,.916],
	[8,.048,"sleepy",-3.,1.],[9,.52,"effort1",-3.,1.],[9,1.11,"wood",-6.,.73],[9,1.56,"effort2",-4.,.97],
	[9,2.49,"gasp",-4.,1.],[9,3.004,"hull",-2.,.695],[9,3.132,"wood",-4.,.896],
	[9,3.76,"wood",-8.,1.],[9,4.093,"hull",-7.,1.09],[9,4.45,"wood",-9.,1.03],[9,4.82,"hull",-7.,1.02],
	[10,.52,"ask",-3.,1.],[10,1.39,"fold",-6.,.89],[10,2.048,"fold",-8.,1.37],
	[12,.297,"fold",-6.,.98],[12,1.164,"coo",-3.,.97]]
const FOLLOW_YAW=-.244
var game
var clock:=.0
var elapsed:=.0
var phase:=-1
var starts:=PackedFloat64Array()
var active:=false
var replay:=false
var reduced:=false
var paused:=false
# As with the park soundscape, a headless simulation has no listener.
# The movie writer owns its mix, including when rendering offscreen.
var audible:=DisplayServer.get_name()!="headless" or OS.has_feature("movie")
var scrubbing:=false
var hold:=-1.
var next_press:=-1.
var video:=Panels.new()
var note:=Letter.new()
var rig:=Pose.new()
var cam:Camera3D
var coast:Tide
var life:Life
var bot:Hero
var maker:=AudioStreamPlayer.new()
var score:=AudioStreamPlayer.new()
var shore:=AudioStreamPlayer.new()
var foley:=[]
var pointer:=0
var volume:=1.
var music:=1.
var narrator:=1.
var sea_volume:=1.
var base:=.0
var tone:=1.
var at_controls:=false
var eye:=0.
signal finished

func setup(world):
	game=world
	bot=game.hero
	coast=game.coast
	life=game.life
	cam=game.cam
	var p:=0.
	for length in LENGTHS:
		starts.append(p)
		p+=length
	starts.append(p)
	rig.bind(bot)
	add_child(video)
	video.hide()
	game.add_child(note)
	note.build(game.k)
	note.hide()
	video.z_index=53
	add_child(maker)
	add_child(score)
	score.stream=preload("res://art/intro/bach-sarabande-harp.ogg").duplicate()
	score.stream.loop=true
	add_child(shore)
	shore.stream=preload("res://art/intro/shore.ogg")
	shore.stream.loop=true
	shore.volume_db=-80.
	for j in 4:
		var channel:=AudioStreamPlayer.new()
		add_child(channel)
		foley.append(channel)

func begin(again:=false,start:=0.):
	base=game.t
	active=true
	RenderingServer.global_shader_parameter_set("clear_view",false)
	replay=again
	at_controls=false
	paused=false
	phase=-1
	hold=-1.
	video.show()
	video.reduced=reduced
	video.paper.reduced=reduced
	video.paper.scroll=0.
	life.quiet=reduced
	if audible and not scrubbing:
		score.volume_db=-80.
		score.play()
		if not shore.playing: shore.play()
	seek(start,.0,true)

func skip():
	if phase<11: seek(starts[11],.0,true)
	else: finish()

func toggle_pause(on:bool):
	paused=on
	hold=-1.
	for channel in foley+[score,maker,shore]: channel.stream_paused=on

func press(down:bool):
	if not active or paused: return
	if down:
		if hold<0.: hold=.0
	elif hold>=0.:
		var tapped:bool=hold<.79
		hold=-1.
		if not tapped: return
		if phase==11 and video.paper.scroll<video.paper.max_scroll-.5:
			video.paper.scroll=minf(video.paper.max_scroll,video.paper.scroll+294.)
			return
		var step:=phase+1
		if phase==11: step=12
		elif phase==12: step=13
		seek(starts[step],.0,true)

func advance(dt:float):
	if not active or paused: return
	if hold>=0.:
		hold+=dt
		if hold>=.79:
			hold=-1.
			skip()
			return
	video.skip=maxf(.0,hold/.79)
	video.paper.holds=video.skip
	var next:=clock+dt
	# Voice is the master on slower devices. Offline captures advance by the
	# intended frame duration, independent of wall-clock render time.
	if not scrubbing and maker.playing and not OS.has_feature("movie") and DisplayServer.get_name()!="headless":
		var audio_time:=starts[phase]+maker.get_playback_position()+AudioServer.get_time_since_last_mix()
		if next>audio_time+.09: next=maxf(clock,audio_time+.048)
		if next<audio_time-.22: next=audio_time
	seek(next,dt)

func finish():
	if not active: return
	active=false
	RenderingServer.global_shader_parameter_set("clear_view",true)
	rig.reset()
	video.hide()
	note.hide()
	life.visit(-1.)
	life.quiet=false
	game.sun.distance_fog=1.
	coast.sail(game.t,1.,.0)
	bot.position=Tide.ARRIVAL
	bot.body.rotation=Vector3(0,PI,0)
	bot.body.position=Vector3.ZERO
	bot.rotation=Vector3.ZERO
	bot.face.emission_energy_multiplier=1.93
	bot.play("idle",1.,true)
	bot.update(game.t,.23,game.charge,.0)
	bot.idle_since=game.t
	cam.cull_mask=1048575
	game.get_viewport().disable_3d=false
	cam.close_focus(false)
	cam.yaw=FOLLOW_YAW
	cam.pitch=.414
	cam.arm=4.12
	cam.follow(bot.position,0.,true)
	maker.stop()
	score.stop()
	at_controls=true
	finished.emit()

func sea_sound(place:Vector3):
	if not audible: return
	if not shore.playing: shore.play()
	var near:=clampf(1.-maxf(0.,place.y+3.4)/6.,0.,1.) if place.z>12. else .0
	if game.land.kind(place.x,place.z)==12: near=1.
	shore.volume_db=linear_to_db(maxf(.00001,.41*volume*sea_volume*near))

func cue_audio(prev:float,changed:bool,cut:bool):
	if scrubbing or not audible: return
	var voice:int=VOICE[phase]
	if changed or cut:
		maker.stop()
		if voice>=0 and elapsed<LENGTHS[phase]-.025:
			maker.stream=VOICES[voice]
			maker.play(elapsed)
	maker.volume_db=linear_to_db(maxf(.0001,.976*narrator))
	var harp:=.19 if voice>=0 else .277
	score.volume_db=linear_to_db(maxf(.0001,harp*music*smoothstep(.0,1.7,clock)*(1.-smoothstep(starts[12],starts[13],clock))))
	var bay:=smoothstep(starts[3]+6.,starts[4]+.5,clock)
	if phase==5: bay*=1.-.86*smoothstep(1.17,3.74,elapsed)
	shore.volume_db=linear_to_db(maxf(.0001,.32*bay*volume*sea_volume))
	if cut: return
	for cue in SOUNDS:
		var when:float=starts[cue[0]]+cue[1]
		if prev>=when or clock<when or clock-when>.35: continue
		var channel:AudioStreamPlayer=foley[pointer]
		pointer=(pointer+1)%foley.size()
		channel.stream=SOUND[cue[2]]
		channel.volume_db=cue[3]+linear_to_db(maxf(.0001,volume))
		channel.pitch_scale=cue[4]
		channel.play()

func seek(now:float,dt:=.0,cut:=false):
	if now>=starts[13]:
		finish()
		return
	var prev:=clock
	var was:=phase
	clock=maxf(0.,now)
	phase=0
	while starts[phase+1]<=clock: phase+=1
	elapsed=clock-starts[phase]
	game.t=base+clock
	cue_audio(prev,was!=phase,cut)
	video.bars=1.-smoothstep(starts[12]+.72,starts[13],clock)
	video.write(phase,elapsed,LENGTHS[phase],clock,VOICE[phase])
	cam.cull_mask=0 if phase<4 and clock<starts[4]-.5 else 1048575
	game.get_viewport().disable_3d=cam.cull_mask==0
	if phase>=4 or cam.cull_mask!=0:
		landfall(dt,prev)
		game.stage(game.t)
	else:
		game.sun.dawn=1.
		coast.update_reflections(1.,1.,game.sun.direction)

func stamp(i:int)->float: return clock-starts[i]

func landfall(dt:float,prev:float):
	var dawn:=stamp(4)
	var park:=stamp(5)-1.23
	var jetty:=stamp(6)
	var bump:=stamp(7)
	var rise:=stamp(8)
	var climb:=stamp(9)
	var page:=stamp(10)
	var end:=stamp(12)
	var sea_f:=clampf(.091*dawn,0.,.477) if park<0. else lerpf(.477,.74,clampf(park/7.779,0.,1.))
	if jetty>=.0:
		var slip:=clampf(jetty/3.4,.0,1.)
		sea_f=.74+.26*(1.36*slip-.36*slip*slip)
	var kick:=.0
	for step in [[bump,.8],[climb-1.13,.89],[climb-1.79,.68],[climb-2.53,1.33]]:
		if step[0]>0.: kick+=sin(step[0]*10.54)*exp(-3.7*step[0])*step[1]
	var flame:float=1.-smoothstep(.04,.533,bump)
	if reduced: kick=0.
	game.sun.dawn=1.-.389*smoothstep(starts[10],starts[13],clock)
	game.sun.distance_fog=.416+.598*smoothstep(.0,4.6,dawn)
	coast.sail(game.t,sea_f,flame,kick)
	if prev<starts[7] and bump>=.0: coast.ripple(Tide.MOOR+Vector3(.4,0,0),game.t)
	if prev<starts[9]+2.54 and climb>=2.54: coast.ripple(Tide.MOOR+Vector3(.31,0,.328),game.t)
	life.visit(park if phase==5 else -1.)
	life.sea_life(game.t,sea_f,bump,phase!=5 or park<.0)
	actor(dt,rise,climb,page,end,bump)
	camera(dawn,park,jetty,bump,rise,climb,page,end)
	if phase==5 and park>0.: game.sun.dawn=.655
	video.paper.visible=page>2.15 and end<.77
	if video.paper.visible:
		var letter=video.paper
		letter.action=video.interact
		letter.amount=smoothstep(2.15,2.65,page)*(1.-smoothstep(.0,.77,end))
		letter.highlight=0
		for cue in [[1.97,4],[4.45,8],[8.09,21],[9.14,22],[12.16,31],[14.8,39],[17.81,48],[19.42,52],[23.13,61],[26.7,70],[29.,78],[31.,84],[35.96,95],[39.21,106],[41.53,111],[46.39,124],[48.66,129]]:
			if stamp(11)>cue[0]: letter.highlight=cue[1]
		if letter.max_scroll>0.:
			letter.scroll=maxf(letter.scroll,letter.max_scroll*smoothstep(19.,42.,stamp(11)))
		letter.queue_redraw()

func _exit_tree(): stop_sound()

func stop_sound():
	for c in foley+[maker,shore,score]:
		c.stop()
		c.stream=null

static func climb_path(at:float)->Vector2:
	if at<.55: return Vector2(.077*smoothstep(.0,.55,at),0.)
	if at<1.: return Vector2(.077+.041*smoothstep(.55,1.,at),.14*(1.-pow((1.-at)/.45,2.)))
	if at<1.45:
		var k:=pow(1.-clampf((at-1.)/.3,0.,1.),2.)
		return Vector2(.077+.041*k,.14*k)
	if at<2.25:
		var k:=(at-1.45)/.8
		return Vector2(.12+.05*smoothstep(0.,1.,k),.32*maxf(0.,smoothstep(.0,1.,k)-sin(k*PI*4.)*.04*(1.-k)))
	if at<2.65:
		var k:=(at-2.25)/.4
		return Vector2(.135+.048*k,.21+.02*sin(k*PI*3.))
	if at<3.:
		var k:=(at-2.65)/.35
		return Vector2(.183+.199*smoothstep(.0,1.,k),.21*(1.-k*k))
	return Vector2(.382+.618*clampf((at-3.7)/1.4,0.,1.),0.)

func actor(dt:float,rise:float,c:float,page:float,end:float,bump:float):
	var b:=coast.bow
	var seat:=coast.keel+UP*.111+b*.08
	var aim:=atan2(b.x,b.z)
	var get_up:=smoothstep(.0,1.43,rise)
	var look:=.44*smoothstep(1.05,1.91,rise)-.85*smoothstep(2.33,3.08,rise)+.41*smoothstep(3.51,4.24,rise)
	var direction:=lerp_angle(aim,PI+.073,smoothstep(0.,1.,bump))+look*.49
	var v:=climb_path(c)
	var lift:=smoothstep(.0,.43,c)
	var walk:=clampf((c-3.7)/1.4,0.,1.)
	var tip:=smoothstep(2.475,2.937,c)*(1.-smoothstep(3.025,3.61,c))
	var face_jetty:=lerpf(PI/2.,PI,smoothstep(4.79,5.27,c))
	face_jetty+=1.41*smoothstep(2.72,3.37,c)*(1.-smoothstep(3.6,4.,c))
	var head_turn:=look+.145*(1.-get_up)
	var body_tilt:=coast.boat.rotation.z*.58*(1.-lift)
	var pace:=.79
	var pose:="doze"
	rig.reset()
	bot.position=seat.lerp(Tide.ASHORE,v.x)
	bot.position.y=lerpf(seat.y,Tide.DECK,minf(1.,v.x/.36))+v.y
	bot.position.y-=.047*smoothstep(2.86,3.,c)*(1.-smoothstep(3.06,3.3,c))
	bot.position.z+=.367*lift*(1.-smoothstep(.0,1.,walk))-.29*smoothstep(2.715,3.92,c)*(1.-walk)
	bot.position=bot.position.lerp(Tide.ARRIVAL,smoothstep(.72,1.21,end))
	direction=lerp_angle(direction,face_jetty,lift)
	if reduced: tip*=.18
	bot.body.rotation=Vector3(body_tilt,direction,-.29*tip)
	if rise>=.0 and c<.22: pose="sit"
	elif c>=.22 and c<3.63: pose="idle"
	elif (c>=3.63 and c<5.11) or (end>.68 and end<1.28):
		pose="walk"
		pace=.96 if end<0. else 1.52
	elif c>=5.11: pose="idle"
	var changed:bool=bot.pose!=pose
	bot.play(pose,pace)
	if changed and dt<=.0: bot.anim.advance(.27)
	bot.update(game.t,dt,game.charge,0.)
	var f:=bump-1.32
	eye=1. if (f>.09 and f<.21) or f>.29 else .0
	if reduced: eye=smoothstep(.0,.74,f)
	bot.face.emission_energy_multiplier=1.93*eye
	if rise<1.4: bot.face.uv1_offset.x=(3. if rise<.34 else 5.)/7.
	elif rise<3.41: bot.face.uv1_offset.x=1./7.
	elif c>.43 and c<2.17: bot.face.uv1_offset.x=(6. if c<1.31 else 3.)/7.
	elif tip>.11: bot.face.uv1_offset.x=4./7.
	var notice:=smoothstep(.08,.65,page)*(1.-smoothstep(.56,1.51,end))
	var take:=smoothstep(.69,1.72,page)*(1.-smoothstep(.29,1.04,end))
	var unfold:=smoothstep(1.48,2.245,page)*(1.-smoothstep(.0,.55,end))
	var heave:=smoothstep(.44,.648,c)*(1.-smoothstep(2.14,2.345,c))
	var effort:=.32*heave-.22*smoothstep(1.,1.137,c)*(1.-smoothstep(1.25,1.46,c))
	rig.lean(.13*(1.-get_up)+effort+tip*.48+.053*notice,0.,-.104*(1.-get_up))
	var shake:=sin((c-1.)*25.)*.181*smoothstep(1.,1.21,c)*(1.-smoothstep(1.35,1.57,c))
	rig.look(head_turn+shake+.25*notice*(1.-unfold),.117*(1.-get_up)-.09*get_up+notice*.401-effort*.615-.193*tip,.142*notice-.166*look)
	var reach:=smoothstep(.0,.56,c)*(1.-smoothstep(2.22,2.78,c))
	var wide:=smoothstep(2.22,2.61,c)*(1.-smoothstep(3.38,3.98,c))
	for left in [true,false]:
		var sign_:float=1. if left else -1.
		rig.reach(left,Vector3(sign_*.119,.29-v.y,.201),reach)
		rig.reach(left,Vector3(sign_*.339,.384,.112),wide)
		rig.reach(left,Vector3(sign_*.12,.306,.253),take if left else take*unfold)
	if end<1.: note.hold(bot.body,unfold,take)
	else: note.hide()

func camera(dawn:float,park:float,jetty:float,bump:float,rise:float,c:float,page:float,end:float):
	var macro:=false
	var gaze:=Vector3(6.13,-3.18,46.92)
	var close:=Vector3(6.158,-3.13,45.44)
	if park<0.:
		var f:=smoothstep(-.5,5.17,dawn)
		var trail:=coast.keel+Vector3(1.4-.44*f,1.39-.233*f,4.17-.694*f)
		if reduced: trail=Vector3(2.,-2.35,70.19)
		var aim:=coast.keel+Vector3(.141+.843*f,1.326-.316*f,-4.45)
		cam.place(trail,aim,40.81)
	elif jetty<0.:
		var up:=1.-pow(1.-clampf(park/4.611,0.,1.),2.45)
		var nearer:=smoothstep(2.04,5.982,park)
		var fly:=smoothstep(5.62,7.514,park)
		var p:=Vector3(8.75,.4,19.93).bezier_interpolate(Vector3(8.4,3.04,14.4),Vector3(10.7,2.17,12.18),Vector3(9.35,1.061,10.48),up)
		var target:=Vector3(8.,1.06,10.462).lerp(Life.RIM+UP*.126,smoothstep(.0,3.37,park))
		p=p.lerp(Vector3(9.29,.74,9.66),nearer)
		if reduced:
			p=Vector3(9.56,1.32,10.2)
			target=Life.RIM+UP*.115
		else: target+=Vector3(.49,.273,0.)*fly
		cam.place(p,target,lerpf(45.,31.,nearer))
		macro=nearer>.44
	elif bump<.82:
		var track:=smoothstep(.0,4.,jetty)
		var p:=Vector3(12.98,-1.18,43.58).lerp(Vector3(11.02,-2.06,43.71),track)
		cam.place(p,coast.keel+Vector3(.853,.446,-.06),36.)
	elif c<.0:
		var open:=smoothstep(-.84,4.32,rise)
		var pull:=.0 if reduced else open
		var pos:=close+Vector3(-.169,.127,-.436)*pull
		cam.place(pos,gaze+UP*(-.10+.129*open+.007*cos(game.t*1.89)),lerpf(30.6,28.2,pull))
		macro=true
	elif page<.0:
		# Hold on the tender until the second foot lifts. Pick up the
		# stride from the pier side, clear of the post at (7.42, 46).
		if c<3.937:
			var reach:=.0 if reduced else smoothstep(2.21,3.554,c)
			var eye_pos:=Vector3(6.413,-2.731,44.322)+Vector3(.082,.434,.34)*reach
			cam.place(eye_pos,Vector3(6.537,-3.109,47.121)+Vector3(.492,-.062,-.212)*reach,34.)
		else:
			var ashore:=smoothstep(3.69,5.286,c)
			var follow:=.0 if reduced else ashore
			var eye_pos:=Vector3(9.215,-1.987,44.714).lerp(Vector3(8.643,-2.416,44.36),follow)
			var target:=Vector3(7.513,-3.153,46.742).lerp(Vector3(8.432,-3.141,46.51),ashore)
			if reduced: target=Vector3(7.866,-3.16,46.631)
			cam.place(eye_pos,target,34.)
	elif end<.37:
		var u:=.0 if reduced else smoothstep(.0,2.69,page)
		var p:=Tide.ASHORE+Vector3(-.717,.835,-1.371).lerp(Vector3(-.675,1.108,.365),u)
		cam.place(p,Tide.ASHORE+Vector3(-.09,.495,-.092),36.)
		macro=true
	else:
		var pull:=1. if reduced else smoothstep(.41,3.6,end)
		var aim:=bot.position+UP*.435
		var dir:=Vector3(0,sin(.414),cos(.414)).rotated(UP,FOLLOW_YAW)
		var pos:=aim+Vector3(-.577,.439,.741).lerp(dir*4.12,pull)
		cam.place(pos,aim+Vector3(-.17,.034,-.303)*(1.-pull),lerpf(38.,49.,pull))
	cam.close_focus(macro and not game.compact)
