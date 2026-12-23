extends "res://world/highrise.gd"
## The city's different ways of building. A neighbourhood keeps to one or two
## of them, so a street can be told from the next by its roofs and walls, in
## ruins and in leaf alike. Each has its own plan, material and skyline.
const BRICK=44
const TIMBER=45
const COPPER=46
enum {TERRACE,LOFT,GABLES,DRUMS,STACKED,SETBACK,LATTICE}
# Wall, trim, accent. Three colourways to each manner.
const COATS=[
	[["f4eddd","fffaf0","2c747e"],["f1ddcb","fff3e4","a25237"],["e2e8dc","f8faf2","4f5a32"]],
	[["a9492f","ead3ac","226558"],["8d3b30","d8c3a2","315581"],["c48a55","f0dfbf","9c3b29"]],
	[["e8b04a","fff2d8","2c5a77"],["d9705a","fff0dc","226558"],["7fb3a8","fff6e4","9c3b29"]],
	[["d98a5b","f6e2c4","2a5a77"],["e2b877","fff0d4","694735"],["c9694f","f3dcc0","396564"]],
	[["a9683a","efe6d6","2c5558"],["8a5a3c","f1ead9","a94a2c"],["c08a4c","f5eee0","41605a"]],
	[["efdcb4","fff4da","2a7a78"],["d9cbb4","f6ecd8","a8472f"],["e6c7a6","fff0dc","2f4f7a"]],
	[["dfe9e6","ffffff","4aa39a"],["e8e4d8","fffaf0","c98a3a"],["d3e2ea","f8fdff","5a7fb0"]]]
const HOUSES=["e8b04a","d9705a","7fb3a8","f2e3c2","6f97b8","c9805a","b9c48a","e6a58c"]
const DOORS=["226558","9c3b29","2a5a77","694735","396564"]
var coat:Array

# plan: manner, plus ten for each colourway, plus a hundred for each landmark.
func raise(plan:int,across:int,along:int,storeys:int,detail:=true)->Array:
	var mark:=plan/100
	var hue:=(plan/10)%10
	var manner:=plan%10
	style=(hue*3+manner)%10
	full=detail
	rng.seed=plan*1547+across*71+along*3409+storeys*913
	yard.seed=rng.seed+5
	coat=COATS[manner][hue%3]
	sheets=SHEETS[rng.randi()%SHEETS.size()]
	pigment=coat[0]
	trim=Color(coat[1])
	shutters=coat[2]
	roof=coat[2]
	w=across-.22
	d=along-.22
	h=BASE
	match manner:
		LOFT: loft(across,along,storeys,mark)
		GABLES: gables(along,storeys,mark)
		DRUMS: drums(across,along,storeys,mark)
		STACKED: stacked(across,along,storeys,mark)
		SETBACK: setback(across,along,storeys,mark)
		LATTICE: lattice(across,along,storeys,mark)
		_: terrace(across,along,storeys,mark)
	delay=.0
	frame=Transform3D.IDENTITY
	return [take(),flowers,top,ledges,gardens]

# The factory years draw back into the walls when a building wakes.
func cladding(y:float,size:Vector2,r:float,f:int):
	delay=OLD
	foot=y
	super.cladding(y,size,r,f)
	delay=.0
	foot=.0

# Creepers from the pavement up, some of them a good way.
func creep(size:Vector2,r:float,count:int,high:float):
	var long:=around(size,r,.0)
	for i in count: climb(size,r,long*(i+yard.randf()*.7)/count,minf(4.6,high*yard.randf_range(.35,.95)))

# Trailing plants along an edge, thicker in some places than in others.
func fringe(size:Vector2,r:float,o:float,y:float,chance:float,big:=.85):
	var long:=around(size,r,o)
	var count:=maxi(4,roundi(long/.62))
	var drift:=yard.randf()*TAU
	for i in count:
		if yard.randf()>chance*(.75+.5*sin(i*TAU*2./count+drift)): continue
		var here:=spot(size,r,o,(i+.5)*long/count)
		hang(Transform3D(here.basis,here.origin+Y*y),"blossom" if yard.randf()<.28 else "curtain",big*yard.randf_range(.8,1.2))

# Draws a part of the building somewhere else, plants and all.
func shifted(by:Transform3D,part:Callable):
	var old:=frame
	var g:=gardens.size()
	var l:=ledges.size()
	frame=old*by
	part.call()
	frame=old
	for i in range(g,gardens.size()): gardens[i][0]=by*gardens[i][0]
	for i in range(l,ledges.size()):
		ledges[i][0]=by*ledges[i][0]
		ledges[i][2]=by.basis*ledges[i][2]

func plant(at:Vector3,big:float,kind:="shrub"):
	gardens.append([Transform3D(Basis(Y,yard.randf()*TAU).scaled(Vector3.ONE*big),at),kind])
	ledges.append([at+Y*.28*big,.32*big,Y,kind=="blossom"])

func hang(here:Transform3D,kind:String,size:=1.):
	gardens.append([here*Transform3D(Basis.from_scale(Vector3.ONE*size),Vector3.ZERO),kind])
	ledges.append([here.origin-Y*.1,.16*size,here.basis.z,kind=="blossom"])

func climb(size:Vector2,r:float,s:float,high:float):
	var here:=spot(size,r,.03,s)
	gardens.append([Transform3D(here.basis*Basis.from_scale(Vector3(1.,high/1.08,1.)),here.origin+Y*.04),"climber"])
	for i in ceili(high/.4): ledges.append([here.origin+Y*(.2+i*.4),.17,here.basis.z,false])

# Greenery on a flat roof, kept clear of whatever stands in the middle.
func roof_plants(y:float,size:Vector2,clear:float,rich:=1.):
	for j in int((4+size.x*size.y*1.1)*rich):
		var at:=Vector3(yard.randf_range(-.41,.41)*size.x,y,yard.randf_range(-.41,.41)*size.y)
		if maxf(absf(at.x)/size.x,absf(at.z)/size.y)<clear*.5: continue
		plant(at,yard.randf_range(.6,1.3))

func terrace(across:int,along:int,storeys:int,mark:int):
	var small:=minf(w,d)
	var look:=rng.randi()%3
	var r:float=[.3,.16,.47][look]*small
	street_floor(across,along)
	var size:=Vector2(w,d)
	var step:=storeys-maxi(1,storeys/3) if storeys>=4 and small>2.5 else storeys
	var y:=BASE
	ledge(y,size,r,.13)
	for f in storeys:
		if f==step:
			roof_garden(y,size,r,size-Vector2.ONE*.95)
			if small>2.5: cascade(y,size-Vector2.ONE*.95,(storeys-step)*FLOOR)
			size-=Vector2.ONE*.95
			r=minf(r,minf(size.x,size.y)*.46)
			ledge(y+.06,size,r,-.12)
		storey(y,size,r,look,f)
		y+=FLOOR
		ledge(y,size,r,.13 if f==storeys-1 else .1+.07*sin(f*1.9+style))
	top=y
	roof_garden(y,size,r,Vector2.ZERO)
	if mark: landmark(mark,size,y+.12)
	else: crown(size,r)
	pipes(Vector2(w,d),[.3,.16,.47][look]*small,BASE+step*FLOOR)

# ── Brick lofts: heavy piers, steel windows, a cornice and a water tank ──

func loft(across:int,along:int,storeys:int,mark:int):
	var size:=Vector2(w,d)
	var r:=.07
	var long:=around(size,r,.0)
	var bays:=2*(across+along)
	street_floor(across,along)
	var y:=BASE
	shell(size,r,[[-.2,y-.12],[.05,y-.12],[.09,y-.05],[.09,y+.03],[.02,y+.08],[-.2,y+.08]],trim,STUCCO)
	var old:=frame
	for f in storeys:
		var last:=f==storeys-1
		frame=old
		var high:=y+FLOOR
		shell(size,r,[[-.21,y],[-.21,high]],"8fb6bd",ROOM,y+.1)
		shell(size,r,[[-.21,y+.06],[-.02,y+.06],[-.02,y+.24],[-.21,y+.26]],pigment,BRICK)
		shell(size,r,[[-.21,high-.13],[-.02,high-.13],[-.02,high+.07],[-.21,high+.07]],pigment,BRICK)
		if full: shell(size,r,[[-.2,y+.24],[.035,y+.24],[.035,y+.285],[-.2,y+.29]],trim,STUCCO)
		for side in 4:
			var wall:=Basis(Y,PI*.5*side)
			var count:=across if side%2==0 else along
			var wide:float=w if side%2==0 else d
			var bay:=wide/count
			frame=old*Transform3D(wall,wall.z*(d if side%2==0 else w)*.5)
			for i in count+1:
				var x:=-wide*.5+i*bay+(.13 if i==0 else -.13 if i==count else .0)
				board(Vector3(x,y+FLOOR*.5,-.08),Vector3(.27,FLOOR+.02,.26),pigment,BRICK)
			for i in count:
				var x:=-wide*.5+(i+.5)*bay
				for k in [-1,0,1]: board(Vector3(x+k*.2,y+.6,-.17),Vector3(.028,.72,.045),IRONWORK,IRON)
				if full:
					for k in 2: board(Vector3(x,y+.48+k*.24,-.165),Vector3(bay-.27,.022,.04),IRONWORK,IRON)
				if last: lintel(x,high-.13,bay-.27)
				if yard.randf()<.62: hang(Transform3D(wall,frame.origin+wall*Vector3(x,y+.29,.03)),"blossom" if yard.randf()<.5 else "curtain",.62)
		y=high
	frame=old
	escape(size,storeys)
	# The cornice, on brackets.
	shell(size,r,[[-.1,y+.02],[.05,y+.05],[.07,y+.13],[.2,y+.19],[.23,y+.27],[.23,y+.32],[.1,y+.35],[.1,y+.52],[.0,y+.54],[-.03,y+.2]],trim,STUCCO)
	if full:
		var teeth:=roundi(long/.3)
		for i in teeth:
			frame=old*spot(size,r,.1,i*long/teeth)
			board(Y*(y+.12),Vector3(.1,.14,.13),trim,STUCCO)
		frame=old
	lid(size,r,-.03,y+.2,Color(pigment).darkened(.2),STUCCO)
	top=y+.2
	skin=.07
	for f in storeys: cladding(BASE+f*FLOOR,size,r,f)
	pipes(size,r,BASE+storeys*FLOOR)
	creep(size,r,7,BASE+storeys*FLOOR)
	fringe(size,r,.24,top+.16,.8,1.05)
	roof_plants(top,size,.62)
	var small:=minf(w,d)
	if mark: landmark(mark,size,top)
	elif rng.randf()<.5 or small<1.5: tank(Vector3(-size.x*.12,top,-size.y*.1),clampf(small*.2,.3,.62))
	else: sawtooth(top,size)
	stacks(top,small)

func lintel(x:float,y:float,wide:float):
	paint(pigment,BRICK)
	var steps:=8 if full else 4
	for i in steps:
		var a:=PI*i/steps
		var b:=PI*(i+1)/steps
		var p:=Vector3(x-wide*.5*cos(a),y-.2+.2*sin(a),-.05)
		var q:=Vector3(x-wide*.5*cos(b),y-.2+.2*sin(b),-.05)
		quad(p,Vector3(p.x,y+.02,p.z),q,Vector3(q.x,y+.02,q.z))
		quad(p-Z*.14,p,q-Z*.14,q)

# Iron landings and stairs down the back wall.
func escape(size:Vector2,storeys:int):
	if size.x<2.: return
	var old:=frame
	frame=old*Transform3D(Basis(Y,PI),-Z*size.y*.5)
	for f in storeys:
		var y:=BASE+f*FLOOR+.08
		board(Vector3(.0,y,.26),Vector3(1.5,.035,.46),IRONWORK,IRON)
		for s in [-1.,1.]: pin(Vector3(.72*s,y,.47),Vector3(.72*s,y+.42,.47),.014,IRONWORK,IRON,-1.,5)
		pin(Vector3(-.72,y+.42,.47),Vector3(.72,y+.42,.47),.014,IRONWORK,IRON,-1.,5)
		if full:
			for i in 9: pin(Vector3(-.72+i*.18,y,.47),Vector3(-.72+i*.18,y+.42,.47),.007,IRONWORK,IRON,-1.,4)
			for s in [-1.,1.]: pin(Vector3(.6*s,y-.02,.42),Vector3(.6*s,y-.3,.02),.014,IRONWORK,IRON,-1.,5)
		if f<storeys-1:
			var way:=1. if f%2 else -1.
			for z in [.16,.38]: pin(Vector3(-.5*way,y+.02,z),Vector3(.5*way,y+FLOOR,z),.016,IRONWORK,IRON,-1.,5)
			if full:
				for i in 7: board(Vector3((-.5+(i+.5)/7.)*way,y+(i+.5)*FLOOR/7.,.27),Vector3(.12,.018,.22),IRONWORK,IRON)
		if f and yard.randf()<.7: hang(Transform3D(Basis(Y,PI),Vector3(yard.randf_range(-.5,.5),y+.03,-size.y*.5-.5)),"curtain",.8)
	frame=old

func tank(at:Vector3,r:float):
	for i in 4:
		var v:=Vector3(sin(i*PI*.5+.785),.0,cos(i*PI*.5+.785))*r*.8
		pin(at+v*1.15,at+v+Y*.75,.04,IRONWORK,IRON,-1.,6)
		var u:=Vector3(sin(i*PI*.5+2.356),.0,cos(i*PI*.5+2.356))*r*.8
		if full: pin(at+v*1.1+Y*.1,at+u+Y*.65,.014,IRONWORK,IRON,-1.,4)
	turn(at+Y*.75,[.0,.0,r*1.08,.0,r*1.08,.05,r,.06,r*.96,r*1.9],"9a6238",TIMBER,18 if full else 9)
	turn(at+Y*(.75+r*1.9),[r*1.12,-.02,r*1.12,.03,.05,r*.72,.0,r*.76],coat[2],COPPER,18 if full else 9)
	if full:
		for i in 4: rim(at+Y*(.75+r*(.25+i*.47)),r*(1.-.01*i),.014,IRONWORK,IRON,I,18)
	pin(at+Y*.0+X*r*.2,at+Y*.75+X*r*.2,.05,"8a5233",IRON,-1.,6)

# A north-light roof: a row of leaning glass gables.
func sawtooth(y:float,size:Vector2):
	var wide:=size.x*.66
	var count:=maxi(2,roundi(size.y/1.1))
	var deep:=size.y*.72/count
	for i in count:
		var z:=(i-count*.5)*deep
		var rise:=.62
		var a:=Vector3(-wide*.5,y,z)
		var b:=Vector3(wide*.5,y,z)
		var up:=Y*rise+Z*.1
		var back:=Z*deep
		paint("bfe0e4",PANE)
		quad(b,b+up,a,a+up)
		paint(coat[2],COPPER)
		quad(a+back,a+up,b+back,b+up)
		paint(pigment,BRICK)
		quad(a,a+up,a+back,a+up)
		quad(b+back,b+up,b,b+up)
		if full:
			for k in 7: pin(a+X*(wide*k/6.),a+X*(wide*k/6.)+up,.014,IRONWORK,IRON,-1.,4)
		pin(a+up,b+up,.03,trim,STUCCO,-1.,6)

# What smoked up here in the bad years.
func stacks(y:float,small:float):
	delay=OLD
	foot=y
	for i in 1+rng.randi()%3:
		var p:=Vector3(rng.randf_range(-.3,.3)*small,y-.05,rng.randf_range(-.32,.32)*small)
		var tall:=rng.randf_range(.9,2.6)
		var wide:=rng.randf_range(.1,.2)
		turn(p,[wide*1.3,.0,wide,.14,wide*.86,tall,wide*1.08,tall+.02,wide*1.08,tall+.11,wide*.7,tall+.11,wide*.68,tall-.3],"5e4a40",IRON,14 if full else 7)
		turn(p+Y*tall*.7,[wide*.95,.0,wide*.93,.14],"8f3326" if i%2 else "b3a593",IRON,14 if full else 7)
	delay=.0
	foot=.0

# ── A row of narrow painted houses under one another's gables ──

func gables(along:int,storeys:int,mark:int):
	var wide:=d/along
	var base:=rng.randi()%HOUSES.size()
	var tall:=.0
	for i in along:
		var floors:=maxi(1,storeys+[-1,0,1,0][(i+base)%4])
		if mark and i==along/2: floors=storeys+2
		var colour:String=HOUSES[(base+i*3)%HOUSES.size()]
		shutters=DOORS[(base+i*2)%DOORS.size()]
		var side:=-1 if i==0 else 1 if i==along-1 else 0
		if along==1: side=2
		house(Vector3(.0,.0,-d*.5+wide*(i+.5)),wide,floors,colour,side,(base+i)%3,mark>0 and i==along/2)
		tall=maxf(tall,BASE+floors*FLOOR)
	top=tall
	skin=.08
	for f in maxi(1,storeys-1): cladding(BASE+f*FLOOR,Vector2(w,d),.05,f)
	pipes(Vector2(w,d),.05,BASE+maxi(1,storeys-1)*FLOOR)

func house(at:Vector3,wide:float,floors:int,colour:String,end:int,cap:int,tower_house:bool):
	var old:=frame
	var home:=old*Transform3D(Basis(Y,PI*.5),at)
	var high:=BASE+floors*FLOOR-.2
	var rise:=wide*(.62 if cap!=1 else .5)
	pigment=colour
	frame=home
	board(Y*high*.5,Vector3(wide-.012,high,w),colour,STUCCO)
	for s in [-1.,1.]:
		frame=home*Transform3D(Basis(Y,.0 if s>.0 else PI),Basis(Y,.0 if s>.0 else PI).z*w*.5)
		board(Y*.13+Z*.02,Vector3(wide,.26,.06),GROUT,STUCCO)
		board(Y*(BASE-.12)+Z*.03,Vector3(wide,.09,.1),trim,STUCCO)
		if s>.0: entry(true)
		else: window(.78,.6,.74,true,false)
		for f in floors:
			var y:=BASE+f*FLOOR+.36
			if cap==2 and f==0:
				# A bay window hangs over the street.
				board(Vector3(.0,y,.13),Vector3(.62,.8,.26),trim,STUCCO)
				board(Vector3(.0,y+.02,.15),Vector3(.5,.6,.25),GLASS,PANE)
				for x in [-.25,-.08,.08,.25]: board(Vector3(x,y+.02,.285),Vector3(.03,.6,.02),shutters,ENAMEL)
				board(Vector3(.0,y+.45,.14),Vector3(.7,.08,.34),roof,COPPER)
			elif f%2==0 or wide<.9:
				window(y,.4,.66,cap==0,full)
				if yard.randf()<.6: box_flowers(y-.4,.5)
				elif yard.randf()<.7: hang(frame*Transform3D(I,Vector3(.0,y-.36,.14)),"blossom" if yard.randf()<.4 else "curtain",.62)
			else:
				for x in [-.24,.24]: window_at(x,y,.28,.6)
		# The gable: plain with a round light, stepped, or a bell curve.
		var brow:=Y*(high-.01)
		paint(colour,STUCCO)
		quad(brow-X*wide*.5,brow+Y*rise,brow+X*wide*.5,brow+Y*rise)
		if cap==1:
			for k in 4:
				var x:=wide*(.5-.13*k)
				board(brow+Y*(rise*(k+.5)/4.+.02)-Z*.03,Vector3(x*2.,rise/4.+.03,.13),colour,STUCCO)
				for q in [-1.,1.]: board(brow+Vector3((x-.06)*q,rise*(k+1)/4.+.05,-.03),Vector3(.15,.045,.17),trim,STUCCO)
		if full: round_window(brow+Y*rise*.36,minf(.15,rise*.27))
		if cap==0 and full:
			pin(brow+Y*rise*.78-Z*.05,brow+Y*rise*.78+Z*.34,.03,WOOD,TIMBER,-1.,6)
			rim(brow+Y*(rise*.78-.07)+Z*.3,.05,.014,IRONWORK,IRON,Basis(Z,PI*.5),10)
		if yard.randf()<.85:
			# Window boxes trail, and the gable foot is green.
			for q in [-1.,1.]:
				if yard.randf()<.75: hang(frame*Transform3D(I,Vector3(wide*.36*q,high-.02,.07)),"blossom" if yard.randf()<.4 else "curtain",.7)
			var place:=frame*Vector3(wide*(.36 if yard.randf()<.5 else -.36),.04,.05)
			gardens.append([Transform3D((frame.basis)*Basis.from_scale(Vector3(.62,minf(high,5.)*yard.randf_range(.6,1.)/1.08,1.)),place),"climber"])
			ledges.append([place+Y*high*.3,.2,frame.basis.z,false])
	frame=home
	# Roof with overlapping battens.
	var run:=wide*.5+.05
	var angle:=atan2(rise,run)
	var extent:=Vector2(run,rise).length()
	for s in [-1.,1.]:
		var lean:=Basis(Z,-angle*s)
		var centre:Vector3=Y*(high+rise+.03)+lean.x*s*extent*.5
		board(centre,Vector3(extent,.07,w+.22),["b5502f","46606e","8a3f2c"][cap],COPPER if cap==1 else BRICK,lean)
		if full:
			for k in range(1,5): board(centre+lean.x*s*((k/5.-.5)*extent)+lean.y*.04,Vector3(.035,.03,w+.22),["9c4227","3a525e","753423"][cap],SLATE,lean)
	pin(Vector3(.0,high+rise+.06,-w*.5-.12),Vector3(.0,high+rise+.06,w*.5+.12),.045,trim,STUCCO,-1.,6)
	board(Vector3(wide*.22,high+rise*.9,-w*.2),Vector3(.2,.75,.24),"954c32",BRICK)
	if full:
		for k in 2: turn(Vector3(wide*.22,high+rise*.9+.37,-w*.2+(k-.5)*.12),[.045,.0,.05,.12,.035,.16],"ad5630",TILE,8)
	# Sun panels on the garden side.
	delay=NEW
	foot=high
	var tilt:=Basis(Z,-angle)
	for k in 2: board(Y*(high+rise+.03)+tilt.x*extent*.5+tilt.y*.07+Z*((k-.5)*w*.36),Vector3(extent*.6,.025,w*.3),"1d3f66",ENAMEL,tilt)
	delay=.0
	foot=.0
	if tower_house:
		turn(Y*(high+rise*.4),[.34,.0,.34,1.2,.42,1.24,.42,1.32,.3,1.34,.3,1.72,.42,1.74],trim,STUCCO,8)
		turn(Y*(high+rise*.4+1.36),[.27,.0,.27,.4],"ffca74",LAMP,8)
		turn(Y*(high+rise*.4+1.74),[.46,.0,.3,.3,.12,.55,.06,.9,.0,1.15],roof,COPPER,8)
	# The ends of a row have windows of their own.
	for s in ([-1,1] if end==2 else [end] if end else []):
		var wall:=Basis(Y,PI*.5*s)
		frame=home*Transform3D(wall.inverse(),wall.inverse()*Vector3(.0,.0,wide*.5))
		for f in floors:
			for x in ([-.27,.27] if w>1.4 else [.0]): window_at(x*w,BASE+f*FLOOR+.36,.36,.62)
		if yard.randf()<.8: gardens.append([Transform3D(frame.basis*Basis.from_scale(Vector3(1.1,minf(high,4.2)/1.2,1.)),frame*Vector3(.0,.04,.04)),"climber"])
	frame=old

func window_at(x:float,y:float,wide:float,rise:float):
	var old:=frame
	frame=old.translated_local(X*x)
	window(y,wide,rise,false,false)
	frame=old

# ── Round towers of different heights, standing together ──

func drums(across:int,along:int,storeys:int,mark:int):
	var small:=minf(w,d)
	var spare:=d-small
	var set:=[]
	if small<1.5 or along<3: set=[[Vector3.ZERO,small,storeys]]
	else:
		var big:=small*.74
		set=[[Vector3(-(w-big)*.5,.0,-(d-big)*.5),big,storeys],
			[Vector3((w-big*.86)*.5,.0,(d-big*.86)*.5),big*.86,maxi(1,roundi(storeys*.62))]]
		if spare>.4 or small>3.: set.append([Vector3((w-big*.55)*.5,.0,-(d-big*.55)*.5),big*.55,maxi(1,roundi(storeys*.34))])
	for i in set.size():
		var it:Array=set[i]
		shifted(Transform3D(I,it[0]),drum.bind(it[1],it[2],i,mark if i==0 else 0))
	top=BASE+storeys*FLOOR
	skin=-.02

func drum(wide:float,storeys:int,index:int,mark:int):
	var size:=Vector2(wide,wide)
	var r:=wide*.5-.004
	var long:=around(size,r,.0)
	var y:=.0
	var old:=frame
	shell(size,r,[[-.2,.0],[-.2,BASE]],"8fb6bd",ROOM,.02)
	shell(size,r,[[.05,.0],[.05,.2],[.0,.24],[-.2,.25]],Color(pigment).darkened(.3),STUCCO)
	var ribs:=maxi(6,roundi(long/.85))
	for i in ribs:
		frame=old*spot(size,r,-.06,i*long/ribs)
		board(Y*BASE*.5,Vector3(.24,BASE,.24),pigment,STUCCO)
	frame=old
	y=BASE
	for f in storeys:
		shell(size,r,[[-.2,y-.14],[.09,y-.14],[.13,y-.08],[.13,y+.0],[.09,y+.04],[-.2,y+.04]],trim,STUCCO)
		shell(size,r,[[-.17,y],[-.17,y+FLOOR]],"8fb6bd",ROOM,y+.06)
		# Clay fins turn a little on every floor, so the tower seems to twist.
		var fins:=roundi(long/(.3 if full else .6))
		for i in fins:
			var here:=spot(size,r,-.02,(i+f*.35)*long/fins)
			frame=old*here
			board(Y*(y+FLOOR*.5-.04),Vector3(.07 if full else .13,FLOOR-.16,.2),pigment,STUCCO,Basis(Y,.5))
		frame=old
		# A planted balcony winds round and climbs a floor at a time.
		var from:=long*(f*.21+index*.3)
		for i in 8:
			var here:=spot(size,r,.16,from+i*long*.062)
			frame=old*here
			board(Y*(y+.06),Vector3(long*.066,.1,.38),trim,STUCCO)
			board(Vector3(.0,y+.19,.16),Vector3(long*.066,.2,.06),pigment,STUCCO)
			frame=old
			hang(Transform3D(here.basis,here.origin+here.basis.z*.17+Y*(y+.27)),"blossom" if (i+f)%3==0 else "curtain",.85)
		y+=FLOOR
	shell(size,r,[[-.2,y-.14],[.14,y-.14],[.2,y-.06],[.2,y+.06],[.12,y+.1],[.12,y+.2],[.04,y+.2],[.02,y+.06]],trim,STUCCO)
	lid(size,r,.03,y+.05,Color(pigment).darkened(.1),STUCCO)
	skin=.03
	for f in storeys: cladding(BASE+f*FLOOR,size,r,f)
	creep(size,r,3,y)
	fringe(size,r,.2,y+.14,.7)
	if index==0: pipes(size,r,y)
	if mark: landmark(mark,size,y+.05)
	elif index==0:
		# A copper hat on a ring of columns.
		for i in 8:
			var v:=Vector3(sin(i*TAU/8.),.0,cos(i*TAU/8.))*wide*.33
			pin(v+Y*y,v+Y*(y+.72),.05,trim,STUCCO,-1.,6)
		turn(Y*(y+.7),[wide*.45,.0,wide*.47,.05,wide*.36,.2,wide*.2,.5,wide*.07,.86,.03,1.2,.0,1.5],coat[2],COPPER,24 if full else 12)
		for i in 6: plant(Vector3(sin(i*1.05),.0,cos(i*1.05))*wide*.2+Y*(y+.05),.7)
	else:
		roof_plants(y+.05,size*.72,.2,1.3)
		plant(Y*(y+.05),1.6)
	stacks(y,wide*.7)

# ── Timber boxes set down one on another, none quite square to the last ──

func stacked(across:int,along:int,storeys:int,mark:int):
	street_floor(across,along)
	var y:=BASE
	var size:=Vector2(w,d)
	shell(size,.05,[[-.2,y-.1],[.03,y-.1],[.03,y+.04],[-.4,y+.04]],trim,STUCCO)
	lid(size,.05,-.1,y+.03,Color(trim).darkened(.12),STUCCO)
	var f:=0
	var last:=Vector2.ZERO
	while f<storeys:
		var lift:=mini(1+rng.randi()%2,storeys-f)
		var fall:=1.-.2*f/float(storeys)
		var box:=Vector2(w*rng.randf_range(.76,.9),d*rng.randf_range(.76,.9))*fall
		var slack:=(size-box)*.5+Vector2.ONE*.1
		var move:=Vector2(slack.x*(1. if last.x<=.0 else -1.),slack.y*(1. if rng.randf()<.5 else -1.))
		last=move
		shifted(Transform3D(I,Vector3(move.x,.0,move.y)),crate.bind(y,box,lift,f/2))
		# Whatever the next box leaves open becomes a terrace.
		f+=lift
		y+=lift*FLOOR
		if f<storeys:
			for i in 5: plant(Vector3(move.x+box.x*.4*(1. if i%2 else -1.),y+.08,move.y+box.y*yard.randf_range(-.42,.42)),yard.randf_range(.55,.95))
		else:
			top=y
			shifted(Transform3D(I,Vector3(move.x,.0,move.y)),attic.bind(y+.08,box,mark))
	pipes(size,.05,BASE)
	creep(size,.05,5,BASE+FLOOR*1.5)

func crate(y:float,box:Vector2,floors:int,index:int):
	var r:=.03
	var high:=floors*FLOOR
	var wood:=Color(pigment).lightened(.12*(index%2))
	var old:=frame
	shell(box,r,[[-.18,y+.05],[-.18,y+high]],"8fb6bd",ROOM,y+.1)
	shell(box,r,[[-.3,y-.02],[.02,y-.02],[.02,y+.14],[-.2,y+.14]],wood.darkened(.25),TIMBER)
	shell(box,r,[[-.2,y+high-.12],[.02,y+high-.12],[.02,y+high+.1],[-.08,y+high+.1],[-.08,y+high+.02]],wood.darkened(.25),TIMBER)
	lid(box,r,-.05,y+high+.06,Color(trim).darkened(.12),STUCCO)
	for side in 4:
		var wall:=Basis(Y,PI*.5*side)
		var wide:float=box.x if side%2==0 else box.y
		var count:=maxi(1,roundi(wide/.8))
		var bay:=wide/count
		frame=old*Transform3D(wall,wall.z*(box.y if side%2==0 else box.x)*.5)
		for i in count:
			var x:=-wide*.5+(i+.5)*bay
			board(Vector3(-wide*.5+i*bay+.05,y+high*.5,-.08),Vector3(.1,high,.2),wood.darkened(.25),TIMBER)
			for f in floors:
				var mid:=y+f*FLOOR+FLOOR*.5+.02
				var luck:=rng.randf()
				if luck<.42:
					# Boarded wall with a small window.
					board(Vector3(x,mid,-.06),Vector3(bay,FLOOR,.12),wood,TIMBER)
					if luck<.2: window_at(x,mid,.3,.42)
					elif full:
						for k in 6: board(Vector3(x+((k+.5)/6.-.5)*bay,mid,.01),Vector3(.035,FLOOR-.14,.03),wood.lightened(.1),TIMBER)
				elif luck<.62:
					# A deep white balcony box stands out from the wall.
					board(Vector3(x,mid-.38,.12),Vector3(bay*.86,.07,.42),trim,STUCCO)
					board(Vector3(x,mid+.36,.12),Vector3(bay*.86,.07,.42),trim,STUCCO)
					for q in [-1.,1.]: board(Vector3(x+bay*.42*q,mid,.12),Vector3(.06,.8,.42),trim,STUCCO)
					board(Vector3(x,mid-.22,.31),Vector3(bay*.8,.28,.035),coat[2],ENAMEL)
					hang(Transform3D(wall,wall*(Vector3(x,mid-.06,.33))+wall.z*(box.y if side%2==0 else box.x)*.5),"blossom" if yard.randf()<.4 else "curtain",.7)
				elif full: board(Vector3(x,mid,-.13),Vector3(.03,FLOOR-.2,.05),wood.darkened(.3),TIMBER)
			if floors>1: board(Vector3(x,y+FLOOR,-.08),Vector3(bay,.12,.18),wood.darkened(.25),TIMBER)
	frame=old
	fringe(box,r,.05,y+high+.12,.75,.95)
	skin=.05
	for f in floors: cladding(y+f*FLOOR,box,r,f)

# A little gabled glasshouse on the last roof.
func attic(y:float,box:Vector2,mark:int):
	roof_plants(y,box,.7,1.2)
	if mark:
		landmark(mark,box,y)
		return
	delay=NEW
	foot=y
	var wide:=box.x*.56
	var deep:=box.y*.62
	var rise:=wide*.42
	board(Y*(y+.1),Vector3(wide+.08,.2,deep+.08),trim,STUCCO)
	board(Y*(y+.5),Vector3(wide,.62,deep),"a9dce0",PANE)
	var angle:=atan2(rise,wide*.5)
	var extent:=Vector2(wide*.5,rise).length()
	for s in [-1.,1.]:
		var lean:=Basis(Z,-angle*s)
		board(Y*(y+.81+rise)+lean.x*s*extent*.5,Vector3(extent+.06,.025,deep+.06),"a9dce0",PANE,lean)
		paint("a9dce0",PANE)
		var face:Vector3=Y*(y+.81)+Z*deep*.5*s
		quad(face-X*wide*.5*s,face+Y*rise,face+X*wide*.5*s,face+Y*rise)
		var ribs:=maxi(3,roundi(deep/.42))
		for i in ribs+1:
			var z:=(i/float(ribs)-.5)*deep
			pin(Vector3(wide*.5*s,y+.2,z),Vector3(wide*.5*s,y+.81,z),.018,trim,STUCCO,-1.,5)
			pin(Vector3(wide*.5*s,y+.81,z),Vector3(.0,y+.81+rise,z),.018,trim,STUCCO,-1.,5)
	pin(Vector3(.0,y+.82+rise,-deep*.5),Vector3(.0,y+.82+rise,deep*.5),.03,trim,STUCCO,-1.,6)
	delay=.0
	foot=.0
	stacks(y,minf(box.x,box.y)*.7)

# ── Stepped towers with upright ribs and a copper needle ──

func setback(across:int,along:int,storeys:int,mark:int):
	street_floor(across,along)
	var size:=Vector2(w,d)
	var y:=BASE
	var tiers:=3 if storeys>=7 else 2 if storeys>=4 else 1
	var done:=0
	shell(size,.06,[[-.2,y-.14],[.05,y-.14],[.09,y-.06],[.09,y+.06],[-.1,y+.08]],trim,STUCCO)
	var old:=frame
	for t in tiers:
		var floors:=storeys-done if t==tiers-1 else roundi(storeys*[.5,.3][t]) if tiers==3 else roundi(storeys*.6)
		var high:=floors*FLOOR
		var r:=.08
		shell(size,r,[[-.16,y],[-.16,y+high]],"8fb6bd",ROOM,y+.1)
		for f in floors:
			# Coloured spandrels between the floors.
			var at:=y+f*FLOOR
			shell(size,r,[[-.15,at-.02],[-.07,at-.02],[-.07,at+.26],[-.15,at+.26]],coat[2],ENAMEL)
			if full: shell(size,r,[[-.07,at+.1],[-.045,at+.12],[-.07,at+.14]],GOLD,BRASS)
		for side in 4:
			var wall:=Basis(Y,PI*.5*side)
			var wide:float=size.x if side%2==0 else size.y
			var count:=maxi(2,roundi(wide/.52))
			frame=old*Transform3D(wall,wall.z*(size.y if side%2==0 else size.x)*.5)
			for i in count+1:
				var edge:=i==0 or i==count
				var x:=(i/float(count)-.5)*(wide-(.2 if edge else .0))
				board(Vector3(x,y+high*.5+(.0 if edge else .1),-.05 if edge else -.03),Vector3(.24 if edge else .11,high+(.1 if edge else .32),.2 if edge else .24),pigment,STUCCO)
				if not edge and full: board(Vector3(x,y+high+.3,-.03),Vector3(.15,.09,.28),trim,STUCCO)
		frame=old
		y+=high
		done+=floors
		shell(size,r,[[-.2,y-.1],[.03,y-.1],[.03,y+.14],[-.1,y+.16],[-.12,y+.06]],trim,STUCCO)
		lid(size,r,-.1,y+.06,Color(pigment).darkened(.1),STUCCO)
		skin=.09
		for f in floors:
			cladding(y-high+f*FLOOR,size,r,f)
			if f: fringe(size,r,.1,y-high+f*FLOOR+.2,.62 if f%2 else .3,.95)
		if t<tiers-1:
			var next:=size-Vector2.ONE*(.74 if minf(w,d)>2.2 else .46)
			var edge:=around(size,r,-.16)
			var count:=roundi(edge/.7)
			for i in count:
				var here:=spot(size,r,-.16,(i+.5)*edge/count)
				if i%3==0: plant(here.origin+Y*(y+.08),yard.randf_range(.5,.85),"shrub")
				elif yard.randf()<.75: hang(Transform3D(here.basis,here.origin+here.basis.z*.2+Y*(y+.16)),"blossom" if i%4==1 else "curtain",.95)
			size=next
	top=y
	if mark: landmark(mark,size,y+.06)
	else:
		# Stepped drum, then the needle.
		var small:=minf(size.x,size.y)
		var p:=Y*(y+.06)
		for i in 3: board(p+Y*(.13+i*.26),Vector3(size.x*(.72-.17*i),.28,size.y*(.72-.17*i)),trim if i%2 else Color(pigment),STUCCO)
		turn(p+Y*.78,[small*.2,.0,small*.21,.08,small*.17,.3,small*.1,.62,small*.05,1.,.03,1.4,.014,2.],coat[2],COPPER,16 if full else 8)
		bead(p+Y*2.8,Vector3.ONE*.09,GOLD,BRASS)
		for s in [-1.,1.]:
			for q in [-1.,1.]: plant(p+Vector3(size.x*.36*s,.0,size.y*.36*q),.75)
	stacks(y,minf(size.x,size.y)*.8)
	pipes(Vector2(w,d),.08,BASE+2.*FLOOR)
	creep(Vector2(w,d),.08,6,BASE+storeys*FLOOR*.5)

# ── Leaning glass behind a white lattice, open garden floors between ──

func lattice(across:int,along:int,storeys:int,mark:int):
	street_floor(across,along)
	var size:=Vector2(w,d)
	var y:=BASE
	var old:=frame
	var r:=minf(w,d)*.22
	shell(size,r*.4,[[-.3,y-.12],[.06,y-.12],[.1,y-.02],[.06,y+.06],[-.5,y+.06]],trim,STUCCO)
	var bays:=2*maxi(4,roundi(around(size,r,.0)/1.5))
	var turnover:=0
	for f in storeys:
		var lean:=1.-.34*pow(f/float(maxi(storeys,5)),1.4)
		var above:=1.-.34*pow((f+1)/float(maxi(storeys,5)),1.4)
		var here:=size*lean
		var next:=size*above
		var open:=f%4==2 and f<storeys-1
		if open:
			# The wind goes straight through this floor, and so do the birds.
			shell(here*.5,r*.4,[[.0,y],[.0,y+FLOOR]],"8fb6bd",ROOM,y+.1)
			var ring_long:=around(here,r*lean,-.3)
			for i in roundi(ring_long/.6):
				var at:=spot(here,r*lean,-.3,i*.6)
				if i%2: plant(at.origin+Y*(y+.05),yard.randf_range(.65,1.1),"shrub")
				else: hang(Transform3D(at.basis,at.origin+at.basis.z*.32+Y*(y+.08)),"blossom" if i%4==0 else "curtain",1.)
		else: between(here,next,r*lean,r*above,-.12,y+.06,y+FLOOR,"9fc6cb",ROOM,y+.1)
		shell(here,r*lean,[[-.4,y-.05],[.03,y-.05],[.05,y],[.03,y+.07],[-.4,y+.07]],trim,STUCCO)
		if f: fringe(here,r*lean,.08,y+.06,.75 if open else .4,.9)
		# The lattice crosses a floor at a time.
		var a:=around(here,r*lean,.03)
		var b:=around(next,r*above,.03)
		for i in bays:
			var p:=spot(here,r*lean,.03,(i+.5*(f%2))*a/bays).origin+Y*y
			for q in ([-.5,.5] if i%2==0 else []):
				pin(p,spot(next,r*above,.03,(i+.5*(f%2)+q*2.)*b/bays).origin+Y*(y+FLOOR),.042,trim,STUCCO,-1.,6 if full else 4)
		skin=.0
		if f%2==0: cladding(y,here,r*lean,f)
		y+=FLOOR
		size=size
	var last:=size*(1.-.34*pow(storeys/float(maxi(storeys,5)),1.4))
	var round:=r*(last.x/size.x)
	shell(last,round,[[-.3,y-.06],[.05,y-.06],[.08,y+.02],[.08,y+.2],[.0,y+.22],[-.02,y+.07]],trim,STUCCO)
	lid(last,round,.0,y+.07,Color(trim).darkened(.12),STUCCO)
	top=y
	roof_plants(y+.08,last*.9,.45,1.3)
	if mark: landmark(mark,last,y+.08)
	else: rotor(Y*(y+.08),minf(last.x,last.y)*.3)
	stacks(y,minf(last.x,last.y)*.7)
	pipes(Vector2(w,d),r*.4,BASE+FLOOR)
	creep(Vector2(w,d),r*.4,5,BASE+FLOOR)
	frame=old

func between(low_size:Vector2,high_size:Vector2,r:float,r2:float,o:float,y:float,y2:float,c,kind:int,base:float):
	paint(c,kind)
	var low:=ring(low_size,r,o)
	var high:=ring(high_size,r2,o)
	for i in low.size():
		put(low[i][0]+Y*y,low[i][1],Vector2(base,low[i][2]))
		put(high[i][0]+Y*y2,high[i][1],Vector2(base,low[i][2]))
		if i: stitch(n-4,n-3,n-2,n-1)

# Three curved blades round a mast.
func rotor(at:Vector3,r:float):
	delay=NEW
	foot=at.y
	pin(at,at+Y*2.2,.05,trim,STUCCO,.035,8)
	for i in 3:
		var last:=Vector3.ZERO
		var last_side:=Vector3.ZERO
		for j in 9 if full else 5:
			var u:=j/(8. if full else 4.)
			var a:=TAU*i/3.+u*1.7
			var out:=Vector3(cos(a),.0,sin(a))
			var p:=at+Y*(.45+u*1.6)+out*r*sin(PI*(.12+.76*u))
			var side:=Vector3(-sin(a),.0,cos(a))*.13
			if j:
				paint(trim,STUCCO)
				quad(last-last_side,p-side,last+last_side,p+side)
				quad(last+last_side,p+side,last-last_side,p-side)
			if j==0 or j==(8 if full else 4): pin(at+Y*(.45+u*1.6),p,.022,trim,STUCCO,-1.,5)
			last=p
			last_side=side
	delay=.0
	foot=.0

# ── One building in each neighbourhood carries something seen from afar ──

func landmark(kind:int,size:Vector2,y:float):
	var small:=minf(size.x,size.y)
	var p:=Y*y
	var old:=frame
	var sides:=24 if full else 12
	match kind:
		1: # A clock on four faces.
			var wide:=small*.52
			board(p+Y*1.05,Vector3(wide,2.1,wide),pigment,STUCCO)
			for s in [-1.,1.]:
				for q in [-1.,1.]: board(p+Vector3(s*wide*.5,1.05,q*wide*.5),Vector3(.13,2.2,.13),trim,STUCCO)
			for i in 4:
				frame=old*Transform3D(Basis(Y,PI*.5*i),Basis(Y,PI*.5*i).z*wide*.5+p)
				var flat_on:=Basis(X,PI*.5)
				turn(Y*1.38,[.0,.05,wide*.36,.05,wide*.36,.03,wide*.42,.03,wide*.42,.0],"fff6df",STUCCO,sides,flat_on)
				rim(Y*1.38+Z*.05,wide*.38,.03,GOLD,BRASS,flat_on,sides)
				for k in 12: board(Vector3(sin(k*TAU/12.)*wide*.3,1.38+cos(k*TAU/12.)*wide*.3,.06),Vector3(.02,.07,.015),DARK,IRON,Basis(Z,-k*TAU/12.))
				pin(Vector3(.0,1.38,.075),Vector3(wide*.14,1.38+wide*.16,.075),.018,DARK,IRON,-1.,4)
				pin(Vector3(.0,1.38,.08),Vector3(-wide*.05,1.38+wide*.28,.08),.013,DARK,IRON,-1.,4)
			frame=old
			board(p+Y*2.14,Vector3(wide+.26,.14,wide+.26),trim,STUCCO)
			turn(p+Y*2.2,[wide*.8,.0,wide*.56,.34,wide*.3,.9,.05,1.7,.0,2.],coat[2],COPPER,4,Basis(Y,PI*.25))
		2: # A lamp for the ships.
			turn(p,[small*.32,.0,small*.29,.1,small*.22,2.1,small*.33,2.2,small*.33,2.3],"fff6e8",STUCCO,sides)
			for i in 2: turn(p+Y*(.45+i*.85),[small*(.283-.03*i),.0,small*(.265-.03*i),.42],"c4452f",STUCCO,sides)
			turn(p+Y*2.3,[small*.19,.0,small*.19,.52],"ffca74",LAMP,sides)
			for i in 8:
				var v:=Vector3(sin(i*TAU/8.),.0,cos(i*TAU/8.))
				pin(p+v*small*.2+Y*2.3,p+v*small*.2+Y*2.84,.02,IRONWORK,IRON,-1.,5)
				pin(p+v*small*.31+Y*2.3,p+v*small*.31+Y*2.56,.014,IRONWORK,IRON,-1.,4)
			rim(p+Y*2.56,small*.31,.016,IRONWORK,IRON,I,sides)
			turn(p+Y*2.82,[small*.26,.0,small*.2,.18,.05,.42,.02,.7],"c4452f",COPPER,sides)
		3: # A windmill, sails out over the street.
			turn(p,[small*.38,.0,small*.36,.12,small*.26,1.7,small*.28,1.76],trim,STUCCO,8)
			turn(p+Y*1.74,[small*.31,.0,small*.24,.32,.1,.58,.0,.62],coat[2],COPPER,8)
			var hub:=p+Vector3(.0,1.78,small*.42)
			pin(p+Y*1.78,hub,.06,WOOD,TIMBER,-1.,8)
			for i in 4:
				var arm:=Basis(Z,PI*.5*i+.35)
				pin(hub,hub+arm.y*1.5,.035,WOOD,TIMBER,.02,6)
				board(hub+arm.y*.92+arm.x*.17,Vector3(.32,1.05,.02),"fff3da",CANVAS_SAIL,arm)
				if full:
					for k in 6: board(hub+arm.y*(.42+k*.2)+arm.x*.17+Z*.014,Vector3(.34,.02,.02),WOOD,TIMBER,arm)
		4: # A great glass dome.
			delay=.0
			turn(p,[small*.46,.0,small*.46,.36,small*.5,.4,small*.5,.5],trim,STUCCO,sides)
			var bowl:=[]
			for i in 10: bowl.append_array([small*.46*cos(i*PI/18.),.48+small*.5*sin(i*PI/18.)])
			turn(p,bowl,"a9dce0",PANE,sides)
			for i in 12:
				var v:=X.rotated(Y,i*TAU/12.)
				var last:=p+v*small*.465+Y*.48
				for j in range(1,7):
					var a:=j*PI/12.
					var q:Vector3=p+v*small*.465*cos(a)+Y*(.48+small*.505*sin(a))
					pin(last,q,.026,GOLD,BRASS,-1.,5)
					last=q
			turn(p+Y*(.46+small*.5),[.16,.0,.18,.06,.12,.12,.12,.4,.17,.44,.05,.7,.0,1.1],coat[2],COPPER,12)
			for i in 6: plant(Vector3(sin(i*1.05),.0,cos(i*1.05))*small*.22+p+Y*.3,1.1)
		5: # Hanging gardens: rings of planting, each smaller and higher.
			for i in 4:
				var r:=small*(.46-.095*i)
				var at:=p+Y*(i*.72)
				turn(at,[r*.55,.0,r*.6,.42,r,.5,r*1.04,.56,r*1.04,.78,r*.94,.78,r*.92,.66,.0,.66],trim if i%2==0 else Color(pigment),STUCCO,sides)
				var count:=roundi(TAU*r/.42)
				for k in count:
					var v:=Vector3(sin(k*TAU/count),.0,cos(k*TAU/count))
					hang(Transform3D(Basis(Y,k*TAU/count),at+v*r*1.0+Y*.76),"blossom" if (k+i)%3==0 else "curtain",.8)
					if k%2: plant(at+v*r*.78+Y*.68,.7)
			plant(p+Y*2.85,1.9)
		_: # Twin needles joined by a bridge.
			for s in [-1.,1.]:
				var q:Vector3=p+X*s*small*.28
				turn(q,[small*.16,.0,small*.15,.1,small*.12,2.,small*.16,2.08,small*.16,2.2],pigment,STUCCO,sides)
				turn(q+Y*2.2,[small*.17,.0,small*.13,.3,small*.06,.8,.02,1.5,.0,1.9],coat[2],COPPER,sides)
				bead(q+Y*4.1,Vector3.ONE*.1,GOLD,BRASS)
			board(p+Y*1.5,Vector3(small*.5,.12,.34),trim,STUCCO)
			for s in [-1.,1.]: hang(Transform3D(Basis(Y,.0 if s>.0 else PI),p+Y*1.56+Z*.17*s),"blossom",.9)
	frame=old

const CANVAS_SAIL=ENAMEL
