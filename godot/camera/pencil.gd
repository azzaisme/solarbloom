extends RefCounted
## A pencil study made from the actual view and an auxiliary camera pass.
## Runs on a worker with its own copies. No viewport, files or nodes here.
var rng:=RandomNumberGenerator.new()
var width:=0
var height:=0
var stride:=0
var paper:=PackedByteArray()
var tones:=PackedFloat32Array()
var planes:=PackedVector3Array()
var strength:=PackedFloat32Array()
var axes:=PackedVector2Array()
var focus:=.0

# Tide spends more time on the subject. Leave the rest of the scene in
# construction lines. Log depth keeps this useful in both near and wide views.
func attention(z:float)->float:
	if focus<=.0: return 1.-.668*smoothstep(.233,.69,z)
	return 1.-.787*smoothstep(.032,.151,z-focus)-.53*smoothstep(.119,.273,focus-z)

func lean()->float: return rng.randf()-.5

func stroke(o:Vector2,tangent:Vector2,length:float,ink:float,bend:float):
	var n:=Vector2(-tangent.y,tangent.x)
	var from:=o-length*tangent
	var delta:=tangent*(length*2.)
	var k:=maxi(3,ceili(length*2.08))
	var width_of_line:=rng.randf_range(.71,1.29)
	for i in k:
		var t:=float(i)/k
		var f:=4.*t*(1.-t)
		var at:Vector2=from+delta*t+n*(bend*f+lean()*.46)
		var u:=floori(at.x)
		var v:=floori(at.y)
		if u<0 or v<0 or u>=stride-1 or v>=2*height-1: continue
		var px:=u+v*stride
		var fx:=at.x-u
		var fy:=at.y-v
		var press:=ink*(.21+.79*f)*(.799+rng.randf()*.341)*width_of_line
		var right:=press*fx
		var left:=press-right
		paper[px]=maxi(29,paper[px]-int(left*(1.-fy)))
		paper[px+1]=maxi(29,paper[px+1]-int(right*(1.-fy)))
		paper[px+stride]=maxi(29,paper[px+stride]-int(left*fy))
		paper[px+stride+1]=maxi(29,paper[px+stride+1]-int(right*fy))

func sample_fields(image:Image,depth:Image):
	var scale:=426./maxi(image.get_width(),image.get_height())
	width=maxi(48,roundi(scale*image.get_width()))
	height=maxi(48,roundi(scale*image.get_height()))
	stride=width*2
	image.resize(width,height,Image.INTERPOLATE_LANCZOS)
	if depth: depth.resize(width,height,Image.INTERPOLATE_BILINEAR)
	var count:=width*height
	paper.resize(count*4)
	tones.resize(count)
	planes.resize(count)
	strength.resize(count)
	axes.resize(count)
	var total:=.0
	var darkest:=1.
	for y in height:
		for x in width:
			var k:=y*width+x
			var col:=image.get_pixel(x,y)
			var z:=depth.get_pixel(x,y) if depth else Color(.5,.5,.32)
			var l:=col.r*.274+col.g*.589+col.b*.137
			planes[k]=Vector3(z.r-.5,z.g-.5,z.b)
			tones[k]=l
			total+=l
			darkest=minf(darkest,l)
	var mid:=maxf(.149,total/count)
	# These are differences of surface orientation, depth and pigment.
	# Their structure tensor gives a pencil direction even when the actors
	# and the background have the same brightness.
	for y in range(1,height-1):
		for x in range(1,width-1):
			var k:=y*width+x
			var h:=planes[k+1]-planes[k-1]
			var v:=planes[k+width]-planes[k-width]
			var dx:=tones[k+1]-tones[k-1]
			var dy:=tones[k+width]-tones[k-width]
			h*=Vector3(.55,.55,4.81)
			v*=Vector3(.55,.55,4.81)
			var a:=dx*dx+h.dot(h)
			var b:=dx*dy+h.dot(v)
			var c:=dy*dy+v.dot(v)
			var angle:=.5*atan2(2.*b,a-c)+PI*.5
			axes[k]=Vector2.from_angle(angle)
			var distance:=attention(planes[k].z)
			strength[k]=smoothstep(.051,.52,sqrt(a+c))*distance
	# Light from the page comes through like the tooth of drawing paper.
	var range_l:=maxf(.28,minf(1.,mid*1.64)-darkest)
	for k in count:
		var tone:=clampf(1.-(tones[k]-darkest)/range_l,.0,1.)
		tones[k]=tone*attention(planes[k].z)
		var start:=2*((k/width)*stride+k%width)
		var value:=248.-tone*tones[k]*41.-strength[k]*27.
		for i in 2:
			paper[start]=int(value+lean()*10.)
			paper[start+1]=int(value+lean()*10.)
			start+=stride

func across_shadows(crossed:bool):
	var spacing:=4 if crossed else 3
	for v in range(3,height-3,spacing):
		for u in range(3,width-3,spacing):
			var x:=clampi(u+rng.randi_range(-1,1),1,width-2)
			var y:=clampi(v+rng.randi_range(-1,1),1,height-2)
			var k:=x+y*width
			var plane:=planes[k]
			var shade:=tones[k]
			var depth:=attention(plane.z)
			var force:=smoothstep(.419 if crossed else .043,.967,shade)*depth
			if rng.randf()>force: continue
			var slant:=(-.996 if not crossed else .65)+.84*plane.x-.67*plane.y+.276*lean()
			var axis:=Vector2.from_angle(slant)
			var span:=rng.randf_range(3.5,11.1)
			var center:=Vector2(x*2.,y*2.)
			stroke(center,axis,span,18.+force*61.,1.7*lean())
			if force>.607: stroke(center+axis.orthogonal()*2.43,axis,span*.883,force*67.,2.*lean())

func outline(loose:bool):
	var size:=7 if loose else 4
	for v in range(3,height-3,size):
		for u in range(3,width-3,size):
			var best:=u+width*v
			for j in range(v-2,v+3):
				for i in range(u-2,u+3):
					var k:=j*width+i
					if strength[k]>strength[best]: best=k
			var line:=strength[best]
			if line<(.112 if loose else .161) or rng.randf()>line+.11: continue
			var drift:=5.4 if loose else 1.71
			var origin:=Vector2((best%width)*2.,(best/width)*2.)+Vector2(lean(),lean())*drift
			var tangent:=axes[best].rotated(lean()*(.517 if loose else .267))
			var span:=rng.randf_range(10.,29.) if loose else rng.randf_range(4.6,13.1)
			var pressure:=rng.randf_range(51.,96.) if loose else rng.randf_range(87.,183.)
			stroke(origin,tangent,span,line*pressure,drift*lean())
			if not loose and rng.randf()<.498*line:
				# Start over a little way to the side. The second contour
				# should sometimes drift past the first one.
				var start:=origin+tangent.orthogonal()*lean()*5.13
				stroke(start,tangent.rotated(lean()*.249),span*1.31,pressure*.58,3.9*lean())

func study(image:Image,depth:Image,seed_value:int,focal:=.0)->Image:
	rng.seed=seed_value
	focus=log(1.+focal)*.14/log(2.)
	sample_fields(image,depth)
	outline(true)
	across_shadows(false)
	across_shadows(true)
	outline(false)
	var pixels:=PackedByteArray()
	pixels.resize(3*paper.size())
	for i in paper.size():
		var c:=int(paper[i])
		# Lift light marks back out of charcoal. This keeps glass
		# highlights and small glowing faces readable through the hatch.
		var k:=(i/stride/2)*width+(i%stride)/2
		if tones[k]<.34 and planes[k].z<.46:
			var side:=k%width
			if side>=2 and side<width-2:
				var shadow:=maxf(tones[k-2],tones[k+2])
				c+=int((248-c)*smoothstep(.284,.72,shadow-tones[k])*.845)
		pixels[i*3]=c+2
		pixels[i*3+1]=c
		pixels[i*3+2]=c-5
	return Image.create_from_data(stride,height*2,false,Image.FORMAT_RGB8,pixels)
