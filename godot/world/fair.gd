extends "res://world/joinery.gd"
## Rope lights and the last scraps of fabric from the awning maker.
const INK=["cd3a26","ffe7bc","ed8d24","f5d058","198587","d8423a"]
const BRONZE="9a581d"
const TIN="393438"
const COL="ffd88b"

func post(at:Vector3)->Vector3:
	pin(at+Y*.933,at+Y*1.968,.019,TIN,IRON)
	turn(at+Y*1.913,[.021,-.026,.033,.0,.043,.024,.032,.044,.016,.051],BRONZE,BRASS,8)
	bead(at+Y*1.984,Vector3(.052,.1,.052),"d6963b",BRASS)
	return at+Y*1.909

func rope(a:Vector3,b:Vector3,t:float)->Vector3:
	return a.lerp(b,t)-Y*sin(PI*t)*(.111+a.distance_to(b)*.041)

func light(p:Vector3,height:float):
	var q:=p-Y*height
	pin(p,q,.006,TIN,IRON,-1.,5)
	turn(q,[.018,-.021,.021,-.013,.025,.008,.017,.018],BRONZE,BRASS,8)
	bead(q-Y*.054,Vector3(.081,.093,.081),COL,LAMP,I,9,6)

func pendant(a:Vector3,b:Vector3,z:Vector3,ink:String):
	paint(ink,NEEDLE)
	var m:=(a+b)*.5
	var bottom:=m-Y*.186+z*.032
	var nm:=z.normalized()
	var start:=n
	put(a,nm,Vector2(.0,.0))
	put(b,nm,Vector2(1.,.0))
	put(m.lerp(bottom,.37)+z*.014,nm,Vector2(.5,.37))
	put(bottom,nm,Vector2(.5,1.))
	for index in [0,2,1,0,3,2,2,3,1]:t.add_index(start+index)

func garland(d:Vector3,tone:int)->ArrayMesh:
	var a:=Y*1.909
	var b:=a+d
	var n_links:=maxi(8,ceili(d.length()*7.))
	var normal:=d.normalized().cross(Y)
	for i in n_links:
		var q:=rope(a,b,(i+1.)/n_links)
		pin(rope(a,b,float(i)/n_links),q,.008,TIN,IRON,-1.,5)
	var count:=maxi(3,roundi(d.length()/.246))
	for i in range(1,count):
		var u:=i/float(count)
		var r:=.385/count
		if i%2==1:light(rope(a,b,u),.073+.046*sin(8.*i+tone))
		else:pendant(rope(a,b,u-r),rope(a,b,u+r),normal,INK[(tone+i/2)%INK.size()])
	return take()
