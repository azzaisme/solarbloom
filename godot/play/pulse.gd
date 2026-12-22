extends Node3D
const Kit=preload("res://garden/kit.gd")
const Ground=preload("res://garden/terrain.gd")
const Props=preload("res://garden/structures.gd")
const Seed=preload("res://plants/sprout.gd")
const UP=Vector3.UP
const HOLD=1.6
const COOLDOWN=.45
const SPEED=3.51
var island:Node3D
var kit:Kit
var terrain:Ground
var focus:Array[MeshInstance3D]=[]
var quad:=QuadMesh.new()
var flashes:=[]
var rings:=[]
var motes:=[]
var aurora:ShaderMaterial
var petal:ShaderMaterial
var nudge:ShaderMaterial
var shaft:ShaderMaterial
var waves:=[]
var halo:MeshInstance3D
var sweet:=[]
var leaders:=[]
var sparks:=[]
var current:=0
var held_since:=INF
var last:=-100.
var next:=-100.
var release:=0.
var saved:=Vector3.ZERO
var start:=Vector3.ZERO
var to:=Vector3.ZERO
var spent:=-100.
var mode:=0
var signaled:=false
var hand:Vector3
var spark_gap:=0.
var rng:=RandomNumberGenerator.new()

func build(k:Kit,g:Ground,props:Props):
	kit=k
	terrain=g
	rng.seed=943667
	aurora=k.shader("play/dew",{"tint":Color("ffce51")})
	petal=k.shader("play/dew",{"tint":Color("ccff84")})
	shaft=k.shader("play/dew",{"tint":Color("fddb63"),"soft":1.,"strength":.61})
	nudge=k.shader("play/dew",{"tint":Color("fff47a"),"strength":1.53})
	for i in 9:
		var tile:=k.mesh(self,PlaneMesh.new(),Vector3.ZERO,k.shader("play/focus",{"secondary":0. if i==0 else 1.}),false)
		tile.mesh.size=Vector2.ONE
		tile.hide()
		focus.append(tile)
	halo=dot(shaft,.63)
	for i in 178: sparks.append(dot(petal,.16))
	for i in 18: sweet.append(dot(aurora,.097))
	for branch in props.trellis.tracking:
		leaders.append([branch,dot(nudge,.104),dot(shaft,.212)])
	for page in props.pages:
		var mote:=dot(aurora,.2)
		motes.append([mote,page.position,.64])
	for pile in props.crates.values():
		var mote:=dot(aurora,.147)
		motes.append([mote,pile.p,.42,pile])

func dot(mat:Material,s:float)->MeshInstance3D:
	var n:=kit.mesh(self,quad,Vector3.ZERO,mat,false)
	n.scale=Vector3.ONE*s
	n.hide()
	return n

func neighbours(i:int)->Array[int]:
	var out:Array[int]=[]
	if i<0 or i>=256: return out
	out.append(i)
	for j in 8:
		var d:=Vector3(sin(j*PI*.25),0,cos(j*PI*.25)).round()
		var index:=terrain.index(terrain.center(i)+d)
		if index>=0: out.append(index)
	return out

func choose(position_now:Vector3,facing:Vector3)->int:
	var aim:=position_now+facing*.93
	var i:=terrain.index(aim)
	if i<0: return -1
	# When the centre is occupied, look at the nearest patch ahead.
	var best:=i
	var weight:=100.
	for j in neighbours(i):
		var p:=terrain.center(j)
		if terrain.cells[j][3] or terrain.root_times[j]<Ground.NEVER: continue
		var relative:=p-position_now
		if relative.dot(facing)<.18 or relative.length()>1.85: continue
		var score:=aim.distance_squared_to(p)
		if score<weight:
			best=j
			weight=score
	return best

func indicate(i:int,ratio:float,now:float,hidden:bool):
	for tile in focus: tile.hide()
	if hidden or i<0: return
	var around:=neighbours(i)
	for j in around.size():
		var cell:=around[j]
		if j>0 and ratio<.16: break
		var ok:bool=not terrain.cells[cell][3] and terrain.root_times[cell]>now
		if j>0 and not ok: continue
		var tile:=focus[j]
		var p:=terrain.center(cell)
		var slope:float=Ground.level(p.x,p.z-.49)-Ground.level(p.x,p.z+.49)
		tile.rotation.x=atan(slope/.98)
		tile.mesh.size=Vector2(1.,sqrt(1.+pow(slope/.98,2.)))
		tile.position=p+UP*.027
		if terrain.cells[cell][0]=="water":
			tile.position.y=.019
			tile.rotation.x=0.
			tile.mesh.size=Vector2.ONE
		var m:ShaderMaterial=tile.material_override
		m.set_shader_parameter("ready",1. if ok else .0)
		m.set_shader_parameter("cost",ratio)
		m.set_shader_parameter("cool",1.-smoothstep(.0,.43,now-last))
		m.set_shader_parameter("fraction",1. if j==0 else smoothstep(.16+.035*j,.99,ratio)*.77)
		m.set_shader_parameter("important",1. if ratio>=1. else 0.)
		tile.show()

func wave(p:Vector3,t:float,radius:float,speed:float,tint:=Color.TRANSPARENT,pings:=1,gap:=.9):
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n:=clampi(ceili(radius*12.),16,105)
	for j in n+1:
		for i in n+1:
			var offset:=Vector2(i*2./n-1.,j*2./n-1.)*radius
			var q:=p+Vector3(offset.x,0,offset.y)
			q.y=maxf(-.018,Ground.level(q.x,q.z))+.036
			if q.x>=8. and q.x<10. and q.z>=13.: q.y=Ground.level(q.x,q.z)+.04
			if island:
				q.y=island.surface(q.x,q.z)+.053
				if island.climate.snow.active: q.y+=island.climate.snow.at(q)
			st.set_uv(offset)
			st.add_vertex(q)
			if i and j:
				var last:=j*(n+1)+i
				for idx in [last-n-2,last-n-1,last,last,last-1,last-n-2]: st.add_index(idx)
	var m:=kit.shader("play/ripple",{"birthday":t,"distance_max":radius,"speed":speed})
	m.set_shader_parameter("colour",tint)
	m.set_shader_parameter("ping_count",float(pings))
	m.set_shader_parameter("gap",gap)
	var ring:=kit.mesh(self,st.commit(),Vector3.ZERO,m,false)
	rings.append([ring,t+radius/speed+.28+(pings-1)*gap])
	for i in mini(96,ceili(18.*radius)):
		var angle:=i*2.4+rng.randf_range(.0,.18)
		var r:=radius*sqrt(rng.randf())*.89
		var v:=Seed.radial(angle)
		var q:=p+v*r
		q.y=(island.surface(q.x,q.z) if island else Ground.level(q.x,q.z))+.034
		spark(q,t+r/speed,rng.randf_range(.43,1.27),v*.15+UP*rng.randf_range(.117,.68),rng.randf_range(.065,.174),i%2==0)

var sparser:=false
var mote:=0

func spark(p:Vector3,t:float,duration:float,velocity:Vector3,width:float,gold:=false):
	if sparser:
		mote=(mote+1)%4
		if mote: return
		width*=.78
	var n:MeshInstance3D=sparks[current]
	current=(current+1)%sparks.size()
	n.material_override=aurora if gold else petal
	flashes.append([n,p,t,duration,velocity,width,rng.randf_range(0,TAU)])

func fired(t:float,p:Vector3,center:Vector3,radius:float):
	last=t
	next=t+COOLDOWN
	start=p+UP*.376
	to=center+UP*.096
	spent=t
	held_since=INF
	wave(center,t+.297,radius,SPEED)
	for j in 13:
		var f:=j/13.
		var point:=start.lerp(to,f)+UP*.18*sin(PI*f)
		spark(point,t+.04+f*.226,.367,UP*.062,.094,true)

func reset():
	for item in rings: item[0].queue_free()
	for item in flashes: item[0].hide()
	rings.clear()
	flashes.clear()
	last=-100.
	next=-100.
	held_since=INF

func seek(now:float,ratio:float,p:Vector3,facing:Vector3,props:Props):
	for n in range(rings.size()-1,-1,-1):
		if now>rings[n][1]:
			rings[n][0].queue_free()
			rings.remove_at(n)
	for i in range(flashes.size()-1,-1,-1):
		var f=flashes[i]
		var age:float=(now-f[2])/f[3]
		if age<0.: continue
		if age>=1.:
			f[0].hide()
			flashes.remove_at(i)
			continue
		f[0].position=f[1]+f[4]*age+Seed.radial(f[6]+age*5.)*.044*age
		f[0].scale=Vector3.ONE*maxf(.001,f[5]*sin(PI*age)*(.8+.2*sin(age*12.+f[6])))
		f[0].show()
	hand=p+facing*.33+UP*.461
	var q:=clampf((now-spent-.045)/.239,0.,1.)
	var flight:=sin(PI*q)
	halo.visible=ratio>.02 or flight>.01
	halo.position=start.lerp(to,q)+UP*.18*flight if flight>.01 else hand
	halo.scale=Vector3.ONE*(.43+ratio*.41+flight*.33)
	for i in sweet.size():
		var n:MeshInstance3D=sweet[i]
		n.visible=ratio>.1
		if not n.visible: continue
		var age:=fposmod(now*1.137+i*.087,1.)
		var v:=Seed.radial(i*2.4+3.*age)
		n.position=hand+(v*ratio*.56+UP*.183*sin(i))*(1.-age)
		n.scale=Vector3.ONE*(.008+.134*sin(PI*age)*ratio)
	# Guide lights follow the growing tips, including changes in speed
	# around the post. They leave the plant as soon as the roof is reached.
	for i in leaders.size():
		var a=leaders[i]
		var path:Array=a[0]
		var at:float=now-props.trellis.began-.72-props.trellis.waits[i]
		var grew:bool=at>=path[0].w and at<path[-1].w
		a[1].visible=grew
		a[2].visible=grew
		if not grew: continue
		a[1].position=props.trellis.tip_at(i,now)
		a[2].position=a[1].position
	for i in motes.size():
		var m=motes[i]
		var show_it:bool=m.size()==3 or m[3].remaining>0
		var life:=smoothstep(.0,.093,sin(now*1.764+2.4*i))
		m[0].visible=show_it and life>.01 and m[1].distance_to(p)<4.48
		if not m[0].visible: continue
		m[0].scale=Vector3.ONE*(.017+.116*life*(.69+.31*sin(now*4.12+i)))
		m[0].position=m[1]+UP*(m[2]+.04*sin(now*2.+i))+Seed.radial(now+i)*.076
