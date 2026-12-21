extends Node3D
## Small ruins have a real wall and a lip within grasp. The roofs are still
## ordinary land cells. Their floor belongs to the tile and snow systems.
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const BRASS="cb8635"
const WOOD="744123"
const RUST="89472c"
const MORTAR="bf9673"
const CREAM="ffe2ab"
const TEAL="337572"
var k
var f
var game
var shore:={}
var buildings:={}

func setup(root):
	game=root
	k=root.k
	f=root.factory
	var land=game.land
	for a in land.data.journeys.places:
		if a.ground=="sand": continue
		var shell:Node3D=k.group(self,a.name)
		buildings[a.id]=shell
		var wooden:bool=a.id in ["boathouseRoof","oldPier"]
		for x in range(a.x,a.x+a.w):
			for z in range(a.z,a.z+a.d):
				var mid:Vector3=land.midpoint(x,z)
				for v in land.CARDINAL:
					var h:float=land.base(x+v.x,z+v.y)
					if mid.y<h+.584: continue
					var d:=Vector3(v.x,0,v.y)
					var edge:Node3D=k.group(shell,"Eaves",mid+d*.5)
					edge.rotation.y=atan2(d.x,d.z)
					wall(edge,mid.y-h,wooden,(x-z)%2==0)
					if a.ground=="roof" and absf(mid.y-h-1.2)<.01:
						grip(edge,wooden)
					if a.id=="oldPier" and (x==a.x or x+1==a.x+a.w) and (z==a.z or z+1==a.z+a.d):
						post(edge,Vector3(.337,-.111,-.194))
				if wooden:
					for j in 5:
						var at:=mid+X*(j-2)*.199
						f.rounded_box(shell,at,Vector3(.195,.035,.991),["945633","b77e4b","a76a3e","975934"][absi(x+z+j)%4],.007)
						for sign_z in [-1.,1.]: k.ball(shell,at+Z*(.419*sign_z)+Y*.017,Vector3(.019,.009,.019),"523425",false)
		k.instance_fittings(shell,true,true)
		for part in shell.find_children("*","GeometryInstance3D",true,false):
			part.visibility_range_end=58.
			part.visibility_range_end_margin=2.
			part.set_layer_mask_value(4,true)
	for launch in land.data.journeys.launches:
		var p:Vector3=land.midpoint(launch.x,launch.z)
		shore[Vector2i(launch.x,launch.z)]=p
		takeoff(p,Z,false)
	takeoff(land.midpoint(21,54),-X,true)

func wall(g:Node3D,h:float,wood:bool,window:bool):
	var height:=h+.063
	var backing:="633825" if wood else "966a4b"
	k.box(g,Vector3(0,-height*.5,-.039),Vector3(1.,height,.099),backing)
	# Alternating courses break up the line between adjacent tiles.
	if wood:
		for i in 9:
			var p:=Vector3(i/9.-.444444,-height*.5,.019)
			f.rounded_box(g,p,Vector3(.106,height-.061,.047),"925837" if i%2 else "a26544",.008)
	else:
		var layers:=maxi(3,roundi(h/.219))
		for i in layers:
			var offset:=.23 if i%2 else .461
			for side in [-1,1]:
				var w:float=offset if side<0 else 1.-offset
				var p:=Vector3((1.-w)*side*.5,-height*(i+.5)/layers,.024)
				f.rounded_box(g,p,Vector3(w-.011,height/layers-.013,.072),["c69a74","dfbb92","d2ac85","bea07d"][(i*3+side+1)%4],.014)
	f.rounded_box(g,Vector3(-.478,-height*.5,.045),Vector3(.112,height-.013,.084),WOOD if wood else MORTAR,.014)
	f.rounded_box(g,Vector3(0,-.067,.046),Vector3(1.047,.143,.128),TEAL if wood else CREAM,.026)
	f.rounded_box(g,Vector3(0,-.165,.056),Vector3(1.027,.054,.088),BRASS if wood else RUST,.011)
	if window and h>1.07:
		f.rounded_box(g,Vector3(0,-.648,.061),Vector3(.741,.765,.073),WOOD,.054)
		f.rounded_box(g,Vector3(0,-.661,.099),Vector3(.673,.674,.031),"20383c",.031)
		for i in 4:
			k.box(g,Vector3(.244-.161*i,-.661,.12),Vector3(.017,.644,.015),"8d6550")
		k.box(g,Vector3(.0,-.716,.123),Vector3(.656,.027,.024),"9f7458")

func grip(g:Node3D,wooden:bool):
	# Brass cleats are on both sides of the centre seam so either arm can
	# reach the top without crossing the other.
	for side in [-1.,1.]:
		for h in [-.799,-.47,-.137]:
			var p:=Vector3(side*.16,h,.117)
			k.rod(g,p-Z*.07,p+Z*.045,.061,WOOD)
			k.ball(g,p+Z*.044,Vector3.ONE*.065,BRASS)
			if not wooden: k.ball(g,p+Z*.072,Vector3.ONE*.029,"68452c")
	for h in [-.799,-.47,-.137]:
		var p:=Vector3(.0,h,.163)
		k.rod(g,p-X*.167,p+X*.167,.043,BRASS)

func post(parent:Node3D,at:Vector3):
	k.lathe(parent,at,[.084,.0,.104,.12,.103,.357,.087,.394,.0,.404],WOOD,14)
	for j in 4: game.works.lip(parent,at+Y*(.241+j*.031),.107,.017,Y,"d5a773")
	game.works.lip(parent,at+Y*.111,.096,.017,Y,TEAL)

func takeoff(p:Vector3,d:Vector3,outward:bool):
	var site:Node3D=k.group(self,"Glider landing",p)
	site.rotation.y=atan2(d.x,d.z)
	var depth:=.041 if outward else .019
	for i in 2:
		var centre:=Y*depth+Z*(.256-.176*i)
		for side in [-1.,1.]:
			var fin:Node3D=k.ball(site,centre+Vector3(.145*side,0,-.065),Vector3(.386,.037,.079),BRASS if i==0 else TEAL)
			fin.rotation.y=side*.497
	f.rounded_box(site,Vector3(.0,depth-.02,.0),Vector3(.477,.021,.53),WOOD,.012)
	k.instance_fittings(site)
