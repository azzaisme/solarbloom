extends "res://plants/meadow.gd"

func reeds(p:Vector3,when:float):
	var green:=Color(pick(["7da534","a5bf47","6b9a3a","95b734"]))
	for j in 18:
		var d:=radial(j*2.4)
		var a:=p+d*rand(.013,.11)
		var aim:=UP*rand(.18,.53)+d*rand(.035,.17)
		blade(a,aim,rand(.009,.022),green.darkened(rand(.0,.24)),when+rand(.0,.42),rand(.61,1.48),3,.082,.84,5)
	for j in 4:
		var d:=radial(j*2.4)
		var tip:=p+d*rand(.031,.164)+UP*rand(.37,.59)
		var start:=when+rand(.21,.77)
		var ready:=stem(arc(p,p+UP*.24,tip-UP*.128,tip,8),.0065,.0036,green,start,.46,5,.0,.8,.43)
		var down:=tip.direction_to(p)
		var shoot:=PackedVector3Array([tip,tip-down*.009,tip-down*rand(.069,.145)])
		var at:=stem(shoot,.011,.018,Color("8e532a"),ready,.21,8,.8,1.,.42)
		stem([shoot[-1],shoot[-1]-down*.012],.018,.002,Color("be853f"),at,.23,8,1.,1.,.3)
		blade(shoot[-1],-down*.052,.0043,Color("eebb70"),at+.07,.39,3,.0,1.,3,Vector3.ZERO,1.)

func lotus(p:Vector3,birth:float,angle:float,r:float,flower:bool,bed:float):
	var v:=radial(angle)
	var a:=p-v*.085
	a.y=bed-.012
	var bottom:=a+v*.017+UP*.117
	# A stalk comes from the bed and reaches the surface before a pad or
	# flower appears. Each radius has its own curled margin and veins.
	var at:=stem(arc(a,bottom,p+v*.045-UP*.15,p,9),.005,.0035,Color("65982d"),birth,.46,4)
	const SEGMENTS=72
	const RINGS=7
	var col:=Color(pick(["56893e","71a63f","478448","6f9c38"]))
	var start:=positions.size()
	blades+=1
	# The two lips of the notch curl toward one another. The main surface
	# is a shallow cup, with the high points restricted to the outer edge.
	for j in SEGMENTS+1:
		var yaw:=float(j)/SEGMENTS
		var alpha:=angle+.135+yaw*(TAU-.27)
		var d:=radial(alpha)
		var lobe:=sin(TAU*yaw*3.+angle)
		var ripple:=sin(TAU*yaw*11.+angle*.6)
		var rad:=r*(.993-.062*cos(yaw*TAU)+.038*lobe+.008*ripple)
		var rim:=.003*(1.2+sin(5.*yaw*TAU))+.00066*ripple
		var lip:=1.-smoothstep(.0,.053,minf(yaw,1.-yaw))
		for k in RINGS+1:
			var f:=float(k)/RINGS
			var rise:=.0021*f-.0012*sin(PI*f)+f*f*f*(rim+.003*lip)
			var center:=p+d*rad*f+UP*rise
			var slope:=(.0021-.00377*cos(PI*f)+3.*f*f*(rim+.003*lip))/rad
			var n:=(UP-slope*d+.024*lobe*radial(alpha+PI*.5)).normalized()
			var tone:=col.lerp(Color("bed763"),.25*f*f+.11*lip).darkened(.19*(1.-f))
			add(center,n,tone,Vector2(yaw*2.-1.,f),p,at+.153*absf(2.*yaw-1.),d.cross(UP),.973,4.,.0,.48,.6)
			var idx:=start+j*(RINGS+1)+k
			if k>0 and j>0: quad(idx-RINGS-2,idx-RINGS-1,idx,idx-1)
	if not flower: return
	var top:=p+v*.06+UP*.037
	var b:=stem(arc(p,p+UP*.022,p+v*.05,top,6),.0056,.0045,Color("83a148"),at+.33,.19)
	# The bud emerges whole. Petals along the outside lower first, and the
	# last small whorl cups the pollen as the frog approaches.
	for layer in 4:
		var petals_in_layer:=11-layer
		for j in petals_in_layer:
			var heading:=angle+.52*layer+j*TAU/petals_in_layer
			cupped_petal(top,heading,b+.021*layer+.027*sin(heading*3.),layer)
	for j in 21:
		var h:=radial(j*2.4)
		var tip:=top+UP*(.039+.012*sin(j*7.446))+h*(.011+.006*cos(j*2.4))
		var ready:=stem([top,tip],.0019,.00145,Color("ffbd3a"),b+.45,.105,5)
		stem([tip,tip+UP*.0044,tip+UP*.0053],.0032,.001,Color("ffdd7a"),ready,.064,6)

func cupped_petal(p:Vector3,angle:float,at:float,layer:int):
	const STRIPS=8
	const LENGTH=12
	var dir:=radial(angle)
	var hinge:=dir.cross(UP)
	var size:=.113-.013*layer
	var slope:=.136+.283*layer+.037*sin(angle*5.1)
	var aim:=(dir*cos(slope)+UP*sin(slope)).normalized()
	var plane:=hinge.cross(aim)
	var start:=positions.size()
	var base_col:=Color(["c43869","e45a89","f7879c","ffbb9a"][layer])
	var tip_col:=Color(["ff98af","ffd1da","ffecdd","fff5d8"][layer])
	var span:=1.16+.172*layer+.057*sin(angle*4.)
	petals+=1
	for step in LENGTH+1:
		var t:=.5-.5*cos(PI*step/LENGTH)
		var width:=size*.336*pow(maxf(0.,sin(PI*t)),.697)*(.72+.48*t)
		var cup:=size*(.16*t*t-.265*t*(1.-t))
		var axis:=aim+plane*(.85*t-.265)
		for cross_i in STRIPS+1:
			var j:=2.*cross_i/STRIPS-1.
			var rim:=j*j*(.49-.33*t)
			var q:=p+aim*(t*size)+plane*(cup+width*rim)+hinge*(j*width)
			var n:=(hinge.cross(axis)-hinge*j*(.98-.66*t)).normalized()
			var pigment:=base_col.lerp(tip_col,smoothstep(.08,1.,t)*.89+.108*j*j)
			add(q,n,pigment,Vector2(j,t),p,at,hinge,span,8.,.028*t,.21,.44)
			if step>0 and cross_i>0:
				var idx:=start+step*(STRIPS+1)+cross_i
				quad(idx-STRIPS-2,idx-1,idx,idx-STRIPS-1)
	finish=maxf(finish,at+span+1.)
