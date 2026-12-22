extends RefCounted
## The other end of the slipway from the opening. The rails are empty,
## the west window is dark. The only route here is the story camera.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const SEA=preload("res://world/land.gd").SEA
var k
var f
var shell:Node3D
var frame:String
var trim:String
var roof:String
var centre:Vector3
var window:Vector3
var rng:=RandomNumberGenerator.new()

func block(p:Vector3,d:Vector3,c,b:=.0)->MeshInstance3D:
	return f.rounded_box(shell,p,d,c,b) if b>0. else k.box(shell,p,d,c)

func make(owner:Node3D,game,data:Dictionary,paint:ShaderMaterial):
	k=game.k
	f=game.factory
	rng.seed=979
	var h:Dictionary=data.house
	var pad:Dictionary=data.footing
	var colours:Dictionary=data.colours
	var w:Dictionary=data.window
	frame=colours.frame
	trim=colours.trim
	roof=colours.roof
	centre=Vector3(h.x,SEA+data.footingTop,h.z+h.d*.5)
	shell=k.group(owner,"The empty slipway",centre)
	window=centre+Y*(w.sill+w.h*.5)
	var step:=Vector3(pad.x,.0,pad.z)+Vector3(pad.w*.5,.0,pad.d*.5)
	step-=Vector3(centre.x,.0,centre.z)
	block(step-Y*.59,Vector3(pad.w,1.102,pad.d),colours.stone,.152)
	for d in [-1.,1.]:
		for i in 8:
			var stone:Vector3=step+Z*d*(pad.d*.5-.063)+X*(i-3.5)*pad.w/8.
			block(stone-Y*.123,Vector3(pad.w/8.-.011,.245,.287),["aca597","999684","bbb29e"][i%3],.026)
	# Stone shoulders, a little thrift, beach grass caught in the cracks.
	for i in 58:
		var a:=rng.randf()*TAU
		var t:=rng.randf_range(.86,1.21)
		var p:=step+Vector3(signf(cos(a))*pow(absf(cos(a)),.44)*pad.w*.537,-.62,signf(sin(a))*pow(absf(sin(a)),.44)*pad.d*.555)*t
		if p.x<.0 and absf(p.z)<1.068: continue
		var r:=rng.randf_range(.212,.765)
		var rock:=block(p,Vector3(1.44*r,.62*r+.569,1.089*r),["716d66","868177","6d685e","91806b"][i%4],.23)
		rock.rotation=Vector3(.236*cos(a*7.),a,.38*sin(a*7.))
		if i%4==0: sedge(p+Y*(r*.265+.255))
	for i in 14:
		var side:float=-1. if i%2 else 1.
		sedge(Vector3(-rng.randf_range(.222,1.41),-.066,side*rng.randf_range(.843,1.921)))
	var front:float=h.w*.5
	# Shadow behind weatherboards, including the gable.
	block(X*front+Y*data.wall*.5,Vector3(h.w,data.wall,h.d),trim)
	var boards=["9c907a","8e8779","938775","aaa18c","827d72"]
	for j in 22:
		var y:float=(j+.5)*.131
		var span:float=h.d*clampf(1.-(y-data.wall)/data.ridge,.0,1.)
		block(Vector3(front,y,.0),Vector3(h.w+.012,.126,span),boards[j%5])
		if y<data.wall:
			for i in [-1.,1.]:
				block(Vector3(front,y,i*h.d*.5),Vector3(h.w+.018,.128,.061),boards[(j+2)%5])
	for i in [-1.,1.]:
		var side:float=i*h.d*.5
		for x in [.0,h.w*.46,h.w]:
			block(Vector3(x,data.wall*.5,side),Vector3(.104,data.wall+.05,.114),frame,.011)
		# Vented sliding doors and hinges on either side of the central seam.
		for j in 7:
			block(Vector3(-.049,.756,i*(.076+.134*j)),Vector3(.077,1.491,.128),["684e39","765539","5b4837","6b4d36"][j%4],.009)
		for j in [.08,1.22,1.45]:
			block(Vector3(-.097,j,i*.467),Vector3(.06,.08,.913),trim,.011)
		for j in [.0,.922]:
			block(Vector3(-.095,.758,i*(.031+j)),Vector3(.063,1.453,.062),trim)
		block(Vector3(-.103,.663,i*.47),Vector3(.054,1.37,.071),trim).rotation.x=-i*.617
		k.rod(shell,Vector3(-.154,.634,i*.128),Vector3(-.154,.785,i*.128),.026,f.brass)
		for j in [.211,1.219]:
			block(Vector3(-.143,j,i*.85),Vector3(.043,.044,.33),"3d4943",.012)
	# Slated roof with a broken bond and splayed fascia boards.
	var slope:=atan2(data.ridge,.5*h.d)
	var length:float=Vector2(.5*h.d,data.ridge).length()+.225
	var ridge:Vector3=Y*(data.wall+data.ridge)
	for i in [-1.,1.]:
		var fall:=Vector3(.0,-sin(slope),i*cos(slope))
		var up:=Vector3(.0,cos(slope),i*sin(slope))
		var p:Vector3=ridge+fall*length*.5
		block(X*front+p,Vector3(h.w+.54,.139,length+.074),trim).rotation.x=i*slope
		block(-X*.286+p,Vector3(.126,.189,length+.16),frame,.021).rotation.x=i*slope
		for row in 9:
			var count:=8+row%2
			var width:float=(h.w+.485)/8.
			var cx:=-.236
			for col in count:
				var wide:=width*(.5 if count==9 and col in [0,8] else 1.)
				var pos:=X*(cx+wide*.5)+ridge+fall*((row+.58)*length/9.)+up*(.097-.002*row)
				block(pos,Vector3(wide-.005,.052,length/8.5),["395260","455c69","394e58","4c636a","385665"][rng.randi_range(0,4)],.009).rotation.x=i*(slope-.081)
				cx+=wide
		var edge:=p+fall*.47*length
		k.rod(shell,edge-X*.322,edge+X*(h.w+.256),.109,"57736e")
	block(X*front+ridge+Y*.116,Vector3(h.w+.668,.14,.21),roof,.056)
	for j in 8:
		block(Vector3(2.494,2.174+.158*j,.85),Vector3(.323,.151,.356),"9e6851",.014)
	block(Vector3(2.494,3.411,.85),Vector3(.417,.094,.427),trim,.016)
	# Keep the dark cross-paned window visible for the long final shot.
	var mid:Vector3=window-centre-X*.146
	block(mid,Vector3(.052,w.h+.056,w.w+.078),colours.glass,.011)
	for i in [-1.,1.]:
		block(mid-X*.05+Y*i*w.h*.5,Vector3(.142,.07,w.w+.184),frame,.016)
		block(mid-X*.04+Z*i*w.w*.5,Vector3(.087,w.h+.041,.076),frame,.012)
		for j in [-1.,1.]:
			block(mid-X*.032+Z*i*w.w*.254+Y*j*w.h*.26,Vector3(.013,.349,.542),"243744" if j>0 else "121e28")
	block(mid-X*.053,Vector3(.072,.046,w.w),frame,.008)
	block(mid-X*.056,Vector3(.079,w.h,.049),frame,.008)
	block(mid-X*.092-Y*(w.h*.5+.053),Vector3(.295,.084,w.w+.286),"656f5e",.011)
	# The hoist stays on the lintel. Nothing is waiting in the cradle.
	var hook:=Vector3(-.082,2.606,.0)
	k.rod(shell,hook,hook-X*.658,.073,"664d38")
	k.rod(shell,hook-X*.588,hook-X*.588-Y*.222,.011,"574331")
	k.rod(shell,hook-X*.585-Z*.049-Y*.217,hook-X*.585+Z*.049-Y*.217,.074,f.brass)
	slipway(data.slip,step.x-pad.w*.5)
	f.forge(shell,paint,88.)

func sedge(p:Vector3):
	var col:Color=Color("728449").lerp(Color("e5ba68"),rng.randf())
	for i in 9:
		var a:=TAU*i/9.+rng.randf()*.4
		var d:=Vector3(sin(a),.0,cos(a))
		var u:=p+d*rng.randf_range(.013,.131)
		var top:=u+Y*rng.randf_range(.114,.322)+d*.094
		k.rod(shell,u,top,.014 if i%2 else .022,col)
		if i==6: k.rod(shell,top,top+Y*.079+d*.017,.021,"ffe7b5")

func slipway(s:Dictionary,west:float):
	var total:float=s.from-s.to
	var start:=Vector3(west,.0,s.z+s.d*.5-centre.z)
	var low:Vector3=start-X*total-Y*s.drop
	for i in 10:
		var u:=(i+.5)/10.
		block(start.lerp(low,u)-Y*.038,Vector3(total*.071,.089,s.d),["796047","927759","644932"][i%3],.014).rotation.z=atan2(s.drop,total)
	for side in [-1.,1.]:
		var q:Vector3=Z*side*(s.d*.5-.069)
		var rail:=block(start.lerp(low,.5)+q+Y*.022,Vector3(Vector2(total,s.drop).length(),.152,.096),"594739",.018)
		rail.rotation.z=atan2(s.drop,total)
		for j in 5:
			var peg:Vector3=start.lerp(low,.227*j)+q*1.21
			k.rod(shell,peg-Y*1.05,peg+Y*.162,.126,"635042")
			k.rod(shell,peg+Y*.097,peg+Y*.179,.134,"957858")
			if j<4:
				var curve:Vector3=peg.lerp(peg+(low-start)*.227,.5)-Y*.081
				k.rod(shell,peg+Y*.064,curve,.016,"be8a54")
				k.rod(shell,curve,peg+(low-start)*.227+Y*.064,.016,"be8a54")
