extends "res://plants/sprout.gd"
## A bed shares one mesh and one biological clock, from 0 to 10. Fruits,
## panicles and pods take their time from the stem actually supporting them.
const X=Vector3.RIGHT
const Z=Vector3.BACK
var green:Color
var pigment:Color
var kind:String
var flowers:=0
var fruit_count:=0
var trained:=false

# A tapered, ribbed surface for fruit, roots, seeds and flower centres. Axis
# runs from the petiole towards the blossom end. Negative taper makes a pear.
func fruit(p:Vector3,axis:Vector3,width:float,c:Color,birth:float,span:float,sway:float,taper:=.0,ribs:=.0):
	fruit_count+=1
	var dir:=axis.normalized()
	var right:=dir.cross(X if absf(dir.x)<.81 else UP).normalized()
	var depth:=dir.cross(right)
	var sides:=32 if ribs>.0 else 14 if width>.027 else 8
	var rings:=9 if width>.027 else 5
	var base:=positions.size()
	for j in rings+1:
		var f:=float(j)/rings
		var z:=.5-.5*cos(f*PI)
		for i in sides:
			var a:=TAU*i/sides
			var out:=right*cos(a)+depth*sin(a)
			var r:=maxf(.0,sin(f*PI))*(1.+(1.-2.*z)*taper)*(1.+ribs*cos(a*8.))
			var at:=p+axis*z+out*r*width
			var n:=(out*r+dir*(2.*z-1.)*width*2./axis.length()).normalized()
			var blush:=c.lightened(.12*maxf(.0,n.y)).darkened(.26*maxf(.0,-n.y)+ribs*(1.-cos(8.*a)))
			add(at,n,blush,Vector2(float(i)/sides,f),p,birth,dir,span,9.,sway,.09,.18)
			if j:
				var index:=base+j*sides+i
				var next:=base+j*sides+(i+1)%sides
				quad(index-sides,index,next,next-sides)

func corolla(p:Vector3,normal:Vector3,r:float,c:Color,start:float,sway:float,count:=8):
	flowers+=1
	var n:=normal.normalized()
	var right:=n.cross(Z if absf(n.z)<.86 else X).normalized()
	var axis:=n.cross(right)
	for j in count:
		var angle:=TAU*j/count
		var ray:=right*cos(angle)+axis*sin(angle)
		var pick_tint:=c.lightened(.12*absf(sin(j*4.)))
		blade(p,ray*r+n*r*(.16+.14*sin(j*2.4)),r*(.176 if count>12 else .329),pick_tint,start+.17*sin(angle),1.22,2,-.064,sway,5,ray.cross(n),sway,.24)
	var eye:=r*(.44 if count>12 else .305)
	fruit(p,n*eye*.79,eye,Color("723017") if count>12 else Color("fcb728"),start-.235,.72,sway)
	if count>12:
		for j in 25:
			var a:=2.4*j
			var b:=sqrt(float(j)/25.)
			var at:=p+(right*cos(a)+axis*sin(a))*b*eye*.978+n*eye*(.62-.28*b*b)
			fruit(at,n*.009,.005,Color("b26417") if j%2 else Color("e99913"),start+.72+.04*j,.55,sway)

func rosette(p:Vector3,a:float,extent:float,y:float,delay:float):
	var ball:=kind=="lettuce"
	var kale:=kind=="seaKale"
	var total:=22 if ball or kale else 9
	# A pair emerges for each root. Later the true leaves unfurl in a whorl.
	var seedling:=p+UP*.058
	stem([p,seedling],.006,.004,green,delay,.157,5)
	for side in [-1.,1.]:
		blade(seedling,radial(a)*.077*side+UP*.024,.034,green.lightened(.22),delay+.342,.692,1,.131,.07)
	if kind=="radish": fruit(p+UP*.07,-UP*.122,.062,pigment,4.36,5.4,.0,.24)
	if kind=="potato":
		for j in 3:
			fruit(p+radial(a+j*2.09)*.065+UP*.037,-UP*.091,.052,pigment,5.7+j*.42,3.31,.0)
	for j in total:
		var k:=float(j)/total
		var ray:=radial(a+2.39996*j)
		var rr:=extent*rand(.87,1.06)*(1.-k*(.83 if ball else .48))
		var h:=y*(.51+.69*k)*rand(.91,1.13)
		var c:=green.lerp(pigment,k*.71) if kale or ball else green.lightened(.24*k)
		var point:=p+UP*(.031 if kind=="radish" else .003)
		blade(point,ray*rr+UP*h,rr*(.606 if kale or ball else .265),c,.2+delay+6.12*k,2.25,1,-.31 if ball else .137,.22,7)
		if kale and j<9:
			for side in [-1.,1.]:
				var v:=ray.rotated(UP,side*.534)
				blade(point+ray*.023,v*rr*.83+UP*h,rr*.264,green.lightened(.14),delay+6.12*k+.7,2.17,1,.18,.167,5)

func climb(p:Vector3,index:int):
	var tall:=.863 if trained else .631
	var path:=PackedVector3Array([p])
	var target:=Vector3((index-1)*.237,.0,-.221)
	for j in range(1,29):
		var u:=float(j)/28.
		var at:=p.lerp(target,smoothstep(.0,.36,u))+UP*tall*u
		path.append(at+radial(u*24.+index)*(.036 if trained else .065))
	var speed:=length_of(path)/5.95
	stem(path,.012,.003,green,.0,speed,7,.0,.13)
	for j in range(3,28,2):
		var point:=path[j]
		var birth:=length_of(path.slice(0,j+1))/speed
		var side:=1. if j%4==1 else -1.
		var ray:=(X*side+Z*rand(-.24,.86)).normalized()
		var attach:=point+ray*.046+UP*.019
		stem([point,attach],.004,.003,green,birth,.21,5,.086,.115)
		for d in [-.84,.0,.84]:
			blade(attach,ray.rotated(UP,d)*.094+UP*rand(-.055,.051),.042,green.lightened(rand(.0,.19)),birth+.29,1.72,1,.164,.265,5,Vector3.ZERO,.12)
		if j%4==1 and j>6:
			if kind=="moonflower":
				corolla(attach,(Z*.74+UP*.62+side*X*.5),.083,pigment,birth+2.02,.147,6)
			else:
				corolla(attach,Z+UP,.031,Color("fff2dc"),birth+1.3,.137,5)
				for d in [-1.,1.]:
					var tip:Vector3=attach+X*d*.032+Z*.026
					stem([attach,tip],.003,.002,green,birth+2.,.12,5,.14,.17)
					fruit(tip,Vector3(d*.037,-.143,.015),.013,pigment,birth+2.45,2.12,.178,.23)

func grain(p:Vector3,a:float,height:float):
	var corn:=kind=="sweetcorn"
	var direction:=radial(a)
	var points:=arc(p,p+UP*height*.73,p+UP*height+direction*.063,p+UP*height+direction*(.037 if corn else .168),14)
	var speed:=length_of(points)/5.23
	stem(points,.017 if corn else .005,.004,green,.0,speed,7,.0,.419)
	for j in 8:
		var u:=1+j if corn else 1+j%3
		var motion:=direction.rotated(UP,3.05*j if corn else 2.4*j)
		var birth:=length_of(points.slice(0,u+1))/speed
		blade(points[u],motion*rand(.146,.227)+UP*height*rand(.127,.429),.036 if corn else .009,green.lightened(rand(.0,.12)),birth,2.47,3,.342,.59,8,Vector3.ZERO,.154)
	if corn:
		for j in [5,7]:
			var side:=direction.rotated(UP,j*1.58)
			var from:=points[j]
			var delta:=side*.083+UP*.196
			fruit(from,delta,.042,pigment,5.2,4.1,.25,.24)
			for flap in [-1.,1.]:
				blade(from,delta*.85+flap*side.cross(UP)*.066,.036,green.lightened(.127),4.64,2.21,3,.12,.289,6,Vector3.ZERO,.25)
	for j in 5:
		var d:=radial(j*2.399+a)
		var twig:=points[12]+d*(.047 if corn else .071)+UP*(.089 if corn else -.074)
		stem([points[12],twig],.002,.001,Color("c8b448"),5.24,.123,4,.375,.45)
		for n in 4:
			var end:=points[12].lerp(twig,.42+.174*n)
			fruit(end,d*.009+UP*(.025 if corn else -.027),.0058,pigment,6.18+.456*n,1.821,.42)

func ramble(p:Vector3,a:float):
	var ray:=radial(a)
	var q:=p+ray*.257
	var runner:=arc(p,p+UP*.094-ray.cross(UP)*.147,q+UP*.116,q+UP*.084,15)
	stem(runner,.013,.009,green,.1,.125,6)
	for j in range(3,15,3):
		var d:=ray.rotated(UP,1.1 if j%2 else -1.1)
		var tip:=runner[j]+d*.071+UP*.132
		stem([runner[j],tip],.006,.004,green,.26*j,.166,6,.0,.124)
		blade(tip,d*.183+UP*.042,.102,green.lightened(rand(.0,.14)),.26*j+1.02,2.1,1,.18,.288,6,Vector3.ZERO,.122)
	var stem_tip:=q+UP*.264
	stem([q+UP*.084,stem_tip,stem_tip+ray*.049+UP*.034],.018,.009,green.darkened(.19),3.91,.144,7)
	fruit(stem_tip,-UP*.257,.145,pigment,5.54,4.12,.0,.04,.095)
	corolla(q-ray*.122+UP*.109,UP+ray,.069,Color("ffcd30"),5.32,.15,6)

func branched(p:Vector3,a:float,h:float):
	var top:=p+radial(a)*.058+UP*h
	var path:=arc(p,p+UP*h*.64,top+radial(a+.846)*.073-UP*.046,top,13)
	var speed:=length_of(path)/5.71
	stem(path,.009 if h<.526 else .015,.005,green,.0,speed,7,.0,.355)
	for j in range(2,12):
		var birth:=length_of(path.slice(0,j+1))/speed
		var d:=radial(a+j*2.4)
		var point:=path[j]
		var end:=point+d*.075+UP*.036
		var sway:=.355*j/13.
		stem([point,end],.0045,.0021,green,birth,.167,5,sway,sway+.05)
		var size:=minf(.128,h*.281)
		blade(end,d*size+UP*rand(-.037,.076),size*.392,green.lightened(rand(.0,.28)),birth+.48,2.21,1,.14,.416,6,Vector3.ZERO,sway+.05)
		if kind=="tomato" and j in [4,7,9]:
			for side in [-1.,1.]:
				var calyx:Vector3=end+d.cross(UP)*side*.044+UP*.012
				stem([end,calyx],.0035,.0025,green,birth+.6,.13,5,sway+.05,sway+.05)
				fruit(calyx,-UP*.104+d*.016,.054,pigment,4.6+.235*j,2.91,sway+.05,.061)
				for n in 5: blade(calyx,radial(n*1.257)*.042-UP*.009,.007,green,birth+1.24,1.37,1,.21,sway+.061,4,Vector3.ZERO,sway+.05)
	if kind=="sunflower":
		corolla(top,Z+radial(a)*.46+UP*.48,.174,pigment,6.31,.367,19)
	elif kind=="herbs":
		for j in range(8,14):
			corolla(path[j],UP,.039,pigment.lightened(.061*(j-8)),4.81+.481*(j-8),.354,5)
	elif kind!="tomato":
		corolla(top,UP*.94+Z+radial(a)*.87,.053 if kind=="flowers" else .031,pigment if kind=="flowers" else Color("f1d8ff"),6.81,.355,7)

func bed(row:Dictionary):
	trained=row.trellis
	var count:int=row.parents.size()
	for i in count:
		var parent:Dictionary=row.parents[i]
		green=Color(parent.leaf)
		pigment=Color(parent.fruit)
		kind=parent.id
		# Both parents are visible. A hybrid shares the soil and the
		# growth clock of its primary parent, exactly as in FarmSystem.
		var wide:=count==1
		var offset:=Vector3.ZERO if wide else X*(i*2-1)*.173
		var start:=rand(.0,TAU)
		match kind:
			"beans","moonflower":
				for j in (3 if wide else 2):
					climb(offset+X*(j-1)*(.214 if wide else .096)+Z*.073,j if wide else 2*i)
			"pumpkin":
				for j in (3 if wide else 1): ramble(offset,start+j*TAU/3. if wide else PI*.5)
			"rice","sweetcorn":
				for j in (15 if wide and kind=="rice" else 5 if wide else 2):
					var a:=start+j*2.4
					grain(offset+radial(a)*(.197 if wide else .078),a,rand(.43,.583) if kind=="rice" else rand(.741,.933))
			"sunflower","tomato","flowers","herbs":
				var tall:=kind=="sunflower" or kind=="tomato"
				var plants:=(5 if tall else 10) if wide else (2 if tall else 4)
				for j in plants:
					var a:=start+j*2.4
					var p:=offset+radial(a)*(.1+.19*sqrt(float(j)/plants) if wide else .116)
					if kind=="flowers": pigment=Color(pick(["ffa2bb","fdd071","f46266","ffded8"]))
					branched(p,a,rand(.71,1.107) if kind=="sunflower" else rand(.483,.662) if tall else rand(.217,.447))
			_:
				for j in (4 if wide else 2):
					var p:=offset+X*(j%2-.5)*(.338 if wide else .037)+Z*(-.156 if j<2 and wide or j==0 and not wide else .156)
					match kind:
						"lettuce": rosette(p,start+j,.186,.171,.141*j)
						"potato":
							rosette(p,start+j,.128,.087,.087*j)
							branched(p,start+j,.288)
						"watercress":
							for n in 4: rosette(p+radial(n*1.57)*.083,start+j+n,.11,.128,.2*n)
						"seaKale": rosette(p,start+j,.181,.229,.14*j)
						_: rosette(p,start+j,.136,.17,.14*j)
		# A second flush of smaller, softer leaves at the base.
		if not kind in ["rice","watercress","lettuce","pumpkin"]:
			for shoot_index in (4 if wide else 2):
				var q:=offset+radial(start+1.57*shoot_index)*(.244 if wide else .147)
				for blade_index in 6:
					var angle:=blade_index*2.4+shoot_index
					var v:=radial(angle)*rand(.061,.121)+UP*rand(.074,.152)
					blade(q,v,.023 if kind=="sweetcorn" else .042,green.lightened(rand(.02,.197)),2.14+.539*blade_index,1.789,3 if kind=="sweetcorn" else 1,.18,.24,5)
		if kind in ["radish","potato","lettuce","watercress","seaKale"]: continue
		# Cotyledons appear first and stay at the base of the plant.
		var shoot:=offset+UP*.053
		stem([offset,shoot],.008,.005,green,.0,.157,6)
		for side in [-1.,1.]: blade(shoot,radial(start)*.072*side+UP*.028,.032,green.lightened(.26),.37,.62,1,.17,.071)
