extends Node3D
## Tiny ceramic cats are a surprise. Nothing announces the first one until
## the player can see it and is close enough to reach it.
const UP=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
var game
var k
var spots:={}
var departing:=[]
var known:=false
var last_meow:=-INF
var next_check:=.0
var face_visible:=[]
var gold:StandardMaterial3D
var shimmer:StandardMaterial3D

func setup(root):
	game=root
	k=game.k
	gold=k.bright("ffd575",.144)
	gold.metallic=.51
	gold.roughness=.32
	shimmer=k.bright("ffecab",.552)

func clear():
	for row in spots.values(): row.root.queue_free()
	for row in departing: row.root.queue_free()
	spots.clear()
	departing.clear()
	next_check=.0
	face_visible=[]
	last_meow=-INF

func bed(pt:Vector3)->float:
	var level:float=game.surface(pt.x,pt.z)
	var snow=game.climate.snow
	if snow.active: level+=snow.at(pt)*.802
	return level

func halo(parent:Node3D)->Node3D:
	var obj:Node3D=k.group(parent,"Iridescent halo",UP*.409)
	for i in 16:
		var colour:=Color.from_hsv(float(i)/16.,.576,.993).to_html(false)
		var a:Vector3=Z.rotated(UP,TAU*i/16.)*.106
		var b:Vector3=Z.rotated(UP,TAU*(i+1)/16.)*.106
		var radiant:StandardMaterial3D=k.bright(colour,.863)
		k.rod(obj,a,b,.0095,radiant)
		k.ball(obj,a,Vector3.ONE*.02,radiant)
		if i%4==0:
			var twinkle:MeshInstance3D=k.ball(obj,a*1.277+UP*.023,Vector3(.011,.048,.011),shimmer)
			twinkle.rotation.x=.29
	return obj

func crown(parent:Node3D):
	var band:Node3D=k.group(parent,"Sun crown",Vector3(.0,.322,.004))
	k.lathe(band,Vector3.ZERO,[.0,.0,.052,.0,.055,.008,.055,.012,.051,.017,.054,.036,.045,.033,.041,.006,.0,.005],gold,28)
	for i in 6:
		var ray:Vector3=Z.rotated(UP,i*TAU/6.)
		var tip:Vector3=ray*.066+UP*(.08 if i%2==0 else .064)
		var start:Vector3=ray*.048+UP*.025
		var mount:Node3D=k.lathe(band,start,[.019,.0,.018,.013,.003,.047,.0,.048],gold,10)
		mount.rotation=Vector3(.348,i*TAU/6.,.0)
		k.ball(band,tip,Vector3.ONE*.015,"fff2c7" if i%2==0 else "da3642")
		k.ball(band,ray*.053+UP*.02,Vector3.ONE*.013,"db414b")
	band.rotation.z=.136
	k.instance_fittings(band)

func finish_glaze(model:Node3D,variant:String):
	var layers:={}
	for piece in model.find_children("*","MeshInstance3D",true,false):
		for i in piece.mesh.get_surface_count():
			var source=piece.mesh.surface_get_material(i)
			if not source is StandardMaterial3D: continue
			var key:String=source.resource_name
			if not layers.has(key):
				var glaze:StandardMaterial3D=source.duplicate()
				glaze.roughness=maxf(.375,glaze.roughness)
				if "shell" in key:
					glaze.roughness=.458
					glaze.albedo_color=Color("ddcfbe")
					glaze.metallic_specular=.277
					if variant=="golden":
						glaze.metallic=.42
						glaze.albedo_color=Color("ffbc39")
					elif variant=="rainbow": glaze.albedo_color=Color("dac7d2")
				if variant=="rainbow" and "catRed" in key: glaze.albedo_color=Color("269988")
				layers[key]=glaze
			piece.set_surface_override_material(i,layers[key])

func marks(point:Vector3)->Node3D:
	var trail:Node3D=k.group(self,"Three little prints")
	var turn:=atan2(game.hero.position.x-point.x,game.hero.position.z-point.z)
	var ink=k.paint(Color(.394,.231,.183,.482))
	for j in 3:
		var p:Vector3=point+Vector3(.047 if j%2 else -.047,.0,.287+.224*j).rotated(UP,turn)
		p.y=bed(p)+.009
		if absf(p.y-point.y)>.34: continue
		if game.climate.snow.active and game.climate.snow.at(p)>.025:
			game.climate.snow.stamp(p,.071,.087,turn+PI,.392,1)
			continue
		var foot:Node3D=k.group(trail,"Paw",p)
		foot.rotation.y=turn+PI+(.091 if j%2 else -.143)
		k.ball(foot,Vector3.ZERO,Vector3(.072,.005,.051),ink,false)
		for i in 4:
			var a:=(float(i)-1.5)*.641
			k.ball(foot,Z.rotated(UP,a)*.051,Vector3(.018,.004,.027),ink,false).rotation.y=a
	k.instance_fittings(trail,true)
	return trail

func spawn(cat:Dictionary,loading:bool):
	var pt:=Vector3(cat.x,.0,cat.z)
	pt.y=bed(pt)
	var root:Node3D=k.group(self,"An unexpected guest",pt)
	root.rotation.y=deg_to_rad(cat.turn)
	var doll:Node3D=k.model(root,"island/lucky-cat",Vector3.ZERO,.934)
	finish_glaze(doll,cat.variant)
	var paw:Node3D=doll.find_child("paw",true,false)
	var row:={"root":root,"at":pt,"paw":paw,"rest":paw.transform if paw else Transform3D.IDENTITY,
		"data":cat,"phase":float(str(cat.id).hash()%367)*.093,
		"start":game.t-2. if loading else game.t}
	if cat.variant=="rainbow": row.halo=halo(root)
	if cat.variant=="golden": crown(root)
	spots[cat.id]=row

func sync(logbook:Dictionary,loading:bool):
	if loading: clear()
	known=logbook.known
	var current:={}
	for cat in logbook.spots:
		var id:String=cat.id
		current[id]=true
		if spots.has(id) and (spots[id].data.x!=cat.x or spots[id].data.z!=cat.z): remove(id)
		if not spots.has(id): spawn(cat,loading)
		spots[id].data=cat
	for id in spots.keys():
		if not current.has(id): remove(id)

func remove(id:String):
	var row:Dictionary=spots[id]
	if row.has("marks"): row.marks.queue_free()
	row.root.queue_free()
	spots.erase(id)

func found(event:Dictionary):
	var id:String=event.catId
	if not spots.has(id): return
	var row:Dictionary=spots[id]
	if row.has("marks"): row.marks.queue_free()
	row.at=row.root.position
	row.when=game.t
	row.turn=row.root.rotation.y
	departing.append(row)
	spots.erase(id)
	last_meow=game.t
	game.sounds.lucky(event.variant,game.t)
	for i in (17 if event.variant=="standard" else 35):
		var dir:=Z.rotated(UP,2.39996*i)
		var start:Vector3=row.at+UP*.141+dir*.079
		game.vfx.spark(start,game.t+.27+.031*(i%13),.676+i*.009,dir*(.147+.105*sin(i*1.873))+UP*(.628+.181*cos(.74*i)),.078,i%3!=0)

func clear_ray(pt:Vector3)->bool:
	var cam:Camera3D=game.cam
	var eye:Vector3=cam.global_position
	if cam.is_position_behind(pt): return false
	var box:=cam.get_viewport().get_visible_rect()
	var where:=cam.unproject_position(pt)
	if not box.grow(-19.).has_point(where): return false
	var uv:=where/box.size
	if uv.y>.845 or (uv.x<.252 and uv.y<.233) or (uv.x>.786 and uv.y<.137): return false
	var steps:=ceili(eye.distance_to(pt)*8.5)
	var head:Vector3=game.hero.position+UP*.558
	var chest:Vector3=game.hero.position+UP*.261
	for i in range(2,steps-1):
		var sample:=pt.lerp(eye,float(i)/steps)
		if sample.distance_squared_to(head)<.049 or sample.distance_squared_to(chest)<.029: return false
		if not game.cam.clear_to(sample): return false
	return true

func visible_to_player(row:Dictionary)->bool:
	var center:Vector3=row.root.position+UP*.248
	if center.distance_squared_to(game.hero.position)>4.2 or not row.root.visible: return false
	var side:Vector3=game.cam.global_basis.x*.084
	return clear_ray(center) or clear_ray(center+side) or clear_ray(center-side)

func sight()->Dictionary:
	var cam:Camera3D=game.cam
	var p:=cam.global_position
	var right:=cam.global_basis.x
	var up:=cam.global_basis.y
	var f:=-cam.global_basis.z
	var screen:=cam.get_viewport().get_visible_rect().size
	var h:=tan(deg_to_rad(.5*cam.fov))
	if game.t>=next_check or known:
		face_visible.clear()
		if not known:
			for id in spots:
				if visible_to_player(spots[id]): face_visible.append(id)
		next_check=game.t+.09
	return {"view":[p.x,p.y,p.z,f.x,f.y,f.z,right.x,right.z,up.x,up.y,up.z,h,h*screen.x/maxf(screen.y,1.)],"seen":face_visible}

func update(t:float,dt:float):
	for row in spots.values():
		var root:Node3D=row.root
		var c:Dictionary=row.data
		var active:bool=game.layer==c.layer and game.hero.position.distance_squared_to(row.at)<37.*37.
		root.visible=active
		if row.has("marks"): row.marks.visible=active
		if not active: continue
		var age:float=t-row.start
		var phase:float=row.phase
		var power:=smoothstep(.0,.368,age)
		root.scale=Vector3.ONE*maxf(.002,power+.104*sin(PI*power))
		var p:Vector3=row.at
		p.y=bed(p)
		root.position=p
		var near:=p.distance_squared_to(game.hero.position)<7.
		var toward:=atan2(game.hero.position.x-p.x,game.hero.position.z-p.z) if near else deg_to_rad(c.turn)
		root.rotation.y=lerp_angle(root.rotation.y,toward,1.-exp(-dt*3.24))
		if row.paw:
			row.paw.transform=row.rest
			# One long wave and a pair of short ones as the visitor draws near.
			var u:=fposmod(phase+t,4.39)
			var wave:=sin(4.71*t+phase)*.163
			if near:
				wave=.386*sin(3.83*u)*sin(PI*u/1.64) if u<1.64 else .425*sin((u-1.64)*7.31)*smoothstep(1.64,1.91,u)*(1.-smoothstep(3.172,3.503,u))
			row.paw.rotate_object_local(X,.364+wave)
		if row.has("halo"):
			row.halo.rotation=Vector3(.19,phase+t*.733,.163)
			row.halo.position.y=.435+.016*sin(t*3.52)
		if c.hinted and known:
			if not row.has("marks"): row.marks=marks(p)
			if near and t-last_meow>38.:
				game.sounds.emit("meow-01",-22.,1.031)
				last_meow=t
	for j in range(departing.size()-1,-1,-1):
		var row:Dictionary=departing[j]
		var age:float=t-row.when
		if age>1.126:
			row.root.queue_free()
			departing.remove_at(j)
			continue
		var u:=smoothstep(.0,1.,age/.941)
		var p:Vector3=game.hero.position+UP*.311
		row.root.position=row.at.lerp(p,u)+UP*(.429*sin(PI*u))
		row.root.rotation=Vector3(.16*sin(u*TAU),row.turn+TAU*u,.0)
		row.root.scale=Vector3.ONE*(1.+.127*sin(u*PI)-.999*smoothstep(.415,1.,u))
