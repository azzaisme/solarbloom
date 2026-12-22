extends RefCounted
## A permanent fixture follows nearby walkable ground. Do not allow the
## opposite side of a cliff or either end of a ramp to wake it.
const NEIGHBOURS=[Vector2i.LEFT,Vector2i.UP,Vector2i.RIGHT,Vector2i.DOWN]
var game
var designs:={}
var fixtures:={}
var aprons:={}
var dirty:={}

func setup(root):
	game=root

func register(key:Vector2i,at:Vector3,district:="")->Dictionary:
	var row:={"key":key,"doors":[],"open":false,"since":-INF,"previous":.0}
	var best:=-INF
	var yaw:=.0
	for delta in NEIGHBOURS:
		var n:Vector2i=key+delta
		var c:Array=game.land.at(n.x,n.y)
		if c.size()>4 or int(c[3])&1 or absf(game.land.base(n.x,n.y)-at.y)>.012: continue
		if district!="" and game.land.region(n.x,n.y)!=district:continue
		row.doors.append(n)
		if not aprons.has(n):aprons[n]=[]
		aprons[n].append(row)
		var score:float=(1. if c[1] in [0,2] else .0)+absf(delta.y)*.637+(1. if delta.y==signi(14-key.y) else .0)
		if score>best:
			best=score
			yaw=atan2(float(delta.x),float(delta.y))
	row.yaw=yaw
	fixtures[key]=row
	return row

func changed(key:Vector2i):
	if aprons.has(key):
		for row in aprons[key]:dirty[row.key]=true

func sync(loading:bool):
	if dirty.is_empty() and not loading:return
	var rang:=false
	for key in (fixtures if loading else dirty):
		var row:Dictionary=fixtures[key]
		var awake:=bool(row.has("district") and game.towns.homes.settled.get(row.district,false))
		for door in row.doors:
			var cell:Dictionary=game.live.beds.get(door,{})
			if cell.get("ground","")=="restored" and not cell.blocked:
				awake=true
				break
		if awake==row.open and not loading:continue
		var mat:ShaderMaterial=row.model.material_override
		var age:float=clampf((game.t-row.since)/1.897,.0,1.)
		row.previous=lerpf(row.previous,1. if row.open else .0,age)
		game.land.update_tile(key.x,key.y,game.t-(12. if loading else .0),1. if awake else .0,.0,.0)
		row.open=awake
		row.since=-15. if loading else game.t
		mat.set_shader_parameter("previous",row.previous)
		mat.set_shader_parameter("began",row.since)
		mat.set_shader_parameter("mended",1. if awake else .0)
		set_changed(row,loading)
		if not loading and not rang and awake and row.model.position.distance_to(game.hero.position)<9.:
			chime(row)
			rang=true
	complete(loading)
	dirty.clear()

func set_changed(_row:Dictionary,_loading:bool):
	pass

func chime(_row:Dictionary):
	pass

func complete(_loading:bool):
	pass
