extends Control
## Bloombot crosses the bay as the park, its neighbours and the river load.
## Distance is set by the work the engine has finished. There is no timer.
const FACE=preload("res://ui/fonts/fredoka.ttf")
const BODY=preload("res://ui/fonts/nunito.ttf")
const INK=Color("113737")
const MILK=Color("fff5d5")
const GOLD=Color("ffd07a")
const GLOW=Color("fff3ad")
const HORIZON=405.
var label:="Walking the old paths"
var stage:=.0

func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	z_index=140
	mouse_filter=Control.MOUSE_FILTER_IGNORE

func wash(y1:float,y2:float,high:Color,low:Color):
	draw_polygon(PackedVector2Array([Vector2(-2048,y1),Vector2(2048,y1),Vector2(2048,y2),Vector2(-2048,y2)]),PackedColorArray([high,high,low,low]))

func lens(p:Vector2,r:float,c:Color):
	for j in range(9,0,-1):
		draw_circle(p,r*j*.111,Color(c,.049))
	draw_circle(p,.163*r,c,true,-1.,true)

func bar(a:Vector2,b:Vector2,c:Color,w:float):
	draw_line(a,b,c,w,true)
	draw_circle(a,w*.5,c,true,-1.,true)
	draw_circle(b,w*.5,c,true,-1.,true)

func hull(origin:Vector2,shape:Array,col:Color):
	var line:=PackedVector2Array()
	for pt in shape:line.append(origin+pt)
	draw_colored_polygon(line,col)
	line.append(line[0])
	draw_polyline(line,col,1.13,true)

func little_boat(p:Vector2):
	var pot:=Color("bb6539")
	var amber:=Color("e29a44")
	var hull_brown:=Color("663b32")
	# The lamp hangs from a bent brass arm in front of Bloombot.
	bar(p+Vector2(39,-7),p+Vector2(39,-76),hull_brown,4.5)
	bar(p+Vector2(39,-74),p+Vector2(58,-74),hull_brown,4.5)
	bar(p+Vector2(55,-74),p+Vector2(55,-64),hull_brown,2.4)
	lens(p+Vector2(55,-56),43.,GOLD)
	bar(p+Vector2(55,-61),p+Vector2(55,-51),GLOW,10.)
	for y in [-64,-48]:bar(p+Vector2(49,y),p+Vector2(61,y),INK,3.)
	# Enamel, brass headphones and two new leaves.
	bar(p+Vector2(-12,-22),p+Vector2(7,-22),amber,28.)
	bar(p+Vector2(-10,-73),p+Vector2(-26,-85),INK,3.3)
	bar(p+Vector2(-10,-73),p+Vector2(1,-88),INK,3.3)
	bar(p+Vector2(-18,-80),p+Vector2(-31,-89),Color("90bf57"),11.)
	bar(p+Vector2(-5,-82),p+Vector2(4,-90),Color("c7e665"),9.)
	bar(p+Vector2(-14,-53),p+Vector2(2,-53),hull_brown,49.)
	bar(p+Vector2(-14,-54),p+Vector2(2,-54),MILK,46.)
	bar(p+Vector2(-5,-53),p+Vector2(12,-53),amber,32.)
	bar(p+Vector2(-5,-53),p+Vector2(12,-53),INK,27.)
	for x in [-3,11]:bar(p+Vector2(x,-56),p+Vector2(x,-50),Color("ccff82"),4.)
	for info in [[10.,hull_brown],[8.4,amber],[5.,INK],[2.65,GLOW]]:
		draw_circle(p+Vector2(-33,-51),info[0],info[1],true,-1.,true)
	hull(p,[Vector2(-66,-30),Vector2(42,-26),Vector2(77,-35),Vector2(57,-7),Vector2(42,0),Vector2(-47,0)],hull_brown)
	hull(p,[Vector2(-62,-27),Vector2(45,-23),Vector2(71,-31),Vector2(54,-9),Vector2(-51,-11)],pot)
	bar(p+Vector2(-67,-30),p+Vector2(43,-26),amber,5.)
	bar(p+Vector2(43,-26),p+Vector2(77,-35),GOLD,5.)
	for j in 4:draw_circle(p+Vector2(16.-j*20.,-17-j*.33),2.15,MILK)
	bar(p+Vector2(-62,1),p+Vector2(69,1),GLOW,2.9)

func ridge(y:float,tone:Color,rise:float,phase:float):
	var line:=PackedVector2Array()
	for i in range(-128,129):
		var f:=float(i)
		var v:=sin(f*.13+phase)+.285*sin(f*.375+phase)+.262*sin(f*.81)+.068*sin(f*4.54)
		line.append(Vector2(f*16.,y-minf(.95,absf(f*.029))*rise*(1.+v*.556)))
	line.append(Vector2(2048,HORIZON+5.))
	line.append(Vector2(-2048,HORIZON+5.))
	draw_colored_polygon(line,tone)

func watchtower(offset:Vector2,c:Color):
	var root:=offset
	hull(root,[Vector2(-25,0),Vector2(-14,-97),Vector2(14,-97),Vector2(25,0)],c)
	bar(root+Vector2(-22,-97),root+Vector2(22,-97),c,5.)
	for i in [-1.,1.]:
		bar(root+Vector2(i*13.,-97.),root+Vector2(i*13.,-120.),c,3.)
	hull(root,[Vector2(-20,-119),Vector2(0,-137),Vector2(20,-119)],c)
	bar(root+Vector2(0,-136),root+Vector2(0,-145),c,2.)
	for j in 3:bar(root+Vector2(-3,-16-26*j),root+Vector2(-3,-23-26*j),GOLD,3.6)
	lens(root+Vector2(0,-108),44.,GLOW)

func _draw():
	var s:=minf(size.x/1024.,size.y/720.)
	if s<=0.:return
	draw_set_transform(Vector2(size.x*.5,size.y*.5-360.*s),.0,Vector2.ONE*s)
	wash(-1500.,0.,INK,INK)
	wash(.0,263.,INK,Color("357277"))
	wash(263.,HORIZON,Color("357277"),Color("f3b879"))
	var rng:=RandomNumberGenerator.new()
	rng.seed=863
	for j in 147:
		var point:=Vector2(rng.randf_range(-1063,1063),rng.randf_range(-180,323))
		if absf(point.x)<244 and point.y>72 and point.y<254:continue
		draw_circle(point,rng.randf_range(.57,1.67),Color(MILK,rng.randf_range(.33,.92)),true,-1.,true)
	var sun:=Vector2(-172.,391.)
	for j in range(28,0,-1):
		draw_circle(sun,81+j*6.,Color(1.,.651,.287,.024))
	draw_circle(sun,86.,Color("ffda83"),true,-1.,true)
	draw_circle(sun,78.,GLOW,true,-1.,true)
	ridge(388.,Color("998e78"),93.,.7)
	ridge(397.,Color("527871"),79.,3.)
	var coast:=Color("205357")
	watchtower(Vector2(355,373),coast)
	ridge(404.,coast,39.,2.)
	for i in 7:
		var at:=Vector2(234-29*i,306+sin(i*1.104)*15)
		var w:=6.+cos(i*2.1)*2.1
		bar(at-Vector2(w,3),at,INK,1.85)
		bar(at,at+Vector2(w,-4),INK,1.85)
	wash(HORIZON,680.,Color("3b8a85"),INK)
	wash(680.,2220.,INK,INK)
	for i in 156:
		var y:=rng.randf_range(407,600)
		var a:=Vector2(rng.randf_range(-1097,1097),y)
		bar(a,a+Vector2(rng.randf_range(4,66),0),Color(MILK,(600.-y)*.00104),rng.randf_range(.9,2.7))
	for i in 78:
		var f:=rng.randf()
		var x:=sun.x if i>18 else 355.
		var a:=Vector2(x+rng.randfn(.0,14.+26.*f),407.+f*119.)
		var wide:=(1.-f)*rng.randf_range(14.,69.)+4.
		bar(a-Vector2(wide*.5,.0),a+Vector2(wide*.5,.0),Color(GOLD,(1.-f)*.62),1.97)
	var boat:=Vector2(lerpf(-345.,337.,stage),506.)
	for i in 13:
		var head:=boat+Vector2(-51.-i*9.,sin(i*7.77)*7.3+1.)
		bar(head,head-Vector2(67-i*3.,.0),Color(MILK,.36-i*.023),2.3)
	little_boat(boat)
	draw_string(FACE,Vector2(-420,188),"Solarbloom",HORIZONTAL_ALIGNMENT_CENTER,840,92,MILK)
	var middle:=Vector2(0,71)
	for dir in [-1.,1.]:
		bar(middle+Vector2(6*dir,6),middle+Vector2(22*dir,-3),GOLD,9.)
	draw_circle(middle+Vector2(0,-9),6.,GOLD,true,-1.,true)
	draw_string(BODY,Vector2(-495,617),label,HORIZONTAL_ALIGNMENT_CENTER,990,23,MILK)
	bar(Vector2(-186,648),Vector2(186,648),Color("51817a"),4.)
	bar(Vector2(-186,648),Vector2(-186.+372.*stage,648),GOLD,4.)
	draw_circle(Vector2(-186.+372.*stage,648),5.6,GLOW,true,-1.,true)
