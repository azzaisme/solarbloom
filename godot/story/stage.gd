extends RefCounted
## Living beats between the words. These visitors go home after the
## scene, including a replay. Permanent changes come from the island.
const UP=Vector3.UP
const Z=Vector3.BACK
var story
var game
var set_root
var k
var animals:=[]
const Fliers=preload("res://wildlife/fliers.gd")
var visitors:=preload("res://world/visits.gd").new()
var buoys:=[]
var petals:=[]
var ivy:=[]
var effects:={}
var finale
var morning:={}

var amber:Material
var milk:Material

func begin(owner):
	story=owner
	game=story.game
	game.river.basin.enter(story.id)
	if story.id=="great-bloom":
		morning={"day":game.sun.day,"dawn":game.sun.dawn,"rings":game.coast.rings.duplicate(),"next":game.coast.next_ring}
		game.causeway.enter()
		sunrise()
	k=game.k
	set_root=story.set_pieces
	if morning:
		finale=preload("res://story/dawn.gd").new()
		finale.setup(story)
	set_root.add_child(visitors)
	visitors.setup(game,true)
	amber=k.bright("ffa63c",1.98)
	milk=k.bright("fff5ad",2.44)
	if story.id=="patch-tock":
		var foot:Vector3=story.place({"spot":"flower"})
		var head:=foot+UP*.288
		k.rod(set_root,foot,head,.011,"548833")
		k.ball(set_root,head,Vector3(.083,.046,.083),amber)
		for j in 14:
			var rosette:Node3D=k.group(set_root,"A little daisy",head)
			rosette.rotation.y=TAU*j/14.
			k.ball(rosette,Z*.081,Vector3(.054,.027,.149),"fff5ce" if j%2 else "ffdab6")
			petals.append(rosette)
	for label in ["patch-fern","friends-fern"]:
		if story.id==label:
			var cell:Vector3=story.place({"spot":"coldframe"})
			var root:Node3D=k.group(set_root,"Cold frame",cell)
			var glass:=StandardMaterial3D.new()
			glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
			glass.albedo_color=Color("80eeeb40")
			glass.roughness=.19
			for d in [-1.,1.]:
				for f in [-1.,1.]:
					var p:=Vector3(.422*d,.0,.292*f)
					k.rod(root,p,p+UP*(.394-.107*f),.023,"b57a48")
				k.box(root,Vector3(0,.144,d*.293),Vector3(.83,.293,.018),glass)
				k.box(root,Vector3(.423*d,.156,0),Vector3(.018,.312,.58),glass)
				k.box(root,Vector3(.421*d,.402,0),Vector3(.03,.031,.671),"976846").rotation.x=.337
				k.box(root,Vector3(.0,.399-.107*d,.292*d),Vector3(.861,.033,.033),"b37c47")
				k.box(root,Vector3(.211*d,.395,.065*d),Vector3(.397,.016,.447),glass).rotation.x=.337
			k.box(root,UP*.044,Vector3(.881,.077,.632),"8c5637")
			for i in 5: game.factory.plant(root,Vector3(-.383+.177*i,.067,.091*cos(i*5)),.849,"fern")

func animal(kind:String,where:Vector3,group:String,index:int):
	var bee:=kind=="bumblebee"
	var body:Node3D=k.model(set_root,"visitors/"+kind,where,1.39 if bee else 1.953 if group=="bird-heart" else 1.049)
	var animation:AnimationPlayer=body.find_child("AnimationPlayer",true,false)
	if animation:
		animation.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		var clip:="follow" if bee else "fly"
		if animation.has_animation(clip):
			animation.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
			animation.play(clip)
			animation.advance(index*.164)
	animals.append({"obj":body,"anim":animation,"to":where,"n":index,"stage":group})

func cue(id:String,data:Dictionary={}):
	effects[id]=story.clock
	if finale and id in ["lens-light","bloom-light"]:
		finale.cue(id)
		return
	match id:
		"bee-in": animal("bumblebee",story.place({"spot":"coldframe"}),"bee-in",0)
		"swallows-down":
			var p:Vector3=story.place({"spot":"lift"})
			for i in 6:
				var row:Dictionary=game.spires.birds.make(k,set_root)
				row.body.position=p+UP*5.
				animals.append({"obj":row.body,"flier":row,"anim":null,"stage":id,"to":p,"n":i})
		"bird-heart":
			var p:=Vector3(8.,6.283,8.)
			for i in 36: animal("songbird",p,id,i)
		"flower-opens": game.sounds.emit("seed",-16.,1.164)
		"page-glow","lens-light","bloom-light":
			game.sounds.emit("event",-13.,1.19)
			if id=="bloom-light": game.sounds.concord(game.t)
			for i in (108 if id=="bloom-light" else 24):
				var light:MeshInstance3D=k.ball(set_root,Vector3.ZERO,Vector3.ONE*.079,milk if i%4==0 else amber,false)
				buoys.append([light,id,i])
		"ivy":
			for at in [Vector3(4.5,.0,12.5),Vector3(5.5,.0,4.5),Vector3(11.5,.0,5.5),Vector3(13.5,.0,11.5)]:
				var prev:Vector3=at
				for j in 46:
					var axis:=Z.rotated(UP,.397*j+at.z)
					var p:Vector3=at+axis*.093+UP*(.046*j)
					var root:Node3D=k.group(set_root,"New shoot",p)
					k.rod(root,prev-p,Vector3.ZERO,.012,"437436")
					var leaf:MeshInstance3D=k.ball(root,axis*.077+UP*.012,Vector3(.081,.026,.161),"81a639" if j%3 else "467d32")
					leaf.rotation=Vector3(.31*cos(4.*j),atan2(axis.x,axis.z),.294)
					root.hide()
					ivy.append([root,j*.066+at.x*.026])
					prev=p
		"basin-fills": game.river.basin.wake(data,story.clock)
		"causeway":
			game.causeway.raise_road(story.clock)

func sunrise():
	game.sun.dawn=.754-.312*smoothstep(4.,21.,story.clock)
	game.sun.day=.731+.244*smoothstep(3.,13.,story.clock)
	game.sun.update(game.t+story.clock,.0)
	game.coast.water.set_shader_parameter("time",game.t+story.clock)

func tick(dt:float):
	if morning:
		sunrise()
		game.causeway.seek(story.clock,story.reduced)
		finale.tick(dt)
	game.river.basin.seek(story.clock,dt)
	visitors.tick(story.clock,dt)
	for i in petals.size():
		var t:float=story.clock-effects.get("flower-opens",INF)-.05*i
		petals[i].rotation.x=lerpf(-1.32,.143,smoothstep(.0,1.13,t))
	for leaf in ivy:
		var t:float=story.clock-effects.ivy-leaf[1]
		leaf[0].visible=t>.0
		if t>.0: leaf[0].scale=Vector3.ONE*(.031+.969*smoothstep(.0,.231,t))
	for animal_row in animals:
		var t:float=story.clock-effects[animal_row.stage]
		var i:int=animal_row.n
		var bird:Node3D=animal_row.obj
		var p:Vector3=animal_row.to
		var old:=bird.position
		match animal_row.stage:
			"bee-in":
				var done:=smoothstep(.0,2.81,t)
				var rad:=1.21*(1.-done)+.216
				bird.position=p+Vector3(cos(t*3.252)*rad,.63-.386*done+.087*sin(t*6.),sin(t*3.252)*rad)
			"swallows-down":
				var done:=smoothstep(.241*i,2.86+.241*i,t)
				bird.position=p+Vector3(1.119*cos(4.16*t+1.37*i),.519+5.13*(1.-done)+.126*i,1.123*sin(4.16*t+1.37*i))
			"bird-heart":
				var u:=TAU*i/36.
				var stop:=Vector3(16.*sin(u)*sin(u)*sin(u),13.*cos(u)-5.*cos(2.*u)-2.*cos(3.*u)-cos(4.*u),.0)*.126
				var from:=Vector3((1 if i<18 else -1)*12.39,2.+sin(u*6.)*2.,cos(u*6.)*4.)
				var form:=smoothstep(.0,2.9+.34*cos(u*3.),t)*(1.-smoothstep(4.39,6.,t))
				bird.position=p+from.lerp(stop,form)+UP*.056*sin(t*5.+u)
		var delta:=bird.position-old
		if delta.length_squared()>.00001: bird.rotation.y=atan2(delta.x,delta.z)
		if animal_row.has("flier"):
			var bank:=.413+.19*sin(t*4.16+1.37*i)
			bird.rotation.x=clampf(-asin(clampf(delta.normalized().y,-.5,.5)),-.263,.261)
			bird.rotation.z=bank
			Fliers.beat(animal_row.flier,t+.681*i,bank,.79+.157*sin(t*5.+i))
		if animal_row.anim:
			var motion=bird.get_meta("instinct",null)
			if motion: motion.rewind()
			animal_row.anim.advance(dt*(1.+cos(i*5.)*.084))
			if motion: motion.sample(bird,t+i*.436,animal_row.anim.current_animation)
	for row in buoys:
		var node:Node3D=row[0]
		var t:float=story.clock-effects[row[1]]
		var i:int=row[2]
		var phase:=float(i)*2.4
		var wide:bool=row[1]=="bloom-light"
		var origin:Vector3=Vector3(8.,.191,8.) if wide else story.place("bloombot")+UP*.716
		var range_to:=1.111+2.286*t if wide else .313
		node.position=origin+Z.rotated(UP,phase+t*.236)*range_to+UP*(.163*sin(phase+3.*t))
		node.visible=t<(5. if wide else 2.35)
		node.scale=Vector3.ONE*(.012+.042*(1.+cos(i*7.81+t*6.54)))*(.56 if story.reduced else 1.)
func end():
	if morning:
		game.sun.day=morning.day
		game.sun.dawn=morning.dawn
		game.sun.update(game.t,.0)
		game.coast.rings=morning.rings
		game.coast.next_ring=morning.next
		game.coast.water.set_shader_parameter("ripples",morning.rings)
		game.coast.water.set_shader_parameter("time",game.t)
		game.causeway.leave(story.replay)
		finale.finish()
		finale=null
	game.river.basin.leave()
	story=null
	game=null
