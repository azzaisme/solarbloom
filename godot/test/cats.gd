extends "res://test/arrange.gd"
var world

func view(id:String,variant:String):
	var spot:Dictionary=world.spots.values()[0]
	expect(spot.data.variant==variant,variant)
	expect(spot.paw!=null,"Paw has a pivot")
	var p:Vector3=spot.root.position
	var forward:Vector3=Vector3.BACK.rotated(Vector3.UP,spot.root.rotation.y)
	var other:=forward.rotated(Vector3.UP,PI*.5)
	var camera:Vector3=p+forward*.873+other*.459+Vector3.UP*.396
	game.cam.place(camera,p+Vector3.UP*.21,33.)
	if draw:
		game.field.quiet=true
		await photo(id)
		game.field.quiet=false

func begin():
	await arrive("kitten")
	world=game.whiskers
	expect(not world.known and world.spots.size()==1,"Undiscovered")
	if world.spots.is_empty(): finish("Cats");return
	var guest:Dictionary=world.spots.values()[0]
	var p:Vector3=guest.root.position
	expect(p.distance_to(game.hero.position)<1.84,"A step away")
	expect(not guest.has("marks") and world.last_meow<0.,"No hints before discovery")
	var cam=game.cam
	cam.place(p+Vector3(1.164,.93,1.731),p+Vector3.UP*.151,47.)
	world.next_check=0.
	game.step_controls(.115)
	print("Found ",game.action.get("id")," at ",p)
	expect(game.action.get("kind")=="cat","A first sighting")
	cam.place(p+Vector3(1.,1.,.0),p+Vector3(2.,1.,.0),42.)
	world.next_check=0.
	game.step_controls(.107)
	expect(game.action.get("kind")!="cat","Turn away")
	cam.place(p+Vector3(1.164,.93,1.731),p+Vector3.UP*.151,47.)
	world.next_check=0.
	game.step_controls(.115)
	await photo("surprise")
	await view("lucky","standard")
	key(KEY_E)
	expect(world.known and world.spots.is_empty(),"An only gift")
	expect(world.departing.size()==1,"It jumps")
	pour(.46)
	game.cam.place(p+Vector3(1.87,.736,1.153),p+Vector3(.0,.484,.663),34.)
	await photo("jump")
	pour(.82)
	expect(world.departing.is_empty(),"Complete the leap")
	key(KEY_TAB)
	choose("Lucky cats")
	expect(game.ledger.book.get("id")=="lucky","A new entry in the field book")
	await photo("cat-book")
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	reopen("gold-cat")
	pour(.767)
	expect(world.spots.size()>1 and world.known,"Several visitors")
	expect(world.spots.values()[0].has("marks"),"Prints if you've met before")
	await view("gold","golden")
	var others:=int(world.spots.size())-1
	key(KEY_E)
	expect(world.spots.size()==others,"Other cats keep hiding")
	reopen("rainbow-cat")
	pour(.668)
	await view("rainbow","rainbow")
	key(KEY_E)
	expect(world.spots.size()==others,"Claim a rainbow")
	finish("Cats")
