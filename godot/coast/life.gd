extends Node3D
## A flock, a few schools of fish and a sparrow that comes to try the dry basin.
const Kit=preload("res://garden/kit.gd")
const Coat=preload("res://wildlife/coat.gd")
const Gull=preload("res://wildlife/gull.gd")
const Tide=preload("res://coast/tide.gd")
const UP=Vector3.UP
const SEA=Tide.SEA
const RIM=Vector3(8.34,.389,8.776)
var sparrow:Dictionary
var gulls:=[]
var ducks:=[]
var shoal:=[]
var k:Kit
var bay:Tide
var leaves:=[]
var previous:=-100.
var quiet:=false
var roosting:=true

func animal(label:String,scale_by:float)->Dictionary:
	var body:=k.model(self,"visitors/"+label,Vector3.ZERO,scale_by)
	var movement:AnimationPlayer=body.find_child("AnimationPlayer",true,false)
	movement.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	if label!="rainbow-minnow": bay.reflect(body)
	return {"model":body,"anim":movement,"clip":"","instinct":body.get_meta("instinct")}

func clip(actor:Dictionary,name_tag:String,phase:float,bend:=.0,force:=.0):
	actor.instinct.rewind()
	var movement:AnimationPlayer=actor.anim
	if actor.clip!=name_tag:
		movement.play(name_tag,0.)
		actor.clip=name_tag
	movement.seek(fposmod(phase,movement.current_animation_length),true)
	actor.instinct.sample(actor.model,phase,name_tag,Vector3.INF,bend,force)

func setup(kit:Kit,water:Tide):
	k=kit
	bay=water
	sparrow=animal("songbird",1.74)
	sparrow.model.visible=false
	var gull:=Gull.new()
	for j in 7:
		var actor:=gull.make(k,self)
		bay.reflect(actor.body)
		gulls.append(actor)
	for i in 4:
		var member:=animal("duck",[1.05,.66,.58,.614][i])
		if i: Coat.tint(member.model,Color(["ffffff","ffd178","ffcd85","fcdb92"][i]))
		ducks.append(member)
	for i in 6: shoal.append(animal("rainbow-minnow",1.69))
	for i in 39:
		var leaf=k.ball(self,Vector3.ZERO,Vector3(.051,.008,.088),["b7773a","af4c23","d69851"][i%3],false)
		leaf.hide()
		leaves.append(leaf)

func visit(age:float):
	var bird:Node3D=sparrow.model
	bird.visible=age>1.6 and age<7.43
	for j in leaves.size():
		var leaf:Node3D=leaves[j]
		leaf.visible=age>.0 and age<7.6 and not quiet
		if not leaf.visible: continue
		var a:=age+j*.523
		var p:=fposmod(a*.548,1.)
		var height:=.21*sin(p*PI)*(1.+.64*sin(7.*a))+.143
		leaf.position=Vector3(6.6+4.*p,height,9.31+3.65*sin(j*1.74)+.14*cos(a*5.))
		leaf.rotation=Vector3(a*4.,j+2.*a,cos(a*6.))
	if not bird.visible: return
	var fly_in:=1.-smoothstep(1.6,3.42,age)
	var fly_out:=smoothstep(5.58,7.42,age)
	var peck:=pow(maxf(.0,sin((age-3.54)*5.36)),3.)*smoothstep(3.3,3.72,age)*(1.-smoothstep(5.22,5.6,age))
	if quiet: peck*=.32
	bird.position=RIM+Vector3(-3.14*fly_in+3.46*fly_out,1.28*fly_in+1.76*fly_out,.56*fly_in-.15*fly_out)
	bird.position.y+=.076*sqrt(fly_in+fly_out)
	bird.rotation=Vector3(peck*.57,lerp_angle(1.74,4.906,smoothstep(2.97,3.61,age))-3.18*smoothstep(5.17,5.86,age),.1*sin(age*6.))
	clip(sparrow,"fly" if age<3.38 or age>5.51 else "idle",age*(.96 if age<5.4 else 1.24))

func loft(j:int,u:float)->Vector3:
	var at:Vector3=Gull.PIER[j]+UP*Gull.REST
	var sec:=clampf(u-.182,.0,6.84)
	var a:=TAU*sec/6.84
	var fly:=sin(.5*a)
	var crouch:=smoothstep(.0,.072,u)*(1.-smoothstep(.099,.212,u))
	var shift:=Vector3(2.682*sin(a)+.63*fly,2.21*fly-.013*crouch,.36*sin(a)+2.627*(1.-cos(a)))
	return at+shift*(1.-smoothstep(6.592,7.025,u))

func post(j:int,t:float,approach:float,knock:float):
	var actor:Dictionary=gulls[j]
	var body:Node3D=actor.body
	var beat:=t+j*2.36
	var age:=knock-.21*j
	if approach<.0 and knock>0.: age=fposmod(t+7.336*j,28.27+j*7.68)-12.03
	var reach:=smoothstep(.025,.216,age)*(1.-smoothstep(6.811,7.138,age))
	var flap:=.299+.498*(1.-smoothstep(.55,1.7,age))+.41*smoothstep(5.52,6.7,age)
	var d:=loft(j,age-.058).direction_to(loft(j,age+.058))
	var heading:=1.377
	var lift:=.0
	if d.length_squared()>.5:
		heading=lerp_angle(heading,atan2(d.x,d.z),reach)
		lift=asin(clampf(d.y,-.51,.646))
	body.position=loft(j,age)
	body.rotation=Vector3(-lift*.58,heading,.327*reach)
	Gull.fly(actor,beat,reach,flap,.616*reach)

# Minnows stay in the water between jumps. Each swims its own route
# round the school and follows the leader out of the surface in turn.
func dart(index:int,t:float,approach:float)->Vector3:
	var age:=fposmod(t-.219*index-.618,6.34)
	var turn:=(age-.34)*TAU/6.34
	var home:=Vector3(9.27+.271*index,SEA,50.714+.156*cos(index*2.398))
	if approach>=.0:
		var near:=Tide.course(.229+index*.021)+Vector3(-1.81,.0,1.16)
		home=near.lerp(home,smoothstep(.412,.931,approach))
	var jump:=clampf(age/.675,.0,1.)
	var height:=-.179+.04*cos(2.*turn+index)+(.391+.014*index)*4.*jump*(1.-jump)
	return home+Vector3(1.148*sin(turn),height,-.641*cos(turn)-.238*sin(turn))

func sea_life(t:float,approach:float,knock:float,nearby:bool):
	for j in gulls.size():
		var actor:Dictionary=gulls[j]
		var g:Node3D=actor.body
		g.visible=nearby
		if not nearby: continue
		if j<2:
			post(j,t,approach,knock)
			continue
		var beat:=t+j*2.36
		var angle:=.213*t+j*.417
		var p:=Vector3(4.+14.*sin(angle),.27+.47*j+.274*sin(beat*1.5),49.+4.*cos(angle)+cos(j)*1.83)
		var coast:=smoothstep(.53,.84,approach) if approach>=.0 else 1.
		if coast<1.:
			var near:=Vector3(8.4-2.58*approach-1.81*(j-3),-1.53+sin(j)*.325+1.45*approach,53.+.59*j)
			p=p.lerp(near,1.-coast)
		var glide:=.064+.693*smoothstep(-.31,.941,cos(beat*1.2))
		var bank:=-.52*sin(angle)
		g.position=p+UP*.024*glide*sin(beat*12.47-1.2)
		g.rotation=Vector3(.026*sin(angle),lerp_angle(-1.14,atan2(14.*cos(angle),-4.*sin(angle)),coast),bank)
		Gull.fly(actor,beat,1.,glide,-bank)
	for i in ducks.size():
		var duck:Node3D=ducks[i].model
		duck.visible=nearby
		if not nearby: continue
		# Chicks bunch up on the outside of a turn and spread into a V
		# behind their mother. They rock in the same swell as the hull.
		var beat:=t+i*1.374
		var a:=.263*t-.394*i+.039*sin(beat*1.17)
		var x:=12.32+(1.69+.085*cos(beat))*cos(a)
		var z:=48.827+(1.146+.097*sin(beat*.71))*sin(a)
		var swell:=.023*sin(.77*x+1.53*z-1.43*t)+.012*cos(2.78*x-1.18*z+t*1.74)
		duck.position=Vector3(x,SEA+.013+.771*swell+.004*sin(5.731*beat),z)
		var angle:=atan2(-1.69*sin(a),1.146*cos(a))
		var dip:=smoothstep(4.13,4.926,fposmod(beat,8.43))*(1.-smoothstep(5.377,6.213,fposmod(beat,8.43)))
		duck.rotation=Vector3(.024*sin(4.14*beat)+.516*dip,angle,.072*cos(5.731*beat))
		clip(ducks[i],"idle",beat)
		if floori(t*1.023+i*.253)!=floori(previous*1.023+i*.253):
			bay.ripple(duck.position-Vector3.BACK.rotated(UP,angle)*.105,t)
	for i in shoal.size():
		var fish:Node3D=shoal[i].model
		fish.visible=nearby
		if not nearby: continue
		var age:=fposmod(t-i*.219-.618,6.34)
		var p:=dart(i,t,approach)
		var d:=dart(i,t-.053,approach).direction_to(dart(i,t+.053,approach))
		var leap:=sin(PI*clampf(age/.675,.0,1.))
		fish.position=p
		fish.rotation=Vector3(-asin(clampf(d.y,-.953,.953)),atan2(d.x,d.z),.193+.518*leap*sin(4.86*age))
		clip(shoal[i],"follow",t*1.072+i*.31,-.38,leap)
		var step:=clampf(t-previous,.0,.18)
		if (age>=.074 and age-step<.074) or (age>=.576 and age-step<.576): bay.ripple(p,t)
	previous=t
