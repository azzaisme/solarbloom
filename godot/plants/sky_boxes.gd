extends "res://plants/climber.gd"
## The cuttings Atlas takes up are planted in pairs. Nodes bloom in
## order up a stem. Other shoots turn over the sill and trail below it.
const X=Vector3.RIGHT
const Z=Vector3.BACK
func grow_box(p:Vector3,petals:Array,delay:float):
	for i in 8:
		var root:=p+X*(.102*i-.357)+Z*rand(-.064,.043)
		var start:=delay+.152*absf(3.5-i)
		if i in [0,3,7]:
			var prev:=root
			var drop:=rand(.372,.813)
			var skew:=rand(-.19,.196)
			var t:=start
			for j in 9:
				var s:=(j+1.)/9.
				var to:=root+Vector3(s*skew+.06*sin(7.*s),sin(PI*minf(1.,s*2.))*.154-drop*s*s,.187*smoothstep(.0,.348,s)+.023*s)
				t=stem([prev,to],.009-.006*s,.008-.006*s,STEM,t,.347,5,.023,.107)
				var side:=-1. if j%2==1 else 1.
				leaflet(to,Vector3(side*.76,-s*.821+.38,.531),t,rand(.086,.148)*(1.-s*.233),.071+.26*s)
				prev=to
			if i==3: spiral(prev,Vector3.DOWN,Z,t,.096)
		var toward:=(UP*.86+Z*rand(-.291,.514)+X*rand(-.45,.45)).normalized()
		var tall:=rand(.164,.412)
		var arc_path:=arc(root,root+UP*.084,root+toward*tall*.58,root+toward*tall,6)
		var end:=stem(arc_path,.008,.002,STEM,start,.231,5,.0,.236)
		for j in range(1,6):
			var dir:=Vector3(-1. if j%2 else 1.,rand(.273,1.04),rand(-.689,.91))
			leaflet(arc_path[j],dir,lerpf(start,end,j/6.),rand(.076,.157),.23)
		if i%3!=2:
			daisy(arc_path[6],end+.26,rand(.056,.089),Color(pick(petals)),.323)
