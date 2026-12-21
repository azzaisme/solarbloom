extends "res://plants/sprout.gd"
## Old wood survives the drought. Sap travels along the trunk into each
## bough, then the new twigs reach for daylight and open the year's leaves.
const HEART=Color("835038")
const BARK=Color("664032")
const MOSS=Color("739637")
var flowers:=PackedVector3Array()
var living:=0

func tuft(p:Vector3,axis:Vector3,t:float,hue:Color,air:float,s:=1.):
	for l in 5:
		var v:Vector3=axis.lerp(radial(l*2.4+t),rand(.38,.92))+UP*rand(-.46,.7)
		var d:=v.normalized()*rand(.144,.283)*s
		var tint:=hue.lightened(rand(.0,.107)).darkened(rand(.0,.186))
		blade(p,d,d.length()*.363,tint,t+rand(.0,.226),rand(.5,1.09),1,.274,air+.44,4,Vector3.ZERO,air,.54)
		living+=1

func flowers_at(p:Vector3,t:float,air:float):
	flowers.append(p)
	for l in 5:
		var dir:=radial(l*TAU/5.+t)
		blade(p,(dir+UP*.327)*.073,.042,Color("ffd689") if l%2 else Color("fff4ca"),t+.04*l,.64,2,-.209,air+.103,4,Vector3.ZERO,air,.97)
	blade(p,UP*.054,.034,Color("f8ac3b"),t+.342,.6,2,.025,air+.1,4,Vector3.ZERO,air)

func raceme(p:Vector3,t:float,v:Vector3):
	var down:=rand(.446,1.23)
	var vine:=arc(p,p+v*.29+UP*.065,p+v*.184-UP*down*.42,p+v*rand(.066,.213)-UP*down,12)
	stem(vine,.012,.002,MOSS,t,.931,5,.45,1.)
	var age:=t
	for i in range(1,vine.size()):
		age+=vine[i].distance_to(vine[i-1])/.931
		var way:Vector3=v.rotated(UP,2.4*i)
		var air:=.45+.55*i/12.
		blade(vine[i],way*.103-UP*.182,.054,Color("95aa3c"),age,.56,1,.1,air+.25,4,Vector3.ZERO,air)
		if i in [4,8,10,12]: flowers_at(vine[i],age+.379,air)

func fan(p:Vector3,dir:Vector3,t:float,hue:Color):
	var l:=rand(.428,.698)
	var tip:=p+dir*l+UP*rand(.225,.51)
	var limb:=arc(p,p+UP*.227,p+dir*l*.64+UP*.216,tip,6)
	var ready:=stem(limb,.047,.006,BARK,t,.934,9,.224,.465)
	for j in 7:
		var index:=2+j%5
		var a:=radial(j*2.4+t*1.34)
		var start:Vector3=limb[index]
		var how_far:=length_of(limb.slice(0,index+1))
		var end:=start+(dir*.42+a+UP*rand(-.75,1.11)).normalized()*rand(.264,.535)
		var eta:=stem([start,start.lerp(end,.54)+UP*.032,end],.011,.003,MOSS.darkened(.31),t+how_far/.934,.72,5,.224+.241*index/6.,.512)
		tuft(end,a,eta,hue,.512)
		if j%2==0: tuft(start,a,eta-.135,hue,.224+.241*index/6.,.894)
		if j==2 or j==5: flowers_at(end,eta+.56,.512)
	if tip.y<4.7 and tip.length()>3.43 and rand(0.,1.)<.55: raceme(tip,ready+.19,dir)

func crown(p:Vector3,dir:Vector3,rank:int,t:float):
	var col:Color=Color(pick(["9bba35","75a43c","729d2e","87ad35","6e9c39"]))
	for j in 4:
		var aim:=dir.rotated(UP,j*1.45-.85)
		var l:=rand(.367,.831)
		var end:=p+(aim*.76+dir*.526)*l+UP*rand(.244,.632)
		var bough:=arc(p,p+(aim+dir)*.27+UP*.064,end-UP*.339,end,6)
		var birth:=t+rand(.06,.437)
		stem(bough,.083,.024,BARK,birth,1.083,9,.141,.263)
		for k in 3:
			var i:=2+2*k
			var where:=bough[i]
			var twig:Vector3=aim.rotated(UP,(k-1)*1.351)
			fan(where,twig,birth+length_of(bough.slice(0,i+1))/1.083,col)
		if j%3==0 and rank<6: raceme(end,birth+1.32,aim)

func make():
	# Low buttress roots split and turn down over the rim of the old well.
	for i in 10:
		var d:=radial(i*TAU/10.+rand(-.092,.096))
		var q:=d.rotated(UP,rand(-.56,.56))
		var r:=rand(.945,1.14)
		var p:=arc(UP*1.676+d*.224,UP*.775+d*.364,UP*.345+q*.645,q*r+UP*.107,15)
		stem(p,rand(.169,.24),.084,BARK.lightened(rand(.0,.082)),STILL,1.,13)
		var end:=arc(p[14],q*(r+.176)+UP*.025,d*1.317+UP*.102,q*1.571-UP*.057,7)
		stem(end,.096,.01,BARK,STILL,1.,9)
		var lip:=p[14]+UP*.053
		var rootlet:=arc(lip,lip+q*.132,d*1.37+UP*.178,d*1.47-UP*.042,11)
		stem(rootlet,.034,.008,HEART,STILL,1.,6)
		for j in range(1,6):
			var foot:=end[j]+UP*.012
			tuft(foot,q,.617+j*.085,MOSS,.093,.698)
			if i%2==1 and j in [1,3]: flowers_at(foot+UP*.067,1.248+j*.082,.06)
		for k in 6:
			var a:=p[8+k]+q*.086+UP*.086
			tuft(a,d,.448+k*.124,MOSS,.02,.547)
	var trunk:=arc(UP*.263,Vector3(.293,1.912,-.461),Vector3(-.494,2.761,.377),UP*3.772,22)
	stem(trunk,.452,.147,HEART,STILL,1.,20)
	for i in 13:
		var lines:=PackedVector3Array()
		for j in trunk.size():
			var a:=float(j)/(trunk.size()-1)
			var v:=radial(i*TAU/13.+.92*a+.223*sin(4.423*a+float(i)))
			lines.append(trunk[j]+v*lerpf(.43,.132,a))
		stem(lines,.083,.027,HEART.darkened(rand(.02,.313)),STILL,1.,9)
		if i%3: continue
		var green:=PackedVector3Array()
		for j in lines.size():
			green.append(lines[j]+trunk[j].direction_to(lines[j])*lerpf(.079,.021,j/22.))
		stem(green,.027,.005,MOSS,.0,1.464,6)
		for j in range(1,lines.size(),2):
			var v:=trunk[j].direction_to(lines[j])
			tuft(green[j],v,length_of(green.slice(0,j+1))/1.464,MOSS,.04,.504)
	for i in 9:
		var ix:=6+2*i
		var p:Vector3=trunk[ix]
		var outward:=radial(i*2.4+.411)
		var d:=outward.rotated(UP,rand(-.54,.54))
		var reach:=lerpf(1.819,.488,i/8.)
		var end:=p+d*reach+UP*rand(.756,1.258)
		var branch:=arc(p,p+UP*.591+outward*.527,end-UP*.713-d*.009,end,14)
		stem(branch,lerpf(.206,.125,i/8.),.049,BARK,STILL,1.,12,.0,.141)
		var sap:=length_of(trunk.slice(0,ix+1))/1.464
		for j in 3:
			var n:=5+3*j
			var root:Vector3=branch[n]
			var dir:=outward.rotated(UP,(-1. if (j+i)%2 else 1.)*rand(.876,1.487))
			var tip:=root+dir*rand(.325,.633)+UP*rand(.14,.528)
			var twig:=arc(root,root+dir*.365,tip-UP*.329,tip,6)
			stem(twig,.078-.009*j,.008,BARK,STILL,1.,8,.141*n/14.,.201)
			var birth:=sap+length_of(branch.slice(0,n+1))/1.4+.338
			fan(tip,dir,birth,MOSS)
		crown(end,d,i,sap+length_of(branch)/1.4)
