extends "res://test/tower.gd"
## Street to garden using the same camera and movement as the game.
## FIELD_STRIDE skips drawing intermediate frames for contact sheets.
const END=384
var take:=-1
var stride:=maxi(1,OS.get_environment("FIELD_STRIDE").to_int())
var bed:Vector2i

func begin():
	await arrive("lift")
	game.field.active=false
	game.hidden=true
	game.cam.yaw=1.114
	game.cam.pitch=.192
	game.cam.follow(game.hero.position,.0,true)
	take=0

func _process(_dt):
	if take<0: return false
	if take>=END:
		take=-1
		finish("Above the square")
		return false
	for i in mini(END-take,stride):
		advance()
		take+=1
	return false

func advance():
	if take==32: key(KEY_E)
	if take==112: expect(game.flight.active,"Climbing")
	if take==200:
		expect(game.layer==game.spires.ID,"Rooftop")
		bed=Vector2i(game.focus_cell.x,game.focus_cell.z)
		game.request({"op":"pulse","x":bed.x,"z":bed.y})
	if take==282:
		expect(game.spires.tiles[bed].green,"Terrace is planted")
		reopen("roof-garden")
		game.hidden=true
		game.field.active=false
		pass_time(1.041)
	if take==339:
		reopen("late-lift")
		game.hidden=true
		game.field.active=false
		pass_time(1.972)
	game.world_frame(1./24.)
	if take>=339:
		var at:=DOOR+Y*3.71-Z*.315
		var eye:=Vector3(7.44,1.65,3.52).rotated(Y,(take-339)*.003)
		game.cam.place(at+eye,at,66.3)
	elif take>=282:
		var at:=DOOR+Vector3(-1.989,7.893,.0)
		var eye:=Vector3(3.94,3.213,-3.39).rotated(Y,-.0034*(take-282))
		game.cam.place(at+eye,at,43.8)
	elif take>=197:
		var move:=smoothstep(197.,262.,take)
		var at:Vector3=game.hero.position+Vector3(-.691,.293,.0)
		var eye:=at+Vector3(1.953,1.464,1.17)
		game.cam.place(game.cam.position.lerp(eye,move),game.cam.focus.lerp(at,move),lerpf(game.cam.fov,37.3,move))
