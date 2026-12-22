extends Node
## The five performances, silences and changeover times from MusicDirector.
## Play a complete piece before choosing another. Only a lasting change of
## place or a specific story can interrupt it.
const TRACKS={
	"tournier-calme-harp":["garden","water"],
	"dvorak-romanza-quartet":["garden"],
	"haydn-lark-adagio-quartet":["quiet","night"],
	"schubert-andante-piano":["garden","quiet"],
	"bach-sarabande-harp":["water","night","quiet"]}
const GAINS={"schubert-andante-piano":1.2,"dvorak-romanza-quartet":1.15}
const BACH="bach-sarabande-harp"
var players:Array[AudioStreamPlayer]=[]
var mix:=[.0,.0]
var target:=[.0,.0]
var part:=[1.,1.]
var rate:=[1.,1.]
var last:=BACH
var active:=-1
var mood:=""
var held:=false
var rest:=6.
var elapsed:=.0
var volume:=.8
var quiet:=.0
var rng:=RandomNumberGenerator.new()
var started:=false

func setup():
	if DisplayServer.get_name()=="headless": return
	started=true
	for id in 2:
		var speaker:=AudioStreamPlayer.new()
		add_child(speaker)
		players.append(speaker)
		speaker.volume_db=-80.

func choose(kind:String)->String:
	var bank:=[]
	for tag in TRACKS:
		if TRACKS[tag].has(kind) and last!=tag: bank.append(tag)
	if bank.is_empty(): return ""
	return bank[rng.randi_range(0,bank.size()-1)]

func cede(duration:float):
	if active<0: return
	target[active]=.0
	rate[active]=1./maxf(.1,duration)
	active=-1

func play_piece(tag:String,cross:float):
	if not TRACKS.has(tag) or not started: return
	if active>=0 and tag==last: return
	var next_id:=1 if active==0 else 0
	cede(cross)
	var speaker:=players[next_id]
	var path:="res://art/"+("intro/" if tag==BACH else "island/")+tag+".ogg"
	speaker.stream=load(path)
	speaker.volume_db=-80.
	speaker.play()
	last=tag
	target[next_id]=1.
	mix[next_id]=.0
	rate[next_id]=1./maxf(cross,.1)
	part[next_id]=GAINS.get(tag,1.)
	active=next_id
	rest=.0

func cue(id:String):
	var tag:=id.trim_prefix("music/")
	if not TRACKS.has(tag): return
	held=true
	play_piece(tag,3.)

func release():
	held=false
	elapsed=.0

func stop():
	for speaker in players:
		speaker.stop()
		speaker.stream=null
	active=-1
	mix=[.0,.0]
	target=[.0,.0]
	rest=6.
	elapsed=.0
	mood=""
	held=false

func tick(dt:float,wanted:String,intensity:float,day:float,duck:bool):
	if not started: return
	if wanted!=mood:
		mood=wanted
		elapsed=.0
	elapsed+=dt
	if active>=0 and not players[active].playing:
		cede(.4)
		rest=rng.randf_range(35.,90.)
	if not held:
		if active<0 and mood!="":
			rest-=dt
			if rest<=.0: play_piece(choose(mood),5.)
		elif active>=0 and mood=="" and elapsed>4.: cede(10.)
		elif active>=0 and elapsed>40. and not TRACKS[last].has(mood): play_piece(choose(mood),5.)
	quiet=move_toward(quiet,1. if duck else .0,dt*(4.1 if duck else .57))
	var level:=volume*.427*(.7+.3*intensity)*(.768+.232*day)*(1.-quiet*.671)
	for j in 2:
		if players[j].stream==null: continue
		mix[j]=move_toward(mix[j],target[j],rate[j]*dt)
		var gain:=sin(PI*.5*float(mix[j]))*level*float(part[j])
		players[j].volume_db=linear_to_db(maxf(.00001,gain))
		if mix[j]<=.0 and target[j]==.0:
			players[j].stop()
			players[j].stream=null

func _exit_tree():
	stop()
