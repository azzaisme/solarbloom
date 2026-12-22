extends Node3D
const Light:=preload("res://garden/light.gd")
## A sunken cistern with a cast-iron hatch. Keep the hinged plate in the
## world when the stores below have gone. The dial responds during a hold.
const UP=Vector3.UP
const Z=Vector3.BACK
const X=Vector3.RIGHT
const IRON="374f52"
const BASALT="5c6460"
const JADE="517977"
const DARK="1e3538"
const RUST="b36231"
const BRASS="edb562"
var k
var wheel:Node3D
var lid:Node3D
var bolts:=[]
var glow:OmniLight3D
var base:Node3D
var previous:=-INF

func ring(parent:Node3D,p:Vector3,r:float,thick:float,metal):
	var profile:=[]
	for i in 11:
		var a:=TAU*i/10.
		profile.append_array([r+thick*cos(a),thick*sin(a)])
	return k.lathe(parent,p,profile,metal,40)

func construct(kit):
	k=kit
	base=k.group(self,"Rainwater collar")
	var rim:StandardMaterial3D=k.paint(JADE).duplicate()
	rim.roughness=.611
	rim.metallic=.267
	var metal:StandardMaterial3D=k.paint(RUST).duplicate()
	metal.roughness=.37
	metal.metallic=.346
	for i in 14:
		var turn:=TAU*i/14.
		var stone:MeshInstance3D=k.box(base,Z.rotated(UP,turn)*.401+UP*(.032+.011*cos(i*2.384)),Vector3(.171,.118,.107),[BASALT,"93725c","90826e","735b4c"][i%4])
		stone.rotation=Vector3(.081*cos(i*3.27),turn,.064*sin(i*2.117))
	k.lathe(base,Vector3.ZERO,[.437,-.096,.425,.016,.404,.054,.39,.083,.377,.202,.365,.221,.309,.221,.293,.198,.278,.058,.0,.06],IRON)
	k.lathe(base,Vector3.ZERO,[.0,.061,.29,.061,.296,.178,.302,.194,.287,.196,.282,.085,.0,.082],DARK)
	ring(base,UP*.119,.389,.013,rim)
	ring(base,UP*.199,.376,.012,BRASS)
	ring(base,UP*.216,.348,.015,rim)
	for i in 16:
		var a:=i*TAU/16.
		var v:=Z.rotated(UP,a)
		if i%4!=0:
			var peg:MeshInstance3D=k.lathe(base,v*.324+UP*.219,[.01,.0,.014,.012,.012,.016,.0,.016],BRASS,6)
			peg.rotation.y=a
		if i%4==2:
			var band:Node3D=k.group(base,"Rib",v*.384+UP*.13)
			band.rotation.y=a
			k.box(band,Vector3.ZERO,Vector3(.067,.128,.022),rim)
			k.ball(band,Z*.012,Vector3(.027,.027,.021),BRASS)
		if i%5==0:
			for j in 3:
				var leaf:MeshInstance3D=k.ball(base,v*(.428+j*.015)+UP*.088,Vector3(.036,.025,.109),["7a973f","65934c","a4ab49"][j])
				leaf.rotation=Vector3(.328+.213*j,a+(j-1)*.86,j*1.274)
	for side in [-1.,1.]:
		for i in 4:
			var rung:MeshInstance3D=k.rod(base,Vector3(-.099,.106+i*.032,side*.173),Vector3(.099,.106+i*.032,side*.173),.012,JADE)
			rung.position.z+=side*.023*cos(i)
		k.rod(base,Vector3(side*.052,.264,-.31),Vector3(side*.164,.264,-.31),.042,JADE)
		k.rod(base,Vector3(side*.164,.264,-.31),Vector3(side*.179,.264,-.31),.022,BRASS)
		k.box(base,Vector3(side*.106,.225,-.326),Vector3(.081,.063,.137),IRON)
	k.rod(base,Vector3(-.05,.264,-.31),Vector3(.05,.264,-.31),.023,BRASS)
	var panel:=k.group(self,"Hinge",Vector3(.0,.264,-.31)) as Node3D
	lid=panel
	var plate:Node3D=k.group(lid,"Pressure seal",Z*.31)
	k.lathe(plate,Vector3.ZERO,[.0,-.041,.273,-.042,.304,-.033,.309,-.01,.293,.018,.226,.029,.158,.041,.088,.042,.0,.042],rim,48)
	ring(plate,UP*.021,.266,.011,JADE)
	ring(plate,UP*.034,.181,.009,BRASS)
	ring(plate,-UP*.046,.178,.011,BRASS)
	for i in 8:
		var v:=Z.rotated(UP,i*TAU/8.)
		if i%2:
			k.rod(plate,v*.064+UP*.029,v*.244+UP*.027,.011,IRON)
			k.rod(plate,v*.045-UP*.043,v*.227-UP*.043,.016,JADE)
		else:
			var latch:Node3D=k.group(plate,"Lock")
			latch.rotation.y=i*TAU/8.
			bolts.append(latch)
			k.box(latch,Z*.234+UP*.052,Vector3(.039,.027,.186),BRASS)
			k.box(plate,v*.241+UP*.05,Vector3(.066,.057,.053),IRON).rotation.y=i*TAU/8.
			k.ball(plate,v*.241+UP*.084,Vector3.ONE*.018,BRASS)
	k.lathe(plate,Vector3.ZERO,[.067,.04,.062,.067,.037,.08,.026,.139,.0,.147],IRON,24)
	wheel=k.group(plate,"Hand wheel",UP*.14)
	ring(wheel,Vector3.ZERO,.146,.018,metal)
	for i in 6:
		var a:=TAU*i/6.
		var v:=Z.rotated(UP,a)
		k.rod(wheel,Vector3.ZERO,v*.142,.011,metal)
		k.ball(wheel,v*.142,Vector3.ONE*.028,BRASS)
	k.lathe(wheel,Vector3.ZERO,[.03,-.021,.036,.007,.028,.016,.0,.017],BRASS,8)
	k.rod(wheel,Z*.146,Z*.146+UP*.065,.012,DARK)
	k.ball(wheel,Z*.146+UP*.069,Vector3(.038,.052,.038),BRASS)
	glow=OmniLight3D.new()
	glow.position=UP*.26
	glow.light_color=Color("fcd36d")
	glow.omni_range=1.278
	glow.light_energy=.0
	add_child(glow)
	k.instance_fittings(base,true)
	k.instance_fittings(wheel)
	k.instance_fittings(plate)
	for mesh in find_children("*","GeometryInstance3D",true,false):
		mesh.visibility_range_end=38.

func pose(age:float,hold:float):
	var lock:=1. if age>=0. else hold
	var open:=smoothstep(.092,.771,age)
	if lock==previous and (age<.0 or age>1.461) and is_equal_approx(open,absf(lid.rotation.x)/1.921): return
	previous=lock
	wheel.rotation.y=-lock*TAU*.937
	lid.rotation.x=-1.921*open-.098*sin(open*PI)
	for bolt in bolts:
		var home:Vector3=(bolt.get_child(0) as Node3D).position
		home.z=.234-.106*smoothstep(.62,.971,lock)
		bolt.get_child(0).position=home
	glow.light_energy=Light.LAMP*.884*sin(PI*smoothstep(.046,1.236,age))
