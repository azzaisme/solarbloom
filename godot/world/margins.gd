extends Node3D
## Draw the tideline in layers. Roots bend in the same wind as the garden.
## Seeded variants have distinct silhouettes, no texture cards facing the camera.
const Land=preload("res://world/land.gd")
const Kit=preload("res://garden/kit.gd")
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const COLORS=["ce986c","bd8567","826058","d5ab8c","a3795e"]
var rng:=RandomNumberGenerator.new()
var meshes:={}
var groups:={}
var mat:ShaderMaterial
var ground:Land
var k:Kit
var st:SurfaceTool
var stone_forms:=[]
var cane:=[]
var husk:=[]
var stone_paints:=[]
var sector:=Vector2i.ZERO
var sticks:=[]
var variant:=0

func radial(angle:float)->Vector3:
	return X*cos(angle)+Z*sin(angle)

func pick(a:float,b:float)->float: return rng.randf_range(a,b)

func stone_mesh(i:int)->ArrayMesh:
	var painter:=SurfaceTool.new()
	painter.begin(Mesh.PRIMITIVE_TRIANGLES)
	var profile:=[Vector2(.21,-.975),Vector2(.732,-.814),Vector2(.954,-.503),Vector2(1.,-.058),Vector2(.918,.384),Vector2(.734,.735),Vector2(.363,.92),Vector2(.015,.96)]
	for j in profile.size():
		var row:Vector2=profile[j]
		for a in 13:
			var f:=TAU*a/13.
			var d:=radial(f)
			var bump:=.071*sin(i+f*3.+row.y)+.083*cos(f*2.+.15*j+i*3.)
			var p:=d*row.x*(1.+bump)+UP*(row.y+.097*row.x*sin(4.*f+.41*i))
			p.x+=row.y*(.109+.055*i)
			var n:=(d*row.x*.87+UP*row.y).normalized()
			painter.set_normal(n)
			painter.set_color(Color(COLORS[i]).darkened(.265-.23*row.y+.033*sin(a*3.+i)))
			painter.set_uv(Vector2(.0,1.))
			painter.add_vertex(p)
			if j==0: continue
			var v:=13*j+a
			var w:=13*j+(a+1)%13
			for r in [v-13,w-13,v,v,w-13,w]: painter.add_index(r)
	var mesh:=ArrayMesh.new()
	var lobes:={.005:stone_rows([0,2,3,4,6,7],8),.014:stone_rows([0,3,5,7],5)}
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,painter.commit_to_arrays(),[],lobes)
	return mesh

# The same coloured strata run across the stones all the way to the bay.
# Skip alternate rings once a stone is only a few pixels across.
func stone_rows(bands:Array,segments:int)->PackedInt32Array:
	var indices:=PackedInt32Array()
	for j in range(1,bands.size()):
		for i in segments:
			var start:=roundi(13.*i/segments)
			var end:=roundi(13.*(i+1)/segments)%13
			var lower:int=13*bands[j-1]
			var upper:int=13*bands[j]
			indices.append_array(PackedInt32Array([lower+start,lower+end,upper+start,upper+start,lower+end,upper+end]))
	return indices

func leaf_point(p:Vector3,n:Vector3,c:Color,bend:float):
	st.set_normal(n.normalized())
	st.set_color(c)
	st.set_uv(Vector2(bend,0))
	st.add_vertex(p)

func stalk(a:Vector3,b:Vector3,c:Vector3,w:float,colour:Color,head:=false):
	var tangent:=(c-a).normalized()
	var axis:=tangent.cross(Vector3(.082,1.,-.03)).normalized()
	var prev:=a
	for j in range(1,6):
		var f:=j*.2
		var p:=a.lerp(b,f).lerp(b.lerp(c,f),f)
		var width:=w*(.66+.445*sin(f*PI))*(1.-smoothstep(.58,1.,f))
		var n:=axis.cross(p-prev).normalized().lerp(UP,.37)
		if j==5: width=.0
		for side in [-1.,1.]:
			var start:Vector3=prev+axis*w*side*(.65+.42*sin((f-.2)*PI))*(1.-smoothstep(.58,1.,f-.2))
			var end:Vector3=p+axis*width*side
			var col:=colour.darkened(.38*(1.-f))
			leaf_point(prev,n,col,prev.y)
			leaf_point(start,n+axis*.36*side,col,prev.y)
			leaf_point(p,n,colour,p.y)
			leaf_point(p,n,colour,p.y)
			leaf_point(start,n+axis*.36*side,col,prev.y)
			leaf_point(end,n+axis*.36*side,col,p.y)
		prev=p
	if not head: return
	var toe:=a.lerp(b,.8).lerp(b.lerp(c,.8),.8)
	for m in 6:
		var d:=radial(m*TAU/6.)
		var e:=radial((m+1)*TAU/6.)
		var tip:=c+tangent*.035
		var v:=(toe+c)*.5
		for pt in [toe,v+d*.012,v+e*.012,v+d*.012,v+e*.012,tip]:
			leaf_point(pt,d+UP*.315,Color("e5b968"),pt.y)

func tuft(i:int)->ArrayMesh:
	st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in range(8+i):
		var length:=pick(.152,.376)
		var d:=radial(2.402*j+i)
		var a:=d*pick(.008,.086)-UP*.015
		var b:=a+d*length*.41+UP*length*.84
		var end:=a+d*length*pick(.57,1.3)+UP*length*pick(.43,1.06)+X*.046
		stalk(a,b,end,pick(.009,.025),Color("a5713b").lerp(Color("f2cc76"),pick(.0,.95)))
	for j in 3:
		var a:=radial(j*2.43+i)*.04
		var b:=a+UP*pick(.233,.341)
		stalk(a,b,b+UP*pick(.06,.13)+X*.137,.005,Color("ce9a5c"),true)
	var data:=st.commit_to_arrays()
	var full:=PackedInt32Array()
	full.resize(data[Mesh.ARRAY_VERTEX].size())
	for j in full.size():full[j]=j
	data[Mesh.ARRAY_INDEX]=full
	var distant:=PackedInt32Array()
	var middle:=PackedInt32Array()
	var start:=0
	for j in range(11+i):
		# Each bent ribbon has two half blades per segment, each with six
		# vertices. Keep its root, middle bend, tip and (if present) grains.
		for idx in [1,7,17,17,7,23,17,23,50]:middle.append(start+idx)
		for idx in [1,7,50]:distant.append(start+idx)
		start+=60
		if j>=8+i:
			for h in 3:
				var a:=start+12*h+1
				var b:=start+12*((h+1)%3)+1
				middle.append_array(PackedInt32Array([start,a,b,a,b,start+5]))
				distant.append_array(PackedInt32Array([start,a,b,a,b,start+5]))
			start+=36
	assert(full.size()==start)
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data,[],{.004:middle,.01:distant})
	return mesh

func batch(mesh:Mesh,pos:Vector3,scale_value:Vector3,turn:float,tilt:=.0):
	var dock:=Vector2i(floori(pos.x/24.),floori(pos.z/24.))
	var id:=[mesh,dock]
	if not groups.has(id): groups[id]=[]
	groups[id].append(Transform3D(Basis(UP,turn)*Basis(Z,tilt)*Basis.from_scale(scale_value),pos))

func stone(pos:Vector3,w:float,tall:float,depth:float,turn:=.0):
	var mesh:Mesh=stone_forms[rng.randi_range(0,4)]
	if ground.stairs.cells.has(Vector2i(floori(pos.x),floori(pos.z))): return
	batch(mesh,pos,Vector3(w,tall,depth),turn,pick(-.15,.15))

func grass(p:Vector3,width:=1.):
	batch(cane[rng.randi_range(0,3)],p,Vector3.ONE*width,pick(-.4,.4))

func scrub(group:Node3D,start:Vector3,direction:Vector3,w:float,order:int):
	var mid:=start+direction*.43
	var end:=start+direction
	mid+=radial(pick(0.,TAU))*direction.length()*.149
	var bark:Material=k.paint(["5c3930","795035","85593e"][order%3])
	k.rod(group,start,mid,w,bark)
	k.ball(group,mid,Vector3.ONE*w,bark)
	k.rod(group,mid,end,w*.756,bark)
	if order<=0: return
	for i in (3 if order<3 else 4):
		var d:=radial(pick(-.63,.63)+i*TAU/3.)*pick(.34,.84)+UP*pick(.31,.98)
		d=(d+direction.normalized()*.38+X*.32).normalized()*direction.length()*pick(.46,.748)
		scrub(group,end if i!=1 else mid,d,w*.585,order-1)

# Dead tamarisks on the ruined beach, by the square they stand on. Palms and
# clean sand take their place.
var husks:={}
func wake(beds:Dictionary):
	for key in husks: husks[key].visible=beds.get(key,{}).get("ground","")!="restored"

func beach():
	for p in [Vector2(4.23,42.55),Vector2(11.67,41.54),Vector2(14.38,35.11),Vector2(4.74,25.7),Vector2(13.64,29.43),Vector2(3.1,19.7)]:
		var trees:=k.group(self,"Tamarisk")
		husks[Vector2i(floori(p.x),floori(p.y))]=trees
		var root:=Vector3(p.x,ground.level(p.x,p.y)-.09,p.y)
		var w:=pick(.58,1.32)
		scrub(trees,root,(X*pick(-.246,.06)+UP*.941)*w,.141*w,3)
		for i in 6:
			stone(root+UP*.026+radial(2.4*i)*pick(.14,.34),.18,pick(.097,.24),.13,i)
		k.instance_fittings(trees,true)
	# Low bars of windblown shells, stones and dry marram above the surf line.
	for z in range(16,48):
		for x in range(-16,16):
			var kind:=ground.kind(x,z)
			if kind!=Land.SAND: continue
			var p:=ground.midpoint(x,z)
			var s:=sin(x*.81+cos(z*.979))+cos(z*1.853+x*.167)
			if s>1.05:
				for i in 2:
					var pt:=p+radial(i*2.4+z)*pick(.073,.357)
					pt.y=ground.level(pt.x,pt.z)
					var w:=pick(.025,.138)
					stone(pt,w,w*pick(.49,.93),w*.731,i)
			if s<.92: continue
			for j in 1+int((s-.6)*1.8):
				var pt:=p+radial(j*2.42+x)*pick(.103,.424)
				pt.y=ground.level(pt.x,pt.z)
				grass(pt,pick(.381,1.02))
	for center in [Vector3(3.64,-3.31,46.8),Vector3(13.19,-3.41,46.65),Vector3(1.3,-3.69,51.64),Vector3(-6.,-3.42,49.24),Vector3(18.17,-3.69,49.7)]:
		for i in 17:
			var p:Vector3=center+radial(i*2.413)*pick(.126,.94)
			var w:=pick(.12,.48)
			stone(p-UP*pick(.13,.42),w,pick(.19,.47),w*pick(.7,1.31),i)
		for i in 9: grass(center+radial(i*2.412)*.26-UP*.12,pick(.39,.76))
	# Seven cut-stone steps meet the old park ramp. Thin noses and small chips
	# allow the selector and each boot to follow the same continuous slope.
	var steps:=k.group(self,"Bath stone")
	for j in range(15):
		var z:=13.09+j*.2
		var h:=ground.level(9.,z)
		for a in 2:
			var p:=Vector3(8.5+a,h-.061,z)
			k.box(steps,p,Vector3(.989,.176,.213),"cd9869" if (j+a)%4 else "c58d69")
			k.box(steps,p+UP*.08,Vector3(.994,.043,.218),"e3ba90")
		for side in [-1.,1.]:
			var p:=Vector3(9.+side*1.123,h,z)
			stone(p,.163,.135,.214,j*PI)
			if j%3==1: grass(p+UP*.064,pick(.39,.84))
	k.instance_fittings(steps,true)

func shoals():
	# Rock left behind by eddies. The same shingle is visible in the dry
	# river and through the refracted water after the Cistern wakes.
	for cell in ground.beds:
		var pt:=ground.midpoint(cell.x,cell.y)
		pt.y=ground.bed_level(cell.x,cell.y)
		if pt.y<Land.SEA-.35: continue
		var rim:=false
		for d in Land.CARDINAL:
			if not ground.beds.has(cell+d): rim=true
		var v:=sin(cell.x*1.371+cell.y*.69)+cos(cell.y*2.161+sin(cell.x*2.18))
		if v<-.811 and not rim: continue
		var pos:=pt+radial(v*9.878)*pick(.192,.361)
		for i in (7 if rim else 4):
			var p:=pos+radial(i*2.399)*pick(.046,.236)
			var w:=pick(.036,.153) if i==0 or i==3 else pick(.013,.066)
			stone(p-UP*w*.094,w,w*pick(.37,.831),w*pick(.621,1.04),pick(.0,TAU))
	for seedling in ground.ledges.seeds:
		var under:Vector2i=seedling[1]
		if not ground.beds.has(under): continue
		var p:Vector3=seedling[2]
		var outward:Vector3=seedling[3]
		var rim:bool=seedling[5]
		if not rim and not (seedling[4]>.62 and seedling[4]<3.): continue
		if under.x in [-3,-2] and under.y in [16,22,26]: continue
		if under.x==64 and under.y==47: continue
		var h:=ground.bed_level(under.x,under.y)
		if h<Land.SEA-.24: continue
		var reach:=.076 if rim else .217
		var w:=pick(.11,.217) if rim else pick(.183,.34)
		var pt:=p+outward*reach
		pt.y=h+.085
		if rng.randf()<.81: stone(pt,w,pick(.68,1.19)*w,w*1.23,pick(.0,TAU))
		for i in 4:
			var small:=w*pick(.29,.77)
			var q:=pt+outward.cross(UP)*pick(-.393,.415)+outward*pick(.048,.13)
			stone(q-UP*.031,small,.77*small,small*1.13,pick(.0,TAU))

func setup(land:Land,tools:Kit):
	ground=land
	k=tools
	rng.seed=16436883
	mat=k.shader("world/thatch",{"roots":ground.soil,"origin":float(ground.lo),"span":float(ground.span)})
	for i in 5: stone_forms.append(stone_mesh(i))
	for i in 4: cane.append(tuft(i))
	for z in range(ground.lo,ground.hi):
		for x in range(ground.lo,ground.hi):
			var p:=ground.midpoint(x,z)
			if p.y<Land.SEA+.01: continue
			if ground.beds.has(Vector2i(x,z)): continue
			# Here the stream cuts a continuous notch through the ledge.
			if z==15 and x>=-7 and x<=1 or z==21 and x>=-5 and x<=-1 or x==63 and z>=46 and z<=48: continue
			var under:=ground.at(x,z)
			if ground.rooftops.has(Vector2i(x,z)): continue
			if under.size()>4 or int(under[1])==Land.JETTY: continue
			for d in Land.CARDINAL:
				var down:=ground.base(x+d.x,z+d.y)
				var drop:=p.y-down
				if ground.beds.has(Vector2i(x+d.x,z+d.y)): continue
				if drop<.62 or (z<16 and z>=0 and x<16 and x>=0 and x>=7 and x<=10 and z>=12): continue
				var forward:=Vector3(d.x,0,d.y)
				var right:=forward.cross(UP)
				var angle:=atan2(d.x,d.y)
				var edge:=p+forward*.393
				var feet:=p+forward*.539-UP*drop
				for j in 2:
					var pt:=feet+right*(j-.5)*.47
					var w:=pick(.18,.43)
					stone(pt,w,pick(.132,.435),w*.74,angle)
					if rng.randf()<.479 and down>Land.SEA+.138: grass(pt+forward*.194,pick(.34,.77))
				if down>Land.SEA:
					if rng.randf()<.39: grass(edge-forward*.171,pick(.341,.91))
				elif p.y<Land.SEA+.68:
					for j in 4:
						var pt:=edge+right*(j-1.5)*.231
						var w:=pick(.117,.303)
						stone(pt+forward*.118-UP*.134,w,pick(.089,.229),w,angle)
	beach()
	shoals()
	for key in groups:
		var positions:Array=groups[key]
		var shared:=MultiMesh.new()
		shared.transform_format=MultiMesh.TRANSFORM_3D
		shared.mesh=key[0]
		shared.instance_count=positions.size()
		for i in positions.size(): shared.set_instance_transform(i,positions[i])
		var parent:=MultiMeshInstance3D.new()
		parent.multimesh=shared
		parent.material_override=mat
		parent.visibility_range_end=46.
		parent.set_layer_mask_value(4,true)
		add_child(parent)
	groups.clear()
