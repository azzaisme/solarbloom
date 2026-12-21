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
var scale_m:=1.

func canopy(center:Vector3,stage:float,r:float,azimuth:float,sway:float):
	tips.append(center)
	var count:=7 if willow else 8 if slender else 12
	for k in count:
		var a:=azimuth+2.4*k
		var v:=radial(a)
		var lift:=rand(-.16,.98)
		var h:=r*rand(.56,1.03)
		var tint:=hue.lightened(rand(.0,.16))
		if willow:
			var points:=arc(center,center+(v*.48+UP*.63)*h,center+v*h*.84,center+(v*.96-UP*rand(.72,2.16))*h,8)
			var born:=stage+rand(.03,.26)
			for l in 3:
				var ray:=v.rotated(UP,l*2.41)
				blade(center,(ray+UP*rand(.07,.85))*.151,.038,tint,stage+rand(.016,.35),.77,1,.29,.72,3,Vector3.ZERO,sway,.48)
			stem(points,.004,.0015,Color("749637"),born,.78,4,sway,.97,.36)
			for j in range(2,9):
				var origin_time:=born+length_of(points.slice(0,j+1))/.78
				blade(points[j],v*.061-UP*rand(.079,.154),.021,tint,origin_time+.04,.59,1,.087,1.13,3,Vector3.ZERO,lerp(sway,.97,j/8.),.54)
		else:
			var start:=stage+rand(.042,.74)
			var arm:=center+(v+UP*lift)*h*.68
			var eta:=stem([center,arm],.004,.0017,hue.darkened(.37),start,.83,3,sway,sway+.089,.35)
			for j in 3:
				var d:=v.rotated(UP,(j-1)*1.03)
				var aim:=(d+UP*rand(-.56,.89)).normalized()
				if slender: aim=(v+UP*rand(-.13,.13)).normalized()
				var l:=rand(.081,.17)*scale_m
				var tint2:=tint.darkened(rand(.02,.29))
				if cherry and j%2==0:
					tint2=Color(pick(["ba4364","e87a8e","e25276","f3949f"]))
				blade(arm,aim*l,l*(.167 if slender else .38),tint2,eta+rand(.04,.43),rand(.52,1.13),1,.12,sway+.45,3,Vector3.ZERO,sway+.089,.58)
			if cherry and k%2==1:
				var rose:=Color(pick(["ffd5c4","ff9caa","ff79a2"]))
				for j in 5:
					blade(arm,(radial(j*1.257)+UP*.4)*rand(.036,.063),.028,rose,eta+rand(.68,1.05),.51,2,-.13,sway+.19,3,Vector3.ZERO,sway+.089,.51)

# A fine trunk, twisting in sections towards a gap in the canopy.
func grow(p:Vector3,species:String,size:float,angle:float,t0:=.0,form:="standard"):
	shape=form
	slender=species=="pine"
	phase=angle
	cherry=species=="cherry"
	willow=species=="willow"
	scale_m=clampf(size, .476,1.48)
	hue=Color("7ba23f") if willow else Color(pick(["628d31","678c25","79a934","528530","7f9d2d"]))
	var bark:=Color("c4a880") if species=="birch" else Color("674331")
	if slender: hue=Color("276b4d")
	var h:=scale_m*rand(.97,1.32)
	if slender or shape=="columnar": h*=1.32
	elif shape=="fruit": h*=.76
	if willow: h*=.734
	var v:=radial(angle)
	var lean:=.346 if shape=="coastal" else .063
	var trunk:=arc(p-UP*.026,p+h*(UP*.33+v*.146),p+h*(UP*.63-v*(.174 if not slender else .056)),p+h*(UP*.93+v*lean),18)
	stem(trunk,.051*h,.011*h,bark,t0,.63,10,0.,.18)
	# The small nursery leaves emerge before the first fork.
	for j in [2,4,5,6,7,8,10,12]:
		var time:=t0+length_of(trunk.slice(0,j+1))/.63
		var sway:float=.18*j/18.
		var dir:=radial(angle+2.4*j)
		var tip:=trunk[j]+(dir+UP*.74)*(.132 if j>3 else .072)
		var ready:=stem(arc(trunk[j],trunk[j]+dir*.075,tip-UP*.052,tip,4),.011,.004,bark,time,.997,5,sway,.172)
		for a in [-1,0,1]:
			var arm:=dir.rotated(UP,a*1.41)
			var scale_value:=.16 if a else .248
			var tone:=hue.lightened(.22 if a==1 else .053)
			blade(tip,(arm+UP*(.46+.19*a))*scale_value,scale_value*.376,tone,ready,.335,1,.143,.547,5,Vector3.ZERO,.172)
	for j in 6:
		var u:=radial(j*2.4)
		var root:=arc(trunk[1],p+u*.115*h+UP*.046,p+u*.167*h,p+u*.233*h-UP*.024,5)
		stem(root,.035*h,.009*h,bark,t0+.17,.38,6)
	for i in 9:
		var j:=mini(18,8+int(i*1.18))
		var birth:=t0+length_of(trunk.slice(0,j+1))/.63+rand(.06,.34)
		var side:=radial(i*2.4+angle)
		var reach:=rand(.26,.49)*h
		var rise:=rand(.22,.44)*h
		if shape=="umbrella":
			rise=(18-j)*.046*h+.21
			reach*=1.56
		elif shape=="columnar":
			rise*=1.34
			reach*=.47
		elif shape=="coastal": side=(side+v*.78).normalized()
		elif slender:
			rise*=.17
			reach*=1.32-i*.128
		var tip:=trunk[j]+side*reach+UP*rise
		var b:=arc(trunk[j],trunk[j]+(UP*.18+side*.07)*h,tip-UP*.21*h,tip,8)
		stem(b,.021*h,.004*h,bark,birth,.61,7,.18*j/18.,.26)
		for k in 3:
			var joint:=4+k*2
			var a:=b[joint]
			var u:=side.rotated(UP,(k-1)*1.19)
			var end:=a+h*(u*rand(.069,.157)+UP*rand(.06,.151))
			var next:=birth+length_of(b.slice(0,joint+1))/.61+.083
			var ready:=stem(arc(a,a+UP*.066,end-u*.037,end,4),.014*h,.004*h,bark.lightened(.08),next,.47,5,.18+(joint/8.)*.08,.34)
			canopy(end,ready,rand(.16,.228)*scale_m,i+k*3.1,.34)
	if radiant:
		var final_buds:=finish*.714
		for i in tips.size():
			var p0:=tips[i]
			var out:=radial(i*2.415)
			var point:=p0+UP*.171+out*.163
			var start:=final_buds+rand(.0,.61)
			var bud:=stem([p0,point],.005,.002,Color("95aa39"),start,.57,5,.34,.73,.48)
			for j in 5:
				var dir:=radial(j*1.257)
				var tone:=Color("ffe38a") if j%2==0 else Color("ffbd47")
				blade(point,(dir+UP*.44)*.087,.034,tone,bud,.58,7,-.031,1.,4,Vector3.ZERO,.73,.85)
