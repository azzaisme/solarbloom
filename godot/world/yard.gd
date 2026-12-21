extends Node3D
## The lift dial leaves a paler patch and four empty screw holes when
## Atlas gives it away. The stone is heavy enough to stay where it fell.
const Y=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const IRON="224b4b"
const Leaves=preload("res://plants/garland.gd")
var game
var k
var f
var bench:Node3D
var block:Node3D
var dial:Node3D
var plate:Node3D
var clean:Node3D
var blossoms:MeshInstance3D
var paint:ShaderMaterial
var fitted:Transform3D
var dial_at:=Vector3.ZERO
var offered:=false
var reading:=false
var taken:=false
var flowers:=false

func foot(x:float,z:float)->Vector3:
	return Vector3(x,game.land.foot(x,z),z)

func setup(owner,sites:Dictionary):
	game=owner
	k=game.k
	f=game.factory
	paint=k.shader("world/cast",{"age":.736})
	var yard:Dictionary=sites.yard
	var pavement:Node3D=k.group(self,"Edging")
	for i in range(yard.kerb.z0,yard.kerb.z1+1):
		var mid:=foot(yard.kerb.seat.x,i+.5)
		var start:=foot(mid.x,i+.01)
		var finish:=foot(mid.x,i+.99)
		var v:=finish-start
		var tilt:=-atan2(v.y,v.z)
		var edge:MeshInstance3D=f.rounded_box(pavement,mid+Y*.041,Vector3(.293,.198,v.length()+.014),"9c8271",.028)
		edge.rotation.x=tilt
		var rim:MeshInstance3D=f.rounded_box(pavement,mid+Y*.117+X*.092,Vector3(.066,.039,v.length()),"d6b56b",.013)
		rim.rotation.x=tilt
	f.forge(pavement,paint,44.)
	var b:Dictionary=yard.bench
	var at:=foot(b.x+.5,(b.z0+b.z1+1.)*.5)
	bench=k.group(self,"The lift bench",at)
	seating()
	var where:=foot(yard.block.x+.5,yard.block.z+.5)
	block=k.group(self,"Where it fell",where)
	fallen()
	game.props.obstacle(where,.829,.712,where.y+.59,"Fallen block",.101)
	game.props.obstacle(at,.578,1.96,at.y+.698,"Old bench",.104)

func seating():
	var seat:Node3D=k.group(bench,"Curved slats")
	var outer:=[.0,.013,.007,.0,.018]
	for i in 5:
		var p:=Vector3(-.158+.0865*i,.243+outer[i],.0)
		f.rounded_box(seat,p,Vector3(.079,.048,1.958),"ad5c30" if i%2 else "bd7037",.009)
		for s in [-1.,1.]:
			f.disc(seat,.264+outer[i],.011,.007,f.brass,Vector3(p.x,.0,s*.747))
	for j in 3:
		var p:=Vector3(-.197-.024*j,.371+.107*j,.0)
		var lath:MeshInstance3D=f.rounded_box(seat,p,Vector3(.051,.097,1.962),"a75e31" if j==1 else "cb7a41",.016)
		lath.rotation.z=.219
		for s in [-1.,1.]:
			k.rod(seat,p+Z*.747*s,p+Z*.747*s+X*.034,.026,f.brass)
	for s in [-1.,1.]:
		var z:Vector3=s*.747*Z
		f.rounded_box(seat,Y*.2+z,Vector3(.454,.066,.068),IRON,.021)
		var from:=z+X*.144
		for t in [-1.,1.]:
			f.disc(seat,.0,.052,.031,f.brass,z+X*.153*t)
			k.rod(seat,z+X*.153*t,z+X*.094*t+Y*.224,.062,IRON)
		k.rod(seat,z-Y*.012-X*.131,z+Y*.678-X*.298,.059,IRON)
		k.ball(seat,z+Y*.679-X*.298,Vector3.ONE*.073,f.brass)
		var end:Vector3=z+Y*.421-X*.196
		var pts:=Leaves.arc(end,end+Y*.087+X*.314,from+Y*.477,from+Y*.214,14)
		var prev:=pts[0]
		for i in range(1,pts.size()):
			k.rod(seat,prev,pts[i],.047,IRON)
			prev=pts[i]
		var centre:=z+Y*.333+X*.024
		var band:MeshInstance3D=f.disc(seat,.0,.088,.037,IRON,centre)
		band.rotation.x=.5*PI
		var inlay:MeshInstance3D=f.disc(seat,.0,.073,.047,f.brass,centre-Z*.011)
		inlay.rotation.x=.5*PI
	f.forge(seat,paint,51.)
	dial_at=Vector3(.049,.444,-.748)
	plate=k.group(bench,"Lift dial bracket",dial_at)
	plate.rotation.z=-.632
	f.rounded_box(plate,Vector3.ZERO,Vector3(.046,.241,.271),IRON,.032)
	clean=k.group(plate,"Paint under the dial",X*.024)
	var disc:MeshInstance3D=f.disc(clean,.0,.098,.006,"538074")
	disc.rotation.z=-PI*.5
	for i in 4:
		var q:=Z.rotated(X,(i+.5)*TAU/4.)*.084
		k.rod(clean,q,q+X*.009,.013,"33332c")
	dial=game.towns.model("keepsake-lift-dial",Vector3.ZERO,.238)
	dial.reparent(plate,false)
	dial.position=Vector3(.039,-.089,.0)
	dial.rotation.y=PI*.5
	fitted=dial.transform
	var leaves:=Leaves.new(39071)
	for s in [-1.,1.]:
		var p:Vector3=Z*s*.785-X*.25
		for i in 11:
			var dir:=Z.rotated(Y,2.39*i)
			leaves.leaflet(p,dir+Y*.637,-22.,.158,.061)
		for i in 4:
			var q:=p+Vector3(-.174,.229+.161*i,.118*s*cos(i*1.7))
			var arc:=leaves.arc(p,p+Y*.211,q+X*.069,q,16)
			leaves.stem(arc,.006,.002,Color("5a9831"),-23.,2.,6)
			leaves.shoot(arc[8],-X,-22.,Color("fff195"))
			leaves.raceme(q,-22.,.187,.04)
	blossoms=leaves.bake(bench,"Behind the old bench",Leaves.growth(-24.))
	blossoms.visibility_range_end=31.

func fallen():
	var stone:Node3D=k.group(block,"A sheared pier",Y*.284)
	stone.rotation=Vector3(.152,.119,-.167)
	f.rounded_box(stone,Vector3.ZERO,Vector3(.732,.451,.598),"bda28b",.076)
	for s in [-1.,1.]:
		f.rounded_box(stone,X*.257*s,Vector3(.093,.477,.613),"d4be9e",.031)
		var v:Vector3=X*.257*s+Y*.246
		for d in [-1.,1.]:
			f.disc(stone,.0,.033,.028,"72594b",v+Z*.201*d)
	var rim:=Y*.232
	for i in 7:
		f.rounded_box(stone,rim+Z*(.053*i-.167),Vector3(.267,.016,.017),"766457",.006)
	for i in 3:
		# An old lifting eye. The bent one no longer sits in its socket.
		var arc:=Leaves.arc(X*.327+Y*.086-Z*.167,X*.627+Y*.117-Z*.216,X*.614-Y*.076+Z*.033,X*.342-Y*.031+Z*.101,15)
		for j in range(1,arc.size()):
			var move:=Y*i*.011
			k.rod(stone,arc[j-1]+move,arc[j]+move,.027,"99644b")
	for j in 11:
		var dir:=Z.rotated(Y,j*2.39)
		var pt:=dir*(.429+.111*cos(2.18*j))-Y*.229
		var chip:MeshInstance3D=f.rounded_box(stone,pt,Vector3(.147,.086,.128),"a28772",.022)
		chip.rotation=Vector3(.195*j,2.031*j,-.103*j)
	f.forge(stone,paint,54.)

func sync(data:Dictionary,loading:bool):
	if data.planters!=flowers or loading:
		blossoms.visible=data.planters
		flowers=data.planters
		if flowers:blossoms.material_override.set_shader_parameter("planted",game.t-(49. if loading else 20.))
	taken=data.dial
	if not reading:take(taken)

func begin():
	reading=true
	take(false)

func take(value:bool):
	dial.visible=not value
	clean.visible=value
	offered=value

func carry(holder:Node3D):
	dial.reparent(holder,false)
	dial.transform=Transform3D(Basis.IDENTITY.scaled(fitted.basis.get_scale()),-Y*.062)
	dial.show()

func leave(earned:bool):
	if dial.get_parent()!=plate:
		dial.reparent(plate,false)
		dial.transform=fitted
	reading=false
	taken=taken or earned
	take(taken)
