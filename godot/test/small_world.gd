extends "res://test/in_the_grass.gd"
## Close views of the smaller neighbours from regular habitat visits.
const SMALL=["pigeon","songbird","butterfly","bumblebee","swallowtail","cat","lucky","swallow","bat","moth","glow"]
const WALKING=["pigeon","songbird","swallowtail","cat"]
func roster()->Array:
	return SMALL

func setup(tag:String):
	if tag in WALKING:
		super.setup(tag)
		return
	var saves={"bat":"at-dusk","swallow":"lift","moth":"warm-evening","glow":"warm-evening","lucky":"kitten"}
	reopen(saves.get(tag,"clover"))
	game.field.active=false
	game.hidden=true
	animal=null
	var angle:=.791
	height=.0
	match tag:
		"butterfly","bumblebee":
			pass_time(3.)
			pass_time(fposmod(-.842-at_dive(),22.5))
			for bug in game.visitors.insects:
				if bug.name==tag: animal=bug.model;break
			height=.025
			distance=.314
			slope=.743
			if tag=="bumblebee":
				angle=1.561
				slope=1.21
				distance=.222
				height=.007
		"bat":
			for rec in game.growing.life.values():
				if rec.has("bat"): animal=rec.bat.body;break
			pass_time(1.409)
			distance=.621
			slope=.276
			angle=.629
		"swallow":
			pass_time(2.18)
			animal=game.spires.flock[0].body
			distance=.712
			slope=.37
			angle=.753
		"lucky":
			animal=game.whiskers.spots.values()[0].root
			pass_time(.68)
			distance=.981
			slope=.218
			height=.21
			angle=.486
		"moth","glow":
			pass_time(1.72 if tag=="moth" else .571)
			for friend in game.habitat.animals.values():
				if friend.id==tag and (tag=="moth" or flashing_soon(friend)):
					animal=friend.body
					break
			distance=.248 if tag=="moth" else .132
			slope=.871 if tag=="moth" else .451
	expect(is_instance_valid(animal) and animal.visible,"Found "+tag)
	if not is_instance_valid(animal): return
	track=animal.global_position
	start_angle=animal.global_rotation.y+angle
	print(tag," at ",track)

func flashing_soon(friend:Dictionary)->bool:
	var p:Vector3=friend.home
	var cycle:=fposmod(game.t+friend.phase*.43+.244*p.z+.276*p.x+.826,3.726)
	return cycle>1.226 and cycle<1.734

func observe(tag:String,age:float):
	if tag in WALKING:
		super.observe(tag,age)
		return
	var u:=age/(LENGTH/24.)
	track=track.lerp(animal.global_position,.624)
	var angle:=start_angle+.38*(u-.35)
	var target:=track+Y*height
	var view:=Vector3(.0,slope+.134*u,1.).rotated(Y,angle)
	game.cam.place(target+view*distance,target,35.)
