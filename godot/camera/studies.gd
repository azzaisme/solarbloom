extends RefCounted
## Tide's loose pages. Snapshot an actual moment in a visitor's animation
## from an angle we haven't used yet. Both passes share the same transforms.
const NOTES={
	"frog":["I had to draw that foot three times. Kept moving it.","We sat on the same stone till my knees went stiff."],
	"kingfisher":["I got as far as the beak and she was off.","The branch kept bouncing long after he left."],
	"otter":["There’s a pebble tucked under that chin.","She rolled over to see what I was doing."],
	"duck":["I can get the feet right if I draw them under water.","One foot up. I tried it too. Still drying out."],
	"butterfly":["I think my paint is the same colour as a flower it likes.","Those wings fold up so small."],
	"songbird":["She sings the first few notes of our kettle.","See that little bit of fluff? It went straight into the nest."],
	"bumblebee":["Both pockets full of pollen. I know the feeling.","I heard this one coming from three beds over."],
	"heron":["She stood still long enough for both sides of a page.","I thought that leg was a reed."],
	"squirrel":["He put a nut in my pencil tin. I left it there.","I had to start again to fit the tail in."],
	"fox":["Those ears turned my way every time the pencil squeaked.","Same path, same time, every evening."],
	"badger":["He’s turned over the whole bank looking for supper.","I used the side of the pencil for those stripes."],
	"hedgehog":["That snuffling was much louder than you’d think.","I lent her the dry leaves from under my bench."],
	"owl":["We blinked at each other for ages.","That soft edge on the wing makes it very quiet."],
	"magpie":["I’m missing a little brass screw. No proof yet.","She watched me put the pencil down."],
	"fawn":["I lost count of the spots when he turned round.","I waited for her mum to come back."],
	"swallowtail":["I almost rubbed out the little tails by mistake.","Look close. They’ve got a whole map on each wing."]
}
const PATHS=["frog","kingfisher","duck","bumblebee","butterfly","songbird"]
# Length at the finest LOD, standing height. Keep the bird's beak in frame.
const SIZE={
	"frog":[.120,.063],"kingfisher":[.156,.130],"duck":[.339,.339],"butterfly":[.090,.020],
	"otter":[.320,.233],"songbird":[.167,.124],"bumblebee":[.120,.077],"heron":[.500,.500],
	"squirrel":[.221,.169],"fox":[.379,.369],"badger":[.299,.157],"hedgehog":[.199,.149],
	"owl":[.200,.200],"magpie":[.261,.206],"fawn":[.319,.319],"swallowtail":[.100,.020]
}
var order:=[]
var subject:=""
var line:=0
var distance:=2.13
var rng:=RandomNumberGenerator.new()

func turn(first:bool):
	if not order:
		order=NOTES.keys()
		order.shuffle()
		if order.back()==subject: order.reverse()
	if first:
		order.erase("frog")
		subject="frog"
	else: subject=order.pop_back()
	line=rng.randi_range(0,NOTES[subject].size()-1)

func tag()->String:
	return "-study-"+subject+str(line)

static func caption(id:String)->String:
	var label:=id.trim_suffix("-pencil").get_slice("-study-",1)
	var kind:=label.left(-1)
	if not NOTES.has(kind): return ""
	return NOTES[kind][int(label.right(1))%NOTES[kind].size()]

func bank(k,parent):
	var side:float=-1. if rng.randf()>.5 else 1.
	for direction in [side,-side]:
		for j in (6 if direction==side else 2):
			var p:=Vector3(direction*rng.randf_range(.442,.676),-.004,rng.randf_range(-.25,.029))
			var q:=p+Vector3(rng.randf_range(-.135,.135),rng.randf_range(.134,.52 if direction==side else .26),.058)
			var tip:=q+(q-p)*.25
			var c:="#a2a682"
			k.rod(parent,p,q,.0034,c)
			if j%3==0: k.rod(parent,q,tip,.013,"#9b7653")
			var end:=(p+q)*.5+Vector3(-direction*.106,.034,.038)
			var leaf=k.ball(parent,lerp(p,end,.62),Vector3(.036,p.distance_to(end),.012),c)
			leaf.quaternion=Quaternion(Vector3.UP,(end-p).normalized())
	for j in 9:
		var x:=rng.randf_range(-.61,.61)
		var width:=rng.randf_range(.059,.23)
		k.ball(parent,Vector3(x,-.017,rng.randf_range(-.34,-.116)),Vector3(width,.057,width*.91),"bfb39d")
	for i in 15:
		var p:=Vector3(rng.randf_range(-.405,.399),-.017,rng.randf_range(-.147,.134))
		k.ball(parent,p,Vector3(.26,.026,.119),"cfc2a8" if i%4 else "a69e8e")

func frame(game)->SubViewport:
	var k=game.k
	var plate:=SubViewport.new()
	plate.own_world_3d=true
	plate.size=Vector2i(910,635)
	plate.screen_space_aa=Viewport.SCREEN_SPACE_AA_SMAA
	plate.render_target_update_mode=SubViewport.UPDATE_DISABLED
	game.add_child(plate)
	var sky:=Environment.new()
	sky.background_mode=Environment.BG_COLOR
	sky.background_color=Color.WHITE
	sky.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	sky.ambient_light_color=Color("e4e1ed")
	sky.ambient_light_energy=.456
	var lens:=Camera3D.new()
	lens.name="Paper"
	plate.add_child(lens)
	lens.environment=sky
	lens.current=true
	lens.fov=34.7
	lens.near=.049
	lens.far=20.
	var sun:=DirectionalLight3D.new()
	plate.add_child(sun)
	sun.rotation_degrees=Vector3(-44.,38.,0)
	sun.light_energy=2.61
	var body:Node3D=k.group(plate,"By the bank")
	var length:float=SIZE[subject][0]
	var h:float=SIZE[subject][1]/length
	var tall:=h>.888
	var air:=subject in ["swallowtail","butterfly","bumblebee"]
	var p:=Vector3(.0,.388 if air else .154 if subject=="duck" else .0,.0)
	var heading:=(rng.randf_range(.147,.39) if subject in ["frog","owl"] else rng.randf_range(.499,1.107))*(1 if rng.randf()>.5 else -1)
	var path:=("visitors/" if subject in PATHS else "island/")+subject
	var friend:Node3D=k.model(body,path,p,1./length,heading)
	var clip:AnimationPlayer
	var players:=friend.find_children("*","AnimationPlayer",true,false)
	if players:
		clip=players[0]
		if clip.has_animation("idle"):
			clip.play("idle")
			# Use the first stretch of the blink cycle. Ducks are sitting
			# on water in their idle clip with legs tucked beneath them.
			var phase:=rng.randf_range(.014,.167) if subject in ["owl","frog","badger","otter"] else rng.randf()
			clip.seek(phase*clip.current_animation_length,true)
			clip.pause()
	if air: friend.rotation.z=heading*.271
	bank(k,body)
	if subject=="duck":
		k.ball(body,Vector3(0.,-.021,.012),Vector3(1.11,.073,.823),"f8f6ea")
		for j in range(3):
			for i in range(12):
				var a:=.198*i-.993
				var n:=Vector3.BACK.rotated(Vector3.UP,a+PI*j)
				var width:=.49+.07*j
				k.rod(body,n*width,(n.rotated(Vector3.UP,.207))*width,.002,"7ba0a8")
	var focus:=Vector3(0.,.45 if air else .368 if subject=="duck" else h*.47,0.)
	distance=rng.randf_range(2.396,2.497) if air else rng.randf_range(2.139,2.214) if tall else rng.randf_range(1.926,2.077) if h>.686 else rng.randf_range(1.624,1.727)
	lens.position=focus+Vector3.BACK.rotated(Vector3.RIGHT,-rng.randf_range(.724,1.03) if air else -.317 if subject=="frog" else -rng.randf_range(.133,.237))*distance
	lens.look_at(focus)
	return plate

func expose(game)->Array:
	var plate:=frame(game)
	plate.render_target_update_mode=SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var image:=plate.get_texture().get_image()
	var quad:=QuadMesh.new()
	quad.size=Vector2(2.,2.)
	var shader:ShaderMaterial=game.k.shader("camera/relief")
	shader.render_priority=127
	var cover:MeshInstance3D=game.k.mesh(plate.get_node("Paper"),quad,Vector3.FORWARD,shader,false)
	cover.extra_cull_margin=2.
	plate.screen_space_aa=Viewport.SCREEN_SPACE_AA_DISABLED
	plate.render_target_update_mode=SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var depth:=plate.get_texture().get_image()
	plate.queue_free()
	return [image,depth]
