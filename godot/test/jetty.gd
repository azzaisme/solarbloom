extends SceneTree
## No teleport, prefilled packs or debug resources. Use the same commands as
## the title, walk from the landing and check the results after each action.
var game
var failed:=0
var passed:=0
var args:=OS.get_cmdline_user_args()
var folder:=""
var draw:=false
func _initialize(): call_deferred("begin")

func expect(truth:bool,what:String):
	if not truth:
		failed+=1
		if failed<=9: printerr("FAIL  ",what)
	else: passed+=1

func photo(id:String):
	if not draw or (args.size()>1 and not args.has(id)): return
	game.field.queue_redraw()
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var image:=root.get_texture().get_image()
	expect(image.save_jpg(folder+"/"+id+".jpg",.977)==OK,"Frame "+id)
	print(id," ",game.pose,"  ",game.action.get("id",""))

func pour(dt:float):
	while dt>.00001:
		var step:=minf(dt,.05)
		game.world_frame(step)
		dt-=step

func hold(action:String,duration:float):
	game.control(action,true)
	pour(duration)
	game.control(action,false)

func begin():
	if args.size() and DisplayServer.get_name()!="headless":
		draw=true
		folder=args[0]
		DirAccess.make_dir_recursive_absolute(folder)
	game=load("res://island.tscn").instantiate()
	root.add_child(game)
	if not game.built: await game.island_ready
	game.set_process(false)
	game.set_process_input(false)
	game.no_auto=true
	game.title()
	game.title_scene(.035)
	await photo("title")
	game.new_game(0)
	expect(game.voyage.active,"The story begins")
	game.voyage.skip()
	expect(game.voyage.video.paper.visible,"The first page")
	game.voyage.skip()
	expect(not game.voyage.active and game.playing,"Control")
	expect(game.action.get("id","")=="pile:sw-s1","Face first pile")
	pour(.46)
	await photo("start")
	hold("use",.33)
	expect(not game.info.pack.get("scrap",0),"Early release")
	game.field.memo=""
	hold("use",.67)
	expect(game.info.pack.get("scrap",0)==3,"Three scrap")
	pour(.24)
	await photo("haul")
	pour(.94)
	hold("use",.72)
	expect(game.info.pack.get("scrap",0)==6,"Six scrap")
	pour(1.64)
	expect(not game.towns.crates["sw-s1"].visible,"Crate removed")
	game.cam.yaw=.0
	game.control("guide",true)
	expect(game.info.get("trail",[]).size()>1,"Advice draws a route")
	game.keys.steer=Vector2.UP
	pour(1.34)
	game.keys.steer=Vector2.ZERO
	pour(.13)
	expect(game.pose.z<43.,"On the sand")
	await photo("shore")
	game.control("pulse",true)
	pour(.19)
	game.control("pulse",false)
	pour(.37)
	await photo("pulse")
	pour(2.)
	expect(game.live.restored.size()>0,"Living ground")
	await photo("sedge")
	game.control("field",true)
	expect(game.ledger.content(),"Open field book")
	game.ledger.activate(0)
	expect(game.ledger.book.get("id","")=="pack","Open backpack")
	await photo("pack")
	game.go_back()
	game.go_back()
	expect(not game.ledger.content(),"Walk again")
	game.control("pause",true)
	await photo("pause")
	game.go_back()
	expect(not game.frozen(),"Resume")
	print(passed," jetty checks passed. ",failed," failed.")
	game.leave(1 if failed else 0)
