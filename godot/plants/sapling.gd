extends "res://plants/sprout.gd"
## A tree keeps its original trunk and each fork retains its exact parent.
## Young twigs lengthen first. Buds split into paired leaves, then blossom.
var tips:=PackedVector3Array()
var shape:="standard"
var slender:=false
var radiant:=false
var cherry:=false
var willow:=false
var hue:Color
var phase:=0.
var floor_y:=.0
var scale_m:=1.
# How far a tree outgrows its nursery size. A tall one has a clear trunk and
# carries its crown above the camera, with leaves only a little larger.
var stature:=1.
var buds:=[]
const STAGES=[.0,.42,.64,.83,1.]
# Trees outside the park grow in four steps. Each step is a whole tree in leaf,
# larger than the last and with more boughs. Nothing stands bare in between.
const GROWN=[.3,.5,.7,.86,1.]
# Everything that opens in a step has finished opening by this time.
var curfew:=INF

func drop_origins()->Array:
	var groups:=[]
	for fraction in STAGES:
		var list:=PackedVector3Array()
		for tip in buds:
			if tip[1]+.073<=fraction*finish:list.append(tip[0])
		groups.append(list)
	return groups
var tip_times:=PackedFloat32Array()

# A growing point makes small leaves before the lateral twigs have finished
# extending. Keep their clocks and wind weights at the actual stem joint.
func unfurl(p:Vector3,d:Vector3,t:float,v:float,q:int,apical:=false):
	# Weeping shoots carry their leaves along the hanging strands instead.
	if willow and apical:
		buds.append([p,t+.033])
		return
	var branch:=atan2(d.z,d.x)
	var cluster:=5 if slender else (4 if apical else 3)
	var w:=.162 if slender else (.085 if willow else .361)
	for j in cluster:
		var side:=float(j)*2./(cluster-1.)-1.
		var turn:=sin((q*91+j*17)*.311)
		var angle:=branch+side*(1.047 if slender else 1.843)+turn*.218
		var lift:=(.42+turn*.362 if not slender else -.173+turn*.158)+(.296 if apical else .0)
		var aim:=(radial(angle)+UP*lift).normalized()
		if willow: lift=-.55+turn*.3
		var tint:=hue.lightened(.112+.056*turn if apical else .069+.059*turn)
		var size:=pow(stature,.35)*scale_m*(.128+turn*.03+.026*(1.-absf(side)))
		var stamp:=t+.033+.057*absf(side)+.029*turn
		var takes:=.376+.134*turn
		stamp=minf(stamp,curfew-takes-.02)
		if j==0:buds.append([p,stamp])
		blade(p,aim*size,w*size,tint,stamp,takes,1,.179,v+.398,3,Vector3.ZERO,v,.46)


func canopy(center:Vector3,stage:float,r:float,azimuth:float,sway:float):
	tips.append(center)
	tip_times.append(stage)
	var count:=(9 if willow else 8 if slender else 12)+int((stature-1.)*2.5)
	for k in count:
		var a:=azimuth+2.4*k
		var v:=radial(a)
		var lift:=rand(-.16,.98)
		var h:=r*rand(.599,1.085)
		var tint:=hue.lightened(rand(.0,.16))
		if willow:
			var points:=arc(center,center+(v*.42+UP*.4)*h,center+(v*.98-UP*.1)*h,Vector3(center.x+v.x*.96*h,maxf(floor_y+rand(.2,.42),center.y-rand(1.5,3.7)*h),center.z+v.z*.96*h),16)
			var born:=stage+rand(.03,.26)
			var fall:=maxf(.78,length_of(points)/.6) if radiant else .78
			stem(points,.004,.0015,Color("749637"),born,fall,4,sway,.97,.36)
			for j in range(1,17):
				var origin_time:=born+length_of(points.slice(0,j+1))/fall
				buds.append([points[j],origin_time+.04])
				var leaf_out:=v.rotated(UP,(1.25 if j%2 else -1.25)+rand(-.4,.4))
				blade(points[j],leaf_out*rand(.022,.05)-UP*rand(.06,.1),.0082,tint.darkened(rand(.0,.16)),origin_time+.04,.59,1,.087,1.13,3,Vector3.ZERO,lerp(sway,.97,j/16.),.7)
		else:
			var start:=stage+(rand(.02,.2) if radiant else rand(.042,.74))
			var arm:=center+(v+UP*lift)*h*.72
			var eta:=stem([center,arm],.004,.0017,hue.darkened(.1),start,1.5 if radiant else .83,3,sway,sway+.089,.35)
			var first:=INF
			# A flowering shoot keeps its leaves low, clear of its flowers.
			var flowering:=cherry and k%3!=0
			for j in (1 if flowering else 5):
				# Leaves clothe the shoot from its middle to the tip.
				var seat:=center.lerp(arm,[.42 if not flowering else .24,.62,.8,.94,1.][j])
				var d:=v.rotated(UP,[1.25,-1.2,.9,-.8,.0][j]+rand(-.2,.2))
				var aim:=(d+UP*rand(-.6,.55)).normalized()
				if slender: aim=(v+UP*rand(-.13,.13)).normalized()
				var l:=rand(.088,.142)*scale_m*pow(stature,.35)
				var tint2:=tint.darkened(rand(.02,.29))
				var born:=eta+(rand(.02,.15) if radiant else rand(.04,.43))
				var takes:=rand(.36,.5) if radiant else rand(.52,1.13)
				born=minf(born,curfew-takes-.02)
				first=minf(first,born)
				blade(seat,aim*l,l*(.167 if slender else .37),tint2,born,takes,1,.12,sway+.45,3,Vector3.ZERO,sway+.089,.58)
			buds.append([arm,first])
			if flowering:
				# Whole flowers: one ahead, two beside it and one lower down.
				var ahead:=(v+UP*lift).normalized()
				for j in 4:
					var size:float=.036*pow(stature,.35)*scale_m*[1.15,1.,.9,.95,.75][j]*rand(.82,1.18)
					var seat:Vector3=center.lerp(arm,[1.,.9,.86,.62,.55][j])
					var turn:float=[.0,1.25,-1.3,1.7,-1.6][j]
					var face:Vector3=ahead if j==0 else (v.rotated(UP,turn+rand(-.2,.2))+UP*rand(-.2,.8)).normalized()
					var heart:Vector3=seat+face*size*.8
					var opens:=minf(eta+rand(.3,.7),curfew-.85)
					stem([seat,heart],.0032,.0024,hue.darkened(.1),eta,.83,3,sway+.07,sway+.089,.35)
					flower(heart,face,size,Color(pick(["f9aabd","fcbfcc","f596ae","fdd0d9"])),opens,.2,sway+.1,.43,true)

# A fine trunk, twisting in sections towards a gap in the canopy.
func grow(p:Vector3,species:String,size:float,angle:float,t0:=.0,form:="standard"):
	shape=form
	# Small leaves and flowers can simplify sooner than the big ones in a bed.
	detail=.0022*clampf(size,.4,1.)
	spread=2.6
	slender=species=="pine"
	phase=angle
	cherry=species=="cherry"
	willow=species=="willow"
	scale_m=clampf(size, .476,1.48)
	hue=Color("7ba23f") if willow else Color(pick(["72891f","7a8f20","8a9f26","668325","8d9826"]))
	var bark:=Color("c4a880") if species=="birch" else Color("674331")
	if slender: hue=Color("276b4d")
	if willow: bark=Color("77634b")
	floor_y=p.y
	var h:=scale_m*rand(.97,1.32)*stature
	var tall:=stature>1.3 and not willow and shape!="fruit"
	var pace:=.63*stature
	var limb:=.61*stature
	if slender or shape=="columnar": h*=1.32
	elif shape=="fruit": h*=.76
	if willow: h*=.734
	var v:=radial(angle)
	var lean:=.346 if shape=="coastal" else .063
	var trunk:=arc(p-UP*.026,p+h*(UP*.33+v*.146),p+h*(UP*.63-v*(.174 if not slender else .056)),p+h*(UP*.93+v*lean),18)
	# Wood never leaves a joint thicker than the wood it grows from.
	var butt:=(.072 if willow else .051)*h
	var crest:=.016*h
	stem(trunk,butt,crest,bark,t0,pace,12,0.,.18)
	# The small nursery leaves emerge before the first fork.
	for j in [2,4,5,6,7,8,10,12]:
		if tall and j<12: continue
		var time:=t0+length_of(trunk.slice(0,j+1))/pace
		var sway:float=.18*j/18.
		var dir:=radial(angle+2.4*j)
		var tip:=trunk[j]+(dir+UP*.74)*(.132 if j>3 else .072)
		var ready:=stem(arc(trunk[j],trunk[j]+dir*.075,tip-UP*.052,tip,4),.011,.004,bark,time,.997,5,sway,.172)
		buds.append([tip,ready])
		for a in [-1,0,1]:
			var arm:=dir.rotated(UP,a*1.41)
			var scale_value:=(.16 if a else .248)*(.6 if tall else 1.)
			var tone:=hue.lightened(.22 if a==1 else .053)
			blade(tip,(arm+UP*(.46+.19*a))*scale_value,scale_value*(.085 if willow else .376),tone,ready,.335,1,.143,.547,5,Vector3.ZERO,.172)
	# The trunk flares into roots of different lengths. Each one goes down into
	# the ground before it has thinned out, so no tip lies on the surface.
	for j in 7:
		var u:=radial(angle+j*TAU/7.+rand(-.27,.27))
		var far_out:=rand(.085,.135)*h
		var root:=arc(trunk[2],p+u*.045*h+UP*.05*h,p+u*far_out*.72+UP*.012*h,p+u*far_out-UP*.045*h,6)
		stem(root,.036*h,.021*h,bark,t0+.17,.38*stature,7)
	var later:=[]
	if radiant: canopy(trunk[18],t0+length_of(trunk)/pace,rand(.19,.24)*scale_m*pow(stature,.8),angle,.2)
	# The leader is in leaf all the way up, not only at its tip.
	if radiant and tall: canopy(trunk[15],t0+length_of(trunk.slice(0,16))/pace,rand(.15,.19)*scale_m*pow(stature,.8),angle+1.1,.16)
	for i in 9:
		var j:=mini(18,8+int(i*1.18)) if not tall else 10+int(i*.98)
		# The last bough is the trunk itself, carrying on past its other forks.
		var top:=i==8
		if top: j=18
		# The coastal and orchard forms share a stool, with three leaders
		# separating near the ground and reaching one shared crown.
		var leader:=shape in ["fruit","coastal"] and i%3==0
		if leader:j=3 if shape=="fruit" else 4
		var birth:=t0+length_of(trunk.slice(0,j+1))/pace+rand(.06,.34)
		var side:=radial(i*2.4+angle)
		var reach:=rand(.26,.49)*h
		var rise:=rand(.22,.44)*h
		if shape=="umbrella":
			rise=(18-j)*.046*h+.21
			reach*=1.56
		elif shape=="columnar":
			rise*=1.34
			reach*=.47
		elif shape=="coastal":
			side=(side+v*1.28).normalized()
			if leader:rise=h*.82
		elif shape=="fruit" and leader:
			rise=h*.884
			reach=h*.321
		elif slender:
			rise*=.17
			reach*=1.32-i*.128
		var tip:=trunk[j]+side*reach+UP*rise
		var along:=trunk[maxi(0,j-1)].direction_to(trunk[mini(j+1,18)])
		var b:=arc(trunk[j],trunk[j]+(along*.17+side*(.0 if top else .03))*h,tip-UP*.21*h,tip,16)
		var thick:=minf((.038 if leader else .021)*h,.84*lerpf(butt,crest,j/18.))
		if top: thick=crest
		stem(b,thick,.005*h,bark,birth,limb,12 if top else 9,.18*j/18.,.26,1.,.0 if top else -.34*thick)
		for joint in [2,4,6,8]:
			var v0:=lerpf(.18*j/18.,.26,joint/8.)
			unfurl(b[joint*2],side,birth+length_of(b.slice(0,joint*2+1))/limb,v0,i*11+joint,joint==8)
		if radiant: canopy(tip,birth+length_of(b)/limb,rand(.17,.23)*scale_m*pow(stature,.8),i*1.7,.26)
		for k in 3:
			# Later steps bring their boughs with them, leaves and all.
			if radiant and k!=1:
				later.append([i,k,j,b,side,thick])
				continue
			var joint:=4+k*2
			var a:=b[joint*2]
			var u:=side.rotated(UP,(k-1)*1.19)
			var end:=a+h*(u*rand(.069,.157)+UP*rand(.06,.151))
			var next:=birth+length_of(b.slice(0,joint*2+1))/limb+.083
			var w:=lerpf(.18*j/18.,.26,joint/8.)
			var ready:=stem(arc(a,a+UP*.066,end-u*.037,end,6),minf(.014*h,.86*lerpf(thick,.005*h,joint/8.)),.003*h,bark.lightened(.08),next,.47*stature,6,w,.34)
			unfurl(end,u,ready,.34,i*3+k,true)
			canopy(end,ready,rand(.16,.228)*scale_m*pow(stature,.8),i+k*3.1,.34)
	var whole:=maxf(finish,3.5)/STAGES[1]
	for row in later:
		var i:int=row[0]
		var k:int=row[1]
		var b:PackedVector3Array=row[3]
		var side:Vector3=row[4]
		var step:=1 if k==0 else 2
		curfew=t0+whole*STAGES[step+1]
		var joint:=4+k*2
		var a:=b[joint*2]
		var u:=side.rotated(UP,(k-1)*1.19)
		var end:=a+h*(u*rand(.09,.18)+UP*rand(.05,.15))
		var w:=lerpf(.18*row[2]/18.,.26,joint/8.)
		var ready:=stem(arc(a,a+UP*.066,end-u*.037,end,6),minf(.014*h,.86*lerpf(row[5],.005*h,joint/8.)),.003*h,bark.lightened(.08),t0+whole*STAGES[step]+rand(.0,.12),1.3*stature,6,w,.34)
		unfurl(end,u,ready,.34,i*3+k,true)
		canopy(end,ready,rand(.17,.235)*scale_m*pow(stature,.8),i+k*3.1,.34)
	curfew=INF
	if shape=="fruit" and cherry:
		var fruit_at:=(whole*STAGES[2] if radiant else finish*.648)
		var pigment:=Color("cc2340") if hue.r>.39 else Color("e55822")
		for i in range(0,tips.size(),2):
			var p0:=tips[i]
			for hand in [-1.,1.]:
				var dir:=radial(i*.708)*float(hand)
				var end:=p0-UP*.142+dir*.061
				var then:=maxf(tip_times[i]+.076,fruit_at+.113*sin(i))
				var ready:=stem([p0,end],.005,.002,Color("5b7d25"),then,.519,5,.34,.52,.42)
				fruit(end,-UP*.082,.044,pigment,ready,.49,.52,-.096)
		finish=maxf(finish,fruit_at+1.12)
	if radiant:
		var final_buds:=t0+whole*STAGES[3]
		for i in tips.size():
			var p0:=tips[i]
			var out:=radial(i*2.415)
			var point:=p0+(UP*.115+out*.1)*(1. if stature==1. else 1.15)
			var start:=maxf(tip_times[i]+.047,final_buds+rand(.0,.3))
			var bud:=stem([p0,point],.005,.002,Color("95aa39"),start,.57,5,.34,.73,.48)
			buds.append([point,bud])
			for hand in [-1.,1.]:
				var dir:Vector3=out.rotated(UP,hand*1.123)
				blade(point,(dir-UP*.34)*.08,.024,hue.lightened(.12),bud,.366,1,.118,.868,3,Vector3.ZERO,.73,.765)
			var tone:=Color(pick(["fdd0d9","fbe3e6","f9aabd"] if cherry else ["ffd65c","ffc93d","ffe38a"]))
			if not slender: flower(point,(UP+out*.6).normalized(),rand(.04,.062),tone,bud,.45,.73,.42,true)
		# The steps are shares of the whole, so the whole has to be exact.
		finish=whole
