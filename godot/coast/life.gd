extends Node3D
## A flock, a few schools of fish and a sparrow that comes to try the dry basin.
const Kit=preload("res://garden/kit.gd")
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
	bay.reflect(body)
	return {"model":body,"anim":movement,"clip":""}

func clip(actor:Dictionary,name_tag:String,phase:float):
	var movement:AnimationPlayer=actor.anim
	if actor.clip!=name_tag:
		movement.play(name_tag,0.)
		actor.clip=name_tag
	movement.seek(fposmod(phase,movement.current_animation_length),true)

func gull()->Array:
	var n:=k.group(self,"Silver gull")
	var parts:=[n]
	k.ball(n,Vector3.ZERO,Vector3(.089,.094,.228),"fdf2dd")
	k.ball(n,Vector3(.0,.042,.098),Vector3(.077,.082,.084),"fff9ee")
	k.rod(n,Vector3(0,.039,.131),Vector3(0,.031,.194),.012,"eea62f",false)
	for side in [-1.,1.]:
		k.ball(n,Vector3(.032*side,.05,.113),Vector3.ONE*.013,"372117",false)
		var tail:=k.ball(n,Vector3(.024*side,.01,-.114),Vector3(.076,.018,.126),"f5f3eb",false)
		tail.rotation.y=-side*.24
		var elbow:=k.group(n,"Wing",Vector3(.032*side,.016,0))
		var wrist:=k.group(elbow,"Primaries",Vector3(.14*side,.0,.0))
		k.ball(elbow,Vector3(.064*side,0,0),Vector3(.185,.022,.131),"cad4dc")
		for i in 4:
			var feather:=k.ball(wrist,Vector3(side*(.065+.02*i),-.004*i,.036-.026*i),Vector3(.193,.014,.039),"434453" if i>1 else "c2cbd3",false)
			feather.rotation.y=(.22+.058*i)*side
		k.instance_fittings(wrist)
		k.instance_fittings(elbow)
		parts.append([elbow,wrist,side])
	k.instance_fittings(n)
	bay.reflect(n)
	return parts

func setup(kit:Kit,water:Tide):
	k=kit
	bay=water
	sparrow=animal("songbird",1.74)
	sparrow.model.visible=false
	for j in 7: gulls.append(gull())
	for i in 4: ducks.append(animal("duck",.69 if i>0 else 1.05))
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

func wings(parts:Array,time:float,stretch:float,energy:float):
	for i in [1,2]:
		var set_:Array=parts[i]
		var flip:float=set_[2]
		var flap:=.25+sin(time*11.)*energy
		set_[0].rotation=Vector3(.0,flip*(1.-stretch)*1.35,flip*lerpf(-.3,flap,stretch))
		set_[1].rotation=Vector3(.0,flip*(1.-stretch)*.76,flip*(-.42-.32*energy*cos(time*11.)))

func sea_life(t:float,approach:float,knock:float,nearby:bool):
	# Keep a small family together in the lee of the pier.
	for j in gulls.size():
		var parts:Array=gulls[j]
		var g:Node3D=parts[0]
		var a:=t+j*2.36
		if j<2:
			var start:=knock-.21*j
			var f:=clampf(start,0.,4.)
			g.visible=start<4. and nearby
			if not g.visible: continue
			g.position=[Vector3(9.56,-2.467,46.39),Vector3(9.14,-2.362,48.856)][j]+Vector3(.94,1.,.162)*f+Vector3(.419*sin(f*1.63),.144*sin(f*2.),f)
			g.rotation=Vector3(.013,1.27,.14*sin(a*1.4))
			wings(parts,a,smoothstep(0.,.12,f),.79)
		else:
			g.visible=nearby
			if not nearby: continue
			var angle:=.213*t+j*.417
			var p:=Vector3(4.+14.*sin(angle),.27+.47*j+.274*sin(a*1.5),49.+4.*cos(angle)+cos(j)*1.83)
			if approach<1. and approach>=0.:
				p=p.lerp(Vector3(8.4-2.58*approach-1.81*(j-3),-1.53+sin(j)*.325+1.45*approach,53.+.59*j),1.-smoothstep(.53,.84,approach))
			g.position=p
			g.rotation=Vector3(0.,atan2(14.*cos(angle),-4.*sin(angle)) if approach>=.75 or approach<.0 else -1.14,-.25*sin(angle))
			wings(parts,a,1.,.094+.66*maxf(.0,cos(a*1.2)))
	for i in ducks.size():
		var duck:Node3D=ducks[i].model
		duck.visible=nearby
		if not nearby: continue
		var ang:=.263*t-.33*i
		duck.position=Vector3(12.3+2.*cos(ang),SEA-(.056 if i else .078)+.012*sin(2.26*t+i),48.55+1.05*sin(ang)+.193*sin(2.*i+t*.71))
		duck.rotation.y=atan2(-2.*sin(ang),cos(ang))
		clip(ducks[i],"idle",t+i*.23)
		if floori(t*1.16+i*.24)!=floori(previous*1.16+i*.24) and i%2==0: bay.ripple(duck.position,t)
	for i in shoal.size():
		var fish:Node3D=shoal[i].model
		var period:=6.34
		var age:=fposmod(t-i*.25-.618,period)
		fish.visible=age<.66 and nearby
		if not fish.visible: continue
		var step:=age/.66
		var base:=Vector3(8.82+.39*i,SEA,50.03+.22*cos(i)) if approach>.74 or approach<0. else Tide.course(.229+i*.021)+Vector3(-1.81,.0,1.16)
		fish.position=base+Vector3(.74*step,.344*4.*step*(1.-step)-.065,-step*.32)
		fish.rotation=Vector3(lerpf(-1.15,1.15,step),1.93,step*3.88)
		clip(shoal[i],"follow",age*1.37)
		if age<.055 or (age>=.585 and age-(t-previous)<.585): bay.ripple(fish.position,t)
	previous=t
