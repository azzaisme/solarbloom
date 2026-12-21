extends RefCounted
## A camera-only track through a live restoration. Cancel at any point.
const View=preload("res://play/view.gd")
const DURATION=20.
const CAST=.78
const KEYS=[
	[0.,Vector3(6.82,1.61,13.62),Vector3(4.89,.676,10.36),48.],
	[1.15,Vector3(6.72,1.53,13.42),Vector3(4.826,.62,10.18),48.],
	[2.65,Vector3(4.72,.81,10.943),Vector3(4.00,.323,8.96),43.],
	[3.53,Vector3(4.294,.279,9.815),Vector3(4.032,.131,8.965),38.],
	[4.22,Vector3(4.066,.289,9.713),Vector3(4.00,.232,8.94),39.],
	[4.87,Vector3(3.841,.553,9.662),Vector3(4.003,.535,8.939),41.],
	[5.67,Vector3(3.708,.912,9.72),Vector3(4.006,.934,8.94),42.],
	[6.59,Vector3(3.675,1.257,9.89),Vector3(4.018,1.264,8.93),43.],
	[7.38,Vector3(3.738,1.59,10.012),Vector3(4.067,1.346,8.842),43.],
	[8.36,Vector3(3.798,1.85,10.239),Vector3(4.175,1.331,8.61),42.],
	[10.13,Vector3(4.618,2.217,10.622),Vector3(4.278,1.368,8.329),43.],
	[12.55,Vector3(4.51,1.286,10.713),Vector3(4.296,1.258,8.75),45.],
	[14.98,Vector3(4.901,1.453,11.012),Vector3(4.103,1.026,8.7),49.],
	[16.47,Vector3(6.12,2.05,12.93),Vector3(4.767,1.04,9.008),49.],
	[17.89,Vector3(7.308,2.386,14.253),Vector3(5.179,.75,9.727),48.],
	[20.,Vector3(8,3,15.5),Vector3(5.35,.67,9.7),46.]]
var at:=INF
var showing:=false
var playing:=false
var well_at:=INF
const LAST_PAD=9.4
const SPRING_KEYS=[
	[0.,Vector3(11.92,1.74,9.77),Vector3(8.39,.595,8.),41.],
	[1.11,Vector3(11.57,1.71,10.12),Vector3(8.22,.784,8.),42.],
	[2.48,Vector3(10.56,1.84,10.83),Vector3(8.07,.77,8.),42.5],
	[3.35,Vector3(9.65,2.44,11.76),Vector3(7.81,.543,8.226),46.],
	[4.19,Vector3(8.047,3.52,13.32),Vector3(6.07,.181,9.871),49.],
	[5.33,Vector3(5.482,2.893,14.745),Vector3(3.601,-.21,11.3),51.],
	[6.58,Vector3(4.126,1.65,14.452),Vector3(2.55,-.289,11.924),51.],
	[8.62,Vector3(3.673,1.123,13.88),Vector3(2.316,-.072,12.069),47.],
	[10.68,Vector3(2.708,.607,13.53),Vector3(1.942,.005,12.43),45.],
	[11.718,Vector3(2.329,.321,13.312),Vector3(1.745,.039,12.654),46.],
	[13.31,Vector3(2.219,.239,13.194),Vector3(1.738,.044,12.67),46.],
	[14.82,Vector3(2.185,.228,13.215),Vector3(1.735,.044,12.67),46.]]

func start(now:float):
	subject=null
	well_at=INF
	at=now
	showing=true
	playing=true

func end(camera:View):
	subject=null
	well_at=INF
	if not showing: return
	playing=false
	showing=false
	camera.shot=-1

func follow_spring(pump_time:float,well_time:float):
	# Join the working pump, including when the player presses T late.
	subject=null
	playing=false
	showing=true
	at=pump_time
	well_at=well_time

func aim(camera:View,age:float):
	if subject:
		live_view(camera,age+at)
		return
	if well_at<INF:
		track(camera,SPRING_KEYS,age,11)
		if age+at>=well_at+LAST_PAD: end(camera)
		return
	track(camera,KEYS,age,0)
	if age>=DURATION:
		playing=false
		showing=false

func track(camera:View,keys:Array,age:float,shot:int):
	var step_i:=0
	while step_i<keys.size()-2 and age>=keys[step_i+1][0]: step_i+=1
	var previous:=maxi(0,step_i-1)
	var next:=mini(keys.size()-1,step_i+2)
	var a=keys[step_i]
	var b=keys[step_i+1]
	var f:=clampf(inverse_lerp(a[0],b[0],age),.0,1.)
	var p:Vector3=a[1].cubic_interpolate(b[1],keys[previous][1],keys[next][1],f)
	var q:Vector3=a[2].cubic_interpolate(b[2],keys[previous][2],keys[next][2],f)
	camera.shot=shot
	camera.place(p,q,lerpf(a[3],b[3],smoothstep(.0,1.,f)))

# Join a plant already growing in a player's garden. This mode reads the
# plant's own clocks, never casts a pulse or advances the restoration stage.
const Arbor=preload("res://garden/arbor.gd")
var subject:Arbor
var focus_flower:=-1
var from_side:=-1.

func join_live(arbor:Arbor,now:float,gardener:Vector3):
	var index:=arbor.study_flower()
	if index<0: return
	playing=false
	well_at=INF
	showing=true
	subject=arbor
	focus_flower=index
	from_side=1. if gardener.x<4. and gardener.distance_to(arbor.posts[7])<1.05 else -1.
	at=now

func live_view(camera:View,now:float):
	var bud:=subject.flower_center(focus_flower)
	var track:Array=subject.tracking[7]
	var crown:float=subject.began+.72+subject.waits[7]+track[108].w
	var head:=subject.tip_at(7,now)
	var point:=subject.posts[7]+Vector3.UP*maxf(.143,head.y)
	var around:=smoothstep(.07,1.27,head.y)
	var top:=smoothstep(crown-.44,crown+.89,now)
	var frame_bud:=smoothstep(crown+.77,subject.petal_at(focus_flower-1)-.204,now)
	var ease_back:=smoothstep(subject.petal_at(focus_flower)+.39,subject.petal_at(focus_flower)+3.7,now)
	var eye:=point+Vector3(from_side*(.336*around+.119),.128,.844)
	eye.y=lerpf(eye.y,1.93,top)
	eye.z+=top*.201
	eye.y+=.581*(1.-smoothstep(subject.began+.51,subject.began+1.48,now))
	eye.z+=.346*(1.-smoothstep(subject.began+.45,subject.began+1.58,now))
	var aim:=point.lerp(head,.12)+Vector3.UP*.012
	aim.z-=top*.218
	var macro:=bud+Vector3(-.17,.006,.597)
	var breathing:=.5*ease_back*sin((now-at)*.393)
	var porch:=Vector3(4.2+breathing,1.042,10.914)
	eye=eye.lerp(macro,frame_bud).lerp(porch,ease_back)
	aim=aim.lerp(bud,frame_bud).lerp(Vector3(4.05,1.149,8.868),ease_back)
	camera.shot=10
	camera.place(eye,aim,41.8+7.1*ease_back)
