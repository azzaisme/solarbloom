extends Node3D

const Climber=preload("res://plants/climber.gd")
const Kit=preload("res://garden/kit.gd")
const GOLD="d99537"
const CREAM="f2dfbe"
const STONE="cdb99e"
const TIMBER="b38b65"
const FOOT="9c8772"
const UP=Vector3.UP
var kit:Kit
var parts:=[]
var climbers:=[]
var tracking:=[]
var holds:=[]
var runners:=[]
var racemes:=[]
var posts:Array[Vector3]=[]
var began:=INF
var finish:=0.
var waits:=PackedFloat32Array()
var count:=[0,0,0]
var worn:ShaderMaterial
var base:ShaderMaterial
var south_lintel:MeshInstance3D
var loose_post:Node3D

func column(i:int,row:int)->Vector3:
	return Vector3(clampf(i+2.,2.06,5.94),.002,7.06 if row==0 else 8.94)

# The wisteria grows on other cores while its columns are being built.
var vines:=[]
func sow():
	for row in 2:
		for i in 5:
			var c:=Climber.new(41255+i*17+row*141)
			c.levels=true
			var side:=1. if row else -1.
			var gap:float=.23*absf(i-3)+(.42 if row==0 else 0.)+c.rand(.0,.32)
			var p:=column(i,row)
			vines.append([c,gap,Climber.hire(func():
				c.weave(p,side,i,gap)
				c.press())])

func build(tools:Kit):
	kit=tools
	worn=kit.shader("garden/limestone")
	base=kit.shader("garden/limestone",{"plinth":1.})
	var bronze:=kit.paint("b57a32").duplicate()
	bronze.metallic=.47
	bronze.roughness=.375
	# The tenth shaft has to travel independently when the garden wakes.
	var standing:=kit.group(self,"Standing columns")
	for row in 2:
		var z:=7.06 if row==0 else 8.94
		for i in 5:
			var p:=column(i,row)
			posts.append(p)
			var loose:=row==1 and i==1
			var shaft:=kit.group(self if loose else standing,"Column%d"%(i+5*row),p)
			# Stout enough to look as if it carries the beams.
			shaft.scale=Vector3(1.32,1.,1.32)
			kit.box(shaft,UP*.063,Vector3(.2,.126,.2),base)
			kit.box(shaft,UP*.018,Vector3(.216,.036,.216),base)
			kit.box(shaft,UP*.117,Vector3(.211,.015,.211),worn)
			kit.box(shaft,UP*.138,Vector3(.165,.04,.165),worn)
			kit.rod(shaft,UP*.128,UP*1.249,.09,worn)
			for h in [.17,1.175]:
				kit.lathe(shaft,UP*h,[.045,-.022,.056,-.019,.061,-.013,.061,.013,.054,.019,.045,.022],bronze,24)
			kit.lathe(shaft,Vector3.ZERO,[.071,.156,.067,.178,.051,.202,.050,.214,.046,.243],worn,24)
			kit.lathe(shaft,Vector3.ZERO,[.045,1.126,.054,1.145,.056,1.174,.081,1.198],worn,24)
			kit.box(shaft,UP*1.22,Vector3(.175,.06,.175),worn)
			kit.box(shaft,UP*1.244,Vector3(.194,.017,.194),worn)
			# Brass pegs in each beam end hold the old joinery together.
			if loose:
				loose_post=shaft
				# The original fixing remains embedded in the old paving.
				kit.box(self,p+UP*.009,Vector3(.186,.018,.186),base)
				kit.rod(self,p+UP*.009,p+UP*.058,.046,bronze)
				parts.append([shaft,shaft.position,Vector3(.05,.115,.21),-PI*.5,0.])
			WorkerThreadPool.wait_for_task_completion(vines[i+5*row][2])
			var c:Climber=vines[i+5*row][0]
			var gap:float=vines[i+5*row][1]
			var m:=Climber.growth()
			var n:=c.bake(self,"Wisteria_%d"%(i+5*row),m)
			n.hide()
			climbers.append([n,m,i+5*row,gap])
			tracking.append(c.tip_track)
			holds.append_array(c.wraps)
			for flower in c.hanging:
				racemes.append([i+5*row,flower[0],flower[1],flower[2],flower[3],flower[4]])
			waits.append(.0)
			count[0]+=c.branches
			count[1]+=c.blades
			count[2]+=c.petals
			finish=maxf(finish,c.finish)
		var beam:=kit.box(self,Vector3(4,1.29,z),Vector3(4.3,.08,.09),worn)
		for i in 9:
			var peg:=Vector3(.5*i-2.,0,.047 if row==1 else -.047)
			var pin:=kit.ball(self,beam.position+peg,Vector3(.024,.024,.009),bronze,false)
			if row==1: parts.append([pin,pin.position,Vector3(0,-1.232,.34),0.,.33])
		if row==1:
			south_lintel=beam
			parts.append([beam,beam.position,Vector3(0,-1.232,.34),0.,.33])
	kit.instance_fittings(standing,true)
	for i in 9:
		var rafter:=kit.box(self,Vector3(2.+.5*i,1.36,8),Vector3(.06,.06,2.30),worn)
		# Folding shade. The weathered members are nested alongside the
		# three rails that survived. Once both lintels carry their weight,
		# the bronze shoes slide apart and click into their sockets.
		var stack:=i/3
		var shift:float=-(i%3)*.432
		if i%3!=0:
			runners.append([rafter,rafter.position,shift,1.02+stack*.128])
		for z in [-.941,.941]:
			kit.box(rafter,Vector3(0,-.412,z/2.30),Vector3(1.078,.236,.045),bronze,false)
	seek(0.)

func reset():
	began=INF
	for mat in [worn,base]: mat.set_shader_parameter("began",1e6)
	for c in climbers: c[0].hide()
	seek(.0)

func restore(time:float,source:=Vector3(5,0,9)):
	if began<INF: return
	began=time
	worn.set_shader_parameter("began",time)
	base.set_shader_parameter("began",time)
	for c in climbers:
		var wait:=posts[c[2]].distance_to(source)*.192
		waits[c[2]]=wait
		c[1].set_shader_parameter("planted",time+.72+wait)
		c[0].show()

func seek(now:float):
	var k:=now-began
	for item in parts:
		var t:=smoothstep(0.,.68,k-item[4])
		var part:Node3D=item[0]
		part.position=item[1]+item[2]*(1.-t)+UP*sin(PI*t)*.089
		part.rotation.z=item[3]*(1.-t)
	for item in runners:
		var u:=clampf((k-item[3])/.744,.0,1.)
		var progress:=smoothstep(.0,.88,u)+.015*sin(PI*smoothstep(.71,1.,u))
		var n:Node3D=item[0]
		n.position=item[1]+Vector3.RIGHT*item[2]*(1.-progress)+UP*.009*sin(PI*u)

func ready_at()->float:
	return began+finish+.73+Array(waits).max()

func petal_at(i:int)->float:
	var sample=racemes[i]
	return began+.72+waits[sample[0]]+sample[2]

# The close camera and the glow on the tip read the same path used when
# baking the rings of the vine. Time here is the garden's absolute time.
func tip_at(i:int,now:float)->Vector3:
	var path:Array=tracking[i]
	var age:float=now-began-.72-waits[i]
	var a:int=0
	var b:int=path.size()-1
	while b-a>1:
		var middle:=(a+b)/2
		if path[middle].w<age: a=middle
		else: b=middle
	var u:=clampf(inverse_lerp(path[a].w,path[b].w,age),0.,1.)
	var point:Vector4=path[a].lerp(path[b],u)
	return Vector3(point.x,point.y,point.z)

func study_flower()->int:
	# A low, outward-facing cluster with room for the lens and no bench.
	var best:=INF
	var chosen:=-1
	for i in range(1,racemes.size(),2):
		var p:Vector3=racemes[i][1]
		if p.z<9.16 or p.x<2.8 or p.x>5.2: continue
		var cost:=p.y+absf(p.x-4.)*.14-p.z*.42
		if cost<best:
			best=cost
			chosen=i
	return chosen

func flower_center(i:int)->Vector3:
	return racemes[i][1]+UP*racemes[i][5]*.46
