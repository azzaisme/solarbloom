extends "res://world/instruments.gd"
## Tock's street cabinets. A single piece of joinery includes all the
## moving parts. Only the axles and hands move when the tower catches up.
const HAND_HOUR=7.
const HAND_MINUTE=8.
const DRUM=9.
const PENDULUM=10.
const REED=11.
const PEARL=28
const LACQUER=["1b5c56","923c27","2a5065","694446","147369","35365d"]
const BASES=["9a6041","995244","8f7853","784630","a26340","703831"]
var paintwork:String
var wood:String
var code:int

func casework(style:int)->ArrayMesh:
	code=style
	paintwork=LACQUER[code]
	wood=BASES[code]
	var f:=code%3
	turn(O,[.347,-.017,.347,.035,.327,.072,.314,.106,.297,.119,.0,.119],"ddbf91",LIME,32)
	turn(O,[.291,.117,.296,.131,.294,.147,.249,.158,.226,.214,.219,.242,.0,.242],wood,OAK,22)
	rim(Y*.141,.284,.013,GOLD,BRASS,I,24)
	for j in 3:
		var d:=Z.rotated(Y,(j+1)*PI*.5)
		var b:=Basis(Y,(j+1)*PI*.5)
		board(d*.155+Y*.408,Vector3(.209,.348,.021),paintwork,ENAMEL,b)
		for i in 3:
			var p:=d*.171+Y*(.388+.053*i)
			board(p,Vector3(.143,.024,.009),JET,IRON,b)
			board(p+Y*.013,Vector3(.144,.009,.011),BRONZE,BRASS,b)
	for j in [-1.,1.]:
		for k in [-1.,1.]:
			var p:=Vector3(.157*j,0,.151*k)
			turn(p,[.052,.192,.046,.251,.039,.264,.028,.276,.027,.536,.044,.552,.044,.606],wood,OAK,12)
			for y in [.269,.539]:rim(p+Y*y,.037,.007,GOLD,BRASS,I,10)
	# An open cabinet, with a dark velvet backing rather than a black hole.
	board(Y*.398-Z*.114,Vector3(.302,.373,.066),JET,IRON)
	if f==1: escapement()
	else: pendulum()
	turn(O,[.217,.571,.227,.588,.229,.602,.206,.614,.176,.638,.0,.64],paintwork,ENAMEL,22)
	rim(Y*.606,.223,.009,GOLD,BRASS,I,22)
	if f==0:round_face()
	elif f==1:carillon()
	else:mantel()
	return take()

func escapement():
	var center:=Y*.394+Z*.117
	disk(center-Z*.109,.099,.055,BRONZE,BRASS,FACE,21)
	delay=DRUM
	rim(center,.115,.017,BRONZE,BRASS,FACE,24)
	rim(center+Z*.011,.108,.006,GOLD,BRASS,FACE,24)
	for j in 18:
		var b:=Basis(Z,TAU*j/18.)
		board(center+b.y*.134,Vector3(.018,.027,.024),GOLD,BRASS,b)
		if j%3==0:
			board(center+b.y*.064,Vector3(.017,.095,.014),"f1a848",BRASS,b)
			bead(center+b.y*.082+Z*.018,Vector3.ONE*.018,IVORY,PEARL,I,7,4)
	disk(center,.031,.068,GOLD,BRASS,FACE,14)
	delay=.0

func pendulum():
	var bearing:=Y*.571+Z*.133
	disk(bearing,.029,.096,BRONZE,BRASS,FACE,12)
	delay=PENDULUM
	var weight:=bearing-Y*.214
	pin(bearing,weight,.011,GOLD,BRASS)
	disk(weight,.069,.029,BRONZE,BRASS,FACE,20)
	disk(weight+Z*.019,.053,.014,GOLD,BRASS,FACE,20)
	bead(weight+Z*.028,Vector3(.048,.048,.023),"ffe186",PEARL,I,12,5)
	delay=.0

func round_face():
	var p:=Y*.918
	pin(Y*.593,p,.087,wood,OAK)
	for hand in [-1.,1.]:
		var q:=Vector3(.14*hand,.636,.0)
		pin(q,q+Vector3(.073*hand,.112,.0),.019,GOLD,BRASS)
		bead(q,Vector3.ONE*.061,BRONZE,BRASS)
	disk(p,.282,.194,paintwork,ENAMEL,FACE,40)
	for side in [-1.,1.]:rim(p+Z*.089*side,.269,.018,GOLD,BRASS,FACE,36)
	for i in 12:
		var b:=Basis(Z,TAU*i/12.)
		board(p+b.y*.279,Vector3(.037,.023,.114),GOLD,BRASS,b)
	dial()
	finial(Y*1.191)

func mantel():
	arch(Y*.599,.454,.609,.271,.229,paintwork,ENAMEL,24)
	for signum in [-1.,1.]:
		var base:=Vector3(.222*signum,.611,.0)
		turn(base,[.047,.0,.047,.032,.029,.057,.027,.289,.044,.317,.032,.344],wood,OAK,12)
		rim(base+Y*.291,.034,.007,GOLD,BRASS,I,12)
	for j in 15:
		var angle:=(j-7)*PI/15.
		var axes:=Basis(Z,angle)
		board(Y*.973+axes.y*.248,Vector3(.049,.032,.297),wood,OAK,axes)
		board(Y*.973+axes.y*.258+Z*.149,Vector3(.051,.014,.007),GOLD,BRASS,axes)
	dial()
	finial(Y*1.224)

func dial():
	var p:=Y*.918+Z*.142
	disk(p-Z*.024,.238,.073,BRONZE,BRASS,FACE,40)
	rim(p,.233,.016,GOLD,BRASS,FACE,36)
	disk(p+Z*.012,.211,.012,IVORY,PORCELAIN,FACE,36)
	rim(p+Z*.019,.143,.003,BRONZE,BRASS,FACE,32)
	rim(p+Z*.021,.137,.002,paintwork,ENAMEL,FACE,32)
	for j in 60:
		var b:=Basis(Z,TAU*j/60.)
		var h:=.037 if j%5==0 else .016
		var w:=.013 if j%5==0 else .004
		board(p+b.y*(.201-h*.5)+Z*.021,Vector3(w,h,.006),JET,IRON,b)
		if j%15==0:
			bead(p+b.y*.16+Z*.027,Vector3.ONE*.014,IVORY,PEARL,I,7,4)
	for minute in [false,true]:
		delay=HAND_MINUTE if minute else HAND_HOUR
		var pivot:=p+Z*(.048 if minute else .033)
		var length:=.178 if minute else .115
		var colour:="963225" if minute else "183839"
		pin(pivot-Y*.047,pivot+Y*length,.011 if minute else .018,colour,ENAMEL,.004)
		rim(pivot+Y*length*.723,.013 if minute else .021,.006,colour,ENAMEL,FACE,12)
	delay=.0
	disk(p+Z*.041,.021,.051,GOLD,BRASS,FACE,14)

func finial(p:Vector3):
	turn(p,[.038,.0,.036,.033,.026,.051,.024,.081,.0,.096],GOLD,BRASS,12)
	bead(p+Y*.09,Vector3.ONE*.091,"ffcb55",PEARL,I,16,8)

func carillon():
	for hand in [-1.,1.]:
		var q:Vector3=X*.169*hand
		turn(q,[.044,.587,.033,.688,.021,.714,.021,.982,.041,1.019],paintwork,ENAMEL,14)
		rim(q+Y*.673,.037,.011,GOLD,BRASS,I,11)
	pin(X*.213+Y*1.006,-X*.213+Y*1.006,.027,BRONZE,BRASS)
	delay=REED
	turn(O,[.143,.723,.144,.747,.118,.762,.094,.841,.086,.904,.064,.929,.025,.942,.019,1.016],GOLD,BRASS,25)
	rim(Y*.754,.128,.008,BRONZE,BRASS,I,24)
	rim(Y*.839,.096,.005,BRONZE,BRASS,I,24)
	pin(Y*.954,Y*.722,.011,JET,IRON)
	bead(Y*.713,Vector3.ONE*.051,IVORY,PEARL)
	delay=.0
	turn(O,[.079,.986,.227,1.021,.203,1.044,.141,1.12,.081,1.174,.0,1.188],paintwork,ENAMEL,26)
	rim(Y*1.032,.218,.011,GOLD,BRASS,I,26)
	finial(Y*1.167)
