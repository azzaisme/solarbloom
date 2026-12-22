extends Node3D
## Keep the falling leaves attached to their part of the route as the path
## shortens behind the player. The face of each blade starts at a random angle.
const UP=Vector3.UP
const GAP=.112
const LIMIT=163
const MAX_LEAVES=54
var game
var thread:MeshInstance3D
var ribbon:ShaderMaterial
var leaves:MultiMesh
var sparks:MultiMesh
var knots:=PackedVector3Array()
var past_route:=[]
var start:=.0
var taken:=.0
var count:=0

func setup(g):
	game=g
	ribbon=g.k.shader("play/ribbon")
	thread=MeshInstance3D.new()
	thread.material_override=ribbon
	thread.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(thread)
	leaves=items(blade(),MAX_LEAVES,1.12)
	sparks=items(g.k.globe,MAX_LEAVES*3,3.08)
	hide()

func blade()->Mesh:
	var b:=SurfaceTool.new()
	b.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in 8:
		for side in [-1,1]:
			for k in [0,1,2,1,3,2]:
				var f:=(j+int(k/2))*.125
				var w:=sin(f*PI)*float(k%2)
				b.set_color(Color("fff19d") if k%2==0 else Color("ffbd33"))
				b.add_vertex(Vector3(w*.026*side,w*.012-.017*sin(f*3.)+.005*f,f*.112-.045))
	b.generate_normals()
	return b.commit()

func items(shape:Mesh,n:int,light:float)->MultiMesh:
	var box:=MultiMeshInstance3D.new()
	var m:=MultiMesh.new()
	m.transform_format=MultiMesh.TRANSFORM_3D
	m.use_colors=true
	m.mesh=shape
	m.instance_count=n
	var coat:=StandardMaterial3D.new()
	coat.cull_mode=BaseMaterial3D.CULL_DISABLED
	coat.vertex_color_use_as_albedo=true
	coat.vertex_color_is_srgb=true
	coat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	coat.emission_enabled=true
	coat.emission=Color("ffae1a")
	coat.emission_energy_multiplier=light*.39
	box.material_override=coat
	box.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	box.multimesh=m
	add_child(box)
	return m

func route_changed(points:Array):
	if past_route==points: return
	past_route=points
	if points.size()<2:
		hide()
		knots.clear()
		count=0
		return
	var old_head:=.0
	var next:=Vector2(points[0].x,points[0].z)
	if knots.size()>1:
		var d:=.167
		for i in knots.size():
			var p:=knots[i]
			var gap:=next.distance_to(Vector2(p.x,p.z))
			if gap<d:
				d=gap
				old_head=i*GAP
		taken+=old_head
	else:
		start=game.t
		taken=.0
	knots.clear()
	var last:=next
	var left:=.0
	for i in range(1,points.size()):
		next=Vector2(points[i].x,points[i].z)
		var seg:=last.distance_to(next)
		if seg<.0001: continue
		while left<seg and knots.size()<LIMIT:
			var here:=last.lerp(next,left/seg)
			knots.append(Vector3(here.x,game.surface(here.x,here.y),here.y))
			left+=GAP
		left-=seg
		last=next
		if knots.size()>=LIMIT: break
	count=knots.size()
	if count<2: hide();return
	show()
	var b:=SurfaceTool.new()
	b.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in count:
		b.set_normal((knots[mini(i+1,count-1)]-knots[maxi(i-1,0)]).normalized())
		for side in [-1.,1.]:
			b.set_uv(Vector2(side,taken+i*GAP))
			b.add_vertex(knots[i]+UP*.633)
		if i:
			for k in [-2,-1,0,-1,1,0]: b.add_index(2*i+k)
	thread.mesh=b.commit()
	thread.extra_cull_margin=.437
	ribbon.set_shader_parameter("drift",.26 if game.voyage.reduced else 1.)
	ribbon.set_shader_parameter("end",taken+(count-1)*GAP)

func update(now:float,quiet:bool):
	visible=count>1 and not quiet
	if not visible: return
	var t:=now*(.41 if game.voyage.reduced else 1.)
	var m:=0
	var j:=0
	var eye:Vector3=game.hero.position
	var head:=0
	var best:=eye.distance_squared_to(knots[0])
	for i in range(1,mini(count,34)):
		var gap:=eye.distance_squared_to(knots[i])
		if gap<best:
			best=gap
			head=i
	ribbon.set_shader_parameter("head",head*GAP+taken)
	for i in range(1,count,3):
		if i<head: continue
		var p:=knots[i]
		var dz:=p.distance_to(eye)
		if dz<.58 or dz>16.: continue
		var wet:=smoothstep(.58,.94,dz)*(1.-smoothstep(11.,16.,dz))
		var seed_value:=float(int(roundf((taken/GAP+i)*.333))%679)*47.723
		var age:=fposmod(t*(.247+.04*sin(seed_value))+seed_value,1.)
		var axis:=seed_value+sin(seed_value*2.)*7.
		var a:=Basis.from_euler(Vector3(.93*cos(axis*3.+t*2.8),axis+age*2.13,.457*sin(11.*axis+t*3.21)))
		var size:=wet*(1.02+.31*cos(seed_value*2.3))*smoothstep(.0,.15,age)*(1.-smoothstep(.74,1.,age))
		var drop:=p+Vector3(.087*sin(axis+t*2.32)+.134*age*sin(seed_value),.642-.601*age*age+.053*sin(axis*2.+t*1.7),.126*cos(axis+age*6.))
		if age>.8: drop.y=lerpf(drop.y,p.y+.027,smoothstep(.8,.945,age))
		leaves.set_instance_transform(m,Transform3D(a.scaled(Vector3.ONE*maxf(.001,size)),drop))
		leaves.set_instance_color(m,Color("ffdb38").lerp(Color("ff9824"),.5+.5*sin(axis*8.)))
		m+=1
		for k in 3:
			var q:=t*1.49+axis+k*76.474
			var dot_size:=wet*(.008+.029*pow(.5+.5*sin(q*1.87),5.))
			var pos:=p+Vector3(.132*sin(q),.642+.134*cos(q*1.4),.154*cos(q))
			sparks.set_instance_transform(j,Transform3D(Basis().scaled(Vector3.ONE*dot_size),pos))
			sparks.set_instance_color(j,Color("fff8aa"))
			j+=1
	leaves.visible_instance_count=m
	sparks.visible_instance_count=j
