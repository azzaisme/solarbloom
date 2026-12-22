extends RefCounted
## Moths patrol the lamp chimneys. The little beetles answer their neighbours
## across a meadow with two different intervals between pulses.
const Form=preload("res://wildlife/form.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const Cell=preload("res://wildlife/dusk.gdshader")
var designs:={}
var gold:StandardMaterial3D
var tint:ShaderMaterial

func insect(id:String)->Dictionary:
	var moth:=id=="moth"
	var d:={}
	var body:=Form.new()
	var head:=Form.new()
	var radius:=.006 if moth else .0032
	var nose:=Z*(.009 if moth else .005)
	if moth:
		body.loft([[Z*-.024,.0006,.00051,"cca8b3"],[Z*-.019,.0035,.00274,"f5cbad"],
			[Z*-.009,.0048,.0037,"fae2ab"],[O,.0054,.0046,"fcf2c2"],[Z*.006,.0049,.0046,"fff1ca"],
			[Z*.009,.0021,.0021,"fff2da"]],10)
		body.bud(nose,Vector3(.0056,.0051,.0053),"fff3d9","edc5ac")
	else:
		body.bud(-Z*.0035,Vector3(.0047,.0042,.0103),"29243f","67523a")
		body.bud(Z*.0018,Vector3(.0051,.0044,.0044),"e57e35","cd6f3b")
		body.bud(nose,Vector3(.0035,.0035,.00358),"47322d","202535")
	for side in [-1.,1.]:
		var eye:=nose+Vector3(radius*.639*side,radius*.148,radius*.437)
		head.bud(eye,Vector3.ONE*radius*.396,"271321","",9)
		head.bud(eye+Vector3(.21*side,.168,.254)*radius,Vector3.ONE*radius*.115,"fffff8","",6)
		for j in 3:
			var at:Vector3=X*.0016*side+Z*(j-1)*.003
			var knee:Vector3=at+Vector3(.00334*side,-.0037,.0005)
			var toe:Vector3=knee+Vector3(.00185*side,-.00236,.0024*(j-1))
			body.stroke(at,knee,.00066,"503d38")
			body.stroke(knee,toe,.00045,"503d38",.00019)
		var base:Vector3=nose+Y*radius*.44+side*X*radius*.213
		var last:Vector3=base
		for j in 7:
			var t:=(j+1.)/7.
			var p:Vector3=base+Vector3(.009*t*side,.009*sin(1.926*t),.015*t)*(1. if moth else .494)
			body.stroke(last,p,.00047,"5f3946")
			if moth:
				for v in [-1.,1.]:
					var point:Vector3=p+Vector3(.00271*v*sin(PI*t)*side,.00026,.0011)
					body.stroke(p,point,.000389,"d79464",.000067)
			last=p
		d[int(side)]=wings(side,moth)
	d.thorax=body.finish(5)
	d.eyes=head.finish(5,false,true)
	return d

func wings(s:float,moth:bool)->Array:
	var pair:=[]
	for j in 2:
		var p:=Form.new()
		var mat:=ShaderMaterial.new()
		mat.shader=Cell
		mat.set_shader_parameter("moth",moth)
		mat.set_shader_parameter("fore",j==0)
		if moth:
			var edge:=Vector3(.048*s,.002,.019) if j==0 else Vector3(.032*s,-.001,-.02)
			var pull:=Vector3(.036*s,.006,.014) if j==0 else Vector3(.021*s,.003,-.022)
			var side:=Vector3(-.23*s,.0,1.) if j==0 else Vector3(.686*s,.0,.86)
			p.vane(O,edge,pull,.0165 if j==0 else .0154,side,Y,"fff1d9","74c1b7" if j==0 else "afaddd",.209,16,.038,.683)
			if j==1:
				p.vane(Vector3(.018*s,.00019,-.019),Vector3(.026*s,-.009,-.046),
					Vector3(.028*s,.002,-.033),.0036,X,Y,"bdcee2","babeeb",.19,9,.12,.537)
					# Tail streamers are too narrow for a second pair of eyespots.
				for i in range(p.lay.size()-50,p.lay.size()): p.lay[i].x*=.23
		else:
			if j==0: p.vane(O,Vector3(.007*s,.005,-.017),Vector3(.005*s,.004,-.011),.0038,X,Y,"29243a","584332",.173,7,.467)
			else: p.vane(O,Vector3(.016*s,.0,-.009),Vector3(.013*s,.005,-.004),.0041,Z,Y,"706b75","a6b8c3",.076,7,.16)
		pair.append(p.finish(3,true,false,mat))
	return pair

func make(k,parent:Node3D,id:String,row:Dictionary,quad:Mesh)->Node3D:
	var moth:=id=="moth"
	if not designs.has(id): designs[id]=insect(id)
	var craft:Dictionary=designs[id]
	var n:Node3D=k.group(parent,"Moon moth" if moth else "Lantern beetle")
	k.mesh(n,craft.thorax,O,null,false)
	k.mesh(n,craft.eyes,O,null,false)
	row.wings=[]
	for s in [-1.,1.]:
		var hinges:Array=[s]
		for j in 2:
			var at:Vector3=Vector3(s*(.002 if moth else .001),.002,.002 if j==0 else .0)
			hinges.append(k.mesh(n,craft[int(s)][j],at,null,false))
		row.wings.append(hinges)
	if not moth:
		if not gold:
			gold=k.bright("f3ff81",1.47)
			tint=k.shader("play/dew",{"tint":Color("dbff70"),"soft":.86,"strength":.893})
		row.core=k.ball(n,Vector3(.0,-.0017,-.011),Vector3(.009,.009,.011),gold,false)
		row.glow=k.mesh(n,quad,row.core.position,tint,false)
	return n

static func orbit(row:Dictionary,t:float,ground:float):
	var moth:bool=row.id=="moth"
	var body:Node3D=row.body
	var theta:float=row.phase+t*row.speed
	var p:Vector3=row.home
	var a:=theta*(1.73 if moth else .566)+.354*sin(1.68*theta)
	var height:float=ground+row.data.lift
	if moth:
		# Stay clear of the actual lamp, even when passing behind the glass.
		var radius:=.226+.084*cos(1.34*theta+row.phase)+.045*cos(theta*3.05)
		p+=Vector3(cos(a)*radius,.0,sin(a)*radius)
		p.y=height+.097*sin(2.9*a+row.phase)+.046*sin(a*7.34)
		body.rotation=Vector3(.071+.11*cos(a*7.34),-a-.289,.287*cos(a*1.18))
	else:
		# Siblings on nearby plants borrow some of each other's rhythm.
		var phase:float=row.phase*.43+.244*p.z+.276*p.x
		var cycle:=fposmod(t+phase,3.726)
		var flash:=smoothstep(1.06,1.262,cycle)*(1.-smoothstep(1.306,1.839,cycle))
		flash+=.689*smoothstep(1.69,1.826,cycle)*(1.-smoothstep(1.87,2.23,cycle))
		p+=Vector3(.396*cos(a),.0,.446*sin(1.87*a))
		p.y=height+.101*sin(theta*1.539)+.177*flash+.014*sin(6.66*t+row.phase)
		body.rotation=Vector3(-.448-.29*flash,atan2(-sin(a),2.11*cos(a*1.87)),.149*sin(a*3.17))
		row.core.scale=Vector3(.009,.009,.011)*(.145+.87*flash)
		row.glow.scale=Vector3.ONE*(.012+.297*flash)
	body.position=p
	var rate:=31.61 if moth else 67.743
	var beat:float=t*rate+.811*sin(3.68*t+row.phase)+row.phase
	for w in row.wings:
		var s:float=w[0]
		w[1].rotation=Vector3(.087,s*.115*sin(beat),s*(.394+.746*sin(beat))) if moth else Vector3(.049,-.28*s,.17*s)
		w[2].rotation=Vector3(.1*sin(beat),.0,s*(.359+.68*sin(beat-.35))) if moth else Vector3(.12,.0,s*(.29+.731*sin(beat)))
