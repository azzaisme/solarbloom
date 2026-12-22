extends RefCounted
const Light:=preload("res://garden/light.gd")
## Light, water and small reversible movements at the restored landmarks.
## Metalwork around each light stays in the world before the repair.
const Parts=preload("res://world/articulate.gd")
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const O=Vector3.ZERO
const GOLD="bb7829"
const DARK="28463f"
const BONE="f6e5bf"
const COLOURS={"mast":"ffa349","hall":"ffc36c","sealock":"ffd385","cistern":"91ecd6",
	"clock":"ffe0a1","crystal":"b1ef5b","greenhouse":"ffdfa1","observatory":"9fdafa","spire":"fff0b0"}
var game
var k
var w
var f

func setup(g):
	game=g
	k=g.k
	w=g.works
	f=g.factory

func anchor(row,c:Vector3,normal:Vector3=Z,r:=.057):
	var mount:Node3D=row.cage
	k.rod(mount,c-normal*r*.573,c+normal*r*.18,2.56*r,GOLD)
	w.lip(mount,c+normal*r*.254,r,.128*r,normal,DARK)
	var dome:=k.ball(mount,c+normal*r*.221,Vector3(1.808,1.808,.956)*r,row.lamp,false) as Node3D
	dome.quaternion=Quaternion(Z,normal)

func lantern(row:Dictionary,p:Vector3,height:float,down:=true):
	var hood:Node3D=row.cage
	var spot:=p-Y*height
	if down:
		k.rod(hood,p,spot,.021,DARK)
		w.lip(hood,spot+Y*.059,.038,.009,Z,GOLD)
	else:
		k.rod(hood,p,spot-Y*.276,.047,DARK)
	k.lathe(hood,spot,[.123,-.096,.126,-.081,.103,-.072,.044,-.016,.03,.012,.0,.014],GOLD,16)
	k.lathe(hood,spot,[.0,-.271,.085,-.252,.088,-.235,.062,-.225,.047,-.072,.0,-.072],DARK,16)
	k.lathe(hood,spot,[.0,-.242,.064,-.237,.082,-.162,.078,-.096,.0,-.086],row.lamp,16)
	for j in 4:
		var d:=X.rotated(Y,(j+.5)*PI*.5)
		k.rod(hood,spot-Y*.253+d*.067,spot-Y*.086+d*.096,.011,GOLD)

func install(row:Dictionary):
	var kind:String=row.area.landmark.kind
	if not COLOURS.has(kind): return
	var mount:Node3D=k.group(row.base,"Brass and lamps")
	row.cage=mount
	row.lamp=k.bright(COLOURS[kind],0.)
	row.led=Color(COLOURS[kind])
	var lamp_at:=Y*1.547+Z*1.647
	match kind:
		"cistern":
			var tip:=Vector3(1.194,.791,1.329)
			var at:=Vector3(1.219,.0,1.356)
			k.lathe(mount,at,[.213,-.085,.211,.082,.21,.134,.26,.218,.26,.249,.218,.263,.199,.208,.18,.111,.0,.106],"c2a787",28)
			w.lip(mount,at+Y*.249,.244,.012,Y,GOLD)
			row.impact=at+Y*.216
			row.drops=[]
			row.pool=f.disc(row.base,.199,.199,.014,w.water(row),at)
			w.flow(row,tip,at-Vector3(tip.x,0,tip.z),Y*(.217-tip.y),.035,15)
			lantern(row,Vector3(.0,2.399,1.616),.39)
			k.rod(mount,Vector3(.0,2.431,1.295),Vector3(.0,2.406,1.645),.051,DARK)
			lamp_at=Vector3(.0,2.,2.)
		"hall":
			for s in [-1.,1.]:
				var p:=Vector3(.646*s,1.525,1.094)
				k.rod(mount,p-Z*.168,p+Z*.365,.041,GOLD)
				lantern(row,p+Z*.316,.153)
			lamp_at=Z*1.778+Y*1.377
		"mast":
			for i in 3:
				for s in [-1.,1.]:
					var point:=Vector3(s*.562,1.968+1.043*i,.207)
					anchor(row,point,Z,.1)
					anchor(row,point-Z*.414,-Z,.1)
			var crown:=Y*5.623
			w.lip(mount,crown,.418,.018,Y,GOLD)
			w.lip(mount,crown+Y*.068,.417,.021,Y,row.lamp)
			lamp_at=Y*3.019+Z*.84
		"sealock":
			for s in [-1.,1.]:
				for side in [-1.,1.]:
					var p:=Vector3(.865*s,1.396,.569*side)
					anchor(row,p,Z*side,.088)
		"clock":
			for j in 4:
				var d:=Z.rotated(Y,j*PI/2.)
				anchor(row,Y*4.333+d*1.122,d,.129)
			lamp_at=Y*2.96+Z*2.22
		"crystal":
			row.emblem=row.body.find_child("emblem",true,false)
			w.lip(mount,Y*.538,.774,.019,Y,row.lamp)
			for i in 14:
				var d:=Z.rotated(Y,i*TAU/14.)
				anchor(row,Y*.262+d*1.123,Y,.051)
			anchor(row,Y*.81+Z*.036,Z,.08)
			lamp_at=Vector3(.0,1.524,.617)
		"greenhouse":
			for s in [-1.,1.]:
				for side in [-1.,1.]:
					var p:=Vector3(.859*s,.0,1.821*side)
					f.disc(mount,.0,.155,.126,"b49b83",p)
					f.disc(mount,.119,.108,.104,DARK,p)
					lantern(row,p,-1.062,false)
			for j in 9:
				var d:=Z.rotated(Y,j*TAU/9.)
				anchor(row,d*1.049+Y*2.665,d,.044)
			lamp_at=Vector3(.0,1.354,2.329)
		"observatory":
			var mesh:MeshInstance3D=row.body.find_children("*","MeshInstance3D",true,false)[0]
			row.dish=Parts.detach(row.base,mesh,Vector3(-1.078,3.047,-.868),
				func(b:AABB): return b.position.y>3.027 and b.position.x<-.5)
			if row.dish:
				k.ball(row.dish,Vector3(.175,2.013,1.499),Vector3.ONE*.142,row.lamp)
			for sign in [-1.,1.]:
				anchor(row,Vector3(.559*sign,1.159,2.919),Z,.068)
			lamp_at=Vector3(.0,1.62,2.617)
		"spire":
			var axis:=Vector3(-.054,8.521,-.046)
			row.sunwheel=k.group(row.base,"Solar calendar",axis)
			for j in 2:
				var ring:=Y.rotated(X,(.392+.147*j)*(1. if j==0 else -1.))
				var radius:=.664+.163*j
				w.lip(row.sunwheel,O,radius,.019,ring,GOLD)
				k.ball(row.sunwheel,X*radius,Vector3.ONE*.148,row.lamp)
				for i in range(1,6):
					k.ball(row.sunwheel,X.rotated(ring,i*TAU/6.)*radius,Vector3.ONE*.055,GOLD)
			k.instance_fittings(row.sunwheel)
			for j in 4:
				var d:=Z.rotated(Y,j*PI/2.)
				anchor(row,axis+d*.541,d,.135)
			lamp_at=axis+Y*.905
	k.instance_fittings(mount,true,true)
	for detail in mount.find_children("*","GeometryInstance3D",true,false):
		detail.visibility_range_end=47. if kind not in ["mast","spire"] else 105.
		detail.visibility_range_end_margin=2.
	var light:=OmniLight3D.new()
	k.put(row.base,light,lamp_at)
	light.light_color=row.led
	light.omni_range=5.34 if kind!="spire" else 9.
	light.omni_attenuation=1.152
	light.distance_fade_enabled=true
	light.distance_fade_begin=25.
	light.distance_fade_length=9.
	row.light=light
	step(row,.0,true)

func step(row:Dictionary,t:float,force:=false):
	if not row.has("lamp"): return
	var age:float=maxf(.0,t-row.since)
	var u:=smoothstep(.08,1.606,age)
	var dark:=1.-smoothstep(.12,.77,game.sun.day)
	if force or row.last!=u:
		row.last=u
		row.lamp.albedo_color=Color("806747").lerp(row.led,u)
	row.lamp.emission_energy_multiplier=u*(.821+dark*.611+.084*sin(2.617*t))
	row.light.light_energy=Light.LAMP*dark*u*1.062
	row.light.visible=row.light.light_energy>.018
	if row.has("pool"):
		row.pool.position.y=lerpf(.097,.201,u)
		row.pool.visible=u>.016
		w.spout(row,age,u)
	if row.has("dish") and row.dish:
		var heading:=fposmod(game.info.get("hour",.0)+game.info.get("minute",.0)/60.,24.)*TAU/24.
		row.dish.rotation.y=u*(.873*cos(heading)+.194*sin(age*.263))
	if row.has("sunwheel"): row.sunwheel.rotation.y=age*.336*u
	if row.has("emblem") and row.emblem:
		row.emblem.position.z=-.17+u*(.207+.026*sin(age*2.38))
		row.emblem.rotation.y=u*TAU+.121*sin(age*1.86)*u
