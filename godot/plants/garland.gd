extends "res://plants/climber.gd"
## One long runner and a lighter counter-twining shoot. Each offshoot
## inherits the time its parent crossed the node, including on the turns.
const X=Vector3.RIGHT
const Z=Vector3.BACK
const PALETTE=["fce7b3","ffac94","fff3b9","efa8ce"]
var length:=.0

func shoot(p:Vector3,along:Vector3,when:float,colour:Color):
	var last:=p+along*.172+UP*.041
	var pts:=arc(p,p+along*.121+UP*.031,last+UP*.116,last,10)
	var arrived:=stem(pts,.0057,.0026,STEM,when,.397,5,.03,.172)
	for i in 3:
		var d:=along.rotated(UP,.76 if i%2 else -.864)
		leaflet(pts[2+i*3],d-UP*rand(.1,.58),when+.145*i,.107,.148)
	daisy(last,arrived,.056,colour,.189)

func run(rise:float,side:float,variant:int,delay:float,old:bool):
	var fine:=side<.0
	var high:float=rise*(.93 if fine else 1.)
	var pts:=PackedVector3Array()
	var travel:=PackedFloat32Array()
	var seed_angle:=side*.538*variant+(2.33 if fine else .0)
	var turns:float=(1.011 if old else 2.25 if fine else 2.817)*side
	for j in 117:
		var u:=j/116.
		var h:=high*u
		var a:float=seed_angle+TAU*turns*(u+sin(7.*u)*.023)
		var outward:=Z.rotated(UP,a)
		var rho:=lerpf(.065,.042,smoothstep(.109,.164,h)) if old else lerpf(.13,.057,smoothstep(.176,.343,h))+.011*(1.-smoothstep(.071,.115,h))
		rho+=.008*(.51+.49*cos(u*11.6))+.071*smoothstep(.891,.988,u)
		if fine:rho+=.018
		var spot:=UP*h+outward*rho
		travel.append(.0 if j==0 else travel[j-1]+spot.distance_to(pts[-1]))
		pts.append(spot)
	var speed:=travel[-1]/(2.13 if old else 2.928 if fine else 2.71)
	length+=travel[-1]
	var last:=stem(pts,.008 if fine else .017,.004 if fine else .008,Color("618033") if fine else Color("48592b"),delay,speed,7,.004,.019)
	var gap:=.0
	for j in range(2,pts.size()):
		var p:=pts[j]
		var away:=(p*Vector3(1,0,1)).normalized()
		var when:=delay+travel[j]/speed
		if not fine:tip_track.append(Vector4(p.x,p.y,p.z,when))
		gap-=travel[j]-travel[j-1]
		if gap>.0:continue
		gap=rand(.027,.041) if old else rand(.073,.105) if fine else rand(.043,.074)
		# Train the side above the footholds away from the climber.
		if variant==1 and p.y>.29 and away.z>.482:continue
		var d:=away.rotated(UP,.809 if joins%2 else -.789)
		if variant==1 and p.y>.29 and d.z>.55:d.z=-.19
		var size:=rand(.061,.109) if fine or old else rand(.092,.157)
		leaflet(p,d-UP*rand(-.163,.826),when+.037,size,.018,.064 if fine else .0)
		if j%4==1:leaflet(p,away-UP*rand(.16,.82),when+.051,size*.7,.032)
		if joins%5==2:
			spiral(p,(pts[j]-pts[j-1]).normalized(),away,when+.087,.179)
		if j>19 and j<103 and joins%7==1 and not old:
			shoot(p,away,when+.016,Color(PALETTE[variant]))
	# A raceme bends under the lantern without entering the glass.
	var out:=(pts[-1]*Vector3(1,0,1)).normalized()
	if variant==1:out=(out-X*.503-Z*1.039).normalized()
	var hold:=pts[-1]+out*.111
	var hook:=arc(pts[-1],pts[-1]+out*.081+UP*.041,hold+UP*.038,hold,9)
	var hook_time:=stem(hook,.006,.0031,STEM,last,.43,5,.019,.11)
	if not old:raceme(hold,hook_time,.238 if fine else .322,.034*.5*side)
	else:daisy(hold,hook_time,.053,WHITE,.107)
