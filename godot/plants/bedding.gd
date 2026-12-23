extends "res://plants/park_border.gd"
## The park's beds, clump by clump. Where each clump grows, and what it is,
## comes from art/park/beds.json, so a bed can be changed by hand.
const LEAVES=["2f6b2b","3b7a2c","4a8a2e","5b9834","356f33"]

func plant_out(row:Dictionary,tile:Vector3):
	# A clump goes when its ground does.
	if Floor.soil(row.x,row.z)<.54: return
	var p:=Vector3(row.x,Floor.level(row.x,row.z)-.006,row.z)
	seed_offset=Vector2(p.x-tile.x,p.z-tile.z)
	var size:float=row.get("size",1.)
	var tone:=Color(row.get("color","ffffff"))
	var t:=rand(.1,.4)
	set_out(row.kind,p,t,size,tone)

func set_out(kind:String,p:Vector3,t:float,size:float,tone:Color):
	match kind:
		"hydrangea": hydrangea(p,t,size,tone)
		"lupin": lupin(p,t,size,tone)
		"lily": lily(p,t,size,tone)
		"buttons": buttons(p,t,size,tone)
		"daisy": daisies(p,t,size,tone)
		"moon": moons(p,t,size,tone)
		"sunflower": sunflowers(p,t,size)
		"hosta": rosette(p,t,.26*size,16,.34)
		"fern": fern(p,t,size)

# Broad leaves arching out from one crown, the inner ones standing higher.
func rosette(p:Vector3,t:float,long:float,count:int,broad:=.3,lift:=.0):
	for k in count:
		var inner:=float(k)/count
		var v:=radial(k*2.4+rand(-.2,.2))
		var rise:=lerpf(.42,1.7,inner)+rand(-.12,.12)
		var reach:=long*lerpf(1.,.72,inner)*rand(.86,1.1)
		var tint:=Color(pick(LEAVES)).lightened(.1*inner)
		blade(p+v*.012+UP*lift,(v+UP*rise).normalized()*reach,reach*broad*rand(.42,.52),tint,t+rand(.0,.3),.8,1,rand(.17,.3),.34,7,Vector3.ZERO,.02,.62+.38*inner)

func hydrangea(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.35*size,15,.5)
	var turn:=rand(0.,TAU)
	var heads:=rng.randi_range(3,5)
	for h in heads:
		var v:=radial(turn+h*TAU/heads)
		var head:float=[1.28,.98,.74,.6,.5][h]*rand(.92,1.08)
		var heart:=p+v*size*(.05+.13*head if h else .03)+UP*size*(.13+.13*head)
		var ready:=stem(arc(p,p+UP*.12*size,heart-UP*.08*size,heart,5),.007,.0045,Color("5f8a3a"),t,.5,5,.0,.3)
		for j in 3: blade(p.lerp(heart,.6),(v.rotated(UP,j*2.1)+UP*.5).normalized()*.2*size,.056*size,Color(pick(LEAVES)),t+.2,.7,1,.2,.35,7,Vector3.ZERO,.18)
		mophead(heart,(UP+v*.35).normalized(),.1*size*head,tone,ready)
		blossoms.append([heart+UP*.1*size,ready+.9])

# A dome of small four-petalled flowers around a soft core.
func mophead(heart:Vector3,out:Vector3,r:float,tone:Color,birth:float):
	var first:=positions.size()
	fruit(heart-out*r*.66,out*r*1.5,r*.86,tone.lerp(Color("5c7f38"),.75).darkened(.35),birth,.6,.3)
	# The whole dome swells, sways and draws back from one point.
	for v in range(first,positions.size()):
		var reach:=heart-positions[v]
		origin[v*4]=reach.x
		origin[v*4+1]=reach.y
		origin[v*4+2]=reach.z
	var side:=out.cross(Vector3.RIGHT if absf(out.x)<.8 else Vector3.BACK).normalized()
	var fore:=out.cross(side)
	const N=32
	for i in N:
		var y:=1.-1.5*(i+.5)/N
		var ring:=sqrt(maxf(.0,1.-y*y))
		var a:=i*2.39996
		var v:=(side*cos(a)*ring+fore*sin(a)*ring+out*y).normalized()
		floret(heart+v*r*rand(.9,1.04),(v+radial(rand(0.,TAU))*.2).normalized(),r*rand(.38,.47),tone.darkened(rand(.0,.17)+.16*maxf(.0,-y)),birth+rand(.05,.5),heart)

# Four round petals, nearly flat, with a dimple in the middle.
func floret(heart:Vector3,out:Vector3,size:float,tone:Color,birth:float,dome:Vector3):
	var across:=out.cross(Vector3.RIGHT if absf(out.x)<.8 else UP).normalized().rotated(out,rand(0.,TAU))
	for m in 4:
		petals+=1
		var ray:=across.rotated(out,m*TAU/4.)
		var side:=ray.cross(out).normalized()
		var start:=positions.size()
		for i in 5:
			var s:float=[.0,.3,.62,.88,1.][i]
			var wide:float=[.07,.25,.41,.36,.13][i]
			for step in 3:
				var j:=step-1.
				var at:=heart+(ray*s+side*wide*j+out*(.3*sin(s*2.)-.26*absf(j)*wide-.04*m))*size
				var c:=tone.lerp(Color("b9b23f"),.85*(1.-smoothstep(.0,.38,s)))
				add(at,(out+ray*(s-.45)*1.1+side*j*.62).normalized(),c,Vector2(j,s),dome,birth,Vector3.ZERO,.5,2.,.3,.95,1.)
			if i:
				for c in 2:
					var a:=start+(i-1)*3+c
					quad(a,a+3,a+4,a+1)
		if levels:
			middle.append_array(PackedInt32Array([start,start+6,start+2,start+2,start+6,start+8,start+6,start+13,start+8]))
			far.append_array(PackedInt32Array([start+1,start+9,start+11]))
	finish=maxf(finish,birth+1.)

func lupin(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.19*size,12,.26)
	var stalks:=rng.randi_range(4,8)
	for k in stalks:
		var v:=radial(k*2.4+.4)*sqrt(float(k)/stalks)*.19*size
		var h:=size*lerpf(.62,.2,pow(float(k)/stalks,.8))*rand(.86,1.14)
		candle(p+v,t+rand(.05,.3),h,tone)

# Round buds packed in rings up a straight stalk, smaller towards the top.
func candle(p:Vector3,t:float,h:float,tone:Color):
	if crowded(p,.16): return
	var lean:=radial(rand(0.,TAU))*h*.07
	var top:=p+UP*h+lean
	var pts:=arc(p,p+UP*h*.5,top-UP*h*.25,top,17)
	stem(pts,.0065,.0022,Color("5d8a3a"),t,.5,5,.0,.8)
	for j in [2,3,4]:
		for m in 2: blade(pts[j],(radial(j*2.4+m*3.1)+UP*.6)*h*.2,h*.045,Color(pick(LEAVES)),t+.2,.6,1,.12,.3,7,Vector3.ZERO,.12)
	for j in range(5,18):
		var u:=(j-5)/12.
		var at:=t+length_of(pts.slice(0,j+1))/.5
		var w:=h*lerpf(.075,.018,pow(u,1.25))
		var many:=5 if j<11 else 4 if j<15 else 3
		for k in many:
			var d:=radial(k*TAU/many+j*2.38)
			var shade:=tone.lightened(rand(.0,.12)+.1*u) if (k+j)%3 else tone.lightened(.26)
			fruit(pts[j]+d*w*.3,(d+UP*.35).normalized()*w*.95,w*.44,shade,at+.05,.5,.8*j/17.,.22,.0,true)
	blossoms.append([top,t+h/.5+.8])

func lily(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.24*size,13,.36)
	for k in rng.randi_range(5,9):
		var v:=radial(k*2.4+1.)
		var wide:=bloom()
		var top:=p+v*size*(.04+.15*sqrt(k/8.))+UP*size*(.13+.09*wide+rand(-.02,.03))
		var ready:=stem(arc(p,p+UP*.1*size,top-UP*.05*size,top,5),.0055,.0035,Color("648f3c"),t,.5,4,.0,.5)
		flower(top,(UP*rand(.7,1.1)+v*.75).normalized(),.078*size*wide,tone.lightened(rand(.0,.12)),ready+rand(.0,.25),lerpf(.85,.2,clampf(wide-.4,.0,1.)),.5,.36,false)
		blossoms.append([top,ready+.9])

func buttons(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.17*size,14,.34)
	for k in rng.randi_range(10,17):
		var wide:=bloom()
		var v:=radial(k*2.4)
		var top:=p+v*size*.18*sqrt(k/14.)+UP*size*(.19-.055*k/14.+rand(-.03,.03))
		var ready:=stem(arc(p+v*.02,p+v*.03+UP*.08*size,top-UP*.04*size,top,4),.0042,.0028,Color("6d973e"),t,.5,4,.0,.5)
		flower(top,(UP+v*.55).normalized(),.044*size*wide,tone.lightened(rand(.0,.14)),ready+rand(.0,.25),.22,.5,.4,true)
		if k%2==0: blossoms.append([top,ready+.9])

# Shut like buds by day. After dark they open flat and shine.
func moons(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.19*size,13,.34)
	for k in rng.randi_range(6,9):
		var wide:=bloom()
		var v:=radial(k*2.4+.7)
		var top:=p+v*size*.2*sqrt(k/8.)+UP*size*(.2-.05*k/8.+rand(-.02,.03))
		var ready:=stem(arc(p+v*.02,p+v*.03+UP*.09*size,top-UP*.05*size,top,5),.0052,.0032,Color("4f7f4c"),t,.5,5,.0,.5)
		var lean:=(UP+v*.5).normalized()
		var across:=lean.cross(Vector3.RIGHT).normalized()
		for ring in 2:
			for i in 6:
				var ray:=across.rotated(lean,i*TAU/6.+.52*ring+k)
				blade(top,(ray*(.115-.034*ring)+lean*(.04+.03*ring))*size*wide,(.036-.009*ring)*size*wide,tone.lightened(.25*ring),ready+.07*ring,.67,MOON,-.11,.5,6,Vector3.ZERO,.5)
		for i in 4: blade(top,(across.rotated(lean,i*1.57)*.014+lean*.055)*size*wide,.012*size,Color("ffcf44"),ready+.15,.42,1,-.1,.5,3,Vector3.ZERO,.5)
		blossoms.append([top,ready+.9])

func daisies(p:Vector3,t:float,size:float,tone:Color):
	rosette(p,t,.12*size,11,.3)
	for k in rng.randi_range(8,15):
		var v:=radial(k*2.4+.3)
		var top:=p+v*size*.18*sqrt(k/13.)+UP*size*rand(.1,.15)
		var ready:=stem(arc(p+v*.02,p+v*.03+UP*.05*size,top-UP*.03*size,top,4),.0036,.0024,Color("6d973e"),t,.5,4,.0,.5)
		rays(top,(UP+v*.35).normalized(),.04*size*bloom(),9,.21,.0,tone,Color("ffb91f"),.27,ready+rand(.0,.25),.5)
		if k%3==0: blossoms.append([top,ready+.9])

func sunflowers(p:Vector3,t:float,size:float):
	rosette(p,t,.18*size,12,.36)
	for k in rng.randi_range(3,7):
		var v:=radial(k*2.4+.7)
		var wide:=1.5 if k==0 else bloom()*.9
		var top:=p+v*size*.16*sqrt(k/5.)+UP*size*(.17+.12*wide)
		var ready:=stem(arc(p,p+UP*.15*size,top-UP*.06*size,top,6),.006,.004,Color("5f8a34"),t,.5,5,.0,.5)
		rays(top,(UP*.8+v*.6).normalized(),.066*size*wide,11,.2,.3,Color("ffc62a"),Color("8c4c1c"),.34,ready+rand(.0,.2),.5)
		blossoms.append([top,ready+.9])

func fern(p:Vector3,t:float,size:float):
	for k in 9:
		var v:=radial(k*2.4+rand(-.2,.2))
		var tip:=p+(v*rand(.2,.26)+UP*rand(.1,.22))*size
		var rib:=arc(p,p+UP*.14*size+v*.03,tip+UP*.05*size-v*.04,tip,9)
		stem(rib,.004,.0015,Color("5f8f35"),t,.5,4,.0,.4)
		for j in range(2,10):
			var long:=size*.075*(1.1-.09*j)
			for hand in [-1.,1.]:
				blade(rib[j],(v.rotated(UP,hand*1.05)+UP*.12).normalized()*long,long*.2,Color(pick(LEAVES)).lightened(.08),t+.1*j,.5,1,.14,.45,4,Vector3.ZERO,.04*j)
