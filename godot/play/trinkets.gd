extends RefCounted
## The item jumping from a box, the part in a drone's claw and the little
## gift changing hands all use one visual vocabulary, in metres.
const X=Vector3.RIGHT
const Z=Vector3.BACK
const UP=Vector3.UP
const ENAMEL="efe4c4"
const GILT="efb858"
const CAP="315561"
var k
var copper
var axle
var pane:StandardMaterial3D
var cell:StandardMaterial3D

func setup(kit,brass,steel):
	k=kit
	copper=brass
	axle=steel
	pane=k.paint(Color(.39,.9,.913,.64)).duplicate()
	pane.roughness=.135
	cell=k.bright("ffcd5c",.663)

func coil(part:Node3D):
	k.lathe(part,Vector3.ZERO,[.0,-.059,.059,-.059,.059,-.049,.033,-.048,.033,.048,.058,.049,.058,.06,.014,.06,.014,-.059],axle,20)
	for i in 7:
		k.lathe(part,UP*(.014*i-.043),[.029,-.006,.044,-.007,.052,-.004,.054,.0,.051,.005,.043,.007,.029,.007],copper,16)
	k.rod(part,Z*.048+UP*.016,Z*.083-UP*.054,.005,copper)
	k.rod(part,Z*.083-UP*.054,Z*.081-UP*.068,.004,GILT)

func tubular(part:Node3D,kind:String):
	if kind=="copper":
		for i in 3:
			var p:=Z.rotated(UP,i*TAU/3.)*.031
			k.lathe(part,p,[.017,-.079,.027,-.074,.027,.069,.025,.075,.017,.076,.017,-.079],copper,16)
		for s in [-1.,1.]: k.lathe(part,UP*.037*s,[.0,-.006,.058,-.006,.058,.006,.0,.006],CAP,16)
	elif kind=="pipe":
		k.lathe(part,Vector3.ZERO,[.029,-.078,.052,-.078,.055,-.075,.055,-.059,.042,-.056,.042,.055,.055,.06,.055,.074,.052,.079,.029,.079,.029,-.078],axle,28)
		for s in [-1.,1.]:
			k.lathe(part,UP*.047*s,[.037,-.007,.045,-.006,.045,.006,.037,.007],copper,24)
		for i in 7:
			var p:=Z.rotated(UP,i*TAU/7.)*.043
			k.rod(part,p+UP*.078,p+UP*.083,.005,GILT)
	else:
		var stick:=kind=="batteryCell"
		k.lathe(part,Vector3.ZERO,[.0,-.062,.048,-.062,.054,-.055,.054,.045,.046,.059,.0,.059],ENAMEL if stick else CAP,20)
		for s in [-1.,1.]:
			k.lathe(part,UP*.047*s,[.0,-.008,.055,-.007,.058,-.004,.058,.007,.0,.008],GILT if stick else copper,24)
		k.lathe(part,UP*.059,[.0,.0,.019,.0,.019,.023 if stick else .047,.0,.023 if stick else .047],axle,16)
		if stick:
			k.ball(part,Z*.053,Vector3(.047,.047,.006),"699437")
			k.box(part,Z*.057,Vector3(.009,.031,.004),ENAMEL)
			k.box(part,Z*.057,Vector3(.031,.009,.004),ENAMEL)
		else:
			for j in 12:
				var v:=Z.rotated(UP,j*PI/6.)*.054
				k.rod(part,v-UP*.035,v+UP*.035,.006,axle)

func gardening(part:Node3D,kind:String):
	var strong:=kind=="fertiliser"
	k.lathe(part,Vector3.ZERO,[.0,-.064,.046,-.061,.059,-.036,.057,.018,.034,.047,.029,.056,.044,.078,.0,.068],"7caf7a" if strong else "c8975f",13)
	k.lathe(part,UP*.053,[.023,-.005,.038,-.005,.04,.007,.026,.012],GILT if strong else "8d5632",16)
	var tag:=k.box(part,Z*.052,Vector3(.058,.057,.009),ENAMEL,false) as MeshInstance3D
	tag.rotation.x=-.248
	for i in [-1.,1.]:
		var herb:MeshInstance3D=k.ball(part,Z*.061+X*.011*i,Vector3(.016,.034,.008),"358363")
		herb.rotation.z=-.654*i

func meal(part:Node3D,kind:String):
	var pie:=kind=="pie"
	var hot:=kind=="soup"
	var bake:=kind=="cornBake"
	k.lathe(part,Vector3.ZERO,[.0,-.042,.045,-.041,.06,-.028,.075,.013,.075,.021,.069,.023,.062,.013,.0,.012],"54a195" if pie else ENAMEL,24)
	k.lathe(part,UP*.017,[.062,-.006,.077,-.005,.078,.001,.068,.004],GILT,24)
	k.ball(part,UP*.019,Vector3(.138,.038 if pie else .017,.138),"ac3636" if pie else "e89842" if hot or bake else "5b9427")
	if pie:
		for i in 7:
			var p:=X*(i-3)*.018
			var length:=sqrt(.00445-p.x*p.x)
			k.rod(part,p+UP*.036-Z*length,p+UP*.036+Z*length,.006,"e1953c")
			p=Z*p.x
			k.rod(part,p+UP*.04-X*length,p+UP*.04+X*length,.0054,"ffd481")
		return
	for i in 16:
		var turn:=i*2.4
		var v:=Z.rotated(UP,turn)
		var q:=v*sqrt(i*.000226)+UP*(.03 if bake else .022+.009*cos(turn))
		if bake: k.ball(part,q,Vector3(.022,.025,.017),"fbe16b" if i%3 else "e2a334")
		elif i%4==0: k.ball(part,q,Vector3.ONE*.026,"d83822")
		else:
			var leaf:MeshInstance3D=k.ball(part,q,Vector3(.024,.011,.047),"85be33" if i%2 else "428542")
			leaf.rotation=Vector3(.232 if hot else .83,turn,.247)

func shape(part:Node3D,kind:String)->bool:
	match kind:
		"motor","pipe","copper","batteryCell": tubular(part,kind)
		"soup","salad","pie","cornBake": meal(part,kind)
		"compost","fertiliser": gardening(part,kind)
		"wire": coil(part)
		"steel":
			for i in 3:
				k.box(part,UP*(i-1)*.033,Vector3(.145,.017,.098),axle)
				k.box(part,UP*(i-1)*.033,Vector3(.123,.032,.072),"677887")
		"sunstone":
			for i in 5:
				var point:=Z.rotated(UP,i*2.4)*(.032 if i else .0)
				var prism:MeshInstance3D=k.lathe(part,point,[.0,-.05,.022,-.032,.028,.039,.0,.085],cell if i%2 else GILT,6)
				prism.rotation=Vector3(.48 if i else .0,i*2.4,.0)
		"planks":
			for j in 3:
				var block:MeshInstance3D=k.box(part,UP*(j-1)*.03,Vector3(.148,.028,.069),"b8743a" if j%2 else "e0a25f")
				block.rotation.y=.07*j
			for s in [-1.,1.]: k.box(part,X*.039*s,Vector3(.012,.094,.085),"6c4333")
		"glassPane","sunCell":
			var sun:=kind=="sunCell"
			if sun:
				k.box(part,Vector3.ZERO,Vector3(.127,.025,.095),ENAMEL)
				for i in 3:
					for j in 2: k.box(part,Vector3((i-1)*.038,.013,(j-.5)*.04),Vector3(.035,.005,.038),"225c9a" if j!=i else "184b80")
			else:
				for i in 3: k.box(part,UP*(i-1)*.017,Vector3(.133,.012,.089),pane)
				for s in [-1.,1.]: k.box(part,X*s*.067,Vector3(.011,.058,.096),CAP)
		_: return false
	return true
