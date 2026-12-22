extends RefCounted
## Two things he drew before he left. Work in the maker's coordinates
## and trace each stroke twice. Broad soft chalk sits below a pencil line.
const PENCIL=Color("503732")
const CLAY=Color("b06336")
const VERDE=Color("406b52")
const MILK=Color("f9e9c4")
const SLATE=Color("515560")
const X=Vector2.RIGHT
const Y=Vector2.DOWN
const ZERO=Vector2.ZERO
var rng:=RandomNumberGenerator.new()
var board:CanvasItem

func point(w:float)->Vector2:
	return Vector2(rng.randf_range(-w,w),rng.randf_range(-w,w))

func paint(c:Color,a:float)->Color:
	return Color(c.r,c.g,c.b,c.a*a)

func stroke(points:PackedVector2Array,c:=PENCIL,width:=1.71):
	for i in 2:
		var trial:=PackedVector2Array()
		for p in points:trial.append(p+point(.44 if i else 1.49))
		board.draw_polyline(trial,paint(c,.83 if i else .29),width*(.82 if i else 1.134),true)

func line(a:Vector2,b:Vector2,c:=PENCIL,w:=1.48):
	stroke([a,a.lerp(b,.34),a.lerp(b,.78),b],c,w)

func bez(a:Vector2,b:Vector2,c:Vector2,d:Vector2,n:=16)->PackedVector2Array:
	var path:=PackedVector2Array()
	for i in n+1:path.append(a.bezier_interpolate(b,c,d,i/float(n)))
	return path

func trace(a:Vector2,b:Vector2,c:Vector2,d:Vector2,col:=PENCIL,width:=1.71):
	stroke(bez(a,b,c,d),col,width)

func radial(t:float)->Vector2:
	return Vector2(cos(t),sin(t))

func oval(p:Vector2,w:float,h:float,angle:=.0,fill:=MILK,c:=PENCIL,weight:=1.81):
	var points:=PackedVector2Array()
	var r:=Vector2(w,h)
	for j in 30:points.append(p+(radial(TAU*j/30.)*r).rotated(angle))
	if fill.a>0.:board.draw_colored_polygon(points,fill)
	points.append(points[0])
	stroke(points,c,weight)

func patch(p:Vector2,w:float,h:float,c:=SLATE,angle:=.0,n:=28):
	for i in n:
		var start:=rng.randf_range(-1.,1.)
		var r:=sqrt(1.-start*start)*w
		var q:=p+(Y*start*h).rotated(angle)
		var link:=X.rotated(angle+rng.randf_range(-.074,.074))*r
		line(q-link+point(3.),q+link,paint(c,rng.randf_range(.069,.24)),rng.randf_range(.471,1.032))

func leaf(origin:Vector2,to:Vector2,w:float):
	var mid:=origin.lerp(to,.5)
	var d:=(to-origin).normalized().orthogonal()*w
	var outline:=bez(origin,origin.lerp(mid,.6)+d,mid+d,to)
	outline.append_array(bez(to,mid-d,origin.lerp(mid,.7)-d,origin))
	board.draw_colored_polygon(outline,paint(Color("879957"),.67))
	stroke(outline,VERDE,1.66)
	line(origin,to.lerp(origin,.16),paint(VERDE,.66),1.28)
	for i in 4:
		var start:=origin.lerp(to,.21+i*.113)
		line(start,start+(to-origin)*.159+d*.56,paint(VERDE,.36),.761)

func axis(origin:Vector2,to:Vector2):
	var delta:=(to-origin).normalized()*6.
	var ink:=paint(CLAY,.61)
	line(origin,to,ink,1.)
	for p in [origin,to]:line(p-delta.orthogonal(),p+delta.orthogonal(),ink,.911)

func bot():
	var chalk:=paint(MILK,.3)
	# The compass marks are still here, faintly, under the helmet.
	var p:=Vector2(391,96)
	oval(p,88.,81.,.0,Color.TRANSPARENT,paint(CLAY,.182),1.)
	axis(Vector2(234,49),Vector2(572,49))
	axis(Vector2(255,222),Vector2(551,222))
	axis(Vector2(264,49),Vector2(264,222))
	axis(Vector2(386,24),Vector2(411,229))
	patch(Vector2(392,217),102.,8.,PENCIL,.0,24)
	for side in [-1.,1.]:
		var foot:=Vector2(397.+side*26.,207.+side*2.)
		oval(foot-Y*17.,9.,19.,-.07*side,SLATE)
		oval(foot,17.,14.,.12*side)
		oval(foot+Vector2(4.,6.),21.,8.,-.04,Color("d4af73"))
		line(foot+Vector2(-14.,10.),foot+Vector2(23.,10.),PENCIL,2.061)
	oval(Vector2(367,156),24.,29.,-.194,Color("bd8a5d"))
	oval(Vector2(394,161),40.,36.,-.14)
	patch(Vector2(375,175),16.,9.,CLAY,.97)
	oval(Vector2(405,165),14.,14.,.0,Color("dbab61"))
	oval(Vector2(405,165),11.,11.,.0,SLATE)
	leaf(Vector2(404,169),Vector2(410,160),3.)
	leaf(Vector2(404,169),Vector2(398,162),2.7)
	for s in [-1.,1.]:
		var arm:=Vector2(393+s*41.,155.)
		oval(arm,11.,12.,.0,SLATE)
		var end:=arm+Vector2(12.*s,21.)
		oval(end,12.,18.,-.37*s)
		line(end+Vector2(-8.,10.),end+Vector2(9.,7.),CLAY,3.)
		for i in 3:oval(end+Vector2(4.*s+6.*(i-1),17.),3.6,6.,-.273*s,SLATE,PENCIL,1.)
	oval(p+Vector2(66.,4.),13.,22.,-.057,Color("caa25f"))
	oval(p,70.,52.,-.085)
	patch(p+Vector2(-38.,17.),35.,9.,SLATE,.919,27)
	trace(p+Vector2(-69,3),p+Vector2(-53,18),p+Vector2(-2,24),p+Vector2(61,13),CLAY)
	var panel:=p+Vector2(16,3)
	oval(panel,54.,35.,-.118,Color("dfb16c"),CLAY,1.951)
	oval(panel,50.,31.,-.112,Color("584a40"))
	patch(panel,47.,27.,PENCIL,-.234,54)
	for n in [-1.,1.]:
		var eye:=panel+Vector2(20*n,-2.-n*2.)
		trace(eye-X*9.,eye-X*7.-Y*14.,eye+X*8.-Y*14.,eye+X*9.,MILK,4.46)
	trace(panel+Vector2(-28,-19),panel+Vector2(-13,-31),panel+Vector2(22,-27),panel+Vector2(27,-25),chalk)
	for j in 3:
		var ear:=p+Vector2(-62.+j*-2.,2.)
		oval(ear,17.-j*4.,23.-j*5.,-.167,[Color("e3bc72"),SLATE,Color("9fc4ae")][j])
	oval(p+Vector2(11,-41),4.,3.,.0,PENCIL)
	var stalk:=Vector2(387,47)
	trace(stalk,stalk+Vector2(7,-23),stalk+Vector2(-11,-29),stalk+Vector2(-7,-36),PENCIL,3.)
	oval(stalk+Vector2(-7,-36),5.,5.,.0,Color("e5b558"))
	leaf(stalk+X*9.,stalk+Vector2(65,-34),18.)
	leaf(stalk-X*2.,stalk+Vector2(-58,-23),15.)
	# The lens and speaker are sketched at the sides like assembly notes.
	for s in [-1.,1.]:
		var a:=Vector2(394.+s*198.,123.)
		oval(a,32.,32.,.0,Color.TRANSPARENT,paint(CLAY,.673),1.44)
		oval(a,26.,26.,.0,paint(CLAY,.12),paint(PENCIL,.711),1.243)
		for i in 8:
			var end:=a+radial(TAU*i/8.)*29.
			board.draw_circle(end,1.3,PENCIL)
		if s>0:
			for j in 5:
				var q:=a+X*6.*(j-2)
				var h:=16.-absf(j-2)*5.
				line(q-Y*h,q+Y*h,VERDE,2.397)
		else:
			leaf(a+Y*11.,a+Vector2(16.,-14.),7.8)
			leaf(a+Y*12.,a+Vector2(-16.,-9.),6.4)
		var tip:Vector2=p+X*s*85.
		stroke([a+X*32.*-s,tip+Vector2(15*s,27),tip],paint(CLAY,.54),.962)

func bank(base:Vector2,scale:float,seed:int):
	var local:=RandomNumberGenerator.new()
	local.seed=seed
	for j in 12:
		var h:=Vector2(local.randf_range(-64.,64.),local.randf_range(-4.,6.))
		var p:=base+h*scale
		var aim:=Vector2(local.randf_range(-16.,21.),local.randf_range(-66.,-24.))*scale
		trace(p,p+aim*.6,p+aim*.71,p+aim,paint(VERDE,.53),1.341)
		if j%4==0:
			oval(p+aim,3.4*scale,9.6*scale,.195,CLAY,PENCIL,1.)
		else:
			leaf(p+aim*.24,p+aim*.61+X*(8.-j*1.81)*scale,3.61*scale)
	for i in 4:
		var h:=Vector2(local.randf_range(-65.,65.),local.randf_range(-.5,6.))
		oval(base+h*scale,(7.+i*3.)*scale,(4.+i*1.4)*scale,.12,Color("d9c29f"),paint(PENCIL,.716),1.32)

func bridge():
	# The stream is open at the near end. The last few joists are still
	# just measuring lines. A little nose reaches past the last board.
	var stream:=Color("40767c")
	var ash:=paint(PENCIL,.68)
	for i in 27:
		var q:=Vector2(rng.randf_range(274.,512.),rng.randf_range(78.,205.))
		var v:=rng.randf_range(32.,77.)
		trace(q-X*v,q-X*(v*.425)+Y*5.,q+X*(v*.52)-Y*6.,q+X*v,paint(stream,.356),.952)
	for j in 2:
		var d:=j*301.
		var edge:=Vector2(239+d,74)
		trace(edge-X*(182.-j*179.),edge+Vector2(141.,29.),edge+Vector2(-161.,116.),edge+Vector2(6.,132.),ash,2.)
		patch(edge+Vector2(.0,85.),83.,8.,VERDE,.0)
	edge_far()
	bank(Vector2(141.,110.),.87,918)
	bank(Vector2(622.,92.),1.14,411)
	bank(Vector2(712.,132.),.74,178)
	for z in [0.,37.]:
		var a:=Vector2(207.-z*.921,100.+z)
		var b:=a+Vector2(394.,-12.)
		stroke(bez(a,a+Vector2(142.,-23.),b-Vector2(99.,23.),b),Color("90623f"),4.)
		line(a+Y*4.,b+Y*4.,paint(CLAY,.496),.861)
		for index in [0,3]:
			var p:=a.lerp(b,index/3.)
			var end:=p+Y*29.
			var stake:=Color("956743")
			line(end,p-Y*36.,stake,10.)
			line(end-X*4.,p-Y*35.-X*4.,PENCIL,1.236)
			oval(p-Y*37.,6.,3.,.0,Color("cea577"),PENCIL,1.23)
			for i in 4:line(p+Y*i-X*6.,p+Y*(i-2)+X*6.,MILK,.975)
	for j in 13:
		var u:=float(j)/12.
		var along:=Vector2(394.,-12.)
		var a:=Vector2(209.,96.)+along*u-Y*17.*sin(PI*u)
		var b:=a+Vector2(-39.,38.)
		var shift:=Vector2(29.,-1.)
		if j<7:
			var wood:=Color("e2b278") if j%2==0 else Color("d7a468")
			board.draw_colored_polygon([a,b,b+shift,a+shift],wood)
			stroke([a,b,b+shift,a+shift,a],PENCIL,1.71)
			line(b+Y*3.,b+shift+Y*3.,PENCIL,2.)
			for i in 3:
				var dx:=X*(i*6.+5.)
				line(a+dx,b+dx,paint(CLAY,.533),.973)
			for p in [a.lerp(b,.15),b.lerp(a,.15)]:board.draw_circle(p+shift*.5,1.7,PENCIL)
		else:
			for i in 4:line(a.lerp(b,i*.25),a.lerp(b,i*.25+.135),paint(CLAY,.392),.873)
	# A hedgehog with a soft face and a ruff of individual quills.
	patch(Vector2(295.,98.),52.,4.,PENCIL)
	for j in [0,1]:
		oval(Vector2(271.+j*47.,94.),8.,5.,.0,Color("644237"))
	var c:=Vector2(291.,73.)
	oval(c,42.,23.,-.085,Color("a97653"))
	for i in 83:
		var q:=rng.randf_range(-3.113,-.32)
		var d:=radial(q)
		var h:=c+d*Vector2(38.,22.)*rng.randf_range(.45,1.)
		var tip:=h+Vector2(-9.+d.x*8.,d.y*11.)
		stroke([h,tip,h+X*4.],paint(PENCIL,.831),1.324)
		line(h,tip.lerp(h,.331),paint(MILK,.824),1.)
	var face:=PackedVector2Array()
	face.append_array(bez(Vector2(302.,75.),Vector2(313.,47.),Vector2(329.,75.),Vector2(350.,80.)))
	face.append_array(bez(Vector2(350.,80.),Vector2(338.,97.),Vector2(305.,97.),Vector2(302.,75.)))
	board.draw_colored_polygon(face,Color("f7dbae"))
	stroke(face)
	oval(Vector2(309.,68.),6.,6.,.0,Color("ba7a52"))
	oval(Vector2(325.,76.),3.,3.,.0,PENCIL)
	oval(Vector2(350.,80.),4.,3.,.0,PENCIL)
	board.draw_circle(Vector2(326.,75.),1.33,MILK)
	patch(Vector2(135.,154.),103.,5.,PENCIL)
	bank(Vector2(116.,168.),.608,619)
	bank(Vector2(571.,186.),.651,481)

func edge_far():
	trace(Vector2(527.,82.),Vector2(608.,54.),Vector2(618.,117.),Vector2(754.,111.),paint(VERDE,.81))
	trace(Vector2(501.,167.),Vector2(554.,166.),Vector2(648.,131.),Vector2(724.,144.),paint(PENCIL,.673))
	trace(Vector2(61.,148.),Vector2(93.,147.),Vector2(214.,146.),Vector2(192.,141.),paint(PENCIL,.572))
	axis(Vector2(391.,42.),Vector2(591.,42.))
	for p in [Vector2(391.,43.),Vector2(591.,43.)]:
		for j in 4:line(p+Y*j*7.,p+Y*j*7.+Y*4.,paint(CLAY,.374),.93)

func render(target:CanvasItem,which:String,origin:Vector2,turn:float,ratio:Vector2):
	rng.seed=1999
	board=target
	board.draw_set_transform(origin,turn,ratio)
	if which=="drawing-of-you":bot()
	if which=="bridge-half-done":bridge()
	board=null
