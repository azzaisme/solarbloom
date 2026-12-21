extends "res://test/arrange.gd"
var studio
var deck
var folder_id:=""
var album

func done():
	for i in range(140):
		if studio.busy=="": return
		await process_frame
		studio.tick(.043)
	expect(false,"Shutter still busy")

func clear_files(dir:String):
	if not dir.begins_with("user://tests/photographs-"): return
	for item in DirAccess.get_files_at(dir): DirAccess.remove_absolute(ProjectSettings.globalize_path(dir.path_join(item)))
	for sub in DirAccess.get_directories_at(dir): clear_files(dir.path_join(sub))
	DirAccess.remove_absolute(ProjectSettings.globalize_path(dir))

func begin():
	await arrive("by-tide")
	studio=game.studio
	deck=studio.view
	album=studio.album
	folder_id="user://tests/photographs-"+str(Time.get_ticks_usec())
	album.home=folder_id
	studio.receive(0)
	var pose:Vector3=game.cam.position
	var sun:float=game.sun.day
	var rotation:float=game.hero.body.rotation.y
	var before:float=game.t
	key(KEY_P)
	expect(studio.mode=="camera" and studio.active and studio.in_shot,"Camera opens")
	if not studio.active: finish("Camera");return
	expect(not game.field.visible and not game.vfx.visible,"Clean finder")
	studio.tick(.053)
	expect(before==game.t,"Pause time")
	key(KEY_RIGHT)
	expect(studio.tab==1,"Focus panel")
	key(KEY_F)
	key(KEY_M)
	key(KEY_M)
	key(KEY_X)
	key(KEY_G)
	expect(deck.settings.filter==1 and deck.settings.dof and deck.settings.time==0,"Light, hue and depth shortcuts")
	expect(game.info.weather.kind=="sunny" and game.sun.day<sun,"Preview dawn without changing the forecast")
	studio.adjust("weather",2)
	studio.adjust("grid",1)
	studio.adjust("frame",4)
	studio.adjust("look",1)
	studio.adjust("face",3)
	studio.adjust("pose",2)
	studio.adjust("roll",1)
	studio.tick(.087)
	expect(game.hero.visible and absf(game.hero.face.uv1_offset.x-2./7.)<.001,"Wink at the camera")
	expect(deck.area(Vector2i(1200,800))==Rect2i(200,0,800,800),"Centred square")
	await photo("panel")
	if draw:
		studio.adjust("quality",1)
		key(KEY_SPACE)
		await done()
		expect(studio.mode=="review" and studio.photo!=null,"Camera image")
		if studio.photo:
			expect(studio.photo.get_width()==root.size.y*2,"Actual double resolution")
			expect(studio.photo.get_height()==studio.photo.get_width(),"Square print")
			expect(studio.photo.save_jpg(folder+"/picture.jpg",.969)==OK,"Picture")
			await photo("review")
			studio.album_pick("export")
			expect(FileAccess.file_exists(album.last),"PNG negative")
			studio.album_pick("best")
			expect(album.best().size()==1,"Favourite")
			studio.adjust("quality",1)
	key(KEY_TAB)
	expect(studio.clean,"Only the photograph")
	key(KEY_TAB)
	key(KEY_P)
	expect(not studio.active and game.field.visible,"Camera closes")
	expect(game.cam.position.distance_to(pose)<.001 and absf(game.hero.body.rotation.y-rotation)<.001,"View and pose restored")
	expect(game.info.weather.kind=="sunny" and absf(game.sun.day-sun)<.003,"Restore the sky")
	key(KEY_P)
	key(KEY_Q)
	studio.tick(.1)
	expect(game.t>before,"A live view")
	key(KEY_P)
	# Wake the actual beach Keeper through the world input, then finish
	# the first picture without forcing a random decision in the test.
	game.request({"op":"pulse","x":10,"z":19})
	pour(.88)
	key(KEY_E)
	pour(.36)
	expect(game.link.call_sim({"op":"camera"}).lesson,"Tide remembers the lesson")
	game.dialogue.offer()
	expect(game.dialogue.id=="meet-tide","Greet Tide before taking a photo")
	game.dialogue.tick(.125)
	key(KEY_ESCAPE)
	expect(studio.pending<INF,"Photo invitation after the greeting")
	pour(.57)
	studio.offer()
	expect(studio.lesson and studio.mode=="camera","First photo with Tide")
	if not studio.lesson: finish("Camera");return
	expect(deck.settings.frame==0 and deck.settings.grid==0,"Compose without the previous crop")
	studio.tick(.12)
	var neck:int=deck.rig.find_bone("Head")
	var tilt:Quaternion=deck.rig.get_bone_pose_rotation(neck)
	for i in 33: studio.tick(.034)
	expect(tilt.angle_to(deck.rig.get_bone_pose_rotation(neck))<.002,"Hold a wave without twisting")
	studio.keep_relief=true
	await photo("first")
	if draw:
		key(KEY_SPACE)
		await done()
		expect(studio.mode=="single" and album.pages.size()==1,"First drawing without a roll")
		if studio.photo: studio.photo.save_jpg(folder+"/friends.jpg",.975)
		if studio.debug_relief: studio.debug_relief.save_png(folder+"/relief.png")
		if album.pages.size():
			var image:Image=album.read(album.pages[0])
			image.save_jpg(folder+"/tide.jpg",.97)
			expect(album.pages[0].first,"Our first picture")
			await photo("page")
	key(KEY_ESCAPE)
	expect(not studio.active,"Back to the beach")
	studio.browse()
	await photo("album")
	key(KEY_ESCAPE)
	await hanging()
	prepare_album()
	clear_files(folder_id)
	finish("Camera")

func hanging():
	reopen("gallery")
	if not draw:
		var image:=Image.create_empty(92,54,false,Image.FORMAT_RGB8)
		image.fill(Color("447768"))
		expect(album.keep(image,"keeper",false),"Test picture")
	else:
		expect(album.pages.size()==1,"Finished sketch to hang")
	key(KEY_Q)
	choose("Decorations")
	choose("Walls")
	choose("Photo frame")
	expect(game.building,"Photo frame tool")
	game.request({"op":"place","x":4.56,"z":.238,"turn":0})
	expect(studio.in_frame and studio.active,"Choose a keepsake")
	key(KEY_ESCAPE)
	expect(game.house.frame_photos.is_empty(),"Cancel without hanging an empty frame")
	game.request({"op":"place","x":4.56,"z":.238,"turn":0})
	if draw: key(KEY_TAB)
	key(KEY_ENTER)
	expect(not studio.active,"Return to the room")
	expect(game.house.frame_photos.size()==1,"A picture of our own")
	if game.house.frame_photos.size()==1:
		var panel:MeshInstance3D=game.house.frame_photos.values()[0]
		expect(panel.material_override is StandardMaterial3D and panel.material_override.albedo_texture!=null,"The mounted JPEG is visible")
		if draw:
			game.plan.end(true)
			game.field.active=false
			game.house.veil(game.wall_time+2.)
			var focus:=panel.global_position
			game.cam.place(focus+Vector3(.421,.296,1.48),focus,36.)
			game.house.refresh_view()
			await photo("keepsake")

func prepare_album():
	album.open(3)
	var tile:=Image.create_empty(176,118,false,Image.FORMAT_RGB8)
	tile.fill(Color("f6b84d"))
	for i in 12:
		expect(album.keep(tile,"%04d"%i,true),"Keep picture "+str(i))
	expect(not album.keep(tile,"0012",true),"Choose which to replace")
	var old:Dictionary=album.best()[3]
	expect(album.keep(tile,"0012",true,old),"Replace")
	expect(album.best().size()==12 and album.photos.size()==13,"Keep small copy of earlier favourite")
	for j in 49: album.keep(tile,"%04d"%(15+j),false)
	expect(album.photos.size()==60 and album.best().size()==12,"Album limits")
	album.open(3)
	expect(album.photos.size()==60 and album.best().size()==12,"Album survives reopening")
	var image:String=album.print_for_wall(album.photos[0])
	expect(image.begins_with("data:image/jpeg;base64,") and image.length()<=16000,"Wall print")
	var img=preload("res://camera/pencil.gd").new().study(tile,null,52)
	expect(album.sketch(img,"snow",true),"Pencil page")
	album.open(2)
	expect(album.photos.is_empty() and album.pages.is_empty(),"Slot isolation")
	album.open(3)
	expect(album.pages.size()==1 and album.pages[0].first,"Sketch survived")
	for item in album.photos.duplicate(): album.discard(item)
	expect(album.photos.is_empty(),"Removal")
