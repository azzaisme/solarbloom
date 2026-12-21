extends "res://test/story.gd"
## Exercise the natural clock, read the long line, make sure a replay
## leaves behind exactly what a walk through the world would have shown.
const VISITS=["garden-climbs","patch-tock","patch-fern","friends-atlas","patch-vega","fog-dry-basin"]
var high:=.0
var shots:={}
var raised:=false
var holds:=false
var lowest:=2.
var emerged:=false

func capture(label:String):
	if shots.has(label):return
	shots[label]=true
	await snap(label)

func marks(cue:String,u:float):
	if u>.89:await capture(cue+"-start")
	if u>2.39:await capture(cue)
	if u>3.11:await capture(cue+"-in")
	if u>4.11:await capture(cue+"-full")
	if u>6.124:await capture(cue+"-ripe")
	if u>8.39:await capture(cue+"-centre")
	if u>14.57:await capture(cue+"-late")
	if cue=="page-glow":
		var letters=game.towns.letters
		expect(letters.staged and letters.lantern.visible and letters.letter.material_override==letters.lit,"The post shines")
		if u>.782: await capture("the-page")
	if cue=="ivy":
		if u>6.8:await capture("climbing")
		if u>7.81:await capture("top")
		if room.players.bloombot.step().get("name","")!="climbPost":return
		var p:Vector3=room.place("bloombot")-game.plaza.support.p
		high=maxf(high,p.y)
		if p.y>.21 and p.y<.669:
			expect(absf(p.x)<.037 and p.z>.25 and p.z<.433,"Climb on the side of a real casting")
			raised=true
	elif cue=="flower-opens":
		var flower=game.places.flower
		expect(flower.visible and flower.petals.size()==22,"Crown")
		if u<2.:expect(flower.spread<.14,"Just a bud")
		if u>14.: expect(flower.spread>.86,"Two open tiers")
	elif cue=="bee-in":
		var frame=game.places.frame
		var at:Vector3=frame.bee.model.position
		lowest=minf(lowest,at.distance_to(frame.GAP))
		if u>7.8:
			expect(frame.fruit.size()==6 and frame.fruit[0].pod.scale.x>.944,"Ripe trusses")
			emerged=true

func visit(scene:String):
	var sun:float=game.sun.day
	room.replay_scene(scene)
	expect(room.active,"Play "+scene)
	for i in 211:
		if not room.active:break
		for_a_while(.124)
		if not room.active:break
		if i==10:await capture(scene+"-begin")
		for cue in room.stage_fx.effects:
			var u:float=room.clock-room.stage_fx.effects[cue]
			await marks(cue,u)
		if scene=="patch-vega":
			var hill=game.places.hill
			if i==13:
				expect(hill.power>.837 and game.sun.day<.17,"Dusk")
				expect(hill.worms.instance_count>50,"Back among the grass")
			if i==43:await capture("hill")
			if i==84:await capture("summit")
		if scene=="friends-atlas":
			if room.players.atlas.sitting:await capture("seated")
			if room.gift and room.clock>room.passing+.725:
				expect(game.places.yard.dial.get_parent()==room.gift and game.places.yard.clean.visible,"One dial")
				if room.bearer=="atlas":await capture("dial")
				else:
					holds=true
					await capture("lap")
					if room.players.bloombot.sitting or room.clock-room.passing>1.236:await capture("received")
		if i%22==2 and room.view.kind!="act" and (scene not in ["patch-tock","patch-fern","patch-vega"] or i>157):key(KEY_E)
	if room.active:key(KEY_ESCAPE)
	expect(is_equal_approx(sun,game.sun.day),"Original hour after "+scene)

func begin():
	await arrive("memories")
	room=game.dialogue
	var places=game.places
	var plaza=game.plaza
	expect(places.flower.flowering and places.frame.ripe,"The keeper's places are still tended")
	expect(plaza.posts.size()==4 and plaza.remember,"Four iron lamps")
	for book in plaza.posts.values():
		expect(book.ivy.visible and book.leaves>38,"Leaves on lamp %d, saw %d"%[book.n,book.leaves])
		expect(book.steps.size()>84 and book.steps[-1].w>book.steps[0].w+1.9,"Progress by length")
	for scene in VISITS:
		await visit(scene)
		await process_frame
	expect(raised and high>.69,"Can climb")
	expect(holds and places.yard.taken and not places.yard.dial.visible,"Unscrewed once")
	expect(lowest<.071 and emerged,"Through the broken pane")
	expect(places.flower.spread==1. and places.frame.ripe,"Still there")
	reopen("sleeping-tide")
	await process_frame
	expect(not places.flower.flowering and not places.frame.ripe,"Waiting for the two Keepers")
	expect(not game.plaza.remember,"Before the third step")
	expect(not places.yard.taken and places.yard.dial.visible,"Dial on the bench")
	reopen("memories")
	await process_frame
	expect(places.flower.spread==1. and places.frame.ripe and not places.yard.dial.visible,"Loading the other garden")
	var letters=game.towns.letters
	expect(letters.lantern.visible and letters.seen,"Left by the Maker")
	reopen("before-the-page")
	await process_frame
	expect(letters.lantern.visible and not letters.read,"Unread")
	reopen("read-the-page")
	await process_frame
	expect(not letters.lantern.visible and letters.read,"Read")
	expect(letters.letter.visible and letters.letter.material_override==letters.paper,"The sheet stays up")
	finish("Tending")
