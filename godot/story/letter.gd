extends Node3D
## Both sides of the tiny folded letter travel with the hands.
const Kit=preload("res://garden/kit.gd")
var leaf:Node3D
var seal:Node3D

func build(k:Kit):
	leaf=k.group(self,"Fold")
	seal=k.group(leaf,"Wax",Vector3(-.052,.0,.0022))
	for side in [1,-1]:
		var node=self if side==1 else leaf
		k.box(node,Vector3(float(side)*.048,0,0),Vector3(.097,.128,.0028),"ffe7b9")
		for j in 9:
			var length:float=.071-.022*fposmod(j*.73,1.)
			var x:float=side*.048+(length-.072)*.5
			k.box(node,Vector3(x,.047-.0116*j,-.0016),Vector3(length,.0017,.0004),"7d503c",false)
	k.ball(seal,Vector3.ZERO,Vector3(.035,.035,.003),"b5452b",false)
	for dir in [1,-1]:
		var m=k.ball(seal,Vector3(dir*.004,.0008,.002),Vector3(.006,.015,.002),"ffd691",false)
		m.rotation.z=-dir*.71
	k.instance_fittings(leaf)
	hide()

func hold(hero:Node3D,open:float,take:float):
	visible=true
	leaf.rotation.y=3.058*(1.-open)
	var tucked:=Vector3(.098,.31,.107)
	var exposed:=Vector3(.0,.363,.229)
	var curl:=Vector3(.063,.028,.022)*sin(take*PI)
	global_transform=hero.global_transform*Transform3D(Basis.from_euler(Vector3(
		lerpf(-.1,.71,take),lerpf(-1.3,.015,take),lerpf(.36,-.046,take))),tucked.lerp(exposed,take)+curl)
