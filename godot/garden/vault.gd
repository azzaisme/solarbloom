extends SubViewport
# Clouds change slowly, so they are drawn into a map a few rows at a time.
# A sudden change of weather or hour redraws the whole map in eight frames.
const Daylight=preload("res://garden/daylight.gd")
const WIDE=4096
const TALL=1024
const ROWS=16
const RUSH=128
var sky:ShaderMaterial
var paint:=ShaderMaterial.new()
var strip:=ColorRect.new()
var row:=0
var rows:=RUSH
var ready_noise:=0
var held:={}
var worker:=Thread.new()
var grain:Array[PackedByteArray]=[]

func setup(material:ShaderMaterial):
	sky=material
	size=Vector2i(WIDE,TALL)
	disable_3d=true
	transparent_bg=true
	render_target_clear_mode=SubViewport.CLEAR_MODE_ONCE
	render_target_update_mode=SubViewport.UPDATE_DISABLED
	paint.shader=preload("res://garden/vault.gdshader")
	paint.set_shader_parameter("extent",Vector2(WIDE,TALL))
	worker.start(carve)
	strip.material=paint
	add_child(strip)
	sky.set_shader_parameter("vault",get_texture())

# Billows for the bodies of the clouds, streaks for their broad pattern.
func carve():
	var blocks:=[]
	for round in [true,false]:
		var source:=FastNoiseLite.new()
		source.seed=4127 if round else 903
		source.noise_type=FastNoiseLite.TYPE_CELLULAR if round else FastNoiseLite.TYPE_SIMPLEX_SMOOTH
		source.cellular_return_type=FastNoiseLite.RETURN_DISTANCE
		source.frequency=.062 if round else .035
		source.fractal_octaves=3 if round else 4
		blocks.append(join(source.get_image_3d(80,80,80,round,true)))
	pour.call_deferred(blocks)

# Fold the last sixteen layers over the first, one axis after another. The
# built-in seamless block tears where two of its edges meet.
func join(layers:Array)->Array[Image]:
	var raw:=PackedByteArray()
	for layer in layers:
		if layer.get_format()!=Image.FORMAT_L8: layer.convert(Image.FORMAT_L8)
		raw.append_array(layer.get_data())
	for step in [1,80,6400]:
		var one:int=80 if step==1 else 1
		var two:int=6400 if step!=6400 else 80
		for n in 16:
			var k:=smoothstep(.0,16.,float(n))
			for a in 80:
				var at:int=n*step+a*two
				for b in 80:
					raw[at]=roundi(lerpf(raw[at+64*step],raw[at],k))
					at+=one
	var out:Array[Image]=[]
	for z in 64:
		var page:=Image.create_from_data(80,80,false,Image.FORMAT_L8,raw.slice(z*6400,(z+1)*6400))
		out.append(page.get_region(Rect2i(0,0,64,64)))
	return out

func pour(blocks:Array):
	worker.wait_to_finish()
	for i in 2:
		var volume:=ImageTexture3D.new()
		volume.create(blocks[i][0].get_format(),64,64,64,false,blocks[i])
		paint.set_shader_parameter("wisps" if i else "puffs",volume)
		if i: sky.set_shader_parameter("wisps",volume)
	for block in blocks:
		var raw:=PackedByteArray()
		for page in block: raw.append_array(page.get_data())
		grain.append(raw)
	ready_noise=2

func _exit_tree():
	if worker.is_started(): worker.wait_to_finish()

func value(tag:String,fallback):
	var v=sky.get_shader_parameter(tag)
	return fallback if v==null else v

func read(n:int,p:Vector3)->float:
	p=(p-p.floor())*64.
	return grain[n][(int(p.z)&63)*4096+(int(p.y)&63)*64+(int(p.x)&63)]/255.

# How much cloud stands between the park and the sun, from none to all. This
# walks the plain form of the clouds in vault.gdshader.
func veil(d:Vector3)->float:
	if grain.size()<2 or d.y<.0: return .0
	var clouds:float=value("clouds",.0)
	var hours:float=value("hours",.0)
	var wind:float=value("wind",.0)
	var lift:=d.y+.035
	var t:=1.15/lift
	var step:=minf(2.2/lift,15.)/20.
	var edge:=lerpf(.53,.2,smoothstep(.0,.95,clouds))
	var mass:=.0
	for i in 20:
		var q:=Vector3(d.x*t+400.+hours*(.0035+.02*wind),lift*t,d.z*t+400.+hours*.0014)
		var field:=read(1,Vector3(q.x*.052,.37,q.z*.052))*.62+read(1,Vector3(q.z*.151,.81,q.x*.151))*.38
		var cover:=smoothstep(edge,edge+.21,field)
		var h:=(q.y-1.15)/2.2
		var roof:=lerpf(.16,lerpf(.95,.55,clouds),cover)
		if cover>.0 and h<roof:
			var form:=smoothstep(.0,.055,h)*sqrt(1.-h/roof)*lerpf(.55,1.,cover)
			var lump:=read(0,q*Vector3(.23,.3,.23))
			mass+=clampf((form-(1.-lump)*.74-.24)*4.6,.0,1.)*step
		t+=step
	return 1.-exp(-mass*6.)

func _process(_dt:float):
	var day:float=value("daylight",1.)
	var sun:Vector3=value("sunlight",Vector3(.76333,.487,-.424))
	var moon:Vector3=value("moon",Vector3.DOWN)
	var bearing:=Daylight.bearing(sun,day,value("evening",.0),value("morning",.0))
	sky.set_shader_parameter("bearing",bearing)
	var night:float=(1.-smoothstep(.05,.6,day))*(1.-value("morning",.0))
	var aim:=bearing if night<.5 else Vector3(moon.x,maxf(moon.y,.12),moon.z).normalized()
	aim.y=maxf(aim.y,.02)
	if ready_noise<2: return
	var now:={"aim":aim.normalized(),"clouds":value("clouds",.0),"wind":value("wind",.0),"hours":value("hours",.0)}
	if held.is_empty() or held.aim.distance_to(now.aim)>.12 or absf(held.clouds-now.clouds)>.12 or absf(held.hours-now.hours)>9.:
		row=0
		rows=RUSH
	if row==0:
		# One pass uses one moment, so its rows meet without a seam.
		held=now
		for tag in now: paint.set_shader_parameter(tag,now[tag])
	strip.position=Vector2(0,row)
	strip.size=Vector2(WIDE,rows)
	render_target_update_mode=SubViewport.UPDATE_ONCE
	row+=rows
	if row>=TALL:
		row=0
		rows=ROWS
