extends "res://plants/hedge.gd"
## Planting for ledges and walls. Each piece sits at the lip of a planter with
## the wall behind it, faces +Z, and is just under one square wide.
const VINE=["4c7f2c","5f9433","3f7030","76a53a","558a35"]
const PINKS=["f0569c","e8408c","ff7fb4","f79ac4"]

func hang(kind:String):
	solid=false
	detail=.0016
	match kind:
		"curtain":
			cushion(56)
			for i in 9: trail((i-4)*.105+rand(-.03,.03),rand(.3,.95),i)
		"blossom":
			cushion(44)
			for i in 7: trail((i-3)*.13+rand(-.03,.03),rand(.2,.55),i)
			for i in 26: spray(i)
		"climber": climber()
		"shrub": leaves_on(Vector3(.36,.34,.36),false,300,.125)

# A low mass of leaves along the soil, spilling a little over the front.
func cushion(count:int):
	for i in count:
		var a:=i*2.39996
		# Most of it faces out. The rest covers the back, for a lip seen from above.
		var out:=Vector3(sin(a)*.5,rand(.15,1.),(cos(a) if i%3==0 else absf(cos(a)))*.9).normalized()
		var at:=Vector3(((i+.5)/count-.5)*.88,.05,.06)+out*rand(.04,.1)
		blade(at,(out+UP*.2).normalized()*rand(.1,.17),.048,Color(pick(VINE)).lightened(rand(.0,.14)),.1+rand(.0,.5),.7,1,.2,.3,3,Vector3.ZERO,.08,.6)

func trail(x:float,long:float,i:int):
	var path:=PackedVector3Array()
	for j in 9:
		var u:=j/8.
		path.append(Vector3(x+.035*sin(u*5.+i*1.9),.06*(1.-u)-long*u*u*(1.6-.6*u),.07+.12*sin(minf(1.,u*2.2)*PI*.5)+.02*sin(u*7.+i)))
	var born:=.3+rand(.0,.4)
	stem(path,.0055,.002,Color("76852f"),born,.7,5,.0,.35,.8)
	for j in range(1,9):
		for side in [-1.,1.,.0]:
			var at:=path[j] if side!=.0 else path[j].lerp(path[j-1],.5)
			var way:=Vector3((side if side!=.0 else rand(-.5,.5))*rand(.5,1.),rand(-.7,-.1),rand(.35,.9)).normalized()
			blade(at,way*rand(.1,.17)*lerpf(1.1,.75,j/8.),.052,Color(pick(VINE)).lightened(.12*j/8.),born+.09*j,.5,1,.22,.3+.3*j/8.,3,Vector3.ZERO,.05+.3*j/8.,.65)

func spray(i:int):
	var u:=rand(.0,1.)
	var out:=Vector3(rand(-.5,.5),rand(-.1,.9)*(1.-u)+.1,1.).normalized()
	var at:=Vector3(rand(-.42,.42),.13-u*.48,.15+.06*sin(u*PI))
	flower(at,out,rand(.055,.085),Color(PINKS[i%4]),.9+rand(.0,.7),.17,.3)

# Ivy that has gone up a wall from one floor to the next.
func climber():
	for i in 4:
		var path:=PackedVector3Array()
		var x:=(i-1.5)*.1
		for j in 12:
			var u:=j/11.
			path.append(Vector3(x*(1.+.5*u)+.05*sin(u*8.+i*2.3),1.08*u,.02+.008*sin(u*21.+i)))
		stem(path,.011,.004,Color("6a5a34"),.06*i,.8,5)
		for j in 12:
			for m in 3:
				var way:=Vector3(rand(-1.,1.),rand(-.5,.7),rand(.25,.6)).normalized()
				blade(path[j]+Vector3(rand(-.05,.05),rand(-.04,.04),.012),way*rand(.09,.15),.048,Color(pick(VINE)).darkened(rand(.0,.12)),.1+.1*j+.05*m,.5,1,.18,.16,3,Vector3.ZERO,.03,.6)
