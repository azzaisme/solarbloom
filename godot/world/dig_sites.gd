extends "res://world/stock.gd"
## The shallow scoop and its edging are permanent. Loose material above
## them is replenished by the island's refill clock, storms and Tide.
const SALT=["dcad76","eabe86","d8a260","ffdb8e"]
const BLUE=["7f818d","5d616f","9e9082","bcc0bc"]
const BRICK=["ac4b29","d5754d","c5542b","e7a17c"]

func build_pile(style:String,v:int)->ArrayMesh:
	variation=v
	var sand:=style=="dig-shore"
	var quarry:=style=="dig-quarry"
	var spoil:=style=="dig-spoil"
	var paving:=style=="dig-paving"
	var fill:Array=SALT if sand else BLUE if quarry else BRICK if paving else LOAM if spoil else COBBLE
	delay=-1.
	# A scooped dish and asymmetric clods keep the spot legible when empty.
	turn(O,[.414,-.017,.403,.014,.342,.042,.28,.027,.239,.012,.0,.012],"c99754" if sand else "6b4d39",LIME,24)
	for i in 19:
		var a:=i*TAU/19.+variation
		var v0:=ray(a)*(.393+.022*sin(a*4.61))
		var h:=.077+.069*sin(a*1.12)*sin(a*1.12)
		if sand:h*=.478
		stone(v0+Y*h*.217,Vector3(.156,h,.14),fill[(i+2)%4],i)
	if sand:
		beach()
	elif paving:
		causeway()
	elif spoil:
		clay_bank()
	else:
		scree(fill,quarry)
	return take()

func beach():
	section(Vector3(-.261,.017,.195),Basis(Y,-.738)*Basis(Z,.191),-1.)
	shell(O,I,1.17)
	section(O,I,-1.)
	for i in 19:
		var d:=ray(i*2.42)
		stone(d*(.24+.042*cos(i*8.))+Y*.014,Vector3(.057,.026,.034),IVORY if i%3 else "c0864a",i)
	for i in 12:
		delay=i/12.
		var v:=ray(i*2.41)*(.22-.014*i)
		var h:=.041+.016*i
		stone(v+Y*h*.54,Vector3(.366,.108+h,.271),SALT[i%4],i)
	for i in 4:
		section(ray(2.43*i+variation)*(.217-.028*i)+Y*(.115+.042*i),Basis(Y,1.627*i)*Basis(X,.243),.25+.167*i)
		shell(O,I,.85+.163*cos(i*1.171))
	section(Vector3(.04,.232,-.024),Basis(Y,.74)*Basis(X,.169),.875)
	for i in 5:
		var v:=ray(TAU*i/5.)
		pin(O,v*.102-Y*.019,.033,"f48146",TILE,.008,8)
		for j in 3:bead(v*(.026+j*.022)+Y*(.031-j*.009),Vector3.ONE*.012,IVORY,STOCK,I,6,3)

func shell(at:Vector3,axes:Basis,f:float):
	for i in 9:
		var a:=(i-4)*.235
		var v:=axes*ray(a)
		var c:=IVORY if i%2 else "f19160"
		pin(at,at+v*.087*f+axes.y*.017*f,.006*f,c,PORCELAIN,.015*f,7)
		bead(at+v*.087*f+axes.y*.017*f,Vector3.ONE*.031*f,c,PORCELAIN,I,7,4)
	bead(at+axes.z*.047*f+axes.y*.021*f,Vector3(.098,.036,.081)*f,"efba82",PORCELAIN,axes,9,4)

func causeway():
	for i in 11:
		delay=(i%4)*.125
		var a:=i*TAU/11.
		tile(ray(a)*.261+Y*.047,Vector3(.144,.087,.204),Basis(Y,a)*Basis(X,.113*sin(a)),BRICK[i%3],BRICK[3])
	for i in 6:
		delay=(2+i)*.125
		var a:=(i+variation)*.438
		var axes:=Basis(Y,a)*Basis(X,.283*sin(i*2.56))
		var p:=ray(i*2.41)*.091+Y*(.073+i*.035)
		tile(p,Vector3(.231,.093,.144),axes,BRICK[i%3],"f1ad72")
		pin(p+axes.y*.047-axes.x*.084,p+axes.y*.048+axes.x*.084,.005,LOAM[1],TILE)

func clay_bank():
	for i in 17:
		var a:=i*2.42
		delay=floori(i*.47)*.125
		stone(ray(a)*(.26-i*.011)+Y*(.049+.013*i),Vector3(.221,.129,.197),BRICK[i%4] if i%2 else LOAM[i%3],i,TILE)
	for i in 7:
		delay=i*.125
		var p:=ray(i*2.319)*.212+Y*.081
		pin(p-X*.047,p+X*.048+Y*.081,.017,WOOD[i%4],OAK,.003)

func scree(palette:Array,quarry:bool):
	for i in 13:
		var a:=i*2.398
		var p:=ray(a)*(.262-.016*i)+Y*(.065+.016*i)
		delay=floori(i*.604)*.125
		var c:String=palette[(variation+i)%4]
		stone(p,Vector3(.237,.143+.031*sin(a),.199),c,i,SLATE)
		if quarry:
			pin(p-.076*X+.059*Y,p+.077*X+.053*Y,.007,IVORY,LIME,.003)
		if i%4==0:
			var v:=ray(a)
			stone(p+v*.103+Y*.011,Vector3(.126,.081,.105),"b04e2f",i,TILE)
	if not quarry:
		section(Vector3(-.09,.159,.114),Basis(Y,-.296)*Basis(Z,.31),.5)
		nut(O,.058)
		section(Vector3(.056,.149,-.008),Basis(Y,.347)*Basis(Z,.176),.875)
		pipe(X*.205,.041,.344,Basis(Z,-PI*.5),STEEL)
