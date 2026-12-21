extends Node3D
## A central piston opens the crown. Each jet has a finite flight time
## and cannot fill the next basin until the leading water has hit it.
const Kit=preload("res://garden/kit.gd")
const Meadow=preload("res://plants/meadow.gd")
const UP=Vector3.UP
const STATION=Vector3(8,0,8)
const TOP=1.211
const MID=.871
const BASE=.345
const PUMP=1.37
const FIRST_SPILL=PUMP+.59
const FIRST_LAND=FIRST_SPILL+.33
const SECOND_SPILL=FIRST_LAND+.77
const SECOND_LAND=SECOND_SPILL+.39
const FULL=SECOND_LAND+1.55
const RIVER=FULL+.42
var kit:Kit
var stone:ShaderMaterial
var pale:ShaderMaterial
var brass:ShaderMaterial
var greens:ShaderMaterial
var pedestal:Node3D
var bowls:=[]
var streams:=[]
var drops:=[]
var crown:Node3D
var flower:Node3D
var gullies:=[]
var began:=INF
var apron:MeshInstance3D
var upper:MeshInstance3D
var lights:=[]
var glow:=OmniLight3D.new()

func ring(profile:Array,mat:Material,parent:Node3D=self):
	return kit.lathe(parent,Vector3.ZERO,profile,mat,80)

func build(k:Kit):
	kit=k
	position=STATION
	stone=kit.shader("water/glaze",{"tone":Color("dbcebf")})
	pale=kit.shader("water/glaze",{"tone":Color("fff2d9")})
	brass=kit.shader("water/glaze",{"tone":Color("deb051"),"metal":.74})
	# Stone apron, raised coping, slender bronze inlay and annular planting bed.
	ring([1.45,-.015,1.45,.027,1.44,.045,1.41,.061,1.38,.062,.8,.062],stone)
	ring([1.369,.061,1.361,.065,1.351,.061],brass)
	ring([1.33,.059,1.321,.095,1.308,.112,1.295,.117,1.25,.117,1.232,.108,1.225,.094,1.225,.057],pale)
	ring([1.218,.062,1.211,.068,.97,.068,.96,.061],kit.paint("775438"))
	ring([.984,.055,.98,.09,.96,.103,.82,.103],pale)
	ring([.928,.1,.919,.112,.877,.116,.83,.137,.85,.268,.901,.347,.875,.37,.813,.369,.795,.35,.741,.177,.696,.15,.24,.15,.186,.18,.15,.377,.0,.377],stone)
	ring([.882,.118,.88,.132,.859,.142,.827,.142],brass)
	ring([.883,.282,.883,.298,.881,.313,.855,.319],pale)
	ring([.898,.335,.91,.351,.905,.371,.888,.387,.815,.389,.792,.376,.786,.355,.8,.34],brass)
	ring([.211,.291,.213,.398,.191,.433,.19,.474,.158,.5,.14,.553,.118,.728,.141,.757,.35,.786,.466,.818,.501,.856,.49,.87,.45,.86,.41,.83,.168,.812,.083,.823,.076,.893],pale)
	ring([.197,.43,.203,.453,.194,.466,.17,.474],brass)
	ring([.152,.689,.16,.71,.161,.726,.157,.737,.142,.751],brass)
	ring([.493,.842,.507,.852,.51,.872,.499,.887,.463,.886,.452,.875,.45,.855],brass)
	for i in 16:
		var v:=Meadow.radial(i*TAU/16.)
		kit.rod(self,v*.139+UP*.504,v*.119+UP*.692,.018,stone)
		if i%2: continue
		# Inlaid gilded leaf emblems on the exposed drum.
		var crest:=kit.group(self,"Inlay",v*.852+UP*.165)
		crest.rotation.y=atan2(v.x,v.z)
		for j in [-1,0,1]:
			var leaf:=kit.ball(crest,Vector3(j*.043,.038 if j!=0 else .058,.006),Vector3(.041,.11,.018),brass)
			leaf.rotation.z=-j*.85
	# Lowered when broken. The sleeve remains inside the central shaft.
	kit.instance_fittings(self,true)
	crown=kit.group(self,"Telescoping crown")
	ring([.077,.83,.084,1.067,.09,1.085,.115,1.1,.216,1.133,.274,1.159,.301,1.199,.288,1.213,.259,1.2,.21,1.171,.07,1.16,.055,1.193,.052,1.31],pale,crown)
	ring([.088,1.015,.099,1.045,.096,1.062,.081,1.068],brass,crown)
	ring([.30,1.185,.313,1.197,.309,1.212,.299,1.226,.273,1.227,.262,1.217,.257,1.197],brass,crown)
	ring([.055,1.261,.082,1.29,.081,1.341,.05,1.365,.0,1.375],brass,crown)
	flower=kit.group(crown,"Sprouting finial",UP*1.327)
	for side in [-1.,0.,1.]:
		var shell:=kit.group(flower,"Sepal")
		kit.ball(shell,UP*.119,Vector3(.104,.244,.039),brass)
		kit.rod(shell,UP*.002+Vector3.BACK*.016,UP*.224+Vector3.BACK*.012,.009,pale)
		gullies.append([shell,side])
	var living:=Meadow.new(55)
	for j in 3:
		var v:=Meadow.radial(j*2.094+1.31)
		living.blade(UP*.036,(v*.162+UP*.34).rotated(UP,.34),.115,Color("cfeb3b"),.9+.18*j,1.32,1,.18,.19,8)
	upper=living.bake(flower,"Sun leaves",Meadow.growth())
	upper.hide()
	var hedge:=Meadow.new(5561)
	for i in 76:
		var a:=i*TAU/76.
		var v:=Meadow.radial(a)
		var at:=SECOND_SPILL+.35+absf(a-PI)*.46
		var p:=v*hedge.rand(1.025,1.185)+UP*.067
		hedge.grass(p,at,hedge.rand(.086,.144),9)
		if i%2==0: hedge.thicket(p,at+.12,hedge.rand(.078,.143))
		hedge.rose(p,at+.25,hedge.rand(.093,.193),Color(hedge.pick(["fff7d8","ffd049","c6a6f9","ff7893"])))
	apron=hedge.bake(self,"Parterre",Meadow.growth())
	apron.hide()
	water(.279,1.153,TOP,PUMP,FIRST_SPILL,.0)
	water(.473,.808,MID,FIRST_LAND,SECOND_SPILL,.393)
	water(.818,.148,BASE,SECOND_LAND,FULL,.644)
	falls(6,.265,.398,TOP,MID-.063,FIRST_SPILL,.33,.055)
	falls(10,.455,.65,MID,BASE-.21,SECOND_SPILL,.39,.077)
	kit.put(self,glow,UP*1.48)
	glow.light_color=Color("ffdf63")
	glow.omni_range=2.06
	seek(0.,1.,UP)

func water(radius:float,floor_y:float,y:float,start:float,end:float,impact:float):
	var mesh:=PlaneMesh.new()
	mesh.size=Vector2.ONE*(radius*2.)
	mesh.subdivide_width=48
	mesh.subdivide_depth=48
	var mat:=kit.shader("water/surface",{"impact":impact,"pond":0.,"radius":radius})
	var pool:=kit.mesh(self,mesh,UP*floor_y,mat,false)
	pool.name="Basin"
	bowls.append([pool,mat,floor_y,y,start,end])

func falls(n:int,r:float,land:float,high:float,low:float,start:float,duration:float,width:float):
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=n+156
	var col:=kit.bright("a9f8f7",.24)
	for i in n:
		var a:=TAU*(i+.09)/n
		var dir:=Meadow.radial(a)
		var spread:=dir.cross(UP)
		var phase:=rng.randf()
		var width_i:=width*rng.randf_range(.78,1.15)
		for j in 29:
			var f:=j/28.
			var height:=high+.017+f*.089-f*f*(high-low+.106)
			var center:=dir*lerpf(r,land,f)+UP*height
			for k in 6:
				var x:=k/5.
				var p:=center+spread*(x-.5)*width_i*(1.26-f*.39)+dir*sin(PI*x)*.008
				st.set_uv(Vector2(x,f))
				st.set_color(Color(phase,1,1))
				st.add_vertex(p)
				if j*k==0: continue
				var last:=(i*29+j)*6+k
				for index in [last-7,last-6,last,last-7,last,last-1]: st.add_index(index)
		for k in 4:
			var droplet:=kit.ball(self,Vector3.ZERO,Vector3(.011,.017,.011)*rng.randf_range(.64,1.34),col,false)
			drops.append([droplet,dir*land,spread*rng.randf_range(-.076,.076)+dir*rng.randf_range(-.078,.068),start+duration,(i+k*.25)*.774+rng.randf()*.27,rng.randf_range(.04,.124),2 if n==10 else 1])
	st.generate_normals()
	var mat:=kit.shader("water/cascade",{"flight":duration})
	mat.render_priority=2
	var node:=kit.mesh(self,st.commit(),Vector3.ZERO,mat,false)
	streams.append([node,mat,start])

func reset():
	began=INF
	for mat in [stone,pale,brass]: mat.set_shader_parameter("repair",1e6)
	for m in [apron,upper]: m.hide()
	seek(.0,1.,Vector3.UP)

func start(t:float):
	if began<INF: return
	began=t
	for m in [stone,pale,brass]: m.set_shader_parameter("repair",t)
	for b in bowls: b[1].set_shader_parameter("began",t+b[4])
	for s in streams: s[1].set_shader_parameter("launch",t+s[2])
	for m in [apron,upper]:
		m.material_override.set_shader_parameter("planted",t)
		m.show()

func seek(now:float,day:float,sun:Vector3):
	var t:=now-began
	var k:=smoothstep(.05,1.18,t)
	crown.position.y=-.337*(1.-k)+.014*sin(PI*k)
	for leaf in gullies:
		leaf[0].rotation.z=-leaf[1]*lerpf(.37,1.06,smoothstep(.35,1.76,t))
	var awake:=smoothstep(.83,1.85,t)
	flower.rotation.y=awake*maxf(t,0.)*.21
	glow.light_energy=awake*lerpf(1.1,.14,day)
	for b in bowls:
		b[0].visible=t>=b[4]
		b[0].position.y=lerpf(b[2],b[3],smoothstep(b[4],b[5],t))
		b[1].set_shader_parameter("day",day)
		b[1].set_shader_parameter("sun_dir",sun)
	for s in streams:
		s[0].visible=t>=s[2]
		s[1].set_shader_parameter("day",day)
	for d in drops:
		var delta:float=t-d[3]
		d[0].visible=delta>0.
		if delta<0: continue
		var age:=fposmod(delta*2.62+d[4],1.)
		d[0].position=d[1]+d[2]*age+UP*(4.*age*(1.-age)*d[5]+bowls[d[6]][0].position.y)
