extends "res://world/castings.gd"
## Live instruments for pumps and storage. The needle and float both read
## the same quantity as the inspection menu.
const EMPTY=.145
const DEPTH=.508
const GLASS="14435a"
const JADE="267d7d"

func pump(root:Node3D):
	foot(root,.623,.69)
	k.lathe(root,Vector3.ZERO,[.0,.015,.354,.015,.392,.049,.392,.095,.337,.139,.0,.139],belt,40)
	plate(root,Y*.081,.393,.024,trim)
	plate(root,Y*.119,.334,.049,copper)
	k.lathe(root,Vector3.ZERO,[.289,.118,.311,.183,.297,.24,.296,.471,.323,.491,.319,.538,.232,.621,.105,.65,.0,.65],casing,40)
	for h in [.191,.48,.544]:
		plate(root,Y*h,.327,.021,trim)
	for i in 10:
		var at:Vector3=f.radial(i*TAU/10.)*.302
		k.rod(root,at+Y*.183,at+Y*.514,.018,copper)
		plate(root,at+Y*.548,.026,.028,belt)
	for s in [-1.,1.]:
		var dir:Vector3=X*s
		plate(root,dir*.274+Y*.319,.113,.086,trim,dir)
		elbow(root,[dir*.293+Y*.319,dir*.408+Y*.319,dir*.408+Y*.063],.069,copper)
		plate(root,dir*.408+Y*.049,.089,.073,belt)
		plate(root,dir*.408+Y*.124,.078,.021,trim)
	plate(root,Y*.605,.137,.089,belt)
	plate(root,Y*.679,.114,.038,trim)
	# The rod stays inside its packing even at the longest stroke.
	var joint:=k.group(root,"Plunger")
	plate(joint,Y*.473,.064,.416,copper)
	plate(joint,Y*.804,.085,.068,trim)
	k.rod(joint,Y*.88-Z*.19,Y*.88+Z*.19,.074,belt)
	for s in [-1.,1.]:
		plate(joint,Vector3(0,.88,.156*s),.079,.039,trim,Z*s)
		plate(joint,Vector3(0,.88,.188*s),.046,.023,lacquer,Z*s)
	plate(root,Z*.233+Y*.342,.143,.096,copper,Z)
	dial(root,Z*.321+Y*.342,.142)
	k.instance_fittings(root,false,true)

func reservoir(root:Node3D,plant:bool):
	foot(root,1.314,1.216)
	plate(root,Y*.018,.891,.119,belt)
	plate(root,Y*.078,.899,.035,trim)
	plate(root,Y*.119,.802,.019,"665444")
	# The back turns down into an actual bowl, leaving the drain exposed
	# until the first water comes through.
	k.lathe(root,Vector3.ZERO,[.762,.104,.81,.138,.846,.25,.845,.61,.862,.692,.843,.719,.725,.731,.708,.701,.669,.146,.66,.128],casing,64)
	for h in [.175,.579,.654]:
		k.lathe(root,Y*h,[.846,-.018,.862,-.016,.872,.013,.848,.024],copper,64)
	k.lathe(root,Y*.692,[.85,-.027,.871,-.016,.863,.038,.816,.061,.731,.061,.695,.044,.697,-.023],trim,64)
	for j in 16:
		var v:Vector3=f.radial(TAU*j/16.)
		if j%2:
			k.rod(root,v*.841+Y*.169,v*.852+Y*.696,.036,copper)
			block(root,v*.782+Y*.736,Vector3(.169,.057,.093),belt,.018).rotation.y=-TAU*j/16.
		plate(root,v*.79+Y*.752,.028,.024,copper)
	# A sieve, mineral rings and an old overflow pipe are visible inside.
	plate(root,Y*.137,.163,.011,trim)
	plate(root,Y*.147,.142,.009,SHADE)
	for j in 5:
		block(root,Vector3((j-2)*.045,.157,.0),Vector3(.017,.007,.262-abs(j-2)*.025),copper)
	for radius in [.249,.402,.579]:
		k.lathe(root,Y*.137,[radius-.016,0.,radius,.004,radius+.017,0.],chestnut,48)
	for sign0 in [-1.,1.]:
		var dir:Vector3=X*sign0
		elbow(root,[dir*.773+Y*.456,dir*.894+Y*.456,dir*.894+Y*.127],.054,copper)
		plate(root,dir*.895+Y*.083,.087,.082,belt)
		plate(root,dir*.895+Y*.161,.061,.029,trim)
	plate(root,Y*.363+Z*.811,.206,.066,belt,Z)
	dial(root,Y*.363+Z*.867,.188)
	var surface:=k.group(root,"Waterline",Y*EMPTY)
	var water:=k.lathe(surface,Vector3.ZERO,[.702,.0,.0,.0],k.shader("world/cistern"),56)
	water.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	surface.hide()
	if plant:distil(root)
	else:floaters(surface)
	k.instance_fittings(root,false,true)

func floaters(surface:Node3D):
	var pads:=k.group(surface,"Raft")
	for j in 6:
		var a:=float(j)*1.19
		var root:Vector3=f.radial(a)*(.263+.09*sin(a)*sin(a)+.156*sin(a*3.))
		var size:=.126+.038*cos(a*3.)
		for i in 8:
			var angle:=a+(1.+i)*.697
			var delta:Vector3=f.radial(angle)
			var segment:=k.ball(pads,root+delta*size*.48+Y*(.005+j*.001),Vector3(size*1.167,.014,size*.61),"629538" if i%2 else "8eb83b",false)
			segment.rotation.y=-angle
	for j in 2:
		var c:=Vector3(.136,.023,-.176) if j==0 else Vector3(-.349,.021,.333)
		for i in 13:
			var d:=i*2.4
			var petal:=k.ball(pads,c+Y*(.019+i*.002)+Z.rotated(Y,d)*(.091-.0053*i),Vector3(.066,.024,.158),"f08da6" if i<7 else "ffcdcb",false)
			petal.rotation=Vector3(-.231-.045*i,d,.0)
		k.ball(pads,c+Y*.093,Vector3(.085,.059,.085),"ffba38",false)
	k.instance_fittings(pads,false,true)

func distil(root:Node3D):
	var moving:=k.group(root,"Condensation")
	for side in [-1.,1.]:
		var p:Vector3=X*.374*side-Z*.069
		elbow(root,[p*.74+Y*.99,p*.74+Y*1.39,Vector3(.0,1.39,-.067)],.067,copper)
		plate(root,p+Y*.145,.219,1.118,belt)
		for h in [.68,.798,1.237,1.313]:
			plate(root,p+Y*h,.264,.056,trim if h==1.313 or h==.68 else copper)
		plate(root,p+Y*.853,.215,.407,GLASS)
		for i in 6:
			var rib:Vector3=f.radial(TAU*i/6.)*.224+p
			k.rod(root,rib+Y*.836,rib+Y*1.265,.019,trim)
		for j in 9:
			var a:=TAU*j/9.
			var rim:=Vector3(.213*cos(a),.0,.213*sin(a))+p
			k.ball(moving,rim+Y*(.916+.113*(1.+cos(a*3.4))),Vector3.ONE*.077,f.blue,false)
		k.lathe(root,p,[.263,1.367,.246,1.421,.151,1.494,.061,1.513,.0,1.513],casing,32)
		plate(root,p+Y*1.493,.098,.049,copper)
		plate(root,p+Y*1.537,.074,.039,trim)
	# The copper return hangs over the open end of the bowl.
	elbow(root,[Vector3(0,1.394,-.065),Vector3(0,1.394,.423),Vector3(0,.934,.423)],.057,copper)
	plate(root,Vector3(0,.903,.423),.081,.059,trim)
	# Animate the whole group. Even a placement ghost is built from the
	# same parts without sharing a moving joint with the live machine.
	k.instance_fittings(moving,false,true)
	var flow:=k.group(root,"Return",Z*.423+Y*.908)
	k.rod(flow,Vector3.ZERO,-Y,.026,"72dbde",false)
	flow.hide()
	moving.hide()

func attach(n:Node3D)->Dictionary:
	var water:Node3D=n.get_node("Waterline")
	return {"name":"Waterline","joint":water,"fill":-1.,"dial":n.get_node("Dial/Needle"),
		"raft":water.get_node_or_null("Raft"),"bubbles":n.get_node_or_null("Condensation"),
		"jet":n.get_node_or_null("Return")}

func update(item:Dictionary,reading:Dictionary,t:float,dt:float,still:bool):
	var target:float=clampf(reading.get("level",.0),.0,1.)
	var fill:float=target if item.fill<.0 or still else move_toward(item.fill,target,dt*1.53)
	if item.fill!=fill:
		item.fill=fill
		item.joint.visible=fill>.000001
		item.joint.position.y=EMPTY+DEPTH*fill
		item.dial.rotation.z=lerpf(2.3,-2.3,fill)
	if item.raft:
		item.raft.rotation.y=.0 if still else .032*sin(t*.824)
		item.raft.position.y=.0 if still else .005*sin(t*1.67)
	if item.bubbles:
		var active:bool=reading.get("moving",false)
		item.bubbles.visible=active
		item.jet.visible=active
		if active:
			item.bubbles.position.y=.0 if still else .043*sin(t*3.)
			item.jet.scale.y=.913-item.joint.position.y
			var flux:float=1. if still else 1.+.164*sin(t*9.7)
			item.jet.scale.x=flux
			item.jet.scale.z=flux
