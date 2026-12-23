extends "res://world/cottage.gd"
## A tower on the footprint of a house. The same shell stands in both lives.
## In the dead city it is a sooty factory block hung with rusted sheet, pipes,
## ducts and smokestacks. When it wakes those draw back into the walls, and
## planted terraces, glass domes and sun panels come out in their place.
const PALE=["f4eddd","efe3cd","ebe8dc","f1ddcb","e2e8dc"]
const RUST=["8a4526","74381f","9c5a30","5b4338","6e5a49"]
# Each works bought its sheeting from someone else: bare zinc, old green paint,
# old blue paint, tar, or whatever had already rusted.
const SHEETS=[RUST,["8b8f90","72787b","a09c92","5f6668","7d6a5c"],["5f6f5a","4d5c4c","77806a","6b5a48","465049"],
	["55697a","465666","6f7d86","6a5546","3f4a55"],["3f3b3a","4c4643","5a4d45","353335","6a5a4c"],["a88a5a","8d7148","b59a6c","6e5a49","7a5236"]]
var sheets:=RUST
const FLOOR=1.08
const BASE=1.72
const LIP=.17
const STUCCO=41
const ROOM=42
const FALL=43
const OLD=-1.
const NEW=1.
var top:=.0
var ledges:=[]
## Where plants go once the building wakes: [place, kind].
var gardens:=[]
var yard:=RandomNumberGenerator.new()
var foot:=.0
## How far out from the plan the factory sheeting hangs.
var skin:=-.1
var trim:Color

func put(p:Vector3,normal:Vector3,st:=Vector2.ZERO):
	super.put(p,normal,st if finish==ROOM or finish==FALL else Vector2(foot,.0))

func tower(face:int,across:int,along:int,storeys:int,detail:=true)->Array:
	style=face
	full=detail
	rng.seed=face*1547+across*71+along*3409+storeys*913
	yard.seed=rng.seed+5
	pigment=PALE[rng.randi()%PALE.size()]
	trim=Color(pigment).lightened(.22)
	w=across-.22
	d=along-.22
	h=BASE
	var small:=minf(w,d)
	var look:=rng.randi()%3
	var r:float=[.3,.16,.47][look]*small
	street_floor(across,along)
	var size:=Vector2(w,d)
	var floors:=storeys
	var step:=storeys-maxi(1,storeys/3) if storeys>=4 and small>2.5 else storeys
	var y:=BASE
	ledge(y,size,r,.13)
	for f in floors:
		if f==step:
			roof_garden(y,size,r,size-Vector2.ONE*.95)
			if small>2.5: cascade(y,size-Vector2.ONE*.95,(floors-step)*FLOOR)
			size-=Vector2.ONE*.95
			r=minf(r,minf(size.x,size.y)*.46)
			ledge(y+.06,size,r,-.12)
		# Floors breathe in and out, so the terraces are never one flat stack.
		var out:=.13 if f==floors-1 else .1+.07*sin(f*1.9+face)
		storey(y,size,r,look,f)
		y+=FLOOR
		ledge(y,size,r,out)
	top=y
	roof_garden(y,size,r,Vector2.ZERO)
	crown(size,r)
	pipes(Vector2(w,d),[.3,.16,.47][look]*small,BASE+step*FLOOR)
	delay=.0
	return [take(),flowers,top,ledges,gardens]

# ── Rounded plans ──

func ring(size:Vector2,r:float,o:float)->Array:
	var out:=[]
	var steps:=6 if full else 3
	var arc_length:=.0
	var last:=Vector3.INF
	for q in 4:
		var cx:float=(size.x*.5-r)*(1. if q<2 else -1.)
		var cz:float=(size.y*.5-r)*(1. if q==0 or q==3 else -1.)
		for i in steps+1:
			var a:=PI*.5*(q+i/float(steps))
			var v:=Vector3(sin(a),.0,cos(a))
			var p:=Vector3(cx,.0,cz)+v*(r+o)
			if last!=Vector3.INF: arc_length+=p.distance_to(last)
			last=p
			out.append([p,v,arc_length])
	var first:Array=out[0]
	out.append([first[0],first[1],arc_length+last.distance_to(first[0])])
	return out

# Carries a profile of [outwards, height] pairs round the plan.
func shell(size:Vector2,r:float,profile:Array,c,kind:int,base:=.0):
	paint(c,kind)
	for j in profile.size()-1:
		var a:Array=profile[j]
		var b:Array=profile[j+1]
		var low:=ring(size,r,a[0])
		var high:=ring(size,r,b[0])
		var rise:=Vector2(b[1]-a[1],a[0]-b[0]).normalized()
		for i in low.size():
			var v:Vector3=low[i][1]*rise.x+Y*rise.y
			put(low[i][0]+Y*a[1],v,Vector2(base,low[i][2]))
			put(high[i][0]+Y*b[1],v,Vector2(base,low[i][2]))
			if i: stitch(n-4,n-3,n-2,n-1)

func lid(size:Vector2,r:float,o:float,y:float,c,kind:int,up:=1.):
	paint(c,kind)
	var edge:=ring(size,r,o)
	put(Y*y,Y*up)
	var middle:=n-1
	for i in edge.size():
		put(edge[i][0]+Y*y,Y*up)
		if i:
			t.add_index(middle)
			t.add_index(n-1 if up>.0 else n-2)
			t.add_index(n-2 if up>.0 else n-1)

func around(size:Vector2,r:float,o:float)->float:
	return 2.*(size.x+size.y-4.*r)+TAU*(r+o)

# A place on the plan's edge, facing out, a distance s along it.
func spot(size:Vector2,r:float,o:float,s:float)->Transform3D:
	var runs:=[size.x-2.*r,size.y-2.*r,size.x-2.*r,size.y-2.*r]
	var bend:=PI*.5*(r+o)
	s=fposmod(s,around(size,r,o))
	for q in 4:
		var wall:=Basis(Y,PI*.5*q)
		var deep:float=(size.y if q%2==0 else size.x)*.5
		if s<=runs[q]: return Transform3D(wall,wall*Vector3(s-runs[q]*.5,.0,deep+o))
		s-=runs[q]
		if s<=bend:
			var turned:=Basis(Y,PI*.5*q+s/(r+o))
			return Transform3D(turned,wall*Vector3(runs[q]*.5,.0,deep-r)+turned.z*(r+o))
		s-=bend
	return Transform3D(I,Z*size.y*.5)

# ── Floors ──

# The edge of a floor: a slab with a deep planted lip all the way round.
func ledge(y:float,size:Vector2,r:float,o:float):
	shell(size,r,[[-.34,y-.09],[o-.05,y-.09],[o,y-.05],[o,y+LIP-.02],[o-.02,y+LIP],[o-.06,y+LIP],[o-.075,y+.1]],trim,STUCCO)
	shell(size,r,[[o-.07,y+.11],[o-.25,y+.11]],"5d4030",OAK)
	shell(size,r,[[o-.25,y+.12],[-.36,y+.12]],Color(pigment).darkened(.1),STUCCO)
	var long:=around(size,r,o)
	var count:=maxi(4,roundi(long/.74))
	var pinks:=yard.randi()%3
	for i in count:
		var here:=spot(size,r,o-.1,(i+.5)*long/count)
		if yard.randf()<.86:
			var pink:=posmod(i+pinks,4)==0 or yard.randf()<.12
			# A straight trough would stick out over a tight corner.
			var bent:=spot(size,r,o-.1,(i+.5)*long/count-.36).basis.z.angle_to(spot(size,r,o-.1,(i+.5)*long/count+.36).basis.z)
			if bent>.5: here.basis=here.basis*Basis.from_scale(Vector3(.55 if bent<1.2 else .4,1.,1.))
			gardens.append([here.translated_local(Vector3(.0,y+.12,-.02)),"blossom" if pink else "curtain"])
			for k in 3: ledges.append([here*Vector3((k-1)*.24,y+.15-.05*absf(sin(i*2.+k)),.07),.15+.03*sin(i*3.+k*2.),here.basis.z,pink and k==1])

func storey(y:float,size:Vector2,r:float,look:int,f:int):
	var inset:=-.27
	var high:=y+FLOOR-.08
	shell(size,r,[[inset,y+.1],[inset,high]],"8fb6bd",ROOM,y+.1)
	var long:=around(size,r,inset)
	var bays:=maxi(6,roundi(long/.56))
	var pier:=.05 if look==0 else .15 if look==1 else .035
	for i in bays:
		var here:=spot(size,r,inset,i*long/bays)
		var old:=frame
		frame=old*here
		if full or i%2==0: board(Vector3(.0,(y+high)*.5,.03),Vector3(pier,high-y,.09 if look!=1 else .17),trim if look==1 else IRONWORK,STUCCO if look==1 else IRON)
		if full:
			pass
		frame=old
		if look==1: hood(size,r,inset,i*long/bays,long/bays,high)
	# Sills and glazing bars follow the bend of the wall.
	if full:
		shell(size,r,[[inset,y+.11],[inset+.07,y+.11],[inset+.07,y+.2],[inset,y+.21]],trim,STUCCO)
		if look!=1: shell(size,r,[[inset,y+.74],[inset+.035,y+.74],[inset+.035,y+.77],[inset,y+.77]],IRONWORK,IRON)
	# Round columns carry the slab above, out by the planting.
	if look!=1:
		delay=NEW
		foot=y
		var posts:=maxi(4,roundi(around(size,r,-.1)/1.5))
		for i in posts:
			var here:=spot(size,r,-.13,(i+.25)*around(size,r,-.13)/posts)
			turn(here.origin+Y*y,[.085,.1,.052,.2,.046,FLOOR*.55,.055,FLOOR-.26,.13,FLOOR-.085],trim,STUCCO,10 if full else 6)
	rail(y,size,r)
	delay=OLD
	foot=y
	cladding(y,size,r,f)
	delay=.0
	foot=.0

# The arched head of a window bay, cut through a wall with real depth.
func hood(size:Vector2,r:float,o:float,from:float,wide:float,high:float):
	paint(trim,STUCCO)
	var half:=wide*.5-.075
	var steps:=8 if full else 4
	for i in steps:
		var a:=PI*i/steps
		var b:=PI*(i+1)/steps
		var here:=spot(size,r,o,from+wide*.5-half*cos(a))
		var next:=spot(size,r,o,from+wide*.5-half*cos(b))
		var p:=here.origin+here.basis.z*.11+Y*(high-.3+.26*sin(a))
		var q:=next.origin+next.basis.z*.11+Y*(high-.3+.26*sin(b))
		quad(p,Vector3(p.x,high,p.z),q,Vector3(q.x,high,q.z))
		quad(p-here.basis.z*.12,p,q-next.basis.z*.12,q)

func rail(y:float,size:Vector2,r:float):
	if not full: return
	delay=NEW
	foot=y
	var long:=around(size,r,-.09)
	var count:=roundi(long/.2)
	var last:=spot(size,r,-.09,.0).origin
	for i in range(1,count+1):
		var here:=spot(size,r,-.09,i*long/count).origin
		pin(last+Y*(y+.42),here+Y*(y+.42),.013,GOLD,BRASS,-1.,5)
		if i%2: pin(here+Y*(y+.12),here+Y*(y+.42),.007,GOLD,BRASS,-1.,4)
		last=here

# What the factory years bolted on: sheet over the windows, ducts and fans.
func cladding(y:float,size:Vector2,r:float,f:int):
	var long:=around(size,r,skin)
	var bays:=maxi(4,roundi(long/.92))
	var old:=frame
	for i in bays:
		var luck:=rng.randf()
		frame=old*spot(size,r,skin,(i+.5)*long/bays)
		var c:=Color(sheets[rng.randi()%sheets.size()])
		if luck<.5:
			var tall:=FLOOR-.24 if luck<.34 else .48
			var tilt:=Basis(Z,rng.randf_range(-.05,.05))
			board(Y*(y+.17+tall*.5),Vector3(.84,tall,.03),c,IRON,tilt)
			if full:
				for j in 7: board(Vector3((j-3)*.125,y+.17+tall*.5,.026),Vector3(.045,tall,.03),c.lightened(.05),IRON,tilt)
				for x in [-.38,.38]: board(Vector3(x,y+.2+tall*.5,.045),Vector3(.05,tall,.03),IRONWORK,IRON)
		elif luck<.66:
			# A vent box with a dead fan.
			board(Vector3(.0,y+.52,.09),Vector3(.56,.5,.3),c.lightened(.08),IRON)
			var facing:=Basis(X,PI*.5)
			turn(Vector3(.0,y+.52,.24),[.2,.0,.2,.03,.165,.03,.165,-.03],IRONWORK,IRON,14 if full else 7,facing)
			if full:
				for j in 4: board(Vector3(.0,y+.52,.235),Vector3(.3,.07,.012),"4a4039",IRON,Basis(Z,j*PI*.25))
		elif luck<.78:
			# A duct that climbs past the floor.
			board(Vector3(.0,y+FLOOR*.5,.11),Vector3(.26,FLOOR,.24),c.lightened(.1),IRON)
			if full:
				for j in 3: board(Vector3(.0,y+.16+j*.36,.11),Vector3(.31,.045,.29),IRONWORK,IRON)
	frame=old

func pipes(size:Vector2,r:float,high:float):
	delay=OLD
	foot=.0
	var long:=around(size,r,.05)
	for i in 3+rng.randi()%3:
		var here:=spot(size,r,.045,rng.randf()*long)
		var c:=Color(sheets[rng.randi()%sheets.size()])
		var thick:=rng.randf_range(.032,.055)
		var end:=rng.randf_range(.55,1.)*high
		pin(here.origin+Y*.04,here.origin+Y*end,thick,c,IRON,-1.,8 if full else 5)
		pin(here.origin+Y*end,here.origin+Y*(end+.04)-here.basis.z*.4,thick,c,IRON,-1.,8 if full else 5)
		if not full: continue
		for j in floori(end/.9): turn(here.origin+Y*(.4+j*.9),[thick,.0,thick*1.6,.0,thick*1.6,.05,thick,.05],IRONWORK,IRON,8)
		if i%2: turn(here.origin+Y*.95+here.basis.z*.08,[.09,.0,.09,.018,.065,.018,.065,.0],"a5322a",IRON,12,Basis(here.basis.x,PI*.5)*here.basis)
	# One main runs right round the block.
	var y:=BASE+.3
	var last:=spot(size,r,.12,.0).origin
	var count:=36 if full else 16
	for i in range(1,count+1):
		var p:=spot(size,r,.12,i*around(size,r,.12)/count).origin
		pin(last+Y*y,p+Y*y,.05,"7b4a30",IRON,-1.,7 if full else 5)
		last=p
	delay=.0

# ── Street and roof ──

func street_floor(across:int,along:int):
	var size:=Vector2(w,d)
	shell(size,.14,[[-.2,.0],[-.2,BASE-.1]],"8fb6bd",ROOM,.02)
	shell(size,.14,[[.03,.0],[.03,.14],[.0,.17],[-.2,.17]],Color(pigment).darkened(.28),STUCCO)
	for i in 4:
		var wall:=Basis(Y,PI*.5*i)
		var count:=across if i%2==0 else along
		var wide:float=w if i%2==0 else d
		var bay:=(wide-.1)/count
		frame=Transform3D(wall,wall.z*(d if i%2==0 else w)*.5)
		var door:=count/2 if i==0 else -1
		for j in count+1: board(Vector3(-wide*.5+.05+j*bay,BASE*.5-.03,-.09),Vector3(.17,BASE-.06,.2),trim,STUCCO)
		for j in count:
			var x:=-wide*.5+.05+j*bay
			vault(x+.085,bay-.17)
			if j==door:
				board(Vector3(x+bay*.5,.6,-.15),Vector3(.5,1.18,.06),MATERIALS[style][1],ENAMEL)
				board(Vector3(x+bay*.5,.78,-.11),Vector3(.34,.62,.02),GLASS,PANE)
				if full:
					bead(Vector3(x+bay*.5+.19,.58,-.09),Vector3(.045,.045,.045),GOLD,BRASS)
					board(Vector3(x+bay*.5,.03,-.06),Vector3(.62,.06,.22),trim,STUCCO)
			elif full:
				for k in range(1,3): board(Vector3(x+bay*k/3.,.75,-.17),Vector3(.03,1.2,.04),IRONWORK,IRON)
				board(Vector3(x+bay*.5,.24,-.13),Vector3(bay-.17,.14,.12),trim,STUCCO)
			if full and i==0 or full and j%2==0:
				flowers.append([frame*Vector3(x+bay*.5+(.0 if j!=door else .34),.19 if j==door else .33,-.03),wall.z])
			if j!=door:
				delay=OLD
				foot=.0
				if rng.randf()<.6:
					# A dented roller shutter, down for good.
					var c:=Color(sheets[rng.randi()%sheets.size()])
					var drop:=rng.randf_range(.5,1.05)
					board(Vector3(x+bay*.5,1.25-drop*.5,-.07),Vector3(bay-.16,drop,.04),c,IRON)
					if full:
						for k in floori(drop/.09): board(Vector3(x+bay*.5,1.23-k*.09,-.045),Vector3(bay-.17,.035,.03),c.lightened(.07),IRON)
				delay=.0
	for i in 4:
		if yard.randf()<.75:
			var wall:=Basis(Y,PI*.5*i)
			gardens.append([Transform3D(wall*Basis.from_scale(Vector3(.8,1.45,1.)),wall*Vector3((w if i%2==0 else d)*.5-.1,.05,(d if i%2==0 else w)*.5+.02)),"climber"])
	frame=Transform3D.IDENTITY

func vault(x:float,wide:float):
	paint(trim,STUCCO)
	var steps:=12 if full else 6
	var spring:=1.16
	for i in steps:
		var a:=PI*i/steps
		var b:=PI*(i+1)/steps
		var p:=Vector3(x+wide*.5*(1.-cos(a)),spring+.36*sin(a),.0)
		var q:=Vector3(x+wide*.5*(1.-cos(b)),spring+.36*sin(b),.0)
		quad(p,Vector3(p.x,BASE-.06,.0),q,Vector3(q.x,BASE-.06,.0))
		quad(p-Z*.19,p,q-Z*.19,q)

func roof_garden(y:float,size:Vector2,r:float,hole:Vector2):
	lid(size,r,-.1,y+.125,Color(pigment).darkened(.08),STUCCO)
	for j in 5+int(size.x*size.y*1.3):
		var at:=Vector3(yard.randf_range(-.4,.4)*size.x,y+.12,yard.randf_range(-.4,.4)*size.y)
		if hole!=Vector2.ZERO and absf(at.x)<hole.x*.5+.2 and absf(at.z)<hole.y*.5+.2: continue
		if hole==Vector2.ZERO and Vector2(at.x,at.z).length()<minf(size.x,size.y)*.34: continue
		var big:=yard.randf_range(.7,1.35)
		ledges.append([at+Y*.3*big,.34*big,Y,yard.randf()<.15])
		gardens.append([Transform3D(Basis(Y,yard.randf()*TAU).scaled(Vector3.ONE*big),at),"shrub"])

# Water from the high garden down to the terrace below.
func cascade(y:float,size:Vector2,drop:float):
	delay=NEW
	foot=y
	var at:=size.y*.5+.18
	paint("bfeaf2",FALL)
	var rows:=12
	for j in rows+1:
		var u:=j/float(rows)
		var p:=Vector3(.0,y+drop+.2-u*(drop+.05),at+.16*sin(minf(1.,u*3.)*PI*.5))
		for k in 5:
			var x:=(k/4.-.5)*(.5+.14*u)
			put(p+Vector3(x,.0,.05*cos((k/4.-.5)*PI)),(Z+X*x).normalized(),Vector2(k/4.,u*(drop+.05)))
			if j and k: stitch(n-7,n-6,n-2,n-1)
	board(Vector3(.0,y+drop+.19,at-.02),Vector3(.68,.05,.3),trim,STUCCO)
	turn(Vector3(.0,y+.12,at+.2),[.42,.0,.44,.1,.38,.1,.36,.05,.0,.05],trim,STUCCO,18)
	turn(Vector3(.0,y+.12,at+.2),[.37,.075,.0,.075],"7fd3df",FALL,18)
	delay=.0
	foot=.0

func crown(size:Vector2,r:float):
	var small:=minf(size.x,size.y)
	var y:=top+.12
	var kind:=rng.randi()%3
	delay=NEW
	foot=y
	if kind==0 or small<1.5:
		dome(Y*y,small*.3)
	elif kind==1:
		# Sun panels on a light frame, tipped to the south.
		var tilt:=Basis(X,.42)
		for i in 2:
			for j in 2:
				var p:=Vector3((i-.5)*small*.31,y+.62,(j-.5)*small*.33)
				board(p,Vector3(small*.29,.035,small*.27),"1d3f66",ENAMEL,tilt)
				board(p-Y*.02,Vector3(small*.31,.025,small*.29),"e8edf0",IRON,tilt)
				if full:
					for k in range(1,4): board(p+tilt*Vector3((k/4.-.5)*small*.29,.02,.0),Vector3(.01,.006,small*.27),"9fc4dc",IRON,tilt)
					for k in range(1,3): board(p+tilt*Vector3(.0,.02,(k/3.-.5)*small*.27),Vector3(small*.29,.006,.01),"9fc4dc",IRON,tilt)
				pin(Vector3(p.x,y,p.z),p,.028,trim,STUCCO,-1.,8)
	else:
		# An open ring on white ribs, for vines to climb.
		var wide:=small*.33
		for i in 8:
			var v:=Vector3(sin(i*TAU/8.),.0,cos(i*TAU/8.))
			var last:=v*wide+Y*y
			for j in range(1,8):
				var a:=j*PI*.5/9.
				var p:=v*wide*cos(a)+Y*(y+.95*sin(a))
				pin(last,p,.036,trim,STUCCO,-1.,8 if full else 5)
				last=p
			if yard.randf()<.8: gardens.append([Transform3D(Basis(Y,i*TAU/8.),v*wide*.82+Y*(y+.62)),"blossom"])
			ledges.append([v*wide*.84+Y*(y+.6),.17,v,i%2==0])
		rim(Y*(y+.93),wide*.36,.04,GOLD,BRASS,I,20)
	# Two smokestacks and a tank stood here before.
	delay=OLD
	foot=y
	for i in 2:
		var p:=Vector3((i-.5)*small*.46,y-.05,small*(.12-.26*i))
		var tall:=rng.randf_range(1.3,2.5)
		var wide:=rng.randf_range(.13,.19)
		turn(p,[wide*1.35,.0,wide*1.3,.1,wide,.16,wide*.86,tall,wide*1.08,tall+.02,wide*1.08,tall+.11,wide*.72,tall+.11,wide*.7,tall-.3],"5e4a40",IRON,16 if full else 8)
		for j in 3: turn(p+Y*(tall*(.5+.17*j)),[wide*.97-.02*j,.0,wide*.95-.02*j,.13],"8f3326" if j%2==0 else "b3a593",IRON,16 if full else 8)
	var tank:=Vector3(-small*.16,y-.04,small*.27)
	turn(tank,[.26,.0,.26,.5,.2,.58,.0,.61],"7a4a2f",IRON,16 if full else 8)
	if full:
		for j in 3: rim(tank+Y*(.08+j*.19),.262,.012,IRONWORK,IRON,I,16)
		pin(tank+Y*.3,Vector3(small*.2,y+.26,-small*.1),.04,"8a5233",IRON)
	delay=.0
	foot=.0

func dome(at:Vector3,wide:float):
	turn(at,[wide*1.16,.0,wide*1.16,.14,wide*1.06,.17,wide*1.06,.36,wide*1.12,.38,wide*1.12,.43,wide,.45],trim,STUCCO,24 if full else 12)
	var profile:=[]
	for i in 9:
		var a:=i*PI/16.
		profile.append_array([wide*cos(a),.44+wide*.92*sin(a)])
	turn(at,profile,"a9dce0",PANE,24 if full else 12)
	for i in 8 if full else 4:
		var v:=X.rotated(Y,i*TAU/(8. if full else 4.))
		var last:=at+v*wide*1.01+Y*.44
		for j in range(1,9):
			var a:=j*PI/16.
			var p:=at+v*wide*1.01*cos(a)+Y*(.44+wide*.93*sin(a))
			pin(last,p,.017,GOLD,BRASS,-1.,5)
			last=p
	turn(at+Y*(.44+wide*.9),[.07,.0,.075,.06,.03,.1,.045,.16,.0,.3],GOLD,BRASS,10)
