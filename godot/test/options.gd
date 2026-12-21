extends "res://test/controls.gd"

func begin():
	await arrive("green-homing")
	if DisplayServer.get_name()=="headless":
		root.content_scale_aspect=Window.CONTENT_SCALE_ASPECT_KEEP
	input_map=game.keys
	game.config=ConfigFile.new()
	game.apply_options()
	game.shelf.settings()
	expect(game.ledger.book.id=="settings","Options on one page")
	await photo("choices")
	choose("Reading and buttons")
	for f in [1.25,1.5]:
		choose("Interface size")
		await process_frame
		expect(is_equal_approx(game.get_window().content_scale_factor,f),"Apply the selected size")
		print("At ",roundi(f*100.),"%   field ",game.field.size,"  ledger ",game.ledger.size)
		expect(game.ledger.area.size.y>129.,"Space to read at larger size")
	choose("High contrast")
	expect(game.ledger.contrast and game.field.contrast and game.chart.contrast,"One choice applies to all three")
	choose("Message time")
	choose("Button labels")
	input_map.use_pad=true
	expect(input_map.glyph("use")=="E","Keyboard labels with controller")
	choose("Button labels")
	input_map.use_pad=false
	expect(input_map.glyph("use")=="A","Controller labels with keyboard")
	choose("Button labels")
	expect(input_map.glyph("use")=="E","Back to automatic labels")
	await photo("reading")
	key(KEY_ESCAPE)
	choose("The garden")
	choose("Potter about")
	choose("Helpful hints")
	choose("Show readings")
	expect(game.option("numbers",false) and game.info.get("budget",0)>0,"Remaining pulses from the live pack")
	choose("Pause when I switch windows")
	key(KEY_ESCAPE)
	choose("Picture")
	for level in 4:
		choose("Graphics")
		expect(game.applied_level==level,"Apply graphics preset "+str(level))
	choose("Fireflies")
	choose("Fewer effects")
	choose("Less mist")
	choose("Light bloom")
	expect(game.climate.clearer and game.vfx.sparser and game.props.glow_scale>1.,"Live effect preferences")
	choose("Light bloom")
	expect(not game.sun.env.glow_enabled,"No bloom")
	key(KEY_ESCAPE)
	choose("Camera and movement")
	choose("Invert horizontal look")
	choose("Invert vertical look")
	choose("Free look")
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	expect(not game.frozen(),"Return from a settings group")
	game._notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	expect(not game.frozen(),"Optional background play")
	game.cam.yaw=0.
	game.cam.pitch=.5
	game.orbit(Vector2(.03,.04))
	expect(game.cam.yaw>.01 and game.cam.pitch<.47,"Invert both axes")
	click(MOUSE_BUTTON_LEFT)
	expect(input_map.captured and not game.charging,"First click only takes the mouse")
	click(MOUSE_BUTTON_LEFT,false)
	key(KEY_ESCAPE)
	expect(not input_map.captured and not game.frozen(),"Escape releases the pointer")
	pour(.17)
	expect(game.sun.env.fog_density<.6,"Reduce mist on live weather")
	game.notice("I think there’s another one of those birds near the door.",4.)
	expect(absf(game.field.time_left-6.4)<.01,"Let the remark linger")
	await photo("potter")
	game.field.memo=""
	game.set_option("potter",false)
	game.set_option("hints",true)
	pour(.1)
	var chips:=0
	for row in game.field.supplies(game.info.objective.parts):
		var span:float=-4.
		for part in row:
			span+=part.span+4.
			chips+=1
			var measured:float=game.field.BODY.get_string_size(part.text,HORIZONTAL_ALIGNMENT_LEFT,-1,part.size).x
			expect(measured+11.<=part.span,"Room to read "+part.text)
		expect(is_equal_approx(span,290.),"Supply labels stay on the card")
	expect(chips==game.info.objective.parts.size(),"Keep every item and count")
	await photo("big")
	key(KEY_M)
	await photo("map")
	key(KEY_ESCAPE)
	game.set_option("pause_blur",true)
	game._notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	expect(game.ledger.content(),"Pause on blur by default")
	game.set_option("scale",1.)
	await process_frame
	expect(is_equal_approx(root.content_scale_factor,1.),"Reset size")
	finish("option")
