extends RefCounted
## All of these pieces fit the footprints in HouseSystem. The placement
## ghost and finished room call the same builders, including their pivots.
const Kit=preload("res://garden/kit.gd")
const Workshop=preload("res://world/fabricate.gd")
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const TEAL="216869"
const DEEP="173444"
const PORCELAIN="ffebc7"
const GREEN="819846"
const EBONY="352a25"
const TERRA="c85b2d"
const OCHRE="eda93a"
var game
var f:Workshop
var k:Kit
var walnut:ShaderMaterial
var pine:ShaderMaterial
var glass:StandardMaterial3D
var oven:StandardMaterial3D
var blaze:StandardMaterial3D

func setup(root):
	game=root
	f=game.factory
	k=game.k
	walnut=timber("724431")
	pine=timber("bc733d")
	glass=k.bright("ffd385",.81)
	oven=k.bright("ff8c35",1.16)
	blaze=k.bright("ffcd42",1.96)

func timber(c:String,boards:=false)->ShaderMaterial:
	return k.shader("world/oak",{"stain":Color(c),"floorboards":1. if boards else .0})

func body(n,p:Vector3,w:float,h:float,d:float,c,b:=.021):
	return f.rounded_box(n,p,Vector3(w,h,d),c,b)

func kettle(n,p:Vector3,scale:float,c):
	var pot:=k.group(n,"Copper kettle",p)
	pot.scale=Vector3.ONE*scale
	k.lathe(pot,Vector3.ZERO,[.0,.0,.085,.0,.105,.036,.12,.096,.113,.144,.087,.183,.074,.187,.072,.194,.0,.197],c,32)
	f.disc(pot,.012,.099,.012,f.brass)
	f.disc(pot,.183,.092,.016,f.brass)
	k.ball(pot,UP*.212,Vector3(.051,.047,.051),DEEP)
	var spout:=k.lathe(pot,-X*.082+UP*.083,[.047,.0,.028,.078,.02,.142,.025,.154,.021,.156,.017,.142,.011,.118],f.brass,16)
	spout.rotation.z=.787
	var last:=X*.102+UP*.131
	for i in range(1,15):
		var a:=i*PI/14.
		var next:=Vector3(.102*cos(a),.131+.19*sin(a),.0)
		k.rod(pot,last,next,.017 if i in [6,7,8,9] else .008,walnut if i in [6,7,8,9] else f.brass)
		last=next
	k.instance_fittings(pot)

func radio(n):
	# The speaker grille curves round the wood case, with a sliding dial
	# and a little amber eye for the selected frequency.
	body(n,UP*.213,.723,.428,.538,walnut,.048)
	for i in 5: body(n,UP*(.071+i*.071)+Z*.268,.591,.051,.019,pine)
	for x in [-.312,.312]: body(n,X*x+UP*.212+Z*.271,.041,.334,.041,f.brass)
	body(n,UP*.539,.568,.293,.238,TEAL,.063)
	body(n,UP*.536+Z*.118,.514,.244,.031,pine,.031)
	var speaker:=Vector3(-.124,.536,.144)
	k.rod(n,speaker,speaker+Z*.015,.104,f.brass)
	k.rod(n,speaker+Z*.015,speaker+Z*.025,.094,EBONY)
	for i in range(-4,5):
		var span:=sqrt(.00741-i*i*.000324)
		var q:=speaker+UP*i*.018+Z*.031
		k.rod(n,q-X*span,q+X*span,.0045,"cca064")
	body(n,Vector3(.109,.586,.135),.213,.081,.038,f.brass)
	body(n,Vector3(.109,.586,.159),.19,.051,.021,glass)
	for i in 9: body(n,Vector3(.032+i*.019,.593,.171),.003,.027 if i%2 else .017,.006,EBONY)
	var dial:=k.group(n,"Tuning",Vector3(.109,.584,.174))
	body(dial,Vector3.ZERO,.009,.053,.01,TERRA)
	for i in 2:
		var q:=Vector3(.062+i*.101,.483,.132)
		k.rod(n,q,q+Z*.036,.035,DEEP)
		k.rod(n,q+Z*.035,q+Z*.06,.031,f.brass)
		k.ball(n,q+Z*.059+UP*.017,Vector3.ONE*.011,EBONY)
	var tip:=Vector3(.382,1.053,-.071)
	k.rod(n,Vector3(.107,.657,-.079),tip,.007,DEEP)
	k.ball(n,tip,Vector3.ONE*.026,f.brass)
	for d in [-1.,1.]: k.rod(n,X*.112*d+UP*.661,X*.112*d+UP*.741,.012,f.brass)
	k.rod(n,X*-.115+UP*.743,X*.115+UP*.743,.024,walnut)

func stove(n):
	body(n,UP*.424,.836,.733,.729,TEAL,.064)
	body(n,UP*.784,.899,.092,.832,DEEP,.031)
	for d in [-1.,1.]:
		for j in [-1.,1.]:
			f.disc(n,.007,.056,.141,DEEP,Vector3(.314*d,.0,.243*j))
			f.disc(n,.821,.134,.021,"282330",Vector3(.197*d,.0,.176*j))
			f.disc(n,.839,.108,.009,oven if j==1 and d==1 else f.brass,Vector3(.197*d,.0,.176*j))
		var side:=Vector3(d*.297,.658,.373)
		k.rod(n,side,side+Z*.072,.049,f.brass)
		k.ball(n,side+Z*.069,Vector3(.024,.061,.023),DEEP)
	body(n,UP*.395+Z*.367,.669,.409,.078,f.brass,.046)
	body(n,UP*.395+Z*.419,.617,.353,.041,EBONY,.043)
	body(n,UP*.356+Z*.443,.507,.174,.016,oven)
	for i in 4: body(n,Vector3(.0,.307+.035*i,.458),.549,.009,.011,DEEP)
	k.rod(n,Vector3(-.274,.534,.467),Vector3(.274,.534,.467),.026,PORCELAIN)
	k.rod(n,Vector3(-.256,.836,-.219),Vector3(-.256,2.074,-.219),.097,DEEP)
	for y in [.86,1.232,1.877,2.038]: f.disc(n,y,.117,.046,f.brass,Vector3(-.256,.0,-.219))
	kettle(n,Vector3(.193,.852,.186),1.3,TERRA)
	k.group(n,"Steam",Vector3(.063,1.091,.172))
	f.flower(n,Vector3(0,.671,.382),.059,f.brass)

func counter(n):
	body(n,UP*.42,1.952,.79,.754,"487765")
	body(n,UP*.821,1.992,.094,.822,PORCELAIN)
	for i in 4:
		var x:=.476*(i-1.5)
		body(n,Vector3(x,.411,.38),.463,.634,.088,"82a181")
		body(n,Vector3(x,.411,.416),.396,.574,.031,"679473")
		k.ball(n,Vector3(x+.118*(1-2*(i%2)),.641,.451),Vector3.ONE*.059,f.brass)
	for i in 10:
		for j in 2:
			var p:=Vector3(.193*(i-4.5),.953+.179*j,-.336)
			body(n,p,.187,.174,.051,PORCELAIN,.014)
			if (i+j)%2: f.flower(n,p+Z*.036,.046,TEAL)
	var sink:=X*.381+UP*.872
	body(n,sink,.632,.041,.489,TEAL,.021)
	body(n,sink+UP*.019,.557,.022,.425,"68b2aa",.011)
	var tap:=sink-Z*.233
	k.rod(n,tap,tap+UP*.216,.025,f.brass)
	k.rod(n,tap+UP*.216,tap+UP*.216+Z*.159,.022,f.brass)
	k.rod(n,tap+UP*.216+Z*.159,tap+UP*.14+Z*.159,.022,f.brass)
	k.ball(n,tap+UP*.216+Z*.159,Vector3.ONE*.051,f.brass)
	# Chopping board, carrots and a jar of fresh herbs.
	var board:=Vector3(-.316,.883,.037)
	body(n,board,.514,.043,.351,pine,.019)
	for i in 3:
		var q:=board+X*.117*(i-1)+UP*.041
		k.ball(n,q,Vector3(.069,.061,.227),TERRA).rotation.y=.41*i
		k.ball(n,q-Z*.111,Vector3(.078,.041,.083),GREEN)
	var vase:=Vector3(-.787,.862,-.051)
	f.bowl(n,vase,.111)
	f.plant(n,vase+UP*.076,.641,"fern")

func table(n):
	f.disc(n,.045,.256,.052,walnut)
	f.disc(n,.074,.091,.514,walnut)
	f.disc(n,.546,.504,.089,pine)
	f.disc(n,.571,.51,.016,f.brass)
	for i in 4:
		var angle:=PI*i*.5
		var ray:=Z.rotated(UP,angle)
		var chair:=k.group(n,"Chair",ray*.703)
		chair.rotation.y=angle
		for x in [-.141,.141]:
			for z in [-.138,.138]:
				k.rod(chair,Vector3(1.17*x,.018,1.183*z),Vector3(x,.332,z),.026,walnut)
			k.rod(chair,Vector3(x,.329,.148),Vector3(x,.71,.183),.021,walnut)
		body(chair,UP*.33,.401,.074,.373,walnut)
		body(chair,UP*.383,.394,.067,.359,"cf7e3a",.032)
		for j in 2: body(chair,UP*(.547+.113*j)+Z*.173,.35,.079,.034,TEAL)
		f.disc(n,.635,.116,.024,PORCELAIN,ray*.341)
		f.disc(n,.657,.084,.008,"99beaa",ray*.341)
		k.instance_fittings(chair,false,true)
	kettle(n,UP*.653,1.,TEAL)

func mantel(n):
	body(n,UP*1.12,1.062,2.24,.382,"a96442")
	body(n,UP*.134,1.923,.263,.921,"786051")
	body(n,UP*.56+Z*.194,1.396,.726,.423,EBONY)
	for d in [-1.,1.]:
		for i in 5:
			var x:float=.607*d
			body(n,Vector3(x,.311+.149*i,.272),.264,.143,.321,"e4bb86" if i%2 else "f6deb3")
	body(n,Vector3(.0,1.081,.167),1.71,.219,.641,PORCELAIN)
	body(n,Vector3(.0,1.195,.176),1.84,.108,.649,pine)
	for i in 4:
		var q:=Vector3(.0,.331+.044*i,.491)
		var dir:=X.rotated(UP,.33*(2*(i%2)-1))
		k.rod(n,q-dir*.366,q+dir*.366,.055,walnut)
		k.rod(n,q-dir*.269,q+dir*.269,.062,oven)
	var fire:=k.group(n,"Coals",UP*.439+Z*.462)
	for j in 2:
		var veil:=QuadMesh.new()
		veil.size=Vector2(.844,.631-.071*j)
		var mat:=k.shader("world/embers",{"layer":float(j)})
		k.mesh(fire,veil,UP*(.181-j*.034)+Z*(.017+j*.093),mat,false)
	for j in 15:
		var v:=Vector3(sin(j*2.4)*.33,.274,.539+.059*cos(j*2.414))
		k.ball(n,v,Vector3(.054,.028,.053),oven if j%2 else blaze,false)
	body(n,UP*1.711+Z*.263,.705,.697,.106,TEAL,.047)
	f.flower(n,UP*1.715+Z*.327,.222,f.brass)
	for d in [-1.,1.]:
		var p:=Vector3(.584*d,1.225,.26)
		f.bowl(n,p,.162)
		f.plant(n,p+UP*.149,.813,"lupines" if d>0 else "fern")

func treasures(n,items:Array):
	body(n,UP*.821,1.754,1.606,.41,walnut)
	for row in 2:
		var y:=.263+.621*row
		body(n,UP*y+Z*.166,1.607,.554,.18,TEAL)
		body(n,UP*y+Z*.26,1.707,.068,.4,pine)
		body(n,UP*(y-.012)+Z*.464,1.656,.019,.028,f.brass)
	for x in [-.831,.831]:
		body(n,X*x+UP*.823+Z*.184,.085,1.637,.507,pine)
		k.ball(n,X*x+UP*1.632+Z*.171,Vector3.ONE*.106,f.brass)
	for i in items.size():
		var p:=Vector3((i%5-2)*.303,.297 if i<5 else .914,.326)
		var token:Node3D=game.towns.model(items[i].model,p,.317)
		token.reparent(n,false)
		k.rod(n,p+Z*.125,p+Z*.136,.032,f.brass)
	f.flower(n,Z*.242+UP*1.442,.116,f.brass)

func furniture(parent:Node3D,id:String,at:Vector3,items:=[])->Node3D:
	var n:=k.group(parent,id,at)
	match id:
		"radio": radio(n)
		"stove": stove(n)
		"table": table(n)
		"counter": counter(n)
		"fireplace","shelf":
			var inset:=k.group(n,"Along wall")
			inset.rotation.y=PI*.5 if id=="fireplace" else -PI*.5
			inset.position=X*(-.184 if id=="fireplace" else .134)
			if id=="fireplace": mantel(inset)
			else: treasures(inset,items)
			k.instance_fittings(inset,false,true)
		"nook":
			var seat:=f.build(n,"armchair",Vector3(-.232,.0,-.049))
			seat.rotation.y=PI+.294
			f.build(n,"floorlamp",Vector3(.557,.0,-.473))
			var shelf:=f.build(n,"bookshelf",Vector3(.57,.0,.206),Vector2(1.211,1))
			shelf.rotation.y=-PI/2.
			shelf.scale.y=.66
			var rest:=f.build(n,"sidetable",Vector3(-.299,.0,-.604))
			rest.scale*=.57
			kettle(n,Vector3(-.299,.366,-.604),.711,TERRA)
		_: f.build(n,"chestHouse" if id=="chest" else id)
	k.instance_fittings(n,false,true)
	return n
