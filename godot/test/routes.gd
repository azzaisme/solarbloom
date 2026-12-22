extends "res://test/arrange.gd"
const CASES={
	"drift":["travel-jetty-sandbar",8,54,"hover"],
	"back":["travel-sandbar-jetty",8,48,"hover"],
	"glide":["travel-cliff-pier",22,53,"glide"],
	"pier":["travel-pier-sandbar",10,55,"glide"],
	"roof":["travel-climb-boathouseRoof",-6,26,"climb"],
	"climb":["travel-climb-marketRoof",30,20,"climb"],
	"high":["travel-climb-marketRoofTop",33,21,"climb"],
	"lower":["travel-down-marketRoofTop",32,21,"climb"],
	"down":["travel-down-marketRoof",31,19,"climb"],
	"observatory":["gate-observatory",33,-48,"glide"],
	"empty":["perch-back",31,-48,"glide"],
	"moat":["gate-cistern",40,35,"hover"]
}

func take(label:String,what:String,view:Vector3,target:Vector3,fov:=43.):
	if not draw or not args.has(label): return
	game.field.active=false
	game.cam.place(view,target,fov)
	await photo(label)
	print(what," ",game.hero.position," ",game.flight.lifted)

func begin():
	await arrive("travel-jetty-sandbar")
	var flight=game.flight
	for id in CASES:
		if draw and not args.has(id) and not args.has(id+"-land") and not args.has(id+"-front") and not args.has(id+"-start"): continue
		var route:Array=CASES[id]
		reopen(route[0])
		var start:Vector3=game.hero.position
		var dest:=Vector3(route[1]+.5,game.surface(route[1]+.5,route[2]+.5),route[2]+.5)
		var face:Vector3=(dest-start)*Vector3(1.,0.,1.)
		face=face.normalized()
		var right:=face.cross(Vector3.UP)
		var eye:=right*1.739-face*2.599+Vector3.UP*1.236
		await take(id+"-start",id,start+eye,start+Vector3.UP*.382+face*.816)
		key(KEY_E)
		expect(flight.active,id+" launch "+str(game.action))
		if not flight.active: continue
		expect(flight.now.kind==route[3],id+" style")
		var length:float=flight.now.seconds
		pour(length*.504)
		var p:Vector3=game.hero.position
		expect(flight.active and flight.lifted>.91,id+" visible")
		expect(p.distance_to(start)>.237 and p.distance_to(dest)>.217,id+" not a cut")
		expect(flight.wings[0][0].visible==(route[3]=="glide"),id+" deploy glider")
		expect(flight.boots[0][0].visible==(route[3]!="climb"),id+" hover boots")
		var target:=p+Vector3.UP*.387
		var middle:=right*.996-face*2.401+Vector3.UP*1.167 if route[3]=="glide" else right*1.471-face*1.816+Vector3.UP*.81
		await take(id,id,p+middle,target,38.)
		await take(id+"-front",id,p+right*1.426+face*2.225+Vector3.UP*.78,target,36.)
		pour(length*.496+.126)
		expect(not flight.active and not flight.wings[0][0].visible,id+" pack folds")
		expect(game.hero.position.distance_to(dest)<.08,id+" landing "+str(game.hero.position)+" "+str(dest))
		await take(id+"-land",id,game.hero.position+eye,game.hero.position+Vector3.UP*.366)
	reopen("travel-cliff-pier")
	key(KEY_E)
	pour(.366)
	reopen("travel-jetty-sandbar")
	expect(not flight.active and not flight.boots[0][0].visible,"Switching saves folds wings")
	finish("Journey")
