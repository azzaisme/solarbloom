extends SceneTree
## Flood on a fine grid, checking the same footprints and height limit as
## movement. Check pulse coverage from reachable cells in both states.
const Ground=preload("res://garden/terrain.gd")
const SPACING=.125
const DELTAS=[Vector2i(1,0),Vector2i(-1,0),Vector2i(0,1),Vector2i(0,-1)]
var game
var issues:=0

func _initialize():
	call_deferred("run")

func point(pos:Vector2i)->Vector3:
	var x:=SPACING*pos.x
	var z:=SPACING*pos.y
	return Vector3(x,Ground.level(x,z),z)

func flood(label:String):
	var begin:=Vector2i(roundi(game.hero.position.x/SPACING),roundi(game.hero.position.z/SPACING))
	var queue:Array[Vector2i]=[begin]
	var cursor:=0
	var visited:={}
	visited[begin]=true
	var taps:={}
	var hold:={}
	var piles:={}
	var benches:={}
	var pages:={}
	var basin:=false
	var through:=false
	var edge:=false
	while cursor<queue.size():
		var pos:=queue[cursor]
		cursor+=1
		var p:=point(pos)
		for direction in DELTAS:
			var q:Vector2i=pos+direction
			if visited.has(q): continue
			var next:=point(q)
			if absf(next.y-p.y)>.094 or not game.props.open_at(next): continue
			visited[q]=true
			queue.append(q)
		var pile:Dictionary=game.harvest.closest(p)
		if not pile.is_empty(): piles[pile.id]=true
		if pile.is_empty() and p.distance_to(Vector3(8,0,8))<2.22: basin=true
		if p.distance_to(Vector3(4,0,8))<.1: through=true
		if p.z>15.54 and p.y<-1.: edge=true
		for j in game.props.benches.size():
			if p.distance_to(game.props.benches[j][1])<.97: benches[j]=true
		for j in game.props.pages.size():
			if p.distance_to(game.props.pages[j].position)<1.05: pages[j]=true
		# Find up to eight approaches from this point. Skip target centres
		# already covered by an earlier position.
		for a in 8:
			var dir:=Vector3(cos(a*PI/4.),0,sin(a*PI/4.))
			var i:int=game.terrain.index(p+dir*.93)
			if i<0 or taps.has(i): continue
			var dest:int=game.vfx.choose(p,dir)
			if dest<0: continue
			for j in game.vfx.neighbours(dest):
				if not game.terrain.cells[j][3]: hold[j]=true
			if not game.terrain.cells[dest][3]: taps[dest]=true
	var missed:=[]
	var must_hold:=[]
	for i in 256:
		var cell=game.terrain.cells[i]
		if cell[3] or cell[4]!=null: continue
		if not hold.has(i):missed.append(i)
		elif not taps.has(i):must_hold.append(i)
	print(label," reachable ",queue.size()," samples, taps ",taps.size()," held ",hold.size()," must hold ",must_hold," missing ",missed," piles ",piles.size()," seats ",benches.size()," pages ",pages.size()," basin ",basin," through ",through," ramp ",edge)
	if not missed.is_empty() or piles.size()!=8 or benches.size()!=game.props.benches.size() or pages.size()!=game.props.pages.size() or not basin or not through or not edge:
		issues+=1

func run():
	game=load("res://garden.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	flood("Ruined")
	game.repair(0.,game.hero.position)
	for i in 30: game.advance(.07)
	flood("Repaired")
	quit(0 if issues==0 else 1)
