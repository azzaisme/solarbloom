extends Node3D
## The bay is continuous with Clock Plaza. Sleeping and lifted halves
## share the same joints. The story clock drives only the temporary view.
const Light:=preload("res://garden/light.gd")
const House=preload("res://coast/boathouse.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const SEA=preload("res://world/land.gd").SEA
const STONE=["c8ac86","dec69f","c6ac90","bca28c","f0d3aa"]
const COPPER="966332"
const IRON="30524d"
const FALL=1.994
const FIRST=2.51
const LAG=.263
var game
var f
var k
var built:=false
var standing:=false
var waiting:=false
var playing:=false
var clock:=.0
var began:=INF
var top:=.0
var near:=.0
var far:=.0
var cut:=.0
var end:=.0
var mid:=.0
var ramp:=.0
var paint:ShaderMaterial
var foam:MeshInstance3D
var spray:=MultiMesh.new()
var panels:=[]
var hinges:=[]
var globes:=[]
var shed:=House.new()
var leaf:StandardMaterial3D
var ringing:=-1
var last_light:=-9.
var last_day:=-9.

func setup(g):
	game=g
	k=g.k
	f=g.factory
	var info:Dictionary=g.land.data.crossing
	var r:Dictionary=info.road
	near=r.x0
	far=r.x1+1.
	cut=info.broken.x0
	end=info.broken.x1+1.
	mid=.5*(r.z0+r.z1+1.)
	ramp=info.ramps
	top=g.land.level(near+.5,mid-.5)
	hide()

func stone(node:Node3D,p:Vector3,size:Vector3,mat,b:=.0)->MeshInstance3D:
	if b>0.: return f.rounded_box(node,p,size,mat,b)
	return k.box(node,p,size,mat)

func slab(root:Node3D,length:float,id:int,rail:=true):
	stone(root,-Y*.211,Vector3(length-.003,.273,2.061),STONE[2])
	stone(root,-Y*.311,Vector3(length-.002,.072,2.107),COPPER,.018)
	for side in [-1.,1.]:
		var z:float=side*.993
		var n:=maxi(2,roundi(length/.67))
		var d:=length/n
		for i in n:
			var pos:=X*(i+.5-n*.5)*d
			stone(root,pos-Y*.036+Z*z,Vector3(d-.008,.126,.207),STONE[(id+i+1)%5],.014)
			stone(root,pos-Y*.043+Z*side*.442,Vector3(d-.007,.088,.876),STONE[(i+id+int(side)+10)%4],.009)
		if rail:
			for y in [.166,.472]:
				stone(root,Vector3(.0,y,z),Vector3(length-.022,.053,.063),COPPER if y>.33 else IRON,.012)
			for i in n:
				var pos:=X*(i+.5-n*.5)*d+Z*z
				k.rod(root,pos,pos+Y*.448,.047,IRON)
				for sign_x in [-1.,1.]:
					var bend:Vector3=pos+Y*.303+X*sign_x*.117
					k.rod(root,pos+Y*.166,bend,.014,IRON)
					k.rod(root,bend,pos+Y*.463,.017,IRON)
				k.rod(root,pos+Y*.435,pos+Y*.527,.072,f.brass)

func lamp(at:Vector3):
	# The lanterns use the same glass and petal collars on each shore.
	var post:Node3D=k.group(self,"Copper lily",at)
	k.lathe(post,Vector3.ZERO,[.0,.0,.117,.0,.12,.087,.087,.125,.066,.173,.046,.567,.082,.617,.099,.646,.0,.646],IRON,16)
	k.lathe(post,Vector3.ZERO,[.0,.626,.109,.626,.119,.668,.08,.689,.0,.689],f.brass,16)
	k.lathe(post,Vector3.ZERO,[.0,.826,.134,.868,.126,.901,.054,.931,.021,1.014,.0,1.019],COPPER,16)
	for i in 4:
		var arm:=Z.rotated(Y,.25*PI+.5*PI*i)
		k.rod(post,Y*.662+arm*.081,Y*.864+arm*.115,.011,IRON)
	f.forge(post,paint,65.)
	var glass:StandardMaterial3D=k.bright("ffe69d",.51)
	var globe:MeshInstance3D=k.lathe(post,Y*.664,[.0,.0,.079,.0,.1,.179,.077,.213,.0,.213],glass,12)
	globe.set_layer_mask_value(4,true)
	globe.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	globes.append([at.x,glass])

func arch(parent:Node3D,o:float,length:float,side:float):
	var face:=Z*side*.856
	var prev:=Vector3.ZERO
	var prev_top:=Vector3.ZERO
	for i in 21:
		var a:=PI*i/20.
		var p:=face+Vector3(o-.456*length*cos(a),-1.501+.976*sin(a),.0)
		var roof:=p
		roof.y=-.321
		if i>0:
			var v:Vector3=p-prev
			var h:float=.5*(roof.y-p.y+prev_top.y-prev.y)
			var base:=(prev+p)*.5
			stone(parent,base+Y*h*.5,Vector3(maxf(.064,v.x+.009),h+.039,.326),STONE[(i/3)%3])
			var wedge:=stone(parent,base,Vector3(v.length()+.012,.163,.425),STONE[(i+2)%4],.009)
			wedge.rotation.z=atan2(v.y,v.x)
			k.rod(parent,prev+Z*side*.21,p+Z*side*.21,.033,f.brass)
		prev=p
		prev_top=roof
	stone(parent,face+X*o-Y*.446,Vector3(.257,.395,.488),"dbc19d",.032)
	k.rod(parent,face+X*o-Y*.443,face+X*o-Y*.443+Z*side*.268,.182,f.brass)

func pillars(node:Node3D,p:Vector3):
	stone(node,p-Y*1.36,Vector3(.571,2.05,1.922),STONE[3],.054)
	for side in [-1.,1.]:
		var foot:Vector3=p+Z*side*.855-Y*2.36
		k.lathe(node,foot,[.0,.0,.477,.0,.464,1.142,.348,1.23,.34,1.858,.47,1.965,.474,2.026,.0,2.026],STONE[0],18)
		f.disc(node,1.23,.361,.097,IRON,foot)
		f.disc(node,1.887,.413,.082,COPPER,foot)

func banks(left:float,right:float,units:int):
	var length:float=(right-left)/units
	var start:=Vector3(left,top,mid)
	var segment:Node3D=k.group(self,"Arcade",start+X*length*.5)
	slab(segment,length,5)
	arch(segment,.0,length,-1.)
	arch(segment,.0,length,1.)
	pillars(segment,-X*length*.5)
	f.forge(segment,paint,93.)
	for i in units:
		if i>0:
			var twin:=segment.duplicate(0)
			add_child(twin)
			twin.position=segment.position+X*i*length
		for side in [-1.,1.]:
			lamp(start+Z*side*.995+X*i*length)
	var edge:Node3D=k.group(self,"Abutment",start+X*length*units)
	pillars(edge,Vector3.ZERO)
	f.forge(edge,paint,82.)
	for side in [-1.,1.]: lamp(edge.position+Z*side*.995)

func hinge(here:float,sign_x:int):
	var p:=Vector3(here,top,mid)
	var arm:Node3D=k.group(self,"Articulated landing",p)
	var surface:Node3D=k.group(arm,"Slip joint",X*ramp*.5*sign_x)
	slab(surface,ramp,4)
	f.forge(arm,paint,88.)
	hinges.append([arm,sign_x])
	var support:Node3D=k.group(self,"Copper pivot",p)
	for s in [-1.,1.]:
		var a:Vector3=Z*1.16*s-Y*.247
		k.rod(support,a-Z*.26*s,a,.348,IRON)
		k.rod(support,a,a+Z*.061*s,.253,f.brass)
		k.rod(support,a+Z*.061*s,a+Z*.084*s,.154,COPPER)
	f.forge(support,paint,72.)

func barriers():
	var rail:Node3D=k.group(self,"Edge of the known island",Vector3(near+.109,top,mid))
	for side in [-1.,1.]:
		var p:=Vector3(.0,.0,.846*side)
		k.lathe(rail,p,[.0,.0,.133,.0,.141,.093,.096,.126,.067,.678,.102,.695,.099,.777,.064,.784,.029,.851,.0,.87],IRON,16)
		f.disc(rail,.619,.096,.036,f.brass,p)
	for index in 2:
		var start:=Vector3.ZERO
		for i in 17:
			var z:float=(i-8)*.105
			var p:=Vector3(.0,.238+index*.236+.181*z*z,z)
			if i>0:k.rod(rail,start,p,.032,"b18a56")
			start=p
	stone(rail,Vector3(-.039,.433,.0),Vector3(.089,.332,.405),IRON,.038)
	for sign_z in [-1.,1.]:
		var leaf_pos:=Vector3(-.099,.439,sign_z*.061)
		var leaf_edge:MeshInstance3D=k.ball(rail,leaf_pos,Vector3(.039,.156,.07),f.brass)
		leaf_edge.rotation.x=.66*sign_z
	f.forge(rail,paint,51.)

func build():
	if built:return
	built=true
	paint=k.shader("coast/road",{"sea":SEA,"top":top})
	banks(near,cut-ramp,3)
	banks(end+ramp,far,3)
	hinge(cut-ramp,1)
	hinge(end+ramp,-1)
	var count:=roundi((end-cut)*.5)
	for i in count:
		var offset:=Vector3(cut+1.+2.*i,top,mid)
		var cage:Node3D=k.group(self,"Flooded pier",offset)
		for side in [-1.,1.]:
			var a:Vector3=Z*side*.827-Y*2.633
			f.disc(cage,.0,.32,2.034,STONE[(i+1)%3],a)
			f.disc(cage,1.91,.358,.144,IRON,a)
			f.disc(cage,1.978,.311,.036,f.brass,a)
		f.forge(cage,paint,73.)
		var plate:Node3D=k.group(self,"Reclaimed pier",offset)
		slab(plate,2.,i)
		for side in [-1.,1.]:
			var axis:Vector3=Z*side*.827
			f.disc(plate,-1.91,.189,1.69,COPPER,axis)
			f.disc(plate,-.487,.29,.145,f.brass,axis)
		var handle:Node3D=k.group(plate,"Signal")
		f.forge(plate,paint,73.)
		var glass:StandardMaterial3D=k.bright("9feac7",.087)
		for side in [-1.,1.]:
			var light:MeshInstance3D=k.rod(handle,Vector3(-.929,-.177,side*1.052),Vector3(.929,-.177,side*1.052),.031,glass,false)
			light.set_layer_mask_value(4,true)
		globes.append([offset.x,glass])
		panels.append(plate)
	barriers()
	shed.make(self,game,game.land.data.crossing.house,k.shader("world/coping",{"repaired":.596}))
	spray_setup()
	game.coast.reflect(self)
	reset()

func spray_setup():
	var sheet:=PlaneMesh.new()
	sheet.size=Vector2(16.,5.8)
	var foam_paint:ShaderMaterial=k.shader("coast/awash",{"lead":cut})
	foam_paint.render_priority=-9
	foam=k.mesh(self,sheet,Vector3((cut+end)*.5,SEA+.051,mid),foam_paint,false)
	spray.transform_format=MultiMesh.TRANSFORM_3D
	spray.use_colors=true
	var bead:=SphereMesh.new()
	bead.radius=.5
	bead.height=1.
	bead.radial_segments=5
	bead.rings=3
	spray.mesh=bead
	spray.instance_count=714
	spray.visible_instance_count=0
	var node:=MultiMeshInstance3D.new()
	node.multimesh=spray
	var glass:StandardMaterial3D=k.bright("81ccdd",.36)
	glass.vertex_color_use_as_albedo=true
	glass.vertex_color_is_srgb=true
	glass.albedo_color=Color.WHITE
	glass.roughness=.27
	node.material_override=glass
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)

func overflow(age:float):
	var draw:=0
	foam.visible=age>.0 and age<5.
	if foam.visible:
		foam.material_override.set_shader_parameter("age",age)
		for i in spray.instance_count:
			var idx:=i%panels.size()
			var phase:=fposmod(i*.368517,1.)
			var u:=age-idx*LAG-.519-phase*.974
			if u<.0 or u>.92: continue
			var side:float=-1. if i%2 else 1.
			var p:=Vector3(cut+idx*2.+2.*fposmod(.6181*i+.11,1.),top,mid+side*.993)
			p.y+=-.11-FALL*(1.-lift(.519+.974*phase))
			p.y+=(.667+1.77*absf(sin(1.45*i)))*u-5.261*u*u
			if p.y<SEA:continue
			p.z+=side*u*(.21+.903*absf(cos(1.79*i)))
			var size:=.013+fposmod(.7321*i,1.)*.038
			var shape:=Basis.IDENTITY.scaled(Vector3(size,size*(1.02+u*4.44),size))
			spray.set_instance_transform(draw,Transform3D(shape,p))
			spray.set_instance_color(draw,Color("bee6eb") if i%3==0 else Color("fbfffc"))
			draw+=1
	spray.visible_instance_count=draw

func lift(age:float)->float:
	return smoothstep(.0,1.834,age)+.033*sin(age*9.)*smoothstep(1.57,1.924,age)*(1.-smoothstep(1.894,2.411,age))

func position_parts(age:float):
	for i in panels.size():
		panels[i].position.y=top-FALL*(1.-lift(age-i*LAG))
	for row in hinges:
		var arm:Node3D=row[0]
		var below:float=top-panels[0 if row[1]>0 else -1].position.y
		arm.rotation.z=-row[1]*atan2(below,ramp)
		arm.scale.x=Vector2(ramp,below).length()/ramp
	paint.set_shader_parameter("height",smoothstep(.2,.96,age)*(1.-smoothstep(3.87,11.,age)))
	overflow(age)

func illuminate(front:float,light:float):
	last_light=front
	last_day=light
	paint.set_shader_parameter("pulse",front)
	paint.set_shader_parameter("frontier",front)
	paint.set_shader_parameter("gleam",1.068-.386*light)
	for row in globes:
		row[1].emission_energy_multiplier=.041+Light.GLASS*(2.966-1.62*light)*smoothstep(row[0]-1.,row[0]+.646,front)

func reset():
	if not built:return
	var risen:=standing and not waiting
	position_parts(20. if risen else -2.)
	illuminate(far+7. if risen else .0,game.sun.day)

func sync(data:Dictionary,loading:bool):
	var state:Dictionary=data.causeway
	var changed:bool=state.raised!=standing or state.waiting!=waiting
	standing=state.raised
	waiting=state.waiting
	if not playing and (loading or changed): reset()

func nearby():
	if playing:return
	var here:Vector3=game.cam.global_position
	var close:bool=here.x>near-55. and absf(here.z-mid)<56.
	visible=close
	if not close:return
	build()
	if absf(last_day-game.sun.day)>.03: illuminate(last_light,game.sun.day)

func enter():
	playing=true
	began=INF
	ringing=-1
	build()
	show()
	position_parts(-2.)
	illuminate(.0,game.sun.day)

func raise_road(at:float):
	began=at
	game.sounds.emit("event",-12.,.437)

func seek(at:float,reduced:bool):
	if not playing or not is_finite(began):return
	clock=at-began
	var age:=clock-FIRST
	if reduced:
		if clock>=1. and ringing<0:
			position_parts(20.)
			illuminate(far+10.,game.sun.day)
			ringing=panels.size()
		return
	if age<.0 or age>11.38 and ringing>panels.size():return
	position_parts(age)
	illuminate(near+55.*smoothstep(-.084,4.636,age),game.sun.day)
	if ringing<0:
		ringing=0
		game.sounds.emit("step-water",-8.,.463)
	if ringing<panels.size() and age>.887+ringing*LAG:
		game.coast.ripple(Vector3(cut+1.+ringing*2.,SEA,mid),game.t+at)
		game.sounds.emit("step-water",-9.,.813+ringing*.063)
		game.sounds.emit("copper",-19.,.38+.056*ringing)
		ringing+=1
	if ringing==panels.size() and age>3.41:
		game.sounds.emit("event",-12.,1.138)
		ringing+=1

func leave(replay:bool):
	if not playing:return
	playing=false
	if not replay:waiting=false
	reset()
	nearby()

func shot(workshop:bool,time:float,reduced:bool)->Dictionary:
	var eye:Vector3
	var at:Vector3
	var fov:float
	if workshop:
		var u:=1. if reduced else smoothstep(.0,7.35,time)
		var settle:=.0 if reduced else smoothstep(4.18,10.7,time)
		eye=Vector3(cut+4.,top+1.437,mid+.19).bezier_interpolate(Vector3(129.,top+1.081,mid-.563),Vector3(133.,top+2.756,mid-.611),Vector3(136.,top+1.013,6.541),u)
		eye+=Vector3(.788,-.124,-.422)*settle
		at=Vector3(138.3,top+.674,mid-.712).lerp(shed.window-Y*.471,smoothstep(.0,4.311,time) if not reduced else 1.)
		at+=Y*.267*settle
		fov=lerpf(49.,35.,u)-settle*6.37
	else:
		var u:=.771 if reduced else smoothstep(.0,7.971,time)
		at=Vector3(cut+.31,top-1.,mid).lerp(Vector3(end-1.45,top-.164,mid),u)
		eye=Vector3(near+4.31,top+3.189,mid+3.421).bezier_interpolate(Vector3(cut-2.,top+2.913,mid+7.66),Vector3(cut+5.63,top+1.57,mid+9.671),Vector3(end-.241,top+2.13,mid+5.319),u)
		fov=lerpf(39.,46.,u)
	return {"at":at,"eye":eye,"fov":fov,"blur":false,"gift":false}
