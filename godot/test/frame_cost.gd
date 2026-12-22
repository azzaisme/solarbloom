extends "res://test/arrange.gd"
## Development profiler. Exercise the real fixed simulation and update paths.
## The snapshots and counts are comparable when the game camera stays still.
const SAMPLES:=180
var graphics:=DisplayServer.get_name()!="headless"

func inventory():
	var counts:=[]
	for root_node in game.get_children():
		var all:int=root_node.find_children("*","Node",true,false).size()
		if all<100:continue
		var script=root_node.get_script()
		var name_tag:String=script.resource_path if script else str(root_node.name)
		var visuals:int=root_node.find_children("*","GeometryInstance3D",true,false).size()
		counts.append([all,visuals,name_tag])
	counts.sort_custom(func(a,b):return a[0]>b[0])
	for entry in counts.slice(0,16):print("Children ",entry)

func profile(id:String):
	var samples:Array[float]=[]
	for i in SAMPLES:
		var tick:=Time.get_ticks_usec()
		game.world_frame(1./60.)
		samples.append((Time.get_ticks_usec()-tick)*.001)
	samples.sort()
	print(id," nodes ",get_node_count()," memory MB ",OS.get_static_memory_usage()>>20," median/95th/max ms ",snappedf(samples[SAMPLES/2],.01)," / ",snappedf(samples[floori(.95*SAMPLES)],.01)," / ",snappedf(samples.back(),.01))
	if not graphics:return
	var threshold:=root.mesh_lod_threshold
	if OS.has_environment("GARDEN_DETAIL"):
		root.mesh_lod_threshold=.0
		for i in 2:await RenderingServer.frame_post_draw
		print(id," original ",totals()," threshold ",threshold)
		if draw:expect(root.get_texture().get_image().save_jpg(folder.path_join(id+"-original.jpg"),.968)==OK,id)
		root.mesh_lod_threshold=threshold
	for mode in [false,true]:
		game.quality(mode)
		for i in 2:await RenderingServer.frame_post_draw
		var calls:=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
		var tris:=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
		print(id," lightweight " if mode else " full ",calls," draws, ",tris," primitives, GPU MB ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)>>20)
		if draw:
			var suffix:="-lite" if mode else "-full"
			expect(root.get_texture().get_image().save_jpg(folder.path_join(id+suffix+".jpg"),.968)==OK,id)
	game.quality(false)

func totals()->Vector2i:
	return Vector2i(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))

func layers(id:String):
	await arrive(id)
	pour(3.)
	# Always hide cumulatively, leaving the same light and camera.
	for i in 2:await RenderingServer.frame_post_draw
	var last:=totals()
	print(id," initial ",last)
	for group in ["towns","landmarks","veil","margins","bloom","planting","terrain","land","props","river","coast","hero","climate","roofs","crossings","plaza","gridview","works","visitors","forage","life"]:
		var node=game.get(group)
		if not node is Node3D or not node.visible:continue
		node.hide()
		for i in 2:await RenderingServer.frame_post_draw
		var next:=totals()
		print("Removed ",group,"  ",last-next)
		last=next
	print("Remaining ",last)
	finish("Layer counts")

func begin():
	if graphics and OS.has_environment("GARDEN_LAYERS"):
		await layers(OS.get_environment("GARDEN_LAYERS"))
		return
	if OS.has_environment("GARDEN_STUDY"):
		var label:=OS.get_environment("GARDEN_STUDY")
		await arrive(label)
		await profile(label)
		finish("Single shot")
		return
	var issued:=Time.get_ticks_msec()
	await arrive("courier")
	print("First frame prepared ",Time.get_ticks_msec()-issued," ms")
	inventory()
	await profile("courier")
	for id in ["green-homing","green-greenhouse","earned-great-bloom"]:
		reopen(id)
		await process_frame
		await profile(id)
	finish("Profiler")
