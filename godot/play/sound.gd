extends Node
## Source recordings, soft procedural bells and a little mechanical click.
const Ground=preload("res://garden/terrain.gd")
var ambience:={}
var voices:Array[AudioStreamPlayer]=[]
var tones:={}
var index:=0
var foot:=0
var sounds:=0
var last_step:=0.
var bloom:=0.
var bird_at:=5.
var clocks:=[]
var enabled:=true
var fx:=1.
var world:=.8
var sheltered:=.0
var local_world
const Score=preload("res://play/score.gd")
var score:Score
var hear:={}
var smooth_beds:={}
var variants:={}
var muted:=false
var last_voice:=-5.
var sea:=.0
var rng:=RandomNumberGenerator.new()
const EXPRESSIONS={"chatter":10,"coo":5,"effort":6,"gasp":4,"giggle":5,"happy":8,"hello":5,"question":6,"sleepy":4,"trill":6,"worried":4}

func sample_clip(id:String):
	for prefix in ["sound/","intro/","island/"]:
		var p:String="res://art/"+prefix+id+".ogg"
		if ResourceLoader.exists(p): return load(p)
	push_warning("Recording missing: "+id)
	return null

func setup():
	if DisplayServer.get_name()=="headless": enabled=false
	if not enabled: return
	for name_tag in ["wind-dry","meadow","brook","night-insects"]:
		var track:=AudioStreamPlayer.new()
		add_child(track)
		track.stream=sample_clip(name_tag)
		track.stream.loop=true
		track.volume_db=-72.
		track.play()
		ambience[name_tag]=track
	for i in 14:
		var player:=AudioStreamPlayer.new()
		add_child(player)
		voices.append(player)
	for i in range(1,4):
		for key in ["leaf-0","step-stone-0","step-grass-0","step-dirt-0","bird-0","meow-0"]:
			if key=="step-dirt-0" and i==3: continue
			tones[key+str(i)]=sample_clip(key+str(i))
	tones["pulse"]=note(196.,.628,.086,.53,.0)
	tones["seed"]=note(658.,1.48,.024,.002,.063)
	tones["event"]=note(392.,2.44,.16,.0,.058)
	tones["copper"]=note(842.,.245,.005,-.19,.315)

func note(hz:float,duration:float,attack:float,bend:float,metal:float):
	var data:=PackedByteArray()
	var count:=int(duration*22050)
	data.resize(count*2)
	var wav:=AudioStreamWAV.new()
	wav.mix_rate=22050
	wav.format=AudioStreamWAV.FORMAT_16_BITS
	for i in count:
		var t:=i/22050.
		var phase:=TAU*hz*t*(1.+t*bend/(2.*duration))
		var env:=minf(1.,t/attack)*exp(-4.76*t/duration)*(1.-smoothstep(.82,1.,t/duration))
		var amp:=sin(phase)+.207*sin(2.002*phase)+metal*sin(3.41*phase)+.09*sin(3.*phase)
		data.encode_s16(2*i,int(amp*env*13160))
	wav.data=data
	return wav

func emit(id:String,gain:float=-11.,rate:float=1.):
	if not enabled: return
	var voice:=voices[index]
	index=(index+1)%voices.size()
	voice.stream=tones[id]
	voice.pitch_scale=rate
	var natural:=id.begins_with("bird") or id=="thunder"
	voice.volume_db=gain+linear_to_db(maxf(.0001,world*(1.-.849*sheltered) if natural else fx))
	voice.play()

func ping(t:float,strong:bool):
	emit("pulse",-9.,.913 if strong else 1.)
	clocks.append([t+.28,"leaf-0"+str(1+sounds%3),-4.,1.])
	clocks.append([t+.33,"seed",-15.,.748 if strong else 1.])
	if strong: clocks.append([t+.512,"seed",-17.,1.187])
	sounds+=1

func lucky(variant:String,t:float):
	if not enabled: return
	emit("meow-0"+str(rng.randi_range(1,3)),-10.,rng.randf_range(.97,1.04))
	var tune:=[0,2,4,2,4,7]
	if variant!="standard": tune.append_array([7,9,12])
	for i in tune.size():
		clocks.append([t+.34+i*.083,"seed",-18.,pow(2.,(tune[i]-4.)/12.)])
	if variant=="rainbow":
		for note_id in [5.,9.,12.]: clocks.append([t+1.11,"event",-21.,pow(2.,note_id/12.)])

func arbor(t:float):
	for i in 5:
		clocks.append([t+.66*i+.96,"leaf-0"+str(i%3+1),-9.,.72+i*.08])
	for i in 3:
		clocks.append([t+3.25+i*.62,"seed",-21.,[.749,1.,1.125][i]])

func concord(t:float):
	for i in 7:
		clocks.append([t+.46+i*.188,"event",-17.,pow(2.,[0.,2.,4.,7.,9.,12.,14.][i]/12.)])
	for rate in [.25,.5,.749]:
		clocks.append([t,"event",-19.,rate])

func tick(t:float,dt:float,tiles:int,p:Vector3,walked:float,fountain_age:float,day:float,g:Ground):
	if not enabled: return
	for i in range(clocks.size()-1,-1,-1):
		var a=clocks[i]
		if a[0]>t: continue
		emit(a[1],a[2],a[3])
		clocks.remove_at(i)
	if local_world:
		landscape(t,dt,p,walked,day)
		return
	if walked-last_step>.375:
		var i:=g.index(p) if p.y<390. else -1
		var key:="dirt"
		if i>=0 and (g.cells[i][0]=="paving" or g.cells[i][4]!=null): key="stone"
		elif i>=0 and g.root_times[i]<t: key="grass"
		if p.y>390.: key="stone"
		emit("step-"+key+"-0"+str(1+foot%(2 if key=="dirt" else 3)),-10.,.947+.083*sin(foot*1.3))
		last_step=walked
		foot+=1
	bloom=move_toward(bloom,smoothstep(.0,45.,tiles),dt*.156)
	var near_water:=1.-smoothstep(1.,8.,minf(p.distance_to(Vector3(8,0,8)),p.distance_to(Vector3(2.5,0,12))+1.7))
	sheltered=move_toward(sheltered,1. if p.y>390. else .0,dt*2.54)
	var bed:float=world*1.25*(1.-.891*sheltered)
	ambience["wind-dry"].volume_db=linear_to_db(maxf(.0001,bed*.31*(1.-.85*bloom)))
	ambience["meadow"].volume_db=linear_to_db(maxf(.0001,bed*.51*bloom*day))
	ambience["night-insects"].volume_db=linear_to_db(maxf(.0001,bed*.352*bloom*(1.-day)))
	ambience["brook"].volume_db=linear_to_db(maxf(.0001,bed*.84*near_water*smoothstep(1.3,4.6,fountain_age)))
	if bloom>.28 and t>bird_at and day>.44:
		emit("bird-0"+str(1+(sounds%3)),-16.,.96+.061*sin(t))
		bird_at=t+8.45+sin(t*.51)*3.
		sounds+=1

func _exit_tree():
	# Release decoders before a scene restart, including the four looping
	# beds and any voice whose release would outlast this instance.
	for channel in get_children():
		if channel is AudioStreamPlayer:
			channel.stop()
			channel.stream=null
	voices.clear()
	ambience.clear()
	tones.clear()

func island(root):
	local_world=root
	score=Score.new()
	add_child(score)
	score.setup()
	if not enabled: return
	for tag in ["leaves","shower","hearth"]:
		var channel:=AudioStreamPlayer.new()
		add_child(channel)
		if tag=="leaves":
			channel.stream=sample_clip(tag)
			channel.stream.loop=true
		else:
			var sample:AudioStreamWAV=load("res://art/island/"+tag+".wav")
			sample.loop_mode=AudioStreamWAV.LOOP_FORWARD
			sample.loop_end=roundi(sample.get_length()*sample.mix_rate)
			channel.stream=sample
		channel.volume_db=-80.
		channel.play()
		ambience[tag]=channel
	tones["thunder"]=load("res://art/island/thunder.wav")
	tones["step-water"]=load("res://art/island/wade.wav")
	for j in range(1,5):
		tones["crunch-"+str(j)]=load("res://art/island/crunch-"+str(j)+".wav")

func mute(on:bool):
	muted=on
	if on:
		score.stop()
		clocks.clear()
		variants.clear()
		last_voice=-5.
		last_step=.0
		smooth_beds.clear()
		for channel in voices: channel.stop()
	for channel in ambience.values(): channel.stream_paused=on

func choose(family:String,count:int)->String:
	var previous:int=variants.get(family,0)
	var n:=rng.randi_range(1,count-1 if previous>0 else count)
	if previous>0 and n>=previous: n+=1
	variants[family]=n
	var key:="%s-%02d"%[family,n]
	if enabled and not tones.has(key): tones[key]=sample_clip(key)
	return key

func speak(kind:String,t:float,gain:=-11.,priority:=false):
	if not enabled or muted or not EXPRESSIONS.has(kind): return
	if not priority and (local_world.option("quiet",false) or t-last_voice<5.): return
	last_voice=t
	emit(choose(kind,EXPRESSIONS[kind]),gain,1.+rng.randf_range(-.031,.031))

func bed(id:String,level:float,dt:float,fade:=1.7):
	var was:float=smooth_beds.get(id,.0)
	var goal:=lerpf(was,level,1.-exp(-dt/fade))
	smooth_beds[id]=goal
	ambience[id].volume_db=linear_to_db(maxf(.00001,goal*world))

func landscape(t:float,dt:float,p:Vector3,walked:float,day:float):
	if muted or hear.is_empty(): return
	var game=local_world
	var room:bool=game.house.inside
	if walked<last_step: last_step=walked
	if walked-last_step>.375:
		var material:String=game.info.get("surface","dirt")
		if not room:material=game.towns.kerbs.surface(p,material)
		var key:="step-water"
		if game.climate.snow.at(p)>.006 and not room and not game.running:
			key="crunch-"+str(rng.randi_range(1,4))
		elif material!="water":
			key=choose("step-"+material,{"grass":4,"dirt":2,"sand":4,"stone":6,"wood":3}.get(material,3))
		emit(key,-13. if material=="water" else -10.,rng.randf_range(.944,1.079))
		last_step=walked
		foot+=1
	sheltered=move_toward(sheltered,1. if room else .0,dt*2.34)
	var shade:=1.-.887*sheltered
	var weather:Dictionary=game.info.weather
	var wind:float=weather.wind
	var levels:Dictionary=hear.levels
	bed("wind-dry",shade*levels.wind*(1.4+.38*wind),dt)
	bed("leaves",shade*maxf(levels.leaves,.3*game.woods.canopy*(.6+.4*wind)),dt)
	bed("meadow",shade*levels.meadow*1.368,dt)
	bed("night-insects",shade*levels.night*1.263,dt)
	var wash:=.0
	if not room:
		for fall in game.river.spills:
			var d:float=fall.landing.global_position.distance_to(p)
			wash=maxf(wash,fall.discharge*(1.-smoothstep(.56,10.1,d)))
	bed("brook",shade*maxf(wash*.92,hear.brook*.581),dt,.481)
	ambience["brook"].pitch_scale=lerpf(ambience["brook"].pitch_scale,1.-wash*.281,1.-exp(-dt*2.316))
	bed("shower",weather.rain*.136*(.68+.32*shade) if weather.kind!="snow" else .0,dt,.684)
	var glow:=.0
	if room and is_instance_valid(game.house.fire):
		glow=1.-smoothstep(.51,6.32,p.distance_to(game.house.fire.global_position))
	bed("hearth",glow*.296,dt,.494)
	sea=move_toward(sea,hear.shore*shade,dt*.59)
	local_world.voyage.shore.volume_db=linear_to_db(maxf(.0001,.714*world*sea*(.45+.55*minf(1.,hear.life/.6))))
	if t>bird_at:
		var rate:float=hear.rate*(.5 if game.option("quiet",false) else 1.)
		if rate>.001:
			emit(choose("bird",8),-14.,rng.randf_range(.91,1.073))
			bird_at=t+rng.randf_range(.48,1.51)/rate
		else: bird_at=t+3.
	var mood:String=hear.mood
	if room and mood!="" and mood!="night": mood="quiet"
	score.tick(dt,mood,hear.world,day,game.voyage.maker.playing or t-last_voice<1.16)
