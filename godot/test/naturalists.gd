extends SceneTree
## Field marks in indirect daylight at one scale per animal. The other
## native checks use play saves. This one lets us inspect poses at arm's length.
const Kit=preload("res://garden/kit.gd")
const Guide=preload("res://camera/studies.gd")
const O=Vector3.ZERO
const X=Vector3.RIGHT
const Y=Vector3.UP
const Z=Vector3.BACK
const ROSTER=[
	"butterfly","songbird","bumblebee","squirrel","magpie","fox","frog","owl",
	"otter","kingfisher","badger","heron","fawn","swallowtail","hedgehog","rabbit",
	"duck","pigeon","sleeping-cat","lucky-cat","koi","golden-carp","rainbow-minnow"]
const TALL={"rabbit":.299,"pigeon":.268,"sleeping-cat":.21,"lucky-cat":.394,
	"koi":.089,"golden-carp":.086,"rainbow-minnow":.05}
const LENGTH={"rabbit":.299,"pigeon":.268,"sleeping-cat":.386,"lucky-cat":.41,
	"koi":.168,"golden-carp":.155,"rainbow-minnow":.109}
var k:=Kit.new()
var args=OS.get_cmdline_user_args()
var plate:=Node3D.new()
var lens:=Camera3D.new()
var folder:=""
var cast:=[]
var draw:=false

func _initialize(): call_deferred("begin")
func illuminate():
	root.add_child(plate)
	var world:=WorldEnvironment.new()
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("e2e8e3")
	env.ambient_light_color=Color("cfdaef")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_energy=.387
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure=.92
	world.environment=env
	plate.add_child(world)
	var light:=DirectionalLight3D.new()
	light.rotation_degrees=Vector3(-47.,47.,.0)
	light.light_color=Color("ffe7c1")
	light.light_energy=.624
	light.shadow_enabled=true
	light.shadow_blur=2.99
	light.directional_shadow_max_distance=12.12
	plate.add_child(light)
	var rim:=DirectionalLight3D.new()
	rim.rotation_degrees=Vector3(-28.,-151.,.0)
	rim.light_color=Color("b1def4")
	rim.light_energy=.147
	plate.add_child(rim)
	plate.add_child(lens)
	lens.current=true
	lens.projection=Camera3D.PROJECTION_ORTHOGONAL
	lens.size=1.333
	lens.near=.032
	lens.far=10.
	root.msaa_3d=Viewport.MSAA_4X
	k.box(plate,-Y*.01,Vector3(80.,.02,80.),"a09688",false)

func analyse(tag:String,body:Node3D,anim:AnimationPlayer):
	var rig:Skeleton3D=body.find_child("*Skeleton*",true,false)
	if not rig: return
	for i in rig.get_bone_count():
		var rest:Transform3D=rig.get_bone_global_rest(i)
		var xf:Transform3D=body.global_transform.affine_inverse()*rig.global_transform*rest
		print(tag," bone ",i," ",rig.get_bone_name(i)," ",xf.origin.snappedf(.0001)," up ",xf.basis.y.normalized().snappedf(.01))
	if anim:
		for clip in anim.get_animation_list():
			var seq:=anim.get_animation(clip)
			print(tag," ",clip," (",snappedf(seq.length,.001),"s) ",seq.get_track_count())

func begin():
	draw=DisplayServer.get_name()!="headless" and args.size()>0
	if draw:
		folder=args[0]
		DirAccess.make_dir_recursive_absolute(folder)
	illuminate()
	for i in ROSTER.size():
		var tag:String=ROSTER[i]
		if draw and args.size()>1 and not tag in args: continue
		var visitor:=tag in Guide.PATHS or tag in ["koi","golden-carp","rainbow-minnow"]
		var path:=("visitors/" if visitor else "island/")+tag
		var wh:Array=Guide.SIZE.get(tag,[LENGTH.get(tag,.25),TALL.get(tag,.25)])
		var scale_to:float=1./maxf(wh[0],wh[1])
		var high:float=wh[1]*scale_to
		var lift:=.294 if tag in ["bumblebee","butterfly","swallowtail","koi","rainbow-minnow","golden-carp"] else .0
		var yaw:=.583 if tag in ["owl","frog","lucky-cat"] else 1.031
		if tag in ["butterfly","swallowtail"]: yaw=.13
		var model:=k.model(plate,path,Y*lift,scale_to,yaw)
		var anim:AnimationPlayer=model.find_child("AnimationPlayer",true,false)
		if anim:
			anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			anim.play("idle")
			anim.seek(.195,true)
		if not draw or "bones" in args: analyse(tag,model,anim)
		if draw:
			var target:=Y*(high*.491+lift)
			lens.position=target+Z*3.429+Y*(4.39 if tag in ["butterfly","swallowtail"] else 1.009)
			lens.look_at(target)
			await RenderingServer.frame_post_draw
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_jpg(folder+"/"+tag+".jpg",.978)
		model.free()
	plate.free()
	quit()
