extends "res://plants/climber.gd"
## A plant follows a strip of masonry. Ray intersections use the original
## model, including tapered walls, the lip of a window and the roof overhang.
## Only the finished indexed growth mesh survives this pass.
const X=Vector3.RIGHT
const Z=Vector3.BACK
var triangles:TriangleMesh
var space:=Transform3D.IDENTITY
var undo:=Transform3D.IDENTITY
var face_count:=0
var petal:=Color("f6aa7f")

func sample(body:Node3D):
	# Exclude independent mechanics (lock leaves, clock hands).
	var size:=.0
	var chosen:Mesh
	for part in body.find_children("*","MeshInstance3D",true,false):
		var estimate:float=part.get_aabb().get_volume()
		if estimate<=size: continue
		size=estimate
		space=body.get_parent().global_transform.affine_inverse()*part.global_transform
		space.origin-=body.position
		undo=space.affine_inverse()
		chosen=part.mesh
	# Two solid pieces surround the leaf emblem. Follow both without
	# attaching to the moving leaf.
	if chosen: stones=[[Transform3D.IDENTITY,read(chosen)]]
	var arch:=body.find_child("arch",true,false) as MeshInstance3D
	var dais:=body.find_child("dais",true,false) as MeshInstance3D
	if arch and dais:
		stones.clear()
		var into_parent:Transform3D=body.get_parent().global_transform.affine_inverse()
		into_parent.origin-=body.position
		for part in [dais,arch]:
			stones.append([into_parent*part.global_transform,read(part.mesh)])
		space=Transform3D.IDENTITY
		undo=Transform3D.IDENTITY

var stones:=[]
func read(mesh:Mesh)->Array:
	var out:=[]
	for s in mesh.get_surface_count():
		var a:Array=mesh.surface_get_arrays(s)
		out.append([a[Mesh.ARRAY_VERTEX],a[Mesh.ARRAY_INDEX]])
	return out

# Everything after this only does sums, so another core can take it from here.
func lay():
	if stones.is_empty(): return
	var faces:=PackedVector3Array()
	for stone in stones:
		for s in stone[1]:
			var points:PackedVector3Array=stone[0]*s[0]
			if s[1]==null or s[1].is_empty():
				faces.append_array(points)
				continue
			var at:=faces.size()
			faces.resize(at+s[1].size())
			for i in s[1]:
				faces[at]=points[i]
				at+=1
	stones.clear()
	triangles=TriangleMesh.new()
	triangles.create_from_faces(faces)

func support(origin:Vector3,normal:Vector3)->Vector3:
	if triangles:
		var a:=undo*(origin+normal*8.)
		var b:=undo*(origin-normal*.041)
		var hit:=triangles.intersect_segment(a,b)
		if hit.has("position"):
			face_count+=1
			return space*Vector3(hit.position)+normal*.012
	return Vector3.INF

func plant_strip(path:PackedVector3Array,normal:Vector3,t:float,pour:=false):
	if path.size()<4: return
	var v:=UP.cross(normal)
	var speed:=rand(.726,1.23)
	var shake:=rand(-1.,1.)
	var fruit:=t+.14
	var span:=stem(path,.013,.0026,Color("5d6927"),t,speed,6,.0,.067,.65)
	if path[0].y<.112:
		# The first rosette spills out from the crack between stones.
		for l in 13:
			var outward:=radial(float(l)*2.4)
			var dir:Vector3=normal*.83+outward*.91+UP*rand(.06,.77)
			var p:=path[0]+normal*.052+v*rand(-.13,.13)
			leaflet(p,dir,t-.43+rand(.06,.33),rand(.105,.298),.106,.074)
			if l%4==0:
				var joint:=p+.144*dir.normalized()+UP*rand(.073,.219)
				var open:=stem([p,joint],.004,.001,STEM,t,.42,4,.05,.344)
				daisy(joint,open,rand(.043,.068),petal if l%8 else WHITE,.355)
	for i in range(1,path.size()):
		t+=path[i].distance_to(path[i-1])/speed
		if i%2!=0: continue
		var extent:=rand(.111,.207)
		var node:Vector3=path[i]
		var off:=sin(i*.319+shake)*.374
		var tangent:=path[i-1].direction_to(path[i])
		for j in 2:
			var drift:Vector3=normal*rand(.165,.783)+v*((1. if j==0 else -1.)+off)+UP*rand(-.93,.45)
			leaflet(node,drift,t+rand(.03,.18),extent,.095,.024)
			if j==1 and (i%4==0 or pour): leaflet(node,drift*.53+normal+UP*.74,t+.08,extent*1.054)
		if i>1 and i+2<path.size() and rand(0.,1.)<.121:
			spiral(node,tangent,v,t+.065,extent*.977)
		if t<fruit or rand(.0,1.)<.571: continue
		var stalk:=node+normal*extent*.79
		var at:=stem([node,stalk],.004,.002,STEM,t+.16,.31,4,.029,.166)
		daisy(stalk,at,rand(.045,.085),petal if i%3 else WHITE,.21)
		fruit=t+.23
		if pour and i>path.size()*.64 and rand(.0,1.)<.45:
			raceme(stalk+normal*.038,at+.26,rand(.197,.451),rand(-.075,.066))
	if pour and rand(.0,1.)<.75:
		raceme(path[-1],span+.1,rand(.23,.53),rand(-.08,.11))

func trace(normal:Vector3,u:float,bottom:float,top:float,widen:float,along:float=.0,drape:=false):
	var n:=maxi(8,int((absf(top-bottom)+absf(along))/.059))
	var phase:=rand(.0,TAU)
	var right:=UP.cross(normal)
	var path:=PackedVector3Array()
	var birth:=rand(.0,.617)+.759+minf(bottom*.82,3.)
	var last:=Vector3.INF
	for i in n+1:
		var ratio:=i/float(n)
		var x:=u+along*ratio+widen*(.54*sin(i*.176+phase)+.26*cos(i*.311-phase)+.137*sin(i*.789))
		var y:=lerpf(bottom,top,ratio)+sin(PI*ratio)*.061*cos(i*.181)
		var node:=support(right*x+UP*y,normal)
		if node==Vector3.INF or (last!=Vector3.INF and last.distance_to(node)>.518):
			plant_strip(path,normal,birth,drape)
			# An air gap ends the shoot. Never bridge a window or the
			# open span of a lock door with a strand through thin air.
			return
		if last!=Vector3.INF and last.distance_to(node)>.128:
			# Turn around the lip instead of slicing through the cornice.
			var out:=normal.dot(node-last)
			path.append(last+normal*out if out>.0 else node-normal*out)
		path.append(node)
		last=node
	plant_strip(path,normal,birth,drape)

func blanket_ring(height:float,count:int,top:float):
	for j in count:
		var out:=Z.rotated(UP,TAU*j/count)
		var depth:=height*rand(.646,1.)
		trace(out,rand(-.23,.23),.064,depth,.27,rand(-.34,.34),true)
		if j%2:
			trace(out,rand(-.31,.31),depth*.514,top,.48,rand(-.27,.27),true)

func arch(s:float):
	# The monument is recessed. Fold over the plinth with one continuous
	# runner, then take surface samples normal to the curved arch itself.
	var path:=PackedVector3Array()
	for j in 12:
		var p:=support(Vector3(.543*s,.037+.048*j,.0),Z)
		if p!=Vector3.INF:
			if not path.is_empty() and path[-1].z-p.z>.104:
				path.append(Vector3(p.x,p.y,path[-1].z))
			path.append(p)
	for i in 10:
		var p:=support(Vector3(.552*s,.0,.597-.06*i),UP)
		if p!=Vector3.INF: path.append(p)
	for i in 22:
		var p:=support(Vector3((.604+.023*cos(i*.539))*s,.724+i*.055,-.201),Z)
		if p!=Vector3.INF: path.append(p)
	for j in range(1,19):
		var a:=j*PI/34.
		var p:=support(Vector3(.612*cos(a)*s,1.879+.612*sin(a),-.201),Z)
		if p!=Vector3.INF: path.append(p)
	plant_strip(path,Z,rand(.663,1.02),true)

func cover(body:Node3D,kind:String):
	sample(body)
	climb(kind)

func climb(kind:String):
	lay()
	match kind:
		"hall":
			petal=Color("ed7360")
			for v in [Z,-Z]:
				for side in [-1.,1.]:
					trace(v,side*1.723,.018,1.71,.104,.0,true)
					trace(v,side*1.63,1.391,1.49,.073,-1.477*side,true)
					trace(v,side*1.78,1.496,1.631,.125,-1.761*side,true)
					trace(v,side*.629,.025,1.471,.087)
			for v in [X,-X]:
				for off in [-.8,-.136,.688]: trace(v,off,.1,rand(.81,1.66),.21)
		"mast":
			petal=Color("eff7e0")
			for side in [-1.,1.]:
				for v in [Z,-Z,X,-X]: trace(v,side*.413,.03,rand(.816,1.17),.141,-side*.186)
		"sealock":
			petal=Color("fff0a3")
			for side in [-1.,1.]:
				for v in [Z,-Z]:
					trace(v,side*.927,.03,1.741,.263,-.22*side,true)
					trace(v,side*.813,1.472,.711,.157,.207*side)
				for n in [-.419,.316]: trace(X*side,n,.059,1.636,.148,.0,true)
		"clock":
			petal=Color("d1a7fa")
			for v in [X,Z,-X,-Z]:
				for s in [-1.,1.]:
					trace(v,s*.889,.05,rand(2.137,3.437),.242,s*.051)
					trace(v,s*.769,2.056,1.911,.085,s*-.868,true)
		"cistern":
			petal=Color("a7c7ff")
			for j in range(1,10):
				trace(Z.rotated(UP,j*TAU/10.),.0,.05,rand(1.112,2.81),.22,.074,true)
		"crystal":
			petal=Color("ffca63")
			for s in [-1.,1.]:
				arch(s)
				trace(X*s,.28*s,.08,2.111,.072,.0,true)
				trace(-Z,s*.58,.649,2.149,.111,.0,true)
		"greenhouse":
			petal=Color("fc9b78")
			# The windows occupy the band between the stone sill and the
			# eaves. Leave space here for the open sashes and the bee run.
			for j in 16:
				var v:=Z.rotated(UP,TAU*j/16.)
				trace(v,rand(-.21,.21),.039,rand(.329,.576),.196,rand(-.14,.14))
				if j%2:trace(v,rand(-.31,.31),1.371,2.741,.307,rand(-.41,.41))
		"observatory":
			petal=Color("eff2ee")
			blanket_ring(1.175,9,2.146)
		"spire":
			petal=Color("fef6bb")
			for v in [X,Z,-X,-Z]:
				for s in [-1.,1.]:
					trace(v,.963*s,.09,rand(2.447,4.),.216,.07,true)
					trace(v,.873*s,4.042,3.87,.194,-s*1.381,true)
