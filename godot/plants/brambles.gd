extends "res://plants/climber.gd"
## Each hank has its own runner from a surviving root. The terminal tips
## release first when the gardener eases the knot. Small flowers take the
## places of the old branches along the open path.
const X=Vector3.RIGHT
const Z=Vector3.BACK
const RINDS=["693e2c","7b4832","664435","845237","70472e"]

func shoot(base:Vector3,tip:Vector3,birth:float,side:float,paint:Color):
	var a:=base+UP*rand(.063,.286)+X*side*rand(.034,.192)
	var twig:=arc(base,a,a.lerp(tip,.625),tip,8)
	stem(twig,.019,.001,paint.lightened(.048),birth,1.76,5,.018,.082)
	var v:=twig[4]
	stem([v,v+Z*rand(-.068,.061)+UP*.136],.01,.001,paint,birth+.19,.96,4,.026,.085)

func knot(width:float,thick:bool):
	for side in [-1.,1.]:
		for i in 13 if thick else 10:
			var depth:=rand(-.213,.218)*(2.17 if thick else 1.)
			var root:=Vector3(side*width*rand(.894,1.062),-.073,depth)
			var s:=rand(.0,.33)
			var top:=rand(.58,1.398)
			var bend:=Vector3(side*width*.761,top*.827,depth+rand(-.25,.25))
			var hook:=Vector3(-side*rand(.087,.641),top,depth+rand(-.12,.12))
			var path:=arc(root,bend,Vector3(.0,top*.612,depth+.19),hook,17)
			for j in range(1,path.size()):
				var q:=j/17.
				path[j].y+=.146*sin(q*9.41+float(i))*(1.-q*.31)*smoothstep(.0,.24,q)
				path[j].z+=cos(q*11.743+float(i)*.724)*.112
			for j in range(1,path.size()):
				var inward:=1.-smoothstep(.19,.498,absf(path[j].x))
				path[j].z*=1.-.81*inward
			var tint:=Color(pick(RINDS))
			stem(path,rand(.052,.118),.006,tint,s,2.5,7,.0,.056)
			var t:=s
			for j in range(1,path.size()):
				t+=path[j].distance_to(path[j-1])/2.5
				if j<4 or j>15: continue
				var p:=path[j]
				var v:=Vector3(rand(-.36,.23),rand(.04,.268),rand(-.087,.083))
				if j%3==0:
					shoot(p,p+v*rand(1.02,1.67),t,side,tint)
				else:
					stem([p,p+v*.28],.015,.0,tint.lightened(.143),t,1.17,5,.0,.027)
		# A last cane clutches the binding at the centre.
		var p:=Vector3(side*width,.0,.205)
		stem(arc(p,p+UP*.943,Vector3(side*.356,.87,.139),Vector3(.0,.728,.246),14),.061,.031,Color("95582b"),.218,1.612,9)

func patch(width:float,depth:float):
	for side in [-1.,1.]:
		var x:float=width*side
		for m in 12:
			var off:=rand(-depth,depth)
			var p:=Vector3(x+side*rand(-.127,.109),.017,off)
			var t:=rand(.1,.442)+.527*absf(off)
			var size:=rand(.216,.584)
			var color:=Color(pick(["fff3c2","ff9674","f497cb","f4d053"]))
			var branch:=arc(p,p+UP*.154,p+UP*size-X*side*.119,p+UP*size+Z*rand(.05,.176),8)
			stem(branch,.012,.002,STEM,t,.806,6,.021,.231)
			for j in range(1,8):
				var leaf:=radial(m*1.79+j*2.4)
				leaflet(branch[j],leaf+UP*rand(.016,.91),t+size*j/6.,rand(.103,.291),.23,.026)
			daisy(branch[8],t+size/.806,rand(.067,.129),color)
			if m%2==0: spiral(branch[3],UP,Vector3(side,0,0),t+.428,.309)
