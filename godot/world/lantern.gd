extends "res://world/joinery.gd"
## A path lantern: a brass stem that bends over like a snowdrop, a warm glass
## bell, and a leaf on top that drinks the sun all day.
func grow(full:=true)->ArrayMesh:
	var sides:=10 if full else 6
	turn(O,[.0,.0,.105,.0,.1,.035,.055,.06,.04,.1],"d8c3a2",LIME,sides)
	var last:=Y*.06
	var steps:=10 if full else 6
	for i in range(1,steps+1):
		var u:=i/float(steps)
		var bend:=maxf(.0,u-.62)/.38
		var p:=Y*(.06+.92*u-.13*bend*bend)+X*(.27*bend*bend)
		pin(last,p,.021-.007*u,"9a6a34",BRASS,-1.,6 if full else 4)
		last=p
	# The bell hangs from the tip.
	turn(last,[.0,.01,.03,.0,.036,-.03,.068,-.06,.075,-.075],"2f6b5c",ENAMEL,sides)
	turn(last,[.066,-.07,.078,-.11,.07,-.16,.04,-.195,.0,-.205],"ffcf82",LAMP,sides)
	if full:
		for i in 3:
			var v:=X.rotated(Y,i*TAU/3.)
			pin(last+v*.074-Y*.07,last+v*.082-Y*.115,.007,"d7973d",BRASS,-1.,4)
			pin(last+v*.082-Y*.115,last+v*.045-Y*.198,.007,"d7973d",BRASS,-1.,4)
	# Two leaves, one of them a sun panel.
	for s in [-1.,1.]:
		var from:=Y*(.52 if s>.0 else .7)
		var tip:Vector3=from+X*(-.2*s)+Y*.1+Z*.05*s
		var side:=(tip-from).cross(Y).normalized()*.055
		var middle:=from.lerp(tip,.5)+Y*.03
		paint("1d3f66" if s>.0 else "4f8a4a",ENAMEL)
		quad(from,middle-side,middle+side,tip)
		quad(from-Y*.008,middle+side-Y*.008,middle-side-Y*.008,tip-Y*.008)
	return take()
