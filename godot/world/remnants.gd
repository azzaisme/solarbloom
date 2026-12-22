extends "res://world/dig_sites.gd"
## The objects that come loose should be recognisable at arm's length too.
## The pack, the claws on couriers and the arc to Bloombot share these.
const LOOSE=["scrap","gears","metal","gear","clay","brick","stone","sand","glass","seeds","timber","wood","driftwood","plank","crystal"]

func made(kind:String)->ArrayMesh:
	match kind:
		"scrap","metal":
			gear(O,.081,I,COPPER,4)
			nut(Y*.017,.03,I,TEAL)
			nut(-Y*.017,.03,Basis(X,PI),STEEL)
		"gear","gears":
			gear(O,.085,I,GOLD,6)
			rim(Y*.021,.021,.006,TEAL,ENAMEL,I,12)
			rim(-Y*.021,.021,.006,TEAL,ENAMEL,I,12)
		"sand":
			stone(-Y*.011,Vector3(.134,.086,.102),SALT[2],3)
			shell(-Z*.029+Y*.018,I,.841)
			for i in 4:
				var d:=ray(1.73*i)*.049
				bead(d,Vector3.ONE*.031,SALT[i],LIME,I,6,3)
		"stone":
			stone(O,Vector3(.131,.088,.114),BLUE[2],7,SLATE)
			stone(Vector3(.028,.027,-.014),Vector3(.069,.072,.083),BLUE[0],1,SLATE)
			pin(Vector3(-.047,.024,.027),Vector3(.026,.049,-.012),.005,IVORY,LIME,.003)
		"glass","crystal":
			leaded(O,.141,FACE,"5de5dc")
			leaded(Y*.016,.107,Basis(Y,.735)*FACE,"338abb")
			pin(Vector3(-.039,.023,.039),Vector3(.042,.026,-.018),.005,IVORY,PANE,.003)
		"brick","clay":
			tile(O,Vector3(.142,.067,.104),I,CLAY,"faa343")
			stone(Vector3(-.019,.036,.006),Vector3(.079,.049,.063),"c54021",3,TILE)
			tile(-Y*.016,Vector3(.119,.069,.086),Basis(Y,.206),BRICK[1],BRICK[3])
		"timber","wood","driftwood","plank":
			for i in 3:
				var p:=ray(i*TAU/3.)*.027
				var l:=.065+.008*sin(2.4*i)
				turn(p,[.0,-l,.021,-l,.027,.0,.023,l,.0,l],WOOD[i],OAK,10)
				for signum in [-1.,1.]:
					disk(p+Y*l*signum,.018,.008,"eaba78",OAK,I,11)
			for i in 3:rim(Y*(i-1)*.012,.054,.006,"ebac4e",CANVAS,I,13)
		"seeds":
			acorn(-Y*.016,.98,I)
			for s in [-1.,1.]:petal(Y*.034,Basis(Z,-.933*s),.542,"a8d533")
		_:push_error("Unmapped loose material "+kind)
	return take()
