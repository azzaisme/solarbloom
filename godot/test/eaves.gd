extends "res://test/nature.gd"
func find_box(kind:String)->Dictionary:
	for rec in game.growing.life.values():
		if rec.row.type==kind: return rec
	return {}

func begin():
	await arrive("eaves")
	var rec:=find_box("batBox")
	expect(not rec.is_empty(),"A home beside fresh water")
	if rec.is_empty(): finish("Eaves");return
	expect(rec.row.occupied and not rec.bat.body.visible,"Sleep during the day")
	var birds:=find_box("birdBox")
	expect(not birds.is_empty() and birds.animals[0][0].visible,"A robin on the dowel")
	await portrait("box",birds.animals[0][0],.483,.071,.449,.791)
	reopen("at-dusk")
	rec=find_box("batBox")
	var bat:Dictionary=rec.bat
	var b:Node3D=bat.body
	var hand:Node3D=bat.wings[0][1]
	var upper:Node3D=bat.wings[0][0]
	expect(rec.row.out and b.visible,"Come out as the light fades")
	var slope:=.0
	var minimum:=2.
	var maximum:=.0
	for i in 119:
		pour(1./30.)
		var low:float=b.position.y
		minimum=minf(minimum,low)
		maximum=maxf(maximum,low)
		slope=maxf(slope,absf(hand.rotation.z-upper.rotation.z))
		expect(b.transform.is_finite() and bat.eye.scale.y>0.,"Bat")
		if i in [21,61,98]:
			await portrait("bat"+str(i),b,.534,.01,.276,.629)
	expect(slope>.52 and maximum-minimum>.86,"Fold and dip")
	reopen("lift")
	pour(1.28)
	expect(game.spires.flock.size()>=3,"The swallows have the top floors")
	var q:Dictionary=game.spires.flock[0]
	var swallow:Node3D=q.body
	expect(swallow.visible,"Out on the wing")
	var prev:Vector3=swallow.global_position
	expect(prev.y>game.spires.top-1.62,"Circling the tower")
	var wrist:Node3D=q.wings[1][1]
	var old:=wrist.rotation.z
	var motion:=false
	for i in 120:
		pour(1./30.)
		if not is_equal_approx(old,wrist.rotation.z): motion=true
		var p:Vector3=swallow.global_position
		expect(prev.distance_to(p)<.311,"No jumps")
		prev=p
		if i in [28,63,104]:
			await portrait("bird"+str(i),swallow,.61,.0,.37,.753)
	expect(motion,"Swallow wingbeat")
	reopen("quiet-square")
	pass_time(.91)
	expect(game.spires.flock.all(func(e):return not e.body.visible),"Swallows leave before the Spire wakes")
	finish("Eaves")
