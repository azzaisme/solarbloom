extends "res://world/verges.gd"
## The walk to Moss's home. The boards run across the direction of travel,
## with a low toe rail only on the outer stretches and a clear central turn.
const SNAG=23
const LICHEN=24
const NUT=25
const CEDAR=26
const BARK=21
const KNOLL=27
const NAIL="965627"

func street(kind:String,key:Vector2i,v:int):
	plant=Plant.new(3673+v*2167)
	plant.levels=true
	match kind:
		"Grove bridge":walkway(key,v,false)
		"Grove path":walkway(key,v,true)
		"Grove steps":stepping_stones(v)
		"Roots":rootstock(v)
		"Woodland":woodland(v)

func walkway(key:Vector2i,v:int,cross:bool):
	if cross:frame=Transform3D(Basis(Y,PI*.5),O)
	for i in 5:
		var p:=X*(i*.2-.397)
		var aging:=plant.rand(.0,.114)
		var tint:=Color(["b76d44","b85e32","9e5332","c57639","975130"][(v+i)%5]).lightened(aging)
		var axes:=Basis(Y,plant.rand(-.003,.003))
		var high:=plant.rand(.022,.027)
		board(p+Y*(high-.039),Vector3(.193,.061,.997),tint,CEDAR,axes)
		board(p+Y*(high-.012),Vector3(.186,.024,.994),tint.lightened(.034),CEDAR,axes)
		for signum in [-1.,1.]:
			var nail:=p+Y*high+Z*.351*float(signum)
			disk(nail,.0165,.006,NAIL,BRASS,I,8)
			pin(nail-X*.009+Y*.003,nail+X*.009+Y*.003,.0015,JET,IRON)
			if i==v%5 and signum>0:
				var knot:=p-X*.024-Z*.126+Y*high
				rim(knot,.029,.0035,tint.darkened(.4),CEDAR,I,18)
				rim(knot,.017,.0025,tint.darkened(.33),CEDAR,I,12)
	if cross:
		frame=Transform3D.IDENTITY
		var hand:=1. if key.x==-18 else -1.
		if key.y==6 or key.y==9:abutment(hand,1. if key.y==6 else -1.)
		for j in 4:ground_leaf(X*.451*hand+Z*plant.rand(-.453,.443)+Y*.027,j,.113)
		return
	var side:=-1. if key.y==7 else 1.
	var edge:=Z*.42*side
	if key.x in [-19,-18]:
		for i in 5:
			var p:=X*(i*.2-.396)+edge+Y*.026
			pin(p-X*.043,p+X*.043,.005,GOLD,BRASS)
			if (i+v)%3==1:ground_leaf(p,i,.119)
		return
	board(edge+Y*.051,Vector3(.997,.074,.091),"875238",OAK)
	board(edge+Y*.088,Vector3(.995,.014,.074),"ba8749",OAK)
	for d in [-1.,1.]:
		var q:Vector3=edge+X*.167*d+Y*.069
		board(q,Vector3(.061,.061,.105),BRONZE,BRASS)
		disk(q+Y*.035,.011,.009,GOLD,BRASS,I,6)
	for j in 5:
		var p:=edge+X*(.459-j*.194)+Y*.065
		ground_leaf(p,j,.147)
	if key.x!=-21 and key.x!=-17:return
	var corner:=edge+X*(.376 if key.x==-17 else -.376)
	acorn(corner)
	var dir:=X*(-1. if key.x==-17 else 1.)
	var run:=plant.arc(corner+dir*.06+Y*.077,corner+dir*.087+Y*.168,corner+Z*.084*side+Y*.296,corner+dir*.05+Y*.431,12)
	plant.stem(run,.008,.003,Color("617423"),.119,.36,5,.0,.081)
	for i in range(1,13):
		plant.leaflet(run[i],plant.radial(i*2.399)+Y*.144,.21+.083*i,.123-i*.002,.14)
	plant.spiral(run[10],Y,dir,1.12,.091)

func abutment(hand:float,side:float):
	# The bridge lane passes beneath two stair landings. Let the knees
	# of the retaining frame run down into the rock on either side.
	var face:=Z*side
	var out:=X*hand
	var top:=face*.537-Y*.071
	var middle:=top-out*.417
	var edge:=top+out*.428
	for i in 6:
		var p:=top+out*(i*.165-.409)-Y*.526
		var c:=Color("98573c").lightened(plant.rand(.0,.096))
		board(p-face*.008,Vector3(.162,1.154,.083),c,OAK)
	for base in [edge,middle]:
		board(base-Y*.524+face*.046,Vector3(.086,1.203,.128),"743921",OAK)
		for h in [.016,.196,1.018]:
			board(base-Y*h+face*.048,Vector3(.094,.047,.139),BRONZE,BRASS)
			pin(base-Y*h+face*.11,base-Y*h+face*.125,.013,GOLD,BRASS)
	board(top+face*.096-Y*.176,Vector3(.998,.101,.078),"ae6741",OAK)
	board(top+face*.084-Y*.978,Vector3(.997,.144,.081),"a36941",OAK)
	board(top+face*.059,Vector3(.999,.147,.104),"8e5236",OAK)
	board(top+face*.087+Y*.064,Vector3(.993,.023,.064),GOLD,BRASS)
	for i in 2:
		var a:=top+face*.091-Y*.196+out*(.261-i*.549)
		var b:=a-out*(.176-.334*i)-Y*.747
		pin(a,b,.051,"7a422a",OAK,.047,6)
	for i in 6:
		var a:=top+X*(i*.176-.427)+face*.104+Y*.077
		if i==2:continue
		var start:=plant.rand(.148,.503)
		plant.fringe(a,start,face,X)
		if (i+int(hand))%2==0:
			var b:=a-Y*plant.rand(.366,.839)+face*.039
			var vine:=plant.arc(a,a+face*.141+Y*.07,b+Y*.138+X*.061,b,15)
			plant.stem(vine,.006,.002,Color("417339"),start,.613,5,.0,.489)
			for j in range(1,16):
				var drift:=X*(1. if j%2 else -1.)+face*.47
				var wake:=start+plant.length_of(vine.slice(0,j+1))/.613
				plant.leaflet(vine[j],drift+Y*(.184-.027*j),wake,plant.rand(.08,.154),.476*j/15.)
				if j in [4,7,9]:plant.daisy(vine[j]+face*.025,wake+.037,.052,Color("fbdb96"),.477*j/15.)
		plant.rose(a,start+.331,plant.rand(.067,.134),Color("ffdd99"))

func ground_leaf(p:Vector3,j:int,r:float):
	for h in 6:
		var d:=plant.radial(h*2.399+float(j))
		var color:=Color(plant.pick(plant.LEAF_COLORS))
		plant.blade(p,(d+Y*plant.rand(.097,.631))*plant.rand(.049,r),r*.211,color,.193+j*.071,.477,1,.199,.229,3)

func acorn(p:Vector3):
	turn(p,[.11,.0,.109,.071,.082,.11,.066,.391,.092,.399,.091,.433],"93502d",OAK,14)
	for i in 4:rim(p+Y*(.249+i*.022),.078,.012,"e3bf7d",OAK,I,18)
	for h in [.117,.226,.348,.418]:rim(p+Y*h,.081,.009,BRONZE,BRASS,I,18)
	turn(p,[.125,.405,.134,.426,.134,.441,.096,.446,.053,.474,.0,.479],BRONZE,BRASS,22)
	# A hand-blown shade, protected by a tulip of brass ribs.
	turn(p,[.0,.453,.056,.462,.086,.491,.103,.532,.104,.582,.098,.62,.078,.641,.0,.647],"ffd374",NUT,23)
	for j in 6:
		var d:=X.rotated(Y,j*TAU/6.)
		var last:=p+Y*.453
		for x in [Vector2(.058,.462),Vector2(.088,.491),Vector2(.105,.532),Vector2(.106,.582),Vector2(.097,.627)]:
			var stop:Vector3=p+d*x.x+Y*x.y
			pin(last,stop,.0053,GOLD,BRASS)
			last=stop
	turn(p,[.0,.603,.13,.606,.132,.621,.108,.67,.073,.693,.034,.701,.0,.706],"784321",BRASS,21)
	rim(p+Y*.608,.127,.007,GOLD,BRASS,I,21)
	for j in 3:
		var count:=16-j*3
		for i in count:
			var turn0:=Basis(Y,(i+.5*j)*TAU/count)
			var at:=p+turn0.z*(.116-j*.021)+Y*(.627+j*.024)
			bead(at,Vector3(.046,.056,.03),["bc7334","d9924d","e19c47"][j],BRASS,turn0*Basis(X,.52+.18*j),7,4)
	pin(p+Y*.686,p+Y*.759+X*.047,.017,"804024",OAK,.009)
	ground_leaf(p+Y*.718+X*.023,7,.131)

# Horizontal seams disappear into the hillside. The boulders are
# superellipsoids with a dented shoulder and a gently inclined top.
func bedrock(p:Vector3,dims:Vector3,tone:Color,mossy:=true):
	const M=19
	var seed_value:=plant.rand(.0,TAU)
	var skew:=plant.rand(-.12,.19)
	for j in 8:
		var rise:=j/7.
		var angle:=lerpf(-.21,PI*.5,rise)
		var h:=sin(angle)
		var fall:=pow(maxf(.0,cos(angle)),.867)
		for i in M:
			var a:=i*TAU/M
			var u:=plant.radial(a)
			var r:=.976+.086*cos(3.*a+seed_value)+.05*sin(6.*a-seed_value)
			var pt:=u*r*fall+Y*(h+skew*fall*u.x)
			var norm:=((u*fall+Y*maxf(.018,h))/dims-X*skew).normalized()
			var c:=tone.darkened(.201*(1.-h)+.036*sin(5.*a))
			paint(c,LICHEN if mossy else KNOLL)
			put(p+pt*dims,norm,Vector2(angle,seed_value))
			if not j:continue
			var k:=n-1
			var l:=k-i+(i+1)%M
			stitch(k-M,l-M,k,l)

func stepping_stones(v:int):
	for i in 3:
		var p:=Z*(i-1)*.334+X*(.077*sin((i+v)*2.43))-Y*.012
		bedrock(p,Vector3(.319-.037*((v+i)%3),.046,.165),Color("ceae79"),false)
		for hand in [-1.,1.]:
			var tip:Vector3=p+X*.326*hand+Y*.012
			ground_leaf(tip,i,.098)
			plant.grass(tip,.423+i*.04,.108,7)
			if v%2==0 or hand>0:plant.rose(tip,.671+i*.151,plant.rand(.097,.174),Color("fff4c4"))

func fern(base:Vector3,start:float,scale_m:float,nodes:int):
	for j in nodes:
		var d:=plant.radial(j*2.399+scale_m)
		var tip:=base+(d*plant.rand(.171,.324)+Y*plant.rand(.127,.271))*scale_m
		var path:=plant.arc(base,base+Y*.195*scale_m,tip+(Y*.087-d*.077)*scale_m,tip,8)
		var born:=start+j*.044
		plant.stem(path,.005,.002,Color("90a332"),born,.389,4,.0,.53)
		for i in range(2,9):
			var delay0:=born+plant.length_of(path.slice(0,i+1))/.389
			var len0:=scale_m*(.108-i*.009)
			for hand in [-1.,1.]:
				var u:Vector3=d.rotated(Y,1.019*hand)+Y*(.513-.082*i)
				var c:=Color("4b7d24").lerp(Color("adc845"),i/8.)
				plant.blade(path[i],u*len0,len0*.256,c,delay0,.477,1,.193,.543,2,Vector3.ZERO,.53*i/8.,.32)

func woodland(v:int):
	var side:=plant.radial(1.723*v)
	var off:=side*plant.rand(.189,.266)
	var r:=plant.rand(.114,.238)
	bedrock(off-Y*.01,Vector3(r,r*.674,r*.833),Color(["947560","a58c6a","978687","b09a75"][v%4]))
	for j in 3:
		var p:=off+plant.radial(v+j*2.4)*r*1.018
		var w:=plant.rand(.041,.071)
		bedrock(p-Y*.008,Vector3(w,w*.73,w*.839),Color("977f6a"))
		ground_leaf(p,j,.1)
	fern(-off,.113,plant.rand(.823,1.159),5)
	plant.thicket(-side*.184+side.cross(Y)*.18,.414,.218)
	plant.spire(off*.44+side.cross(Y)*.183,.236,.384)
	for j in 3:
		var root:=side.cross(Y)*(-.22-.038*j)-off*(j*.547)
		plant.rose(root,.276+j*.109,plant.rand(.139,.301),Color("fff5c4" if v%2==0 else "f9b9e7"))

# The cross-section follows the spine round its bends, preserving a ridge
# down the centre of each exposed, tapering root instead of stacked cones.
func limb(path:PackedVector3Array,r0:float,r1:float,wood:int,facets:int):
	var across:=X
	var tip:=path.size()-1
	for j in path.size():
		var t0:=float(j)/tip
		var tangent:=path[maxi(0,j-1)].direction_to(path[mini(tip,j+1)])
		if absf(across.dot(tangent))>.991:across=Z
		across=(across-tangent*across.dot(tangent)).normalized()
		var other:=tangent.cross(across)
		for i in facets:
			var a:=TAU*i/facets
			var r:=lerpf(r0,r1,sqrt(t0)*.298+t0*.702)*(.97+.06*sin(a*3.612-t0*.75))
			var norm:Vector3=across*cos(a)+other*sin(a)
			var along:=norm
			if wood==BARK:along.y*=1.39
			var tint:=Color("885435" if wood==BARK else "604339").lightened(.059*maxf(norm.y,.0))
			paint(tint,wood)
			put(path[j]+along*r,norm,Vector2(a,t0))
			if j==0:continue
			var k:=n-1
			var l:=k-i+(i+1)%facets
			stitch(k-facets,l-facets,k,l)

func rootstock(v:int):
	for i in 5:
		var d:=plant.radial(i*1.257+v)
		var tip:=d*plant.rand(.384,.466)-Y*.036
		var path:=plant.arc(Y*.082,d*.129+Y*.047,tip*.81+d.cross(Y)*.166+Y*.041,tip,9)
		limb(path,.078,.012,BARK,7)
		for j in [3,5,7]:
			var side:=d.rotated(Y,1.7*j)
			var p:=path[j]
			var end:=p+side*.136-Y*.037
			limb(plant.arc(p,p+side*.062,end+Y*.041,end,4),.027,.003,BARK,5)
		ground_leaf(tip*.882+Y*.022,i,.124)
	var side:=plant.radial(v*2.4)
	var h:=plant.rand(.724,1.377)
	var a:=O-Y*.062
	var b:=side*.22+Y*h
	var wood:=plant.arc(a,Y*h*.338-side*.161,b-side*.128-Y*h*.21,b,10)
	limb(wood,.088,.024,SNAG,9)
	for j in 5:
		var dir:=plant.radial(1.7*v+j*2.4)
		var base:=wood[j+4]
		var end:=base+dir*plant.rand(.216,.431)+Y*plant.rand(.212,.508)
		var fork:=plant.arc(base,base+dir*.17,end-dir*.14-Y*.231,end,6)
		limb(fork,.037,.005,SNAG,6)
		for i in 2:
			var joint:=fork[i+3]
			var to:=dir.rotated(Y,.98-i*1.96)
			limb([joint,joint+to*.096+Y*.072,joint+to*.137+Y*plant.rand(.138,.277)],.019,.003,SNAG,5)
	fern(side*.273,.241,.841,3)
	for j in 3:
		var p:=-side*.31+side.cross(Y)*(j-1)*.073
		plant.rose(p,.398+j*.133,.176,Color("f9d474"))
