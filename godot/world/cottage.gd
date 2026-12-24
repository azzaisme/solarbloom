extends "res://world/joinery.gd"
## A station, home or workshop. Wall modules are drawn in the space of
## each facade so the view down a side street gets the same care as a door.
const PARCHMENT="ffe4ae"
const TRIM="e5c595"
const GROUT="815235"
const WOOD="783e26"
const TEAK="a05c31"
const IRONWORK="21333b"
const GOLD="d7973d"
const DARK="3d312e"
const GLASS="254859"
const MATERIALS=[
	["e8ba85","226558","ba4926"], # the old market, terra cotta
	["e2ae69","315581","388074"], # signal cabins
	["d99672","524333","694735"], # grove
	["cfdbce","2c747e","467998"], # harbour
	["d0a782","4f5a32","a25237"], # terraces
	["efd8a9","9c3b29","296663"], # clockmakers
	["e6cf95","396564","77a4a1"], # the glasshouses
	["d6d5b6","2a5a77","238489"], # cistern
	["d6b58e","67475b","2b465d"], # observatory
	["e3cea6","276266","318479"]] # the spire
const MARKET=0
const MAST=1
const GROVE=2
const SEA=3
const FARM=4
const CLOCK=5
const FERN=6
const WELL=7
const STAR=8
const SPIRE=9
var style:int
var pigment:String
var shutters:String
var roof:String
var rng:=RandomNumberGenerator.new()
var w:float
var d:float
var h:float
var upper:=false
var flowers:=[]
var full:=true
var wainscot:float

func design(face:int,across:int,along:int,detail:=true)->Array:
	style=face
	full=detail
	rng.seed=face*1547+across*71+along*3409+7
	pigment=MATERIALS[style][0]
	shutters=MATERIALS[style][1]
	roof=MATERIALS[style][2]
	upper=across>=3 and (style in [SPIRE,CLOCK,STAR] or along>3)
	w=across-.22
	d=along-.22
	h=1.211 if across==1 else (2.62 if upper else 1.596)+.054*(style%3)
	wainscot=.279 if across>1 else .166
	var old:=frame
	cellar()
	if full:
		for i in 4:
			var wall:=Basis(Y,PI*.5*i)
			frame=Transform3D(wall,wall.z*(d if i%2==0 else w)*.5)
			frontage(across if i%2==0 else along,i,across>1)
		frame=old
	if style in [CLOCK,STAR,SPIRE,WELL] and across>=2:lantern_roof(across)
	else:pitch(across,along)
	frame=old
	workshop(across,along)
	return [take(),flowers,h]

# Small houses were works too. Rusted sheet, pipes and a flue hang on them
# until the lane wakes, when they draw back inside.
func workshop(across:int,along:int):
	var home:=frame
	var sheets:=["8a4526","74381f","9c5a30","5b4338"]
	delay=-1.
	for i in 4:
		var wall:=Basis(Y,PI*.5*i)
		var count:=across if i%2==0 else along
		frame=home*Transform3D(wall,wall.z*(d if i%2==0 else w)*.5)
		for j in count:
			if i==0 and j==count/2: continue
			var x:float=(j+.5-count*.5)*(.845 if count==2 else .928)
			var luck:=rng.randf()
			var c:=Color(sheets[rng.randi()%4])
			if luck<.55:
				var tilt:=Basis(Z,rng.randf_range(-.07,.07))
				var tall:=minf(h-.5,.86)*rng.randf_range(.6,1.)
				board(Vector3(x,.36+tall*.5,.135),Vector3(.66,tall,.026),c,IRON,tilt)
				if full:
					for k in 6: board(Vector3(x+(k-2.5)*.112,.36+tall*.5,.155),Vector3(.042,tall,.026),c.lightened(.06),IRON,tilt)
			elif luck<.75 and across>1:
				pin(Vector3(x+.36,.04,.13),Vector3(x+.36,h-.1,.13),.04,c,IRON)
				if full:
					for k in 3: turn(Vector3(x+.36,.25+k*.48,.13),[.04,.0,.066,.0,.066,.045,.04,.045],IRONWORK,IRON,8)
	frame=home
	var stack:=Vector3(w*.2,h*.7,-d*.18)
	var high:=h*.3+(1.5 if across>1 else .9)
	var thick:=.13 if across>1 else .075
	turn(stack,[thick*1.2,.0,thick,.1,thick*.9,high,thick*1.15,high+.02,thick*1.15,high+.09,thick*.75,high+.09,thick*.7,high-.2],"5e4a40",IRON,14 if full else 7)
	turn(stack+Y*(high*.8),[thick*.97,.0,thick*.95,.12],"8f3326",IRON,14 if full else 7)
	delay=.0
	frame=home

func cellar():
	board(Y*(h*.5-.07),Vector3(w,h+.088,d),pigment,LIME)
	board(Y*(wainscot*.5-.022),Vector3(w+.046,wainscot+.038,d+.046),GROUT)
	board(Y*wainscot,Vector3(w+.068,.051,d+.068),TRIM,LIME)
	board(Y*(h-.087),Vector3(w+.108,.091,d+.108),WOOD)
	board(Y*(h-.025),Vector3(w+.137,.043,d+.137),TRIM,LIME)
	if not full:return
	if upper:
		board(Y*1.419,Vector3(w+.096,.071,d+.096),shutters,ENAMEL)
		board(Y*1.458,Vector3(w+.117,.042,d+.117),TRIM,LIME)
	for x in [-1.,1.]:
		for z in [-1.,1.]:
			var p:=Vector3((w*.5-.037)*x,.0,(d*.5-.037)*z)
			board(p+Y*h*.488,Vector3(.126,h*.97,.126),TRIM,LIME)
			for j in 3:
				board(p+Y*(.085+j*.114),Vector3(.158-.014*(j%2),.107,.161),"be8d62",LIME)
			board(p+Y*(h-.147),Vector3(.159,.09,.159),PARCHMENT,LIME)
			if style in [MAST,SEA,SPIRE,CLOCK]:
				var drain:=p+Vector3(x*.089,.0,z*.071)
				pin(drain+Y*.158,drain+Y*h,.026,"97582f",BRASS)
				for f in [.14,.68,.88]:pin(drain+Y*(h*f),drain+Y*(h*f+.038),.035,GOLD,BRASS)

func frontage(count:int,side:int,first_floor:bool):
	var breadth:=count-.219
	var doors:=count/2 if side==0 or side==3 and count>2 else -1
	var pane_rhythm:=style in [SPIRE,CLOCK,WELL,STAR,MARKET,FERN]
	var cladding:=style in [MAST,SEA]
	if cladding:
		for j in floori((h-.37)/.15):
			var y:=.319+j*.149
			board(Y*y+Z*.008,Vector3(breadth-.164,.138,.021),
				Color(pigment).darkened(.024*(j%3)),LIME)
	for j in count*2:
		var x:float=(j+.5-count)*.5
		var span:=.319 if j==0 or j==count*2-1 else .488
		var offset:=.061 if j==0 else (-.061 if j==count*2-1 else .0)
		board(Vector3(x+offset,.131,.02),Vector3(span,wainscot-.021,.036),"a77a54" if j%3 else "986444",LIME)
		board(Vector3(x,h-.142,.038),Vector3(.049,.133,.115),WOOD)
	var anchor:=frame
	for i in count:
		var x:float=(i+.5-count*.5)*(.845 if count==2 else .928)
		frame=anchor.translated_local(Vector3(x,.0,.0))
		if i==doors:
			entry(first_floor)
		elif style==SEA or style==STAR and (i+side)%2==0:
			round_window(Y*(.823 if first_floor else .671),.26 if first_floor else .217)
		else:
			var y:=.763 if first_floor else .614
			var covered:=style==MARKET and count>1
			window(y,.56 if covered else .423,.711 if first_floor else .506,pane_rhythm,not covered and first_floor)
			if covered:awning(y+.417,.661,side+i)
			if first_floor and i%2==side%2:
				box_flowers(y-.393,.524)
		if upper:
			if style==CLOCK and side==0 and i==count/2:round_window(Y*1.96,.281)
			else:
				window(1.941,.417,.637,true,i%2==1)
				if i%2==0:box_flowers(1.583,.471)
	frame=anchor

func entry(tall:bool):
	var height:=1.221 if tall else .931
	var cap:=.264 if tall else .176
	var bottom:=Y*.039
	arch(bottom,.724,height+.026,.092,cap,TRIM,LIME)
	arch(bottom+Z*.037,.586,height-.039,.068,cap,WOOD)
	arch(bottom+Z*.069,.529,height-.082,.027,cap,GLASS,PANE)
	var tall_part:=height-cap-.072
	for j in 6:
		var x:float=(j-2.5)*.086
		board(Vector3(x,.021+.5*tall_part,.087),Vector3(.081,tall_part,.044),shutters,ENAMEL)
	board(Y*(tall_part+.036)+Z*.096,Vector3(.561,.057,.06),TEAK)
	for side in [-1.,1.]:
		board(Vector3(.234*side,tall_part*.5,.103),Vector3(.033,tall_part,.034),WOOD)
		for y in [.251,.654]:
			board(Vector3(.187*side,tall_part*y,.123),Vector3(.13,.034,.017),IRONWORK,IRON)
			bead(Vector3(.241*side,tall_part*y,.136),Vector3(.035,.035,.022),GOLD,BRASS,I,7,4)
	for i in range(-1,2):
		var p:=Vector3(.0,tall_part+.059,.103)
		pin(p,p+Y.rotated(Z,i*.848)*(cap-.051),.01,GOLD,BRASS)
	var knob:=Y*tall_part*.496+X*.139+Z*.123
	board(knob,Vector3(.057,.129,.019),GOLD,BRASS)
	bead(knob+Z*.022,Vector3(.052,.052,.066),GOLD,BRASS)
	board(Y*.028+Z*.074,Vector3(.736,.079,.249),TRIM,LIME)
	if tall:
		light(Vector3(.302,1.058,.088))
		board(Y*(height+.014)+Z*.059,Vector3(.114,.124,.128),PARCHMENT,LIME)

func light(p:Vector3):
	pin(p+Y*.1-Z*.09,p+Y*.1+Z*.13,.017,IRONWORK,IRON)
	var q:=p+Z*.096
	turn(q,[.0,-.118,.038,-.076,.073,-.061,.089,.042,.041,.068,.0,.068],"ffca74",LAMP,6)
	turn(q,[.102,.039,.101,.061,.028,.111,.0,.128],IRONWORK,IRON,7)
	turn(q,[.0,-.148,.022,-.108,.077,-.087,.074,-.066],GOLD,BRASS,7)
	for i in 4:
		var ray:=X.rotated(Y,i*PI*.5)
		pin(q+ray*.071-Y*.08,q+ray*.09+Y*.056,.007,IRONWORK,IRON,-1.,5)

func window(y:float,width:float,rise:float,curved:bool,flaps:bool):
	var bottom:=Y*(y-rise*.5)
	var cap:=width*.36
	if curved:
		arch(bottom-Y*.034,width+.128,rise+.124,.086,cap+.048,TRIM,LIME,8)
		arch(bottom,width+.037,rise+.046,.122,cap,WOOD,OAK,8)
		arch(bottom+Z*.065,width,rise,.017,cap,GLASS,PANE,8)
	else:
		board(Y*y,Vector3(width+.101,rise+.093,.079),TRIM,LIME)
		board(Y*y+Z*.046,Vector3(width+.053,rise+.051,.029),WOOD)
		board(Y*y+Z*.061,Vector3(width,rise,.026),GLASS,PANE)
	board(Y*y+Z*.081,Vector3(.026,rise,.017),TEAK)
	for value in [.318,.68]:
		board(bottom+Z*.081+Y*(rise*value),Vector3(width,.023,.023),TEAK)
	if not flaps and width>.51:
		for x in [-1.,1.]:
			board(Y*(y-.054)+X*(x*width*.281)+Z*.078,Vector3(.021,rise-.093,.026),TEAK)
	if flaps:
		for side in [-1.,1.]:
			var pt:Vector3=Y*(y-.021)+X*(side*(width*.5+.117))+Z*.082
			var angle:=Basis(Y,.247*side)
			board(pt,Vector3(.124,rise-.062,.037),shutters,ENAMEL,angle)
			for j in 5:
				board(pt+angle.z*.023+Y*(rise*(j-2)*.163),Vector3(.11,.023,.018),Color(shutters).lightened(.227),ENAMEL,angle)
	board(bottom-Y*.023+Z*.052,Vector3(width+.16,.058,.208),PARCHMENT,LIME)

func round_window(p:Vector3,r:float):
	var b:=Basis(X,PI*.5)
	turn(p,[.0,.029,r+.057,.029,r+.046,.067,r,.079],TRIM,LIME,18,b)
	turn(p,[.0,.071,r,.071,r,.083,.0,.083],GLASS,PANE,18,b)
	rim(p+Z*.093,r,.027,shutters,ENAMEL,b,18)
	rim(p+Z*.093,r-.037,.009,GOLD,BRASS,b,18)
	for i in 6:
		var v:=X.rotated(Z,TAU*i/6.)
		pin(p+Z*.091,p+Z*.091+v*(r-.029),.011,GOLD,BRASS,-1.,5)
	bead(p+Z*.112,Vector3(.097,.097,.063),GOLD,BRASS)

func box_flowers(y:float,breadth:float):
	var ledge:=Y*y+Z*.119
	board(ledge,Vector3(breadth,.123,.144),TEAK)
	board(ledge+Y*.043,Vector3(breadth+.031,.043,.173),WOOD)
	board(ledge+Y*.064,Vector3(breadth-.027,.009,.136),DARK)
	for side in [-1.,1.]:
		board(ledge+X*(side*breadth*.341)+Z*.044,Vector3(.027,.167,.071),IRONWORK,IRON)
	flowers.append([frame*(ledge+Y*.061),frame.basis.z])

func awning(y:float,wide:float,index:int):
	var turn_down:=Basis(X,.446)
	var start:=Vector3(.0,y+.067,.156)
	for j in 7:
		var tint:String=PARCHMENT if j%2 else shutters if index%2 else "be4326"
		var at:=start+X*((j-3)*wide/7.)
		board(at,Vector3(wide/7.,.024,.308),tint,ENAMEL,turn_down)
		var end:=at+turn_down.z*.145-Y*.024
		board(end,Vector3(wide/7.,.051,.02),tint,ENAMEL)
		bead(end-Y*.019,Vector3(wide/7.,.063,.019),tint,ENAMEL,I,7,4)
	for s in [-1.,1.]:
		var p:Vector3=start+X*(wide*s*.459)
		pin(p-Y*.243-Z*.146,p+turn_down.z*.149,.011,IRONWORK,IRON)

func pitch(across:int,along:int):
	var rise:=.311+.166*w
	var run:=w*.5+.139
	var angle:=atan2(rise,run)
	var extent:=Vector2(run,rise).length()
	var peak:=Y*(h+rise-.032)
	for s in [-1.,1.]:
		var rot:=Basis(Z,-angle*s)
		var slope:Vector3=rot.x*s
		var centre:Vector3=peak+slope*extent*.5
		board(centre,Vector3(extent,.076,d+.288),WOOD if full else roof,SLATE,rot)
		if full:
			var edge:Vector3=centre+slope*extent*.5
			pin(edge-Z*(d*.5+.148),edge+Z*(d*.5+.148),.031,"8c4c25",BRASS)
			for end in [-1.,1.]:
				board(centre+Z*((d*.5+.14)*end),Vector3(extent+.034,.106,.059),TEAK,OAK,rot)
				board(centre+Z*((d*.5+.175)*end),Vector3(extent+.037,.033,.019),TRIM,LIME,rot)
			if style in [SEA,MAST,FERN]:
				board(centre+rot.y*.043,Vector3(extent,.036,d+.28),roof,SLATE,rot)
				for j in 4*along:
					var pos:Vector3=centre+Z*(-d*.5-.121+.252*j)+rot.y*.058
					board(pos,Vector3(extent,.05,.034),TRIM if j%4==0 else roof,BRASS,rot)
			else:
				tiles(peak,rot,float(s),extent,along)
			for j in along:
				var p:Vector3=edge+Z*(j+.5-along*.5)-Y*.048
				board(p,Vector3(.178,.117,.113),WOOD,OAK,rot)
				pin(p-X*s*.157-Y*.181,p,.027,WOOD)
		# Sun panels slide out over the south slope of a woken house.
		if across>1 and s>.0:
			delay=1.
			for j in along:
				var at:Vector3=centre+rot.y*.105+Z*((j+.5-along*.5)*.86)
				board(at,Vector3(extent*.66,.03,.74),"e8edf0",IRON,rot)
				board(at+rot.y*.018,Vector3(extent*.63,.02,.7),"1d3f66",ENAMEL,rot)
				if full:
					for k in range(1,4): board(at+rot.y*.03+rot.x*(k/4.-.5)*extent*.63,Vector3(.012,.006,.7),"9fc4dc",IRON,rot)
					board(at+rot.y*.03,Vector3(extent*.63,.006,.012),"9fc4dc",IRON,rot)
			delay=.0
		var facade:Vector3=Z*.5*s*d+Y*(h-.079)
		paint(pigment,LIME)
		var corner:Vector3=X*s*w*.5
		var top:=facade+Y*(rise+.069)
		quad(facade-corner,top,facade+corner,top)
		if full and across>1:
			var old:=frame
			frame=Transform3D(Basis(Y,.0 if s>0. else PI),facade)
			round_window(Y*rise*.445,minf(.227,rise*.217))
			frame=old
	if not full:return
	pin(peak-Z*(d*.5+.204)+Y*.086,peak+Z*(d*.5+.204)+Y*.086,.061,roof,SLATE)
	if across>1:
		var stack:=peak-X*w*.256+Z*d*.229-Y*(rise*.593)
		chimney(stack,.567+rise*.338)
		if style==MAST:radio(peak-Z*d*.28)
		if style in [FARM,GROVE]:
			var p:=peak+Z*(d*.5+.173)
			pin(p,p+Y*.31,.018,IRONWORK,IRON)
			bead(p+Y*.318,Vector3.ONE*.072,GOLD,BRASS)
			pin(p+Y*.239-X*.209,p+Y*.239+X*.166,.011,GOLD,BRASS)
			board(p+Y*.238-X*.131,Vector3(.092,.093,.024),shutters,ENAMEL)

func tiles(top:Vector3,b:Basis,side:float,length:float,along:int):
	# Give each row a rounded lip and stagger its joins by half a tile.
	var rows:=maxi(3,ceili(length/.233))
	var width:=length/rows
	var columns:=along*4
	var stride:=(d+.258)/columns
	for i in rows:
		var start:Vector3=top+(i+.5)*width*b.x*side+b.y*.053
		for j in columns+i%2:
			var size:=stride
			var z:float=(j+.5-columns*.5-.5*(i%2))*stride
			if i%2:
				if j==0:
					z+=stride*.25
					size*=.5
				if j==columns:
					z-=stride*.25
					size*=.5
			var col:=Color(roof)
			if style==MARKET:col=col.lightened(.07)
			col=col.lightened(rng.randf_range(.0,.124)) if rng.randf()<.496 else col.darkened(rng.randf_range(.0,.124))
			var pt:=start+Z*z
			board(pt,Vector3(width+.013,.051,size-.006),col,SLATE,b*Basis(Z,side*.074))
			if j==0 or i==rows-1 or i==0:
				var edge:=pt+b.x*(side*width*.503)+b.y*.006
				pin(edge-Z*size*.477,edge+Z*size*.477,.018,col,SLATE,-1.,6)

func chimney(p:Vector3,rise:float):
	var top:=p+Y*rise
	board(p+Y*rise*.5,Vector3(.237,rise,.296),"954c32",TILE)
	for j in 4:
		board(top-Y*(.13+j*.127),Vector3(.246,.016,.318),"b2704d",TILE)
		board(top+Vector3((.057 if j%2 else -.04),-.067-j*.127,.148),Vector3(.017,.116,.014),"b2704d",TILE)
	board(top-Y*.057,Vector3(.293,.066,.37),GROUT,TILE)
	board(top,Vector3(.323,.058,.402),TRIM,LIME)
	for s in [-1.,1.]:
		turn(top+Z*.093*s,[.071,.019,.078,.088,.059,.109,.067,.136,.083,.172,.074,.19,.061,.19,.049,.116],"ad5630",TILE,10)
		turn(top+Z*.093*s,[.049,.122,.0,.122],DARK,OAK,9)

func radio(at:Vector3):
	turn(at,[.127,.022,.135,.163,.072,.229,.054,.466,.02,.526],IRONWORK,IRON,10)
	for i in 3:
		var p:=at+Y*(.332+i*.153)
		pin(p-X*(.339-.073*i),p+X*(.339-.073*i),.016,GOLD,BRASS)
	pin(at+Y*.373,at+Y*.831,.014,IRONWORK,IRON)
	bead(at+Y*.843,Vector3(.063,.113,.063),"ffbe4d",LAMP)

func lantern_roof(across:int):
	var top:=Y*h
	board(top,Vector3(w+.248,.119,d+.248),TRIM,LIME)
	board(top+Y*.093,Vector3(w+.169,.109,d+.169),roof,SLATE)
	var r:=minf(w,d)*(.344 if style==SPIRE else .389)
	var p:=top+Y*.167
	turn(p,[r*1.069,-.045,r*1.049,.017,r,.031,r,.293,r*1.047,.341],shutters,ENAMEL,16)
	if full:
		for s in [-1.,1.]:
			for lr in [-1.,1.]:
				var pt:Vector3=top+Vector3(w*.5*s,.0,d*.5*lr)
				turn(pt,[.116,.042,.113,.196,.074,.227,.067,.311,.0,.323],TRIM,LIME,8)
				bead(pt+Y*.311,Vector3(.132,.177,.132),GOLD,BRASS)
			for axis in [X,Z]:
				var side:Vector3=axis.cross(Y)
				var end:float=w if axis==X else d
				var width:float=d if axis==X else w
				var q:Vector3=top+axis*end*.5*s+Y*.287
				pin(q-side*width*.5,q+side*width*.5,.027,GOLD,BRASS)
				for j in int(width*4.):
					var leg:Vector3=q+side*((j+.5)/int(width*4.)-.5)*width
					pin(leg-Y*.196,leg,.014,IRONWORK,IRON,-1.,5)
		for i in 16:
			var angle:float=TAU*i/16.
			var b:=Basis(Y,angle)
			board(p+b.z*(r+.003)+Y*.168,Vector3(r*.329,.212,.029),GLASS,PANE,b)
			board(p+b.z*(r+.022)+Y*.168,Vector3(.026,.223,.034),GOLD,BRASS,b)
		for y in [.0,.031,.309,.349]:rim(p+Y*y,r*1.039,.019,GOLD,BRASS,I,24)
	p+=Y*.353
	var high:=r*(.613 if style==SPIRE else .876)
	var profile:Array=[]
	for i in 10:
		var t1:=i*PI/18.
		profile.append(r*1.081*cos(t1))
		profile.append(high*sin(t1))
	turn(p,profile,roof,SLATE,24)
	if not full:return
	for i in 8:
		var dir:=X.rotated(Y,i*PI*.25)
		var prev:=p+dir*r*1.084
		for j in range(1,10):
			var a:=j*PI/18.
			var m:=p+dir*(r*1.084*cos(a))+Y*(high*sin(a))
			pin(prev,m,.014,GOLD,BRASS,-1.,5)
			prev=m
	p+=Y*high
	turn(p,[.122,-.063,.123,.016,.061,.063,.057,.093,.03,.264,.0,.352],GOLD,BRASS,12)
	if style==STAR:
		for s in [-1.,1.]:rim(p+Y*.227,.18,.016,GOLD,BRASS,Basis(X,s*.861))
		bead(p+Y*.227,Vector3.ONE*.123,"ffce78",LAMP)
	if across>2 and style==SPIRE:
		for side in [-1.,1.]:
			var end:=top+Vector3(w*.39*side,.261,d*.374)
			turn(end,[.136,-.134,.142,.068,.074,.117,.054,.181],TRIM,LIME)
			bead(end+Y*.164,Vector3(.137,.272,.137),"ffdb9b",LAMP)
