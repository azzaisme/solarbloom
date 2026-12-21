extends MultiMeshInstance3D
## Paint only relationships that actually happened. All effects leave with
## this scene. The simulator owns every bloom and any charge that was spent.
const UP:=Vector3.UP
const LIMIT:=40
const PALETTE:={
	"solar":"ffc536","charge":"44efc9","condenser":"35cfff","overflow":"35cfff",
	"pollinate":"ff87a7","relay":"8acaff","canopy":"b3f55b","motherTree":"b3f55b",
	"corridor":"90ec6b","cat":"ffd760","super":"ffbf4c"}
const NOTES:=[.764,.857,.962,1.145,1.285,1.528,1.713]
var game
var anchors:={}
var layer:=""
var flights:=[]
var most:={}
var last:={}
var focus:=Vector3.ZERO
var lean:=Vector3.ZERO
var follow_until:=-INF
var manual_until:=-INF
var note_at:=-INF
var budget:=0
var serial:=0

func setup(g):
	game=g
	var build:=SurfaceTool.new()
	build.begin(Mesh.PRIMITIVE_TRIANGLES)
	# A silk filament, its tip and the dust separating in its wake.
	for n in 11:
		var strips:=20 if n==0 else 1
		for i in strips:
			for j in [0,1,2,1,3,2]:
				var a:=float(j%2)*2.-1.
				var b:=(float(i)+floorf(j*.5))/strips
				build.set_uv(Vector2(a,b))
				build.set_uv2(Vector2(n,.0))
				build.add_vertex(Vector3(b,a*.106,.0))
	multimesh=MultiMesh.new()
	multimesh.transform_format=MultiMesh.TRANSFORM_3D
	multimesh.use_custom_data=true
	multimesh.use_colors=true
	multimesh.instance_count=LIMIT
	multimesh.mesh=build.commit()
	multimesh.visible_instance_count=0
	material_override=game.k.shader("play/silk")
	cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	extra_cull_margin=3.2
	hide()

func clear():
	anchors.clear()
	flights.clear()
	most.clear()
	last.clear()
	follow_until=-INF
	manual_until=-INF
	note_at=-INF
	lean=Vector3.ZERO
	budget=0
	serial=0
	multimesh.visible_instance_count=0
	hide()

func refresh(data:Dictionary):
	if layer!=game.layer: clear()
	layer=game.layer
	anchors.clear()
	for m in data.machines:
		if m.roofId!=layer: continue
		var h:float={"pollinator":.46,"solar":.92,"motherTree":1.52,"core":1.91,"relay":1.38,"reservoir":1.14}.get(m.type,.784)
		anchors[m.id]=game.gridview.position_of(m)+UP*h

func point(id:String)->Vector3:
	if anchors.has(id): return anchors[id]
	var bits:=id.rsplit(":",true,2)
	if bits.size()!=3 or bits[0]!=layer: return Vector3.INF
	var x:=bits[1].to_int()
	var z:=bits[2].to_int()
	return Vector3(x+.5,game.surface(x+.5,z+.5)+game.indicator_lift(x,z)+.134,z+.5)

func manual():
	manual_until=game.t+4.
	follow_until=-INF

func stopped()->bool:
	return game.voyage.reduced or game.option("still",false) or game.option("potter",false)

func settle(dt:float)->Vector3:
	var aim:=Vector3.ZERO
	if game.t<follow_until and game.t>=manual_until and game.option("follow",false) and not stopped() and not game.repose.active and not game.building and not game.flight.active and not game.charging:
		var dir:Vector3=focus-game.hero.position
		dir.y*=.214
		aim=(dir*.283).limit_length(minf(.813,game.cam.current_arm*.19))*smoothstep(.0,.938,follow_until-game.t)
	lean=lean.lerp(aim,1.-exp(-dt*(3.47 if aim!=Vector3.ZERO else 7.3)))
	if lean.length_squared()<.000001: lean=Vector3.ZERO
	return lean

func finished(body:Dictionary):
	if int(body.combo)<3 or most.get("id",-1)!=body.chainId: return
	if last.get("until",.0)>game.t and last.combo>body.combo: return
	last={"combo":int(body.combo),"until":game.t+3.4,"crossings":int(body.crossings),"areas":int(body.areas)}

func step(ev:Dictionary,combo:int,travel:=.0):
	if layer=="house" or game.tour.showing or game.vista.active: return
	var to:=point(ev.target)
	if not to.is_finite() or to.distance_squared_to(game.hero.position)>529.: return
	var before:bool=most.get("id",-1)==ev.chainId
	if before or combo>=most.get("total",0) or game.t>most.get("until",.0):
		most={"id":ev.chainId,"total":combo,"until":game.t+.73}
		focus=focus.lerp(to,.31) if before else to
		if combo>=20 and game.t>manual_until: follow_until=game.t+1.84
	if stopped() or ev.cause=="mega": return
	var cause:String="corridor" if ev.type=="CORRIDOR" else ev.cause
	if not PALETTE.has(cause) or budget>=(5 if game.compact else 12): return
	var source:=point(ev.get("source",""))
	if not source.is_finite(): return
	var span:=source.distance_to(to)
	if span<.14 or span>34. or flights.size()>=(16 if game.compact else LIMIT): return
	var chord:=to-source
	var side:=chord.cross(UP).normalized()
	if side.length_squared()<.001: return
	var height:=minf(2.69,.45+.237*span)
	if span>1.1:
		for f in [.25,.5,.75]:
			var p:=source.lerp(to,f)
			height=maxf(height,(game.surface(p.x,p.z)+.194-p.y)/(4.*f*(1.-f)))
	var elapsed:float=game.t+.013*(budget%4)
	var dur:=travel if travel>.0 else clampf(.33+.079*span,.34,.83)
	var key:=fmod(.68+serial*2.413,TAU)
	var axis:=Basis(chord,UP,side)
	flights.append([elapsed+dur+.233,Transform3D(axis,source),Color(elapsed,dur,height,key),Color(PALETTE[cause])])
	budget+=1
	serial+=1
	if note_at<game.t and span<8. and game.hero.position.distance_squared_to(to)<110.:
		note_at=game.t+(.282 if game.option("quiet",false) else .163)
		game.sounds.clocks.append([game.t+.062,"seed",-19.,NOTES[mini(6,int(ev.get("depth",0)))]])

func update(t:float,obscured:bool):
	budget=0
	if not flights.is_empty() and stopped(): flights.clear()
	var k:=0
	for f in flights:
		if f[0]<=t: continue
		flights[k]=f
		multimesh.set_instance_transform(k,f[1])
		var state:Color=f[2]
		state.r=t-state.r
		multimesh.set_instance_custom_data(k,state)
		multimesh.set_instance_color(k,f[3])
		k+=1
	flights.resize(k)
	multimesh.visible_instance_count=k
	visible=not obscured and k>0
