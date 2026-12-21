extends "res://test/story.gd"
## The page on the stand, the narrated version and the notebook all
## agree. The park and the jetty only have one post apiece.
func begin():
	await arrive("before-the-page")
	var notices=game.towns.letters
	var count:=0
	for row in game.land.data.props:
		var tag:=str(row[2])
		if not tag.begins_with("page:"):continue
		var actor:Node3D=game.towns.things.get(tag)
		expect(actor!=null,"Missing "+tag)
		if not actor:continue
		var key:=tag.trim_prefix("page:")
		expect(notices.pigments.has(key),"Ink for "+key)
		expect(actor.get_child(1)!=null,"Stand and letter")
		count+=1
	expect(count==22,"All the island's posts")
	if draw:
		await RenderingServer.frame_post_draw
		await process_frame
		expect(notices.ready_ink,"Letterpress")
		var p:Vector3=notices.letter.global_position
		game.cam.place(p+Vector3(.176,.087,.736),p,38.4)
		await snap("dry")
	key(KEY_E)
	game._process(.6)
	expect(not game.towns.letters.lantern.visible and game.paper.visible,"Light goes out as we read")
	await snap("words")
	game.close_letter()
	reopen("memories")
	room=game.dialogue
	room.replay_scene("the-drawing")
	for_a_while(1.834)
	expect(room.page.visible and room.page.picture=="drawing-of-you" and room.page.drawing_height>144.,"A drawing of Bloombot")
	await snap("little")
	key(KEY_ESCAPE)
	var right:Dictionary=game.land.data.letters["p-glasshouse-2"]
	game.read_letter({"name":right.title,"text":right.text,"picture":right.picture})
	game._process(.66)
	expect(game.paper.picture=="bridge-half-done","A hedgehog at the bridge")
	await snap("bridge")
	game.close_letter()
	finish("Letters")
