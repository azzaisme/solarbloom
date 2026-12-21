extends Control
## Layered originals. The last shot breathes with the boat and the real sea.
const Paper=preload("res://story/paper.gd")
const TYPE=preload("res://ui/fonts/nunito.ttf")
const PHRASES=[
	[[0.,0],[1.68,3],[3.67,10],[6.48,17]],
	[[0.,0],[3.73,13],[8.27,26],[11.03,34],[13.95,43]],
	[[0.,0],[2.73,7],[6.45,15],[9.23,22],[13.24,34],[16.84,42]],
	[[0.,0],[4.07,11],[7.92,24]],
	[[0.,0],[1.26,3],[4.52,12],[7.92,21]],
	[[0.,0],[.87,2],[1.916,4]]]
const GLOW=Color("ffbf60")
var plates:=[]
var current:=-1
var mix:=.0
var progress:=.0
var subtitle:=""
var sentence:=""
var caption:=""
var clock:=.0
var bars:=1.
var reduced:=false
var skip:=.0
var visible_subs:=true
var _size:=Vector2.ZERO
var _lines:=[]
var _pixels:=27
var interact:="E"
var words:=[]
var paper:=Paper.new()
var _start:=-1.
var _lum:GradientTexture2D

func _ready():
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for page in FileAccess.get_file_as_string("res://art/intro/lines.txt").strip_edges().split("\n"):
		words.append(page.get_slice("\t",1).strip_edges())
	add_child(paper)
	paper.words=words[6]
	paper.visible=false
	_lum=GradientTexture2D.new()
	_lum.gradient=Gradient.new()
	_lum.gradient.offsets=PackedFloat32Array([0.,.136,.326,.58,1.])
	_lum.gradient.colors=PackedColorArray([Color.WHITE,Color(1.,1.,1.,.61),Color(1.,1.,1.,.24),Color(1.,1.,1.,.075),Color(1.,1.,1.,.0)])
	_lum.fill=GradientTexture2D.FILL_RADIAL
	_lum.fill_from=Vector2.ONE*.5
	_lum.fill_to=Vector2(1.,.5)
	_lum.width=256
	_lum.height=256
	plates.resize(4)

func fetch(n:int):
	if n<0 or n>=4 or plates[n]!=null: return
	plates[n]=[]
	for layer in ["sky","far","middle","subject","near"]:
		var path:String="res://art/intro/panel-"+str(n+1)+"-"+layer+".webp"
		plates[n].append(load(path) if ResourceLoader.exists(path) else null)

func write(n:int,at:float,duration:float,now:float,voice:int):
	clock=now
	current=n
	progress=clampf(at/duration,0.,1.)
	mix=1.-smoothstep(.0,1.38,at) if n>0 and n<=4 else .0
	if n<4: fetch(n)
	if n<4 and progress>.67: fetch(n+1)
	if mix>0.: fetch(n-1)
	var line:=""
	if voice>=0 and voice<6 and visible_subs:
		var start:=0
		var breaks:Array=PHRASES[voice]
		for j in breaks.size():
			if at>=breaks[j][0]: start=j
		var tokens:PackedStringArray=words[voice].split(" ",false)
		var to:int=tokens.size() if start+1==breaks.size() else breaks[start+1][1]
		line=" ".join(tokens.slice(breaks[start][1],to))
	if line!=subtitle:
		subtitle=line
		_start=clock
	queue_redraw()

func light(w:Vector2,extent:Vector2,c:Color,brightness:float):
	c.a*=brightness
	draw_texture_rect(_lum,Rect2(w-extent,extent*2.),false,c)

func plate(n:int,f:float,fade:float):
	if n<0 or n>3 or fade<=0.: return
	var width:=maxf(size.x,size.y*1.6)
	var frame:=Vector2(width,width/1.6)
	for j in plates[n].size():
		var picture:Texture2D=plates[n][j]
		if not picture: continue
		var s:=.53 if reduced else f
		var d:Vector2=frame*(1.024+(1.-s if n==1 else s)*.056+j*s*.005)
		var offset:=Vector2((1. if n%2==0 else -1.)*width*(s-.5)*(.009+.005*j),0.)
		if j==3 and n==3 and not reduced: offset+=Vector2(1.9*cos(clock*.72),sin(clock*1.33)*2.9)
		var p:Vector2=(size-d)*.5+offset
		draw_texture_rect(picture,Rect2(p,d),false,Color(1.,1.,1.,fade))
		if n==0 and j==2:
			var beacon:=p+d*Vector2(.311,.139)
			var blink:=.29+.71*pow(maxf(0.,cos(clock*2.63)),5.)
			light(beacon,d*Vector2(.051,.083),Color("ff6b2c"),blink*fade)
			for l in 24:
				var jack:=fposmod(l*.618,1.)
				var w:=p+d*Vector2(.105+.79*jack,.718+.16*fposmod(l*.47,1.))
				light(w,d*Vector2(.033,.003),GLOW,fade*.23*maxf(.0,sin(clock*2.+l)))
		elif n==1 and j==3:
			for l in 6:
				var w:=p+d*Vector2(.48+.37*sin(clock*.12+float(l)*3.7),.61+.09*cos(clock*.16+l))
				light(w,d*Vector2(.52,.19),Color("cfced4"),.17*fade)
		elif n==2 and j==4:
			light(p+d*Vector2(.107,.548),d*Vector2(.195,.309),GLOW,(.14+.022*sin(clock*3.))*fade)
		elif n==3 and j==3:
			light(p+d*Vector2(.196,.714),d*Vector2(.163,.262),GLOW,(.42+.067*sin(clock*4.))*fade)

func _draw():
	if current>=0 and current<4: plate(current,progress,1.)
	if mix>0.: plate(current-1,1.,mix)
	if current==0:
		draw_rect(Rect2(Vector2.ZERO,size),Color(.036,.023,.048,1.-smoothstep(.0,.76,clock)))
	var h:=size.y*bars*.041
	if bars>0.:
		draw_rect(Rect2(0,0,size.x,h),Color("160f19"))
		draw_rect(Rect2(0,size.y-h,size.x,h),Color("160f19"))
	if not subtitle.is_empty():
		var width:=minf(size.x*.87,size.y*1.28)
		if _size!=size or caption!=subtitle:
			_size=size
			caption=subtitle
			_pixels=clampi(roundi(size.y*.0395),23,47)
			_lines=Paper.wrap_text(caption,TYPE,_pixels,width)
		var bottom:=size.y*.914
		var end:=bottom-(_lines.size()-1)*_pixels*1.27
		for i in 42:
			var b:=size.y*.32*i/42.
			draw_rect(Rect2(0,size.y-b,size.x,b),Color(.052,.026,.032,.023*bars))
		for i in _lines.size():
			var at:=Vector2(0.,end+i*_pixels*1.27)
			var line:String=_lines[i]
			draw_string_outline(TYPE,at,line,HORIZONTAL_ALIGNMENT_CENTER,size.x,_pixels,5,Color(.083,.039,.027,.67))
			draw_string(TYPE,at,line,HORIZONTAL_ALIGNMENT_CENTER,size.x,_pixels,Color("fff5db"))
	if skip>.08 and skip<1.:
		draw_line(Vector2(0.,size.y-3.),Vector2(size.x*skip,size.y-3.),Color("ffeab2"),3.)
