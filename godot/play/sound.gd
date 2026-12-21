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

func sample_clip(id:String):
	return load("res://art/sound/"+id+".ogg")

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
		for key in ["leaf-0","step-stone-0","step-grass-0","step-dirt-0","bird-0"]:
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
	voice.volume_db=gain+linear_to_db(maxf(.0001,world*(1.-.86*sheltered) if id.begins_with("bird") else fx))
	voice.play()

func ping(t:float,strong:bool):
	emit("pulse",-9.,.913 if strong else 1.)
	clocks.append([t+.28,"leaf-0"+str(1+sounds%3),-4.,1.])
	clocks.append([t+.33,"seed",-15.,.748 if strong else 1.])
	if strong: clocks.append([t+.512,"seed",-17.,1.187])
	sounds+=1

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
