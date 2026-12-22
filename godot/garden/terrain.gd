extends Node3D

const Kit=preload("res://garden/kit.gd")
const NEVER=1000000.
const POND=Vector2(2.5,12)
const UP=Vector3.UP
var plan:Dictionary
var data:Image
var map:ImageTexture
var occlusion:Image
var ao:ImageTexture
var paint:ShaderMaterial
var dirty:=false
var positions:=PackedVector3Array()
var triangles:=PackedInt32Array()
var normals:=PackedVector3Array()
var seen:=0
var cells:Array
var root_times:=PackedFloat32Array()
var trees:={}
var tool:Kit
var shape:ImageTexture
var shares:=[]
# What the player has laid, by square. Beds, kerbs and turf are cut again to suit.
var laid:={}
var moved:={}
var recut:=false
const STAIRS=[0.,-.31111111,-.88888889,-1.2]

# The beds are planted in squares but edged in curves. This holds how far each
# point is into a bed: one in the middle, a half on the kerb, none on the path.
const FINE=512
static var verge:=PackedFloat32Array()

static func soil(x:float,z:float)->float:
	if verge.is_empty() or x<0. or z<0. or x>=16. or z>=16.: return 1.
	var u:=clampf(x*32.-.5,.0,FINE-1.001)
	var v:=clampf(z*32.-.5,.0,FINE-1.001)
	var i:=int(u)
	var j:=int(v)
	var at:=j*FINE+i
	return lerpf(lerpf(verge[at],verge[at+1],u-i),lerpf(verge[at+FINE],verge[at+FINE+1],u-i),v-j)

# Blurring the squares rounds every corner and leaves straight runs in place.
func soften(lo:Vector2i,hi:Vector2i,squares:Image)->PackedFloat32Array:
	var fresh:=verge.duplicate()
	const SOFT=.42
	var weights:=shares
	for i in (FINE if shares.is_empty() else 0):
		var x:=(i+.5)/32.
		var row:=[]
		for c in range(floori(x)-2,floori(x)+3):
			var near:=1./(1.+exp(-1.702*(c+1-x)/SOFT))
			var far:=1./(1.+exp(-1.702*(c-x)/SOFT))
			row.append([clampi(c,0,15),near-far])
		weights.append(row)
	var strips:=PackedFloat32Array()
	strips.resize(16*FINE)
	var left:=maxi(0,(lo.x-2)*32)
	var right:=mini(FINE,(hi.x+3)*32)
	for z in range(maxi(0,lo.y-4),mini(16,hi.y+5)):
		for i in range(left,right):
			var sum:=.0
			for w in weights[i]: sum+=w[1]*(.0 if squares.get_pixel(w[0],z).g>.5 else 1.)
			strips[z*FINE+i]=sum
	fresh.resize(FINE*FINE)
	for j in range(maxi(0,(lo.y-2)*32),mini(FINE,(hi.y+3)*32)):
		for i in range(left,right):
			var sum:=.0
			for w in weights[j]: sum+=w[1]*strips[w[0]*FINE+i]
			fresh[j*FINE+i]=sum
	return fresh

static func pond_dist(p:Vector2)->float:
	var q:Vector2=(p-POND).abs()-Vector2(.99,1.405)
	var wav:=sin(p.x*3.6+p.y*.87)*.068+sin(p.y*4.89)*.033+cos(p.x*9.3+p.y*2.58)*.025
	return q.max(Vector2.ZERO).length()+minf(maxf(q.x,q.y),0.)-.477+wav

static func level(x:float,z:float)->float:
	if z>=13. and x>=8. and x<10.:
		var i:=clampi(floori(z)-13,0,2)
		return lerpf(STAIRS[i],STAIRS[i+1],clampf(z-i-13,0.,1.))
	if x<4.46 and z>9.5 and z<14.47:
		var d:=pond_dist(Vector2(x,z))
		var bed:=1.-smoothstep(-.55,-.145,d)
		var swirl:=sin(5.*x+1.24*z)*.016+cos(6.33*z-2.7*x)*.009
		var throat:=Vector2(x-2.498,z-11.47)
		var spring:=.126*exp(-2.38*throat.length_squared())
		return -.077*(1.-smoothstep(-.046,.125,d))-.291*(1.-smoothstep(-.48,-.032,d))-bed*(.013+spring+swirl)
	return 0.

func build(kit:Kit):
	tool=kit
	plan=JSON.parse_string(FileAccess.get_file_as_string("res://art/park/plan.json"))
	cells=plan.tiles
	for t in plan.trees: trees[int(t.z)*16+int(t.x)]=t
	data=Image.create_empty(16,16,false,Image.FORMAT_RGBAF)
	occlusion=Image.create_empty(512,512,false,Image.FORMAT_R8)
	occlusion.fill(Color.WHITE)
	root_times.resize(256)
	root_times.fill(NEVER)
	for i in 256:
		var x:=i%16
		var z:=i/16
		var q=plan.tiles[i]
		var road:bool=q[0]=="paving" or q[4]!=null or (x==8 and z==9)
		data.set_pixel(x,z,Color(NEVER,1. if road else 0.,0,0))
		patch(x,z,22 if x<=4 and z>=9 and z<=14 else 1)
	verge=soften(Vector2i.ZERO,Vector2i(15,15),data)
	map=ImageTexture.create_from_image(data)
	shape=ImageTexture.create_from_image(Image.create_from_data(FINE,FINE,false,Image.FORMAT_RF,verge.to_byte_array()))
	ao=ImageTexture.create_from_image(occlusion)
	paint=kit.shader("garden/floor",{
		"state":map,"verge":shape,"contact":ao,"earth":preload("res://art/park/soil.jpg"),
		"silt":preload("res://art/park/silt.jpg"),"brick":preload("res://art/park/footpath.jpg"),
		"grass":preload("res://art/meadow-grass.png"),"relief":preload("res://art/park/slab.jpg"),
		"stone":preload("res://art/park/finish.png"),"stone_n":preload("res://art/park/normal.png")})
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=positions
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_INDEX]=triangles
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	kit.mesh(self,mesh,Vector3.ZERO,paint,false).name="Park surface"
	# Stone retaining cheeks follow the actual three pitches of the approach.
	for x in [8.,10.]:
		for i in 3:
			var a:=Vector3(x,STAIRS[i],13+i)
			var b:=Vector3(x,STAIRS[i+1],14+i)
			var ledge:=kit.box(self,(a+b)*.5+UP*.06,Vector3(.12,.13,a.distance_to(b)+.07),"d2b186")
			ledge.rotation.x=atan(a.y-b.y)
			var st:=SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			for v in [a,b,Vector3(x,0,14+i),a,Vector3(x,0,14+i),Vector3(x,0,13+i)]:
				st.add_vertex(v)
			st.generate_normals()
			var lining:=StandardMaterial3D.new()
			lining.cull_mode=BaseMaterial3D.CULL_DISABLED
			lining.albedo_color=Color("8e684e")
			kit.mesh(self,st.commit(),Vector3.ZERO,lining)

func patch(x:int,z:int,n:int):
	var first:=positions.size()
	var ramp:=z>=13 and x>=8 and x<10
	for row in n+1:
		for col in n+1:
			var a:=x+float(col)/n
			var b:=z+float(row)/n
			var h:=level(a,b) if n>1 else 0.
			var normal:=UP
			if ramp:
				h=STAIRS[z-13+row]
				normal=Vector3(0,1,STAIRS[z-13]-STAIRS[z-12]).normalized()
			elif h<0:
				normal=Vector3(level(a-.016,b)-level(a+.016,b),.032,level(a,b-.016)-level(a,b+.016)).normalized()
			positions.append(Vector3(a,h,b))
			normals.append(normal)
			if not col or not row: continue
			var k:=first+row*(n+1)+col
			triangles.append_array([k-n-2,k-n-1,k,k-n-2,k,k-1])

func stamp(p:Vector3,rx:float,rz:float,power:float=.55):
	# Soft baked contact for feet of columns, stones, benches and the hedge.
	var start:=Vector2i(floori((p.x-rx)*32),floori((p.z-rz)*32))
	var end:=Vector2i(ceili((p.x+rx)*32),ceili((p.z+rz)*32))
	for y in range(maxi(0,start.y),mini(512,end.y)):
		for x in range(maxi(0,start.x),mini(512,end.x)):
			var d:=Vector2(((x+.5)/32.-p.x)/rx,((y+.5)/32.-p.z)/rz).length()
			var darkness:float=1.-power*(1.-smoothstep(.0,1.,d))
			if darkness<occlusion.get_pixel(x,y).r: occlusion.set_pixel(x,y,Color(darkness,0,0))

func finish_ao():
	ao.update(occlusion)

func center(i:int)->Vector3:
	var x:=i%16+.5
	var z:=i/16+.5
	return Vector3(x,level(x,z),z)

func index(p:Vector3)->int:
	if p.x<0 or p.z<0 or p.x>=16 or p.z>=16: return -1
	return floori(p.z)*16+floori(p.x)

func ignite(i:int,when:float,from:Vector3)->bool:
	if i<0 or i>=256 or root_times[i]<=when: return false
	var c:=data.get_pixel(i%16,i/16)
	var d:=from.direction_to(center(i))
	data.set_pixel(i%16,i/16,Color(when,c.g,d.x,d.z))
	if root_times[i]>=NEVER and not cells[i][3] and cells[i][4]==null: seen+=1
	root_times[i]=when
	dirty=true
	return true

const CODES={"paving":1.,"sand":1.,"road":.75,"soil":.25,"grass":0.}
func natural(i:int)->bool:
	return cells[i][0]=="paving" or cells[i][4]!=null or i==152

# A square takes what the player laid on it, or goes back to how it was.
func relay(i:int,what:String):
	if laid.get(i,"")==what: return
	if what=="": laid.erase(i)
	else: laid[i]=what
	var c:=data.get_pixel(i%16,i/16)
	c.g=CODES.get(what,1. if natural(i) else 0.)
	data.set_pixel(i%16,i/16,c)
	dirty=true
	moved[i]=true

func is_bed(i:int)->bool:
	var c:Array=cells[i]
	if c[4]!=null or c[0]=="water" or c[7] in ["shed","bandstand"]: return false
	return laid[i] in ["grass","soil"] if laid.has(i) else c[0]=="lawn"

func is_walk(i:int)->bool:
	if cells[i][4]!=null: return false
	return not laid[i] in ["grass","soil"] if laid.has(i) else cells[i][0]=="paving"

# Cuts the curves again around every square that changed, on another thread.
# Returns those squares once the new curves are in place. Anything that reads
# the curves from a thread of its own counts itself in readers meanwhile.
static var readers:=0
var cutting:=-1
var cut:=[]
var curves:=PackedFloat32Array()
func reshape()->Array:
	if cutting<0:
		if moved.is_empty(): return []
		cut=moved.keys()
		moved={}
		var lo:=Vector2i(15,15)
		var hi:=Vector2i.ZERO
		for i in cut:
			lo=lo.min(Vector2i(i%16,i/16))
			hi=hi.max(Vector2i(i%16,i/16))
		var squares:Image=data.duplicate()
		cutting=WorkerThreadPool.add_task(func(): curves=soften(lo,hi,squares))
		return []
	if readers>0 or not WorkerThreadPool.is_task_completed(cutting): return []
	WorkerThreadPool.wait_for_task_completion(cutting)
	cutting=-1
	verge=curves
	shape.update(Image.create_from_data(FINE,FINE,false,Image.FORMAT_RF,verge.to_byte_array()))
	recut=true
	return cut

func _exit_tree():
	if cutting>=0: WorkerThreadPool.wait_for_task_completion(cutting)
	cutting=-1

func sync():
	if dirty:
		map.update(data)
		dirty=false
