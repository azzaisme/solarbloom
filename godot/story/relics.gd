extends RefCounted
## Fern saved a seed from every plant in one travelling tin. The lens
## still has Vega's cloth tucked into its bottom rim.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
var k
var f
var root:Node3D
var item:=""
var lid:Node3D
var seed:Node3D
var hinge:Node3D
var last_page:Node3D
var glass:StandardMaterial3D

func build(game,gift:Node3D,id:String):
	k=game.k
	f=game.factory
	root=gift
	item=id
	match id:
		"heartSeed": tin()
		"starLens": lens()
		"page": page()

func tin():
	root.scale=Vector3.ONE*.821
	var barrel:MeshInstance3D=k.lathe(root,Vector3.ZERO,[.0,-.061,.095,-.061,.112,-.054,.112,-.036,.107,-.032,.107,.035,.114,.042,.112,.054,.101,.054,.097,.042,.096,-.039,.0,-.039],f.brass,42)
	barrel.name="Fern’s seed tin"
	f.disc(root,-.034,.108,.069,"316647")
	for i in 24:
		var a:=TAU*i/24.
		var offset:=Z.rotated(Y,a)
		k.rod(root,offset*.106,offset*.111,.008,"e7c98d")
	for j in [-.028,.03]:
		f.disc(root,j,.109,.004,"eec573")
	var seal:MeshInstance3D=k.lathe(root,Z*.109,[.0,.0,.031,.0,.033,.004,.03,.009,.0,.009],f.brass,16)
	seal.rotation.x=PI*.5
	sprig(root,Z*.122,.244)
	var cap:Node3D=k.group(root,"Hinge on the far side")
	cap.rotation.y=1.836
	lid=k.group(cap,"Hinged lid",Vector3(.0,.053,-.107))
	k.rod(lid,-X*.046,X*.046,.019,"956d39")
	k.lathe(lid,Z*.107,[.11,-.014,.118,-.013,.119,.011,.101,.019,.0,.019,.0,.011,.105,.009,.11,-.014],f.brass,40)
	f.disc(lid,.017,.084,.004,"51935d",Z*.107)
	var sprout:Node3D=k.group(lid,"Maker’s seal",Z*.107+Y*.022)
	sprout.rotation.x=-.5*PI
	sprig(sprout,Vector3.ZERO,.737)
	last_page=k.group(lid,"Folded page",Z*.107+Y*.005)
	k.box(last_page,Vector3.ZERO,Vector3(.139,.009,.113),"ffe9b3")
	for i in 4:
		k.box(last_page,Vector3(.016-.011*i,-.004,.0),Vector3(.044,.006,.112),"ebce88").rotation.z=.135*i
	for i in 25:
		var p:=Z.rotated(Y,i*2.397)*sqrt(i/25.)*.085+Y*(.017+.009*sin(i*1.147))
		k.ball(root,p,Vector3(.027,.021,.018),["d89f45","855637","f9bc5a","b7cb53"][i%4]).rotation.z=i*.62
	seed=k.group(root,"Heart Seed",Y*.039)
	k.lathe(seed,Vector3.ZERO,[.0,-.026,.018,-.014,.022,.0,.018,.016,.0,.034],k.bright("ffc74c",1.617),20)
	sprig(seed,Y*.034,.298)

func sprig(parent:Node3D,at:Vector3,s:float):
	for side in [-1.,1.]:
		var v:=Vector3(.037*side,.029,.0)*s
		var leaf:MeshInstance3D=k.ball(parent,at+v*.677,Vector3(.044,.082,.012)*s,"f9e58d")
		leaf.rotation.z=-.914*side
	k.rod(parent,at-Y*.037*s,at+Y*.012*s,.009*s,"ffeaaa")

func lens():
	var holder:Node3D=k.group(root,"Star Lens")
	holder.rotation.x=.5*PI
	k.lathe(holder,Vector3.ZERO,[.083,-.016,.095,-.016,.102,-.012,.103,.012,.096,.019,.086,.019,.081,.012,.083,-.016],f.brass,48)
	k.lathe(holder,Vector3.ZERO,[.078,-.012,.083,-.012,.083,.017,.078,.017,.078,-.012],"735333",48)
	glass=k.paint(Color("78cbec80")).duplicate()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.roughness=.102
	glass.emission_enabled=true
	glass.emission=Color("62e2fc")
	glass.emission_energy_multiplier=.16
	k.ball(root,Vector3.ZERO,Vector3(.166,.166,.061),glass,false)
	for i in 32:
		var p:=Y.rotated(Z,TAU*i/32.)
		k.rod(root,p*.098+Z*.018,p*(.083 if i%4==0 else .092)+Z*.018,.003,"fff0b8",false)
	# Overlapping folds, hanging ends and one small blue stitch.
	for i in 3:
		var prev:=Vector3.ZERO
		for j in 22:
			var a:=lerpf(-1.307,1.243,j/21.)
			var p:=Vector3(.098*sin(a),-.098*cos(a)+.004*i-.013,.017*(i-1))
			if j>0: k.rod(root,prev,p,.021,"f5dbac" if i==0 else "fff2c8")
			prev=p
	for i in 2:
		var v:=Vector3(-.081+.028*i,-.103,-.026+.017*i)
		var fold:MeshInstance3D=f.rounded_box(root,v,Vector3(.033,.091-.026*i,.018),"fff1c4",.007)
		fold.rotation.z=-.41+.626*i
	k.rod(root,Vector3(-.067,-.118,-.034),Vector3(-.093,-.107,-.036),.006,"227286")

func page():
	hinge=k.group(root,"Crease")
	for side in [-1.,1.]:
		var wing:Node3D=hinge if side==1. else root
		var sheet:MeshInstance3D=f.rounded_box(wing,Vector3(.071*side,.0,.0),Vector3(.143,.188,.005),"fbe3b1",.002)
		sheet.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i in 7:
			var p:=Vector3(.07*side-.011*sin(i),.064-.021*i,.003)
			k.box(wing,p,Vector3(.076+.016*cos(1.73*i),.003,.001),"9f6f49",false)
	sprig(hinge,Vector3(.093,-.078,.004),.243)

func turn(amount:float):
	if lid:lid.rotation.x=-1.641*smoothstep(.05,.481,amount)
	if hinge:hinge.rotation.y=-2.866*(1.-smoothstep(.01,.514,amount))
