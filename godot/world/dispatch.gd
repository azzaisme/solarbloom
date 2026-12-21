extends RefCounted
## The blue enamel and turned rails belong to the same workshop.
## A crate has a spring lid and a moving sight glass. The machine under
## the roof is a small fly press. Its telltale follows the current batch.
const X:=Vector3.RIGHT
const Z:=Vector3.BACK
const Y:=Vector3.UP
const TEAL="1c6b67"
const SHADE="143b41"
const DARK="322d2b"
const SEAL="b34129"
const PALE="e9c88e"
const LIGHT="f7d473"
const Kit=preload("res://garden/kit.gd")
var k:Kit
var f
var copper:Material
var casing:Material
var trim:Material
var belt:Material
var lacquer:Material
var chestnut:Material
var timber:Material
var shadow:ShaderMaterial
var plane:=PlaneMesh.new()

func setup(factory):
	f=factory
	k=f.k
	copper=k.shader("world/patina",{"paint":Color("ba6331"),"brass":.69})
	casing=k.shader("world/patina",{"paint":Color("25726c")})
	trim=k.shader("world/patina",{"paint":Color("dca246"),"brass":.53})
	lacquer=k.shader("world/patina",{"paint":Color("a63524")})
	belt=k.shader("world/patina",{"paint":Color("2b4950")})
	chestnut=k.shader("world/oak",{"stain":Color("6d3625")})
	timber=k.shader("world/oak",{"stain":Color("ad6431")})
	shadow=k.shader("play/contact")

func block(n:Node3D,p:Vector3,d:Vector3,mat,r:=.014)->MeshInstance3D:
	return f.rounded_box(n,p,d,mat,r)

func plate(n:Node3D,p:Vector3,r:float,h:float,mat,normal:=Y)->Node3D:
	var disc:Node3D=f.disc(n,.0,r,h,mat,p)
	disc.position=p
	disc.quaternion=Quaternion(Y,normal)
	return disc

func foot(n:Node3D,rx:float,rz:float):
	var ring:MeshInstance3D=k.mesh(n,plane,Y*.006,shadow,false)
	ring.scale=Vector3(rx,1.,rz)

func badge(n:Node3D,p:Vector3,d:Vector3,r:float):
	var holder:Node3D=k.group(n,"Little wings",p)
	holder.quaternion=Quaternion(Y,d)
	holder.scale=Vector3.ONE*r
	plate(holder,Vector3.ZERO,.91,.091,trim)
	plate(holder,Y*.086,.746,.063,belt)
	for side in [-1.,1.]:
		k.ball(holder,Y*.155+X*.299*side-Z*.035,Vector3(.272,.079,.837),PALE,false).rotation.y=-.724*side
	k.ball(holder,Y*.148+Z*.271,Vector3(.212,.098,.464),LIGHT,false)
	k.ball(holder,Y*.148-Z*.092,Vector3(.234,.125,.239),f.ember,false)

func crate(n:Node3D):
	foot(n,.648,.854)
	block(n,Y*.087,Vector3(.786,.131,.723),chestnut,.032)
	block(n,Y*.272,Vector3(.716,.339,.659),DARK)
	for a in [-1.,1.]:
		for b in [-1.,1.]:
			var v:Vector3=X*a*.332+Z*b*.304
			block(n,v+Y*.065,Vector3(.147,.133,.131),belt,.021)
			block(n,v+Y*.279,Vector3(.113,.379,.113),casing,.018)
			for level in [.126,.425]:
				block(n,v+Y*level,Vector3(.131,.067,.129),trim)
				k.ball(n,v+Y*level+Z*b*.066,Vector3.ONE*.029,copper,false)
	for i in 3:
		var h:=.19+.099*i
		for side in [-1.,1.]:
			block(n,Vector3(.0,h,.335*side),Vector3(.65,.096,.034),timber if i!=1 else chestnut,.008)
			block(n,Vector3(.356*side,h,0),Vector3(.59,.096,.034),timber,.008).rotation.y=PI*.5
	# Lashed runners protect each corner from a hard landing.
	for side in [-1.,1.]:
		block(n,X*.229*side+Y*.294,Vector3(.047,.321,.737),belt,.009)
		for a in [-1.,1.]:
			for h in [.186,.399]: k.ball(n,Vector3(.228*side,h,.37*a),Vector3.ONE*.026,trim,false)
		var g:=Vector3(.393*side,.286,.0)
		block(n,g,Vector3(.047,.144,.318),SHADE,.019)
		for d in [-1.,1.]:
			k.rod(n,g+Z*.12*d,g+Z*.12*d+X*.052*side,.024,copper)
		k.rod(n,g+X*.046*side-Z*.122,g+X*.046*side+Z*.122,.02,PALE)
	block(n,Y*.436,Vector3(.713,.027,.644),DARK,.012)
	var goods:=k.group(n,"Stock",Y*.428)
	# Tied parcels show through under the lid. Each crate has its own load.
	for side in [-1.,1.]:
		block(goods,Vector3(side*.158,.0,0),Vector3(.29,.134,.509),timber,.034)
		block(goods,Vector3(side*.158,.009,0),Vector3(.029,.128,.516),PALE)
		block(goods,Vector3(side*.158,.011,.081),Vector3(.301,.132,.026),SEAL)
	goods.hide()
	var bar:=k.group(n,"Fullness",Vector3(-.158,.249,.378))
	block(n,Vector3(0,.249,.363),Vector3(.368,.098,.042),trim,.021)
	block(n,Vector3(0,.249,.382),Vector3(.343,.078,.034),SHADE,.016)
	block(bar,X*.159,Vector3(.317,.044,.052),f.blue,.012)
	bar.scale.x=.001
	var lid:=k.group(n,"Hinge",Vector3(0,.466,-.346))
	block(lid,Z*.346,Vector3(.773,.056,.714),chestnut,.022)
	for j in 4:
		block(lid,Vector3(0,.035,.094+j*.169),Vector3(.747,.037,.165),timber,.011)
	for a in [-1.,1.]:
		block(lid,Vector3(a*.228,.017,.346),Vector3(.055,.089,.728),casing)
		block(lid,Vector3(a*.228,.017,.712),Vector3(.058,.048,.016),trim)
		k.rod(lid,X*(a*.228-.069),X*(a*.228+.069),.036,copper)
		for b in [-1.,1.]:
			block(lid,Vector3(a*.334,.016,.346+b*.298),Vector3(.112,.091,.131),trim,.021)
			k.ball(lid,Vector3(a*.333,.06,.346+b*.299),Vector3.ONE*.036,copper,false)
	badge(lid,Y*.058+Z*.346,Y,.166)
	block(lid,Vector3(0,-.023,.727),Vector3(.071,.142,.032),copper)
	plate(lid,Vector3(0,-.072,.74),.051,.021,trim,Z)
	plate(lid,Vector3(0,-.072,.758),.035,.019,lacquer,Z)
	k.instance_fittings(lid,false,true)
	k.instance_fittings(n,false,true)

func hub(n:Node3D):
	foot(n,1.24,1.41)
	# An inset landing pad on a glazed, scalloped body. Each of the four
	# bays has a little slot, a breathing vent and a brass towing eye.
	k.lathe(n,Vector3.ZERO,[.0,.013,.772,.013,.867,.077,.867,.16,.837,.215,.726,.215,.71,.347,.0,.347],belt,48)
	plate(n,Y*.119,.87,.036,trim)
	plate(n,Y*.226,.736,.344,casing)
	for i in 4:
		var a:=PI*.5*i
		var bay:=k.group(n,"Repair bay")
		bay.rotation.y=a
		block(bay,Vector3(.0,.374,.707),Vector3(.65,.366,.221),copper,.071)
		block(bay,Vector3(.0,.37,.743),Vector3(.591,.335,.199),casing,.06)
		block(bay,Vector3(.0,.39,.845),Vector3(.433,.146,.035),SHADE,.017)
		for j in 3:
			block(bay,Vector3(.0,.345+j*.045,.86),Vector3(.375,.015,.03),trim,.007)
		for side in [-1.,1.]:
			k.ball(bay,Vector3(.246*side,.397,.84),Vector3.ONE*.036,trim,false)
			k.rod(bay,Vector3(.199*side,.244,.816),Vector3(.199*side,.244,.886),.018,copper)
		k.rod(bay,Vector3(-.199,.244,.88),Vector3(.199,.244,.88),.016,trim)
		k.instance_fittings(bay,false,true)
		var p:=Z.rotated(Y,a+PI*.25)*.723
		plate(n,p+Y*.054,.136,.527,copper)
		plate(n,p+Y*.078,.139,.161,belt)
		plate(n,p+Y*.234,.147,.04,trim)
		plate(n,p+Y*.278,.126,.231,PALE)
		plate(n,p+Y*.51,.156,.144,trim)
		plate(n,p+Y*.644,.136,.114,casing)
		plate(n,p+Y*.756,.076,.056,belt)
		k.ball(n,p+Y*.808,Vector3(.091,.098,.091),f.ember)
	k.lathe(n,Y*.493,[.0,.0,.699,.0,.812,.051,.819,.101,.789,.142,.74,.156,.0,.156],casing)
	plate(n,Y*.58,.819,.02,trim)
	plate(n,Y*.637,.717,.028,trim)
	plate(n,Y*.662,.683,.027,belt)
	plate(n,Y*.688,.56,.018,casing)
	plate(n,Y*.703,.422,.019,chestnut)
	badge(n,Y*.724,Y,.354)
	# Perimeter lights cycle clockwise. Static with reduced motion.
	var ring:=k.group(n,"Signal",Y*.684)
	for i in 20:
		var a:=i*TAU/20.
		var p:=Z.rotated(Y,a)*.612
		block(ring,p,Vector3(.104,.021,.053),f.blue if i%5<2 else trim,.009).rotation.y=a
	k.instance_fittings(ring,false,true)
	# A separate, sprung gantry bridges the cable and the returning drone.
	var rear:=-Z*.728+X*.21
	plate(n,rear+Y*.64,.163,.156,belt)
	plate(n,rear+Y*.775,.144,.057,trim)
	plate(n,rear+Y*.826,.091,.347,copper)
	for h in [.874,.969,1.067,1.161]:plate(n,rear+Y*h,.11,.034,trim)
	plate(n,rear+Y*1.16,.048,.15,SHADE)
	var vane:=k.group(n,"Windsock",rear+Y*1.293)
	k.rod(vane,-X*.391,X*.275,.018,copper)
	for j in 2:
		k.ball(vane,-X*.249+Y*(.084*j-.039),Vector3(.28,.092,.074),lacquer if j==0 else PALE).rotation.z=.442 if j else -.442
	k.ball(vane,X*.221,Vector3(.147,.114,.119),trim)
	k.ball(vane,Y*.054,Vector3(.122,.147,.122),f.ember)
	k.instance_fittings(n,false,true)

func plate_press(n:Node3D):
	# A cast top with curved ends, a cam, flywheels and a rotating
	# work indicator. Power loss freezes the cam on its current stroke.
	foot(n,1.15,1.42)
	block(n,Y*.142,Vector3(1.79,.258,1.686),belt,.083)
	block(n,Y*.269,Vector3(1.802,.052,1.733),trim,.022)
	for j in 9:
		var p:=Z*(j-4)*.171+Y*.384
		k.rod(n,p-X*.797,p+X*.797,.064,chestnut if j%2 else belt)
		for v in [-1.,1.]:
			k.rod(n,p+X*.731*v,p+X*.774*v,.067,copper)
	for v in [-1.,1.]:
		var side:Vector3=X*v
		var p:=side*.688
		block(n,side*.82+Y*.382,Vector3(.093,.172,1.677),copper,.042)
		for d in [-1.,1.]:
			var base:Vector3=Y*.11+Z*.839*d
			block(n,base+p,Vector3(.217,.224,.092),casing,.047)
			plate(n,base+p+Z*.046*d,.05,.012,trim,Z*d)
			block(n,base,Vector3(.94,.132,.046),casing,.021)
			for j in 6:
				k.box(n,base+Vector3(.124*(j-2.5),0,.033*d),Vector3(.075,.032,.023),LIGHT).rotation.z=.359
			for j in 3:
				var v1:=Vector3(.0,.316,.244+j*.175)*Vector3(1.,1.,d)
				plate(n,side*.864+v1,.029,.019,trim,side)
		for d in [-1.,1.]:
			var col:Vector3=p+Z*d*.206
			plate(n,col+Y*.252,.118,.259,belt)
			plate(n,col+Y*.5,.119,.085,trim)
			plate(n,col+Y*.585,.093,.506,casing)
			plate(n,col+Y*1.077,.119,.117,copper)
			plate(n,col+Y*1.178,.137,.076,trim)
	# The contact plate and the crank spin on distinct pivots.
	var press:=k.group(n,"Press")
	plate(press,Y*.564,.288,.068,belt)
	plate(press,Y*.627,.281,.031,trim)
	plate(press,Y*.645,.247,.168,copper)
	plate(press,Y*.797,.179,.242,trim)
	plate(press,Y*1.038,.119,.215,belt)
	k.instance_fittings(press,false,true)
	plate(n,Y*1.117,.257,.112,casing)
	plate(n,Y*1.118,.264,.033,trim)
	block(n,Y*1.295,Vector3(1.794,.257,.793),casing,.118)
	block(n,Y*1.424,Vector3(1.716,.04,.743),trim,.018)
	block(n,Y*1.451,Vector3(1.685,.071,.724),casing,.033)
	block(n,Y*1.482,Vector3(1.037,.022,.556),belt,.011)
	for j in 8:
		block(n,Vector3((j-3.5)*.117,1.494,.0),Vector3(.06,.035,.461),copper,.016)
	for d in [-1.,1.]:
		var outward:Vector3=Z*d
		badge(n,outward*.4+Y*1.296,outward,.144)
		for j in [-1.,1.]:
			block(n,Vector3(.419*j,1.299,.399*d),Vector3(.398,.034,.034),trim)
			for a in [-1.,1.]:
				k.ball(n,Vector3(.724*j,1.3+.066*a,.391*d),Vector3.ONE*.044,trim)
	var crank:=k.group(n,"Crank",Y*.867)
	for d in [-1.,1.]:
		var normal:Vector3=d*X
		var centre:=normal*.851
		k.lathe(crank,centre,[.187,.0,.239,.0,.26,.017,.26,.082,.238,.094,.184,.094,.174,.063,.187,.0],lacquer,32).quaternion=Quaternion(Y,normal)
		for j in 6:
			var arm:=Y.rotated(X,j*PI/3.)
			k.rod(crank,centre+normal*.039,centre+normal*.039+arm*.194,.021,copper)
			k.ball(crank,centre+arm*.221+normal*.094,Vector3.ONE*.031,trim,false)
		plate(crank,centre-normal*.119,.067,.227,trim,normal)
		plate(crank,centre+normal*.087,.06,.039,belt,normal)
	k.instance_fittings(crank,false,true)
	var signal_head:=k.group(n,"Running",X*.685+Y*1.483)
	plate(n,X*.685+Y*1.481,.098,.068,belt)
	plate(n,X*.685+Y*1.538,.069,.055,copper)
	k.ball(signal_head,Y*.137,Vector3(.129,.16,.129),f.blue)
	signal_head.hide()
	k.instance_fittings(n,false,true)

func update_crate(item:Dictionary,supply:Dictionary,game,t:float,dt:float):
	if supply.is_empty():return
	var first:bool=item.used<0
	if item.used!=supply.used:
		# Either a delivery or a collection. Both finish with the same
		# gentle snap. Reopening a save starts with every lid closed.
		if not first:item.opened=t
		item.used=supply.used
		item.bar.scale.x=maxf(.001,supply.used/supply.space)
		item.bar.visible=supply.used>0
		item.stock.visible=supply.used>0
		item.stock.position.y=.388+.04*item.bar.scale.x
	var lid:Node3D=item.joint
	if game.voyage.reduced:
		lid.rotation.x=.0
		return
	var going:=false
	var p:Vector3=lid.get_parent().position
	if p.distance_squared_to(game.hero.position)<26.*26.:
		for unit in game.fleet.ships.values():
			var trip:Dictionary=unit.state
			if trip.get("place")!="crate" or trip.get("destination")!=game.layer:continue
			var xz:=Vector2(trip.tx,trip.tz)
			if xz.distance_squared_to(Vector2(p.x,p.z))>.03:continue
			if xz.distance_squared_to(Vector2(trip.x,trip.z))<1.43:
				going=true
				break
	var target:float=-1.22 if going or t-item.opened<.41 else .0
	if absf(lid.rotation.x-target)>.0001:
		lid.rotation.x=lerpf(lid.rotation.x,target,1.-exp(-12.*dt))

func wind(item:Dictionary,source:Dictionary,game,t:float,dt:float):
	if game.voyage.reduced:return
	var level:float=game.info.get("weather",{}).get("wind",.25)
	item.joint.rotation.y=-.391+(.16+level*.59)*sin(t*.973+item.phase)+level*.106*sin(t*3.69)
	if source.get("powered",false):item.ring.rotation.y+=dt*.82

func form(item:Dictionary,job:Dictionary,game,dt:float):
	var active:bool=job.get("active",false)
	item.beacon.visible=active
	if not active or game.voyage.reduced:return
	# Tie travel to the batch, so a brownout and a reload both keep
	# the press poised over the part it was making.
	if job.get("total",.0)>.0 and job.has("left"):
		var progress:float=job.total-job.left+maxf(.0,game.t-job.sampled)
		var arc:float=4.*PI*progress/job.total
		item.spin=lerp_angle(item.spin,arc,1.-exp(-dt*14.))
	item.crank.rotation.x=item.spin
	item.joint.position.y=.071*cos(item.spin)-.016

# One independent row per fifth of the charge. The rows wrap the casing
# so the same reading is visible from both sides of a row of batteries.
func gauge(parent:Node3D)->Node3D:
	var row:=k.group(parent,"Cells")
	for i in 5:
		var part:=k.group(row,"Glass"+str(i))
		part.hide()
	return row

func accumulator(n:Node3D,large:bool):
	var shell:=k.group(n,"Accumulator")
	var levels:=gauge(n)
	var scale_factor:=1.75 if large else 1.
	foot(n,.728*scale_factor,.723*scale_factor)
	block(shell,Y*.104,Vector3(.899,.151,.822),belt,.052)
	block(shell,Y*.16,Vector3(.875,.046,.804),trim,.019)
	block(shell,Y*.198,Vector3(.848,.076,.782),copper,.029)
	block(shell,Y*.236,Vector3(.798,.043,.743),casing,.018)
	for s in [-1.,1.]:
		for v in [-1.,1.]:
			var p:=Vector3(.184*v,.0,.171*s)
			var foot_at:=Vector3(.342*v,.0,.305*s)
			plate(shell,foot_at,.088,.057,belt)
			plate(shell,foot_at+Y*.046,.086,.037,copper)
			k.lathe(shell,p,[.0,.23,.149,.23,.164,.294,.157,.322,.146,.368,.146,.621,.159,.68,.159,.703,.141,.757,.121,.777,.0,.777],casing)
			for h in [.28,.319,.676,.726]:
				plate(shell,p+Y*h,.164 if h!=.726 else .151,.021,copper if h==.319 else trim)
			plate(shell,p+Y*.756,.106,.061,belt)
			plate(shell,p+Y*.806,.086,.031,trim)
			plate(shell,p+Y*.83,.061,.044,lacquer if v*s>0 else belt)
			plate(shell,p+Y*.862,.039,.026,trim)
			for dir in [Z*s,X*v]:
				var base:Vector3=p+dir*.153+Y*.5
				var rot:=0. if dir.x==.0 else PI*.5
				block(shell,base,Vector3(.138,.309,.027),belt,.013).rotation.y=rot
				for i in 5:
					var center:Vector3=base+Y*(i-2)*.058
					block(shell,center+dir*.016,Vector3(.111,.039,.016),SHADE,.008).rotation.y=rot
					block(levels.get_child(i),center+dir*.021,Vector3(.099,.031,.013),f.blue if i>0 else f.ember,.005).rotation.y=rot
			k.ball(shell,foot_at+Y*.104+Z*s*.106,Vector3.ONE*.046,trim,false)
		var bridge:Vector3=Z*.171*s
		k.rod(shell,bridge-X*.184+Y*.785,bridge+X*.184+Y*.785,.032,copper)
		for side in [-1.,1.]:
			var root:=Vector3(.382*s,.195,.196*side)
			k.rod(shell,root,root+Y*.499,.019,trim)
			plate(shell,root+Y*.484,.03,.05,belt)
		k.rod(shell,Vector3(.383*s,.707,-.2),Vector3(.383*s,.707,.2),.024,trim)
		k.rod(shell,Vector3(.383*s,.707,-.135),Vector3(.383*s,.707,.135),.032,chestnut)
		badge(shell,Z*.415*s+Y*.131,Z*s,.076)
	# The little carrying bridge has a second gauge, readable from above.
	block(shell,Y*.799,Vector3(.216,.067,.543),copper,.027)
	block(shell,Y*.835,Vector3(.192,.038,.507),belt,.013)
	for i in 5:
		var mark:=Y*.852+Z*(2-i)*.091
		block(shell,mark,Vector3(.145,.021,.061),SHADE)
		block(levels.get_child(i),mark+Y*.01,Vector3(.127,.017,.053),f.ember if i==0 else f.blue)
	shell.scale=Vector3.ONE*scale_factor
	levels.scale=shell.scale
	for row in levels.get_children():k.instance_fittings(row,false,true)
	k.instance_fittings(shell,false,true)

func charger(n:Node3D):
	foot(n,.705,.689)
	k.lathe(n,Vector3.ZERO,[.0,.0,.416,.0,.448,.021,.456,.072,.449,.102,.416,.114,.0,.114],belt,48)
	plate(n,Y*.068,.458,.021,trim)
	plate(n,Y*.108,.407,.047,copper)
	plate(n,Y*.141,.368,.027,casing)
	plate(n,Y*.157,.277,.018,trim)
	plate(n,Y*.169,.263,.019,belt)
	badge(n,Y*.193,Y,.172)
	var dial:=gauge(n)
	var current:=k.group(n,"Dock")
	for i in 20:
		var a:=TAU*i/20.
		var center:=Y*.171+Z.rotated(Y,a)*.315
		block(n,center,Vector3(.076,.018,.057),DARK,.008).rotation.y=a
		block(current,center+Y*.006,Vector3(.069,.019,.054),f.blue,.008).rotation.y=a
	for s in [-1.,1.]:
		var p:Vector3=X*.219*s-Z*.303
		plate(n,p+Y*.058,.104,.204,casing)
		plate(n,p+Y*.219,.106,.033,trim)
		plate(n,p+Y*.244,.061,.323,copper)
		for j in 6:
			plate(n,p+Y*(.268+.04*j),.071,.022,belt)
		plate(n,p+Y*.498,.078,.065,trim)
		k.ball(n,p+Y*.558,Vector3(.123,.168,.123),belt)
		k.ball(current,p+Y*.558,Vector3(.132,.184,.132),f.blue,false)
		for j in 3:
			var at:=Vector3(.4*sin(j*PI/6.+.39)*s,.12,.4*cos(j*PI/6.+.39))
			plate(n,at,.019,.016,trim)
	block(n,Vector3(0,.381,-.324),Vector3(.478,.243,.151),casing,.056)
	block(n,Vector3(0,.423,-.266),Vector3(.363,.184,.076),trim,.036)
	block(n,Vector3(0,.421,-.24),Vector3(.338,.159,.059),belt,.026)
	for i in 5:
		var center:=Vector3(.057*(i-2),.418,-.209)
		block(n,center,Vector3(.041,.092,.016),SHADE)
		block(dial.get_child(i),center+Z*.008,Vector3(.035,.088,.018),f.blue if i>0 else f.ember)
	var beads:=k.group(n,"Induction")
	for i in 6:k.ball(beads,Y*.224,Vector3.ONE*.051,f.ember if i%2 else f.blue,false)
	beads.hide()
	current.hide()
	k.instance_fittings(current,false,true)
	k.instance_fittings(n,false,true)

func meter(item:Dictionary,source:Dictionary,game,t:float):
	var value:float=source.get("battery",.0)
	var lit:=clampi(ceili(value*5.),0,5)
	if lit!=item.lit:
		item.lit=lit
		for i in 5:item.joint.get_child(i).visible=i<lit
	if not item.has("dock"):return
	var live:bool=source.get("powered",false)
	item.dock.visible=live
	var stream:Node3D=item.stream
	stream.visible=live and source.has("battery") and value<.9999 and source.get("draw",.0)>.0 and not game.voyage.reduced
	if not stream.visible:return
	var goal:=stream.to_local(game.hero.global_position+Y*.418)
	for j in 6:
		var u:=fposmod(.943*t+j/6.,1.)
		var from:=Vector3(.218 if j%2 else -.218,.586,-.3)
		var point:=from.bezier_interpolate(from+Y*.46,goal+Y*.311,goal,u)
		var bead:Node3D=stream.get_child(j)
		bead.position=point
		bead.scale=Vector3.ONE*.051*(.01+sin(PI*u))
