extends "res://test/story.gd"
## Record the opening of the final scene, up to Fern's first line.
## Leave the letter and the other side of the crossing for the player.
const END=638
var take:=-1
var stride:=maxi(1,OS.get_environment("FIELD_STRIDE").to_int())

func begin():
	await arrive("earned-great-bloom")
	room=game.dialogue
	room.check=-1.
	room.offer()
	expect(room.active and room.id=="great-bloom","At the fountain")
	room.screen.hide()
	take=0

func _process(_dt):
	if take<0:return false
	if take>=END:
		take=-1
		expect(room.stage_fx.finale.tipped,"Heart Seed")
		expect(room.stage_fx.finale.flowers>70,"Flowering")
		expect(room.stage_fx.animals.size()>=36,"Flock")
		expect(game.causeway.panels[-1].position.y>game.causeway.SEA,"Dry land")
		key(KEY_ESCAPE)
		finish("Daybreak")
		return false
	for i in mini(END-take,stride):
		room.tick(1./24.)
		take+=1
	return false
