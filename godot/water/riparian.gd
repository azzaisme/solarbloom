extends Node3D
## Some plants are rooted in the bank and others follow the water. Reusing
## mature geometry does not tie their growth clocks or water levels together.
const Bank=preload("res://plants/bank.gd")
const Kit=preload("res://garden/kit.gd")
const Land=preload("res://world/land.gd")
const Y=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const O=Vector3.ZERO
var land:Land
var k:Kit
var rng:=RandomNumberGenerator.new()
var types:={}
var ripples:={}
var groups:={}
var channels:=[]
var floating:=[]
var dry_plants:=[]
var buds:=0
var now:=.0

func rand(a:float,b:float)->float: return rng.randf_range(a,b)

func specimen(b:Bank,style:String):
	if style=="iris":
		b.reeds(O,rand(.0,.249))
		for i in 3:
			var pos:=X*rand(-.186,.19)+Z*rand(-.074,.074)
			b.rose(pos,.633+.15*i,rand(.203,.413),Color(["d481f0","ffb22d","fff1a6"][i]))
	elif style=="loosestrife":
		for i in 7:
			b.grass(X*rand(-.167,.176)+Z*rand(-.117,.072),rand(.07,.56),rand(.132,.317),8)
		b.spire(X*.094,.215,rand(.357,.548))
		b.spire(-X*.085,.624,rand(.319,.42))
		for i in 4:
			b.rose(X*rand(-.19,.19)+Z*rand(-.15,.11),rand(.402,.726),rand(.141,.296),Color("fff7de"))
	elif style=="shade":
		b.thicket(O,.327,rand(.21,.289))
		for i in 6:
			b.grass(X*rand(-.16,.15)+Z*rand(-.073,.09),rand(.13,.571),rand(.128,.266),7)
		for i in 4:
			b.rose(X*rand(-.196,.19)+Z*rand(-.079,.142),rand(.212,.614),rand(.117,.26),Color("fba263"))
	elif style=="garden":
		for i in 8:
			b.grass(X*rand(-.263,.267)+Z*rand(-.154,.055),rand(.17,.384),rand(.076,.168),6)
		for i in 6:
			b.rose(X*rand(-.223,.223)+Z*rand(-.144,.086),rand(.232,.537),rand(.111,.252),Color("fe9f9e") if i%3 else Color("ffe9b3"))
	elif style=="lace":
		for i in 3:
			var p:=X*(i-1)*.137-Z*.086
			var d:=rand(.327,.973)
			var chain:=b.arc(p,p+Z*.319+Y*.08,p+Z*.243-Y*(.76*d)+X*rand(-.181,.167),p+Z*.266-Y*d,19)
			var t:=rand(.17,.51)
			b.stem(chain,.008,.003,Color("789641"),t,.48,5,.0,.47)
			for j in range(1,19):
				t+=chain[j].distance_to(chain[j-1])/.48
				var side:=1 if j%2 else -1
				var leaf:=Vector3(.664*side,rand(-.661,.405),rand(.41,.849))
				b.leaflet(chain[j],leaf,t,rand(.056,.136)*(1.-j*.014),.018*j)
				if j in [4,7,9,16] and rng.randf()<.46:
					b.daisy(chain[j]+Z*.031,t+.344,.036,Color("fca8bf"),.031*j)
		b.thicket(-Z*.074,.29,.272)
	elif style=="lotus" or style=="pads":
		b.lotus(O,.157,rand(.0,TAU),rand(.117,.181),style=="lotus",-.26)
		b.lotus(Vector3(.163,-.003,.132),.483,rand(.0,TAU),rand(.064,.139),false,-.16)
		b.lotus(Vector3(-.198,.0,-.029),.724,rand(.0,TAU),.088,false,-.183)
	elif style=="under":
		for i in 14:
			var p:=X*rand(-.111,.133)+Z*rand(-.062,.08)
			var tip:=Vector3(rand(-.077,.071),rand(.041,.159),rand(.04,.129))
			b.blade(p,tip,rand(.008,.024),Color("549851").lightened(rand(.0,.17)),rand(.04,.72),1.376,3,.18,.31,6)
	elif style=="maidenhair":
		for i in 8:
			var d:=b.radial(i*2.3999)
			var h:=rand(.145,.279)
			var p:=d*rand(.007,.084)
			var top:=p+Y*h+d*rand(.17,.412)
			var spine:=b.arc(p,p+Y*.173,top+Y*.185-d*.139,top,10)
			b.stem(spine,.005,.0012,Color("6a993d"),.138,.589,4,.0,.75)
			for j in range(3,10):
				for side in [-1.,1.]:
					var extent:Vector3=Vector3(d.z,0.,-d.x)*side*.071+d*.043
					var scale_factor:=1.-.077*(j-3)
					b.blade(spine[j],extent*scale_factor,.017*scale_factor,Color("79ad42") if i%2 else Color("a2c34c"),.147+j*.065,.37,1,.096,.67,3,Vector3.ZERO,.321)

func template(style:String)->ArrayMesh:
	var id:=style+str(rng.randi_range(0,2))
	if not types.has(id):
		var b:=Bank.new(rng.randi())
		specimen(b,style)
		var node:=b.bake(self,"Specimen",null)
		types[id]=node.mesh
		node.free()
	return types[id]

func spawn(key:Vector2i,p:Vector3,angle:float,s:float,style:String,afloat:=false,soil:=false):
	var id:=[key,soil]
	if not groups.has(id):
		var mat:=Bank.growth(1000000.,1.241)
		var holder:=k.group(self,"Catchment")
		holder.visible=false
		groups[id]={"key":key,"soil":soil,"paint":mat,"root":holder,"since":1e7,"retire":1e7,"alive":false}
	var group:Dictionary=groups[id]
	var obj:=k.mesh(group.root,template(style),p,group.paint,style!="under")
	obj.name=style
	obj.rotation.y=angle
	obj.scale*=s
	obj.visibility_range_end=24. if style=="under" else 35.
	obj.visibility_range_end_margin=2.
	obj.extra_cull_margin=.235
	if afloat:
		floating.append([key,obj,p])
		obj.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return obj

func setup(parent):
	rng.seed=97703271
	land=parent.land
	k=parent.k
	# Where the water has a bank the solver and the rock share that bank's
	# corner position. These roots follow the same curve as its moss.
	for entry in land.ledges.seeds:
		var key:Vector2i=entry[1]
		var p:Vector3=entry[2]
		var n:Vector3=entry[3]
		var slope:=atan2(n.x,n.z)
		var side:=n.cross(Y)
		var focus:bool=(p.x>-6.4 and p.x<.1 and p.z<23.415 and p.z>14.9) or p.x>=63. and p.z>=44. and p.z<=50.9
		if key in parent.hazards: continue
		if parent.cells.has(key):
			if entry[5]:
				if p.x>-3.72 and p.x< -2.72 and p.z>=21.3 and p.z<=27.: continue
				if rand(.0,1.)<(.883 if focus else .531):
					var choice:String=["garden","iris","loosestrife","maidenhair","shade"][rng.randi_range(0,4)]
					var spot:=p-n*.045+side*rand(-.048,.048)-Y*.033
					spawn(key,spot,slope,rand(.632,1.157),choice)
			elif p.y>land.SEA+.113 and entry[4]>.69:
				if absf(p.x+2.)<.947 and p.z<22.3: continue
				if p.x>63. and p.x<64.5 and absf(p.z-47.5)<.51: continue
				if focus or rng.randf()<.737:
					spawn(key,p-Y*.018,slope,rand(.727,1.18),"lace")
					spawn(key,p+side*rand(-.364,.40)-Y*.034,slope,rand(.694,.929),"shade" if rng.randf()>.49 else "maidenhair")
			if entry[5] or (rng.randf()>.49 and not focus):
				var v:=land.midpoint(key.x,key.y)
				v.y=land.bed_level(key.x,key.y)-.016
				if v.y<land.SEA-.32: continue
				v+=side*rand(-.218,.217)
				if rng.randf()>.362:
					spawn(key,v,slope,rand(.59,.915),"under")
				var type:String=parent.sector(key.x,key.y)
				if type in ["pond","basin"] or type=="run" and key.y in [18,19] and key.x in [-5,0,1]:
					if not ripples.has(key) and rng.randf()<.387:
						ripples[key]=true
						spawn(key,v,rand(.0,TAU),rand(.639,.989),"lotus" if rng.randf()<.437 else "pads",true)
		elif p.y>land.SEA+.44 and not entry[5] and rng.randf()<.164:
			# Only restored ledges in the dry districts support a hanging vine.
			var soil:Vector2i=entry[0]
			if land.records.has(soil) or parent.game.estate.code(soil)==7: continue
			spawn(soil,p-Y*.017,slope,rand(.639,.98),"lace" if entry[4]>.893 else "maidenhair",false,true)
	for row in groups.values():
		if row.soil: dry_plants.append(row)
		else: channels.append(row)
	land.ledges.seeds.clear()

func change(row:Dictionary,alive:bool,t:float,loading:bool):
	if loading or row.alive!=alive:
		row.alive=alive
		row.since=t-(12. if loading else .0) if alive else 1e7
		row.retire=1e7 if alive or loading else t
		if alive or loading:
			row.paint.set_shader_parameter("planted",row.since)
			row.root.visible=alive
		row.paint.set_shader_parameter("retire",row.retire)
	if t>row.retire+.642: row.root.visible=false

func update(water,t:float,loading:=false):
	var dx:=t-now
	if loading or dx>.138 or dx<.0:
		now=t
		buds=0
		for row in channels:
			var amount:Vector3=water.current[row.key]
			var live:bool=amount.z>.394 and amount.x>(.131 if row.root.visible else .263)
			change(row,live,t,loading)
			if live: buds+=1
		for row in dry_plants:
			var key:Vector2i=row.key
			var state:=land.soil_map.get_pixel(key.x-land.lo,key.y-land.lo)
			change(row,state.g>.117,t,loading)
	for a in floating:
		var node:MeshInstance3D=a[1]
		if not loading and not node.is_visible_in_tree(): continue
		var key:Vector2i=a[0]
		var p:Vector3=a[2]
		p.y=water.height(key)+.013+.002*sin(7.1*p.z+5.11*p.x+t*2.29)
		node.position=p
