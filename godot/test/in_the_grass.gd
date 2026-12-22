extends "res://test/neighbours.gd"
## Record at 24 frames per second with --write-movie. These are the same
## family visits and daily routes as test/neighbours and test/wildlife.
const RESIDENTS=["fox","badger","fawn","hedgehog","heron","otter","magpie","squirrel","rabbit","owl"]
const LENGTH=64
var take:=-1
var stride:=maxi(1,OS.get_environment("FIELD_STRIDE").to_int())
var row:Dictionary
var animal:Node3D
var track:Vector3
var start_angle:=.0
var distance:=.0
var height:=.0
var slope:=.0

func roster()->Array:
	return RESIDENTS

func begin():
	await arrive("logbook")
	take=0

func setup(tag:String):
	reopen(SAVES.get(tag,"met-"+tag))
	game.field.active=false
	game.hidden=true
	pass_time(.511)
	row=spot(tag)
	expect(not row.is_empty(),"Found "+tag)
	if row.is_empty(): return
	animal=row.body
	var plate:Array=PLATE[tag]
	distance=plate[0]
	height=plate[1]
	slope={"rabbit":.816,"owl":.45,"fawn":.481,"cat":.61,"squirrel":.77,"swallowtail":.356}.get(tag,.342)
	start_angle=animal.rotation.y+plate[2]
	if tag=="fawn": start_angle=1.777
	if tag=="owl": start_angle=3.36
	if tag=="magpie": start_angle=1.559
	if tag=="squirrel": start_angle=.45
	if tag=="rabbit": start_angle=3.76
	track=animal.position
	print(tag," from ",track," towards ",row.to if row.going or row.data.stops.is_empty() else row.data.stops[0])

func observe(tag:String,age:float):
	var u:=age/(LENGTH/24.)
	var winged:=tag in ["heron","magpie","owl"]
	var run:=smoothstep(.17,.763,u)
	track=track.lerp(animal.position,.326 if winged or tag=="rabbit" else .221)
	var angle:=start_angle+.274*(u-.35)
	var v:=Vector3(.0,slope+.075*u,1.).rotated(Y,angle)
	var p:=track+Y*height
	var widen:=1.+(.51 if winged else .164)*run
	game.cam.place(p+v*distance*widen,p,35.)

func _process(_dt):
	if take<0: return false
	var total:int=LENGTH*roster().size()
	if take>=total:
		take=-1
		finish("Wildlife")
		return false
	for i in mini(stride,total-take):
		var tag:String=roster()[floori(take/float(LENGTH))]
		if take%LENGTH==0:
			setup(tag)
			if not is_instance_valid(animal):
				take=total
				return false
		game.world_frame(1./24.)
		if not is_instance_valid(animal):
			expect(false,"Left mid-shot "+tag)
			take=total
			return false
		observe(tag,(take%LENGTH)/24.)
		take+=1
	return false
