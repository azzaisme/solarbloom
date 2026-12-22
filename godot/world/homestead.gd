extends Node3D
const Light:=preload("res://garden/light.gd")
## An open-backed miniature of Bloombot's home. Every section that can hide
## the player has a full-height and skirting part. Only the former cuts away.
const Lighting=preload("res://world/houselight.gd")
const Hearth=preload("res://world/hearth.gd")
const Kit=preload("res://garden/kit.gd")
const Workshop=preload("res://world/fabricate.gd")
const Meadow=preload("res://plants/meadow.gd")
const UP=Vector3.UP
const X=Vector3.RIGHT
const Z=Vector3.BACK
const LIME="f5d49c"
const PLASTER="f9e8c2"
const TEAL="426c69"
const RUST="ad4928"
const MARINE="193b42"
const MODELS=["","house-shed","house-cottage","house-two-storey","house-home"]
const SCALE=[0.,.936,.613,.501,.437]
const FRONT=[.0,PI*.5,PI*.5,.0,.0]
const EAVES=[1.91,3.757,3.08,3.94,2.668]
var views:Lighting
var game
var k:Kit
var f:Workshop
var craft:=Hearth.new()
var facade:Node3D
var interior:Node3D
var old_state:={}
var stage:=-1
var data:={}
var walls:=[]
var furniture:={}
var clocks:=[]
var fire:Node3D
var warmth:OmniLight3D
var casement:StandardMaterial3D
var festoon:StandardMaterial3D
var frame_photos:={}
var steam:=[]
var lit:=[]
var tune:=-100.
var cooking:=-100.
var outdoors_fill:Color
var previous_view:={}
var inside:=false
var screen:ColorRect
var change:=-100.
var changed_at:=-100.
var sleep:=false
var reduced:=false
var model:Node3D
var outside_radio:Node3D

func setup(root):
	game=root
	k=game.k
	f=game.factory
	craft.setup(game)
	casement=k.bright("ffeed3",1.24)
	festoon=k.bright("ffbc55",1.34)
	screen=ColorRect.new()
	game.add_child(screen)
	screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	screen.mouse_filter=Control.MOUSE_FILTER_IGNORE
	screen.z_index=48
	screen.hide()

func transition(rest:bool):
	sleep=rest
	change=game.wall_time
	reduced=game.option("motion",false)
	screen.color=Color("202344" if rest else "362534")
	screen.show()

func veil(now:float):
	if not screen.visible: return
	var duration:float=.258 if reduced else 1.37 if sleep else .476
	var t:float=(now-change)/duration
	screen.color.a=1.-smoothstep(.157,1.,t)
	if t>=1.: screen.hide()

func layer(active:bool):
	if active==inside: return
	inside=active
	var sun=game.sun
	if inside:
		outdoors_fill=sun.bounce.light_color
		previous_view={"yaw":game.cam.yaw,"arm":game.cam.arm,"pitch":game.cam.pitch}
		game.cam.yaw=-.167
		game.cam.pitch=.678
		game.cam.arm=4.828
		sun.env.background_mode=Environment.BG_COLOR
		sun.env.background_color=Color("17292f")
		sun.env.fog_enabled=false
	else:
		game.cam.yaw=previous_view.get("yaw",.0)
		game.cam.pitch=previous_view.get("pitch",.433)
		game.cam.arm=previous_view.get("arm",4.18)
		sun.bounce.light_color=outdoors_fill
		sun.env.background_mode=Environment.BG_SKY
		sun.env.fog_enabled=true
		previous_view.clear()
	if facade: facade.visible=not inside
	if not inside and is_instance_valid(interior):
		interior.queue_free()
		interior=null
	if interior: interior.visible=inside

func sync(info:Dictionary,loading:bool):
	layer(info.get("inside",false))
	if stage!=info.level:
		stage=info.level
		exterior(info,loading)
	if not inside:
		old_state={}
		return
	if info!=old_state or loading:
		old_state=info
		data=info
		install()
		if not frame_photos.is_empty():
			var data_urls:Dictionary=game.link.call_sim({"op":"pictures"}).get("photos",{})
			for piece in data.hung:
				if piece.has("photo") and frame_photos.has(piece.key):
					preload("res://camera/album.gd").mount(frame_photos[piece.key],data_urls.get(piece.photo,""))

func exterior(info:Dictionary,loading:bool):
	if facade: facade.queue_free()
	facade=k.group(self,"House in the park")
	facade.visible=not inside
	game.props.potting_shed.visible=stage==0
	var sh:Dictionary=info.shed
	var center:=Vector3(sh.x+sh.size*.5,.012,sh.z+sh.size*.5)
	for bounds in game.props.obstacles:
		if bounds.name=="Shed": bounds.h=EAVES[stage]
	if stage==0:
		outside_radio=craft.furniture(facade,"radio",center+Vector3(-.764,.014,1.249))
		outside_radio.scale*=.764
		return
	model=game.towns.model(MODELS[stage],center,SCALE[stage],FRONT[stage],56.)
	model.reparent(facade,false)
	f.rounded_box(facade,center+UP*.041,Vector3(2.774,.187,2.668),"836653",.064)
	# Keep the approach to the front door open at every level.
	var bed:=Meadow.new(8377+stage)
	porch(center,bed)
	for side in [-1.,1.]:
		var place:=center+Vector3(1.344*side,.0,1.284)
		if side<0.: place.x+=.149
		var lamp:=f.build(facade,"gardenLamp",place)
		lamp.scale*=.801
		for i in 6:
			var at:=place+Meadow.radial(i*2.4)*.228
			bed.grass(at,0.,.135,11)
			bed.rose(at,.135*i,.23+.18*absf(sin(i)),Color("f39586") if i%2 else Color("fff2ae"))
	var g:Dictionary=info.garden
	if stage>=g.level:
		for x in range(int(g.x),int(g.x+g.w)+1):
			for z in range(int(g.z),int(g.z+g.d)+1):
				if x!=g.x and z!=g.z and z!=g.z+g.d: continue
				var p:=Vector3(x+.019,.0,z)
				f.rounded_box(facade,p+UP*.236,Vector3(.128,.496,.128),TEAL)
				f.disc(facade,.467,.093,.047,f.brass,p)
				if x==g.x and z<g.z+g.d: rail(p,Z,bed)
				if x<g.x+g.w and (z==g.z or z==g.z+g.d): rail(p,X,bed)
	bed.bake(facade,"The doorstep",Meadow.growth(game.t-(5. if loading else .0)))
	k.instance_fittings(facade,false,true)
	if not loading:
		changed_at=game.t
		for i in 32:
			var v:=Meadow.radial(i*2.4)
			game.vfx.spark(center+v*1.612+UP*(i%4)*.38,game.t+.065*i,1.39,v*.062+UP*.301,.187,i%2==0)

func rail(p:Vector3,delta:Vector3,bed:Meadow):
	for y in [.161,.392]:
		k.rod(facade,p+UP*y,p+UP*y+delta,.031,LIME)
	for j in 5:
		var point:=p+delta*(j+.5)*.2
		k.rod(facade,point+UP*.064,point+UP*.448,.019,PLASTER)
		var q:=point+delta.cross(UP)*.099
		bed.grass(q,.18,.261,10)
		if j%2: bed.rose(q,.31,.343,Color("f6a34c"))

func mat(parent,p:Vector3,size:Vector2,shade:String):
	var root:=k.group(parent,"Woven rug",p)
	var face:String={"red":"b33835","blue":"25566e","green":"518158"}[shade]
	for layer_id in 4:
		var pad:=.043*layer_id
		f.rounded_box(root,UP*.004*layer_id,Vector3(size.x-2.*pad,.014,size.y-2.*pad),face if layer_id in [0,2,3] else LIME,.006)
	for n in 2:
		var s:=1.-2.*n
		for j in 11:
			var tile:=Vector3((j-5)*size.x*.078,.017,(size.y*.5-.176)*s)
			var diamond:=k.box(root,tile,Vector3(.071,.008,.071),LIME)
			diamond.rotation.y=PI*.25
		for j in 27:
			var q:=Vector3((j-13)*size.x*.036,.0,size.y*.5*s)
			k.rod(root,q,q+s*Z*.059,.009,LIME)
	f.flower(root,UP*.023,.213,LIME,UP)
	k.instance_fittings(root)

func lantern(root,p:Vector3,power:float,r:float)->OmniLight3D:
	var lamp:=OmniLight3D.new()
	root.add_child(lamp)
	lamp.position=p
	lamp.light_color=Color("ffbd71")
	lamp.light_energy=Light.LAMP*power
	lamp.omni_range=r
	lamp.add_to_group("lamplight")
	return lamp

func install():
	if interior: interior.queue_free()
	furniture.clear()
	walls.clear()
	frame_photos.clear()
	clocks.clear()
	steam.clear()
	lit.clear()
	fire=null
	warmth=null
	interior=k.group(self,"Rooms",UP*data.y)
	views=Lighting.new()
	interior.add_child(views)
	views.setup(game,data)
	var r:float=data.room
	var center:=Vector3(r*.5,.0,r*.5)
	f.rounded_box(interior,center-UP*.171,Vector3(r+.139,.19,r+.139),craft.walnut,.051)
	f.rounded_box(interior,center-UP*.093,Vector3(r+.197,.046,r+.197),f.brass)
	f.rounded_box(interior,center-UP*.053,Vector3(r+.212,.078,r+.212),craft.timber("c9844d",true))
	for space in data.rooms:
		if space.id!="kitchen": continue
		var tile:=k.group(interior,"Kitchen tiles")
		var u:float=space.w/10.
		for x in 10:
			for z in 10:
				var p:=Vector3(space.x+u*(x+.5),.0,space.z+u*(z+.5))
				k.box(tile,p,Vector3(u-.007,.012,u-.007),PLASTER if (x+z)%2 else "83aa9d")
				k.box(tile,p+X*u*.478+Z*u*.478+UP*.007,Vector3(u*.182,.006,u*.182),TEAL).rotation.y=PI*.25
		k.instance_fittings(tile)
	for rug in data.rugs:
		mat(interior,Vector3(rug.x,.014,rug.z),Vector2(rug.w,rug.d),rug.colour)
	var wall_list:Array=[{"axis":"x","at":.0,"from":.0,"to":r},{"axis":"x","at":r,"from":.0,"to":r,"door":data.door[0]},
		{"axis":"z","at":.0,"from":.0,"to":r},{"axis":"z","at":r,"from":.0,"to":r}]
	wall_list.append_array(data.walls)
	for w in wall_list: wall(w)
	for piece in data.furniture:
		var p:=Vector3(piece.x+piece.w*.5,.013,piece.z+piece.d*.5)
		var body:=craft.furniture(interior,piece.id,p,data.souvenirs)
		body.rotation.y=-piece.rot*PI*.5
		furniture[piece.id]=body
		match piece.id:
			"fireplace":
				fire=body.find_child("Coals",true,false)
				warmth=lantern(body,Vector3(.619,.603,.0),1.42,3.415)
			"stove":
				var hot=body.find_child("Steam",true,false)
				for j in 7: steam.append(k.ball(hot,Vector3.ZERO,Vector3.ONE*.062,Color("fff4e59a"),false))
			"nook": lit.append(lantern(body,Vector3(.383,1.163,-.331),.971,2.704))
			"desk": lit.append(lantern(body,UP*.972,.81,2.162))
	for o in data.hung: hang(o)
	for room in data.rooms:
		var light:Vector3=Vector3(room.x+room.w*.5,2.32,room.z+room.d*.5)
		lit.append(lantern(interior,light,.942,minf(5.2,room.w*.85)))
	views.tick(game.t,game.sun.day)
	refresh_view()

func wall(w:Dictionary):
	# A wall whose axis is x runs east-west, at fixed z. A window uses
	# the coordinate of its fixed axis. Both conventions come from the map.
	var across:bool=w.axis=="x"
	var exterior_wall:bool=w.at==0 or w.at==data.room
	var base:Vector3=(Z if across else X)*w.at
	var sign_in:float=-1. if w.at==data.room else 1.
	var low:=k.group(interior,"Skirting",base)
	var high:=k.group(interior,"Wall",base)
	var normal:=Z if across else X
	var along:=X if across else Z
	var shadow:=k.group(interior,"Casing",base)
	walls.append({"high":high,"shadow":shadow,"w":w,"normal":normal,"outer":exterior_wall})
	for i in range(int(w.from),int(w.to)):
		var segment:=along*(i+.5)
		if i==w.get("door",-1):
			if exterior_wall:
				door(high,segment,sign_in)
				f.rounded_box(low,segment-UP*.008,Vector3(1.,.058,.251),f.brass)
				for j in 3:
					var d:=k.box(low,segment-Z*(.154+j*.119)+UP*.017,Vector3(.35-j*.08,.009,.088),TEAL)
					d.rotation.y=PI*.25
			else:
				for side in [-1.,1.]: k.rod(high,segment+along*.482*side,segment+along*.482*side+UP*2.142,.052,craft.walnut)
			continue
		var rect:=Vector3(1.002,2.19,.083) if across else Vector3(.083,2.19,1.002)
		var mask:=k.box(shadow,segment+UP*1.122,rect,PLASTER)
		mask.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
		k.box(high,segment+UP*1.132,rect,views.plaster,false)
		rect.y=.481
		if across: rect.z=.126
		else: rect.x=.126
		k.box(high,segment+UP*.332,rect,TEAL,false)
		for dx in [-.373,-.126,.126,.373]:
			var post:Vector3=segment+along*dx
			k.box(high,post+UP*.351,along*.212+normal*.139+UP*.357,"3b6262",false)
			k.rod(high,post-along*.116,post-along*.116+UP*.562,.075,"466e67",false)
		rect.y=.054
		if across: rect.z=.169
		else: rect.x=.169
		k.box(high,segment+UP*.573,rect,craft.pine,false)
		k.box(high,segment+UP*2.219,rect,craft.walnut,false)
		k.box(high,segment+UP*2.171,rect*.969,craft.pine,false)
		k.box(high,segment+UP*.625,rect*.954,LIME,false)
		rect.y=.139
		k.box(low,segment+UP*.067,rect,craft.walnut)
	for i in range(int(w.from),int(w.to)+1):
		var p:=along*i
		k.rod(high,p,p+UP*2.233,.099 if i==w.from or i==w.to else .05,craft.pine,false)
		k.rod(high,p+UP*.578,p+UP*.606,.067,f.brass,false)
	if across and w.at==.0:
		for mount in data.lamps: sconce(high,Vector3(mount[0],1.782,mount[1]))
	for win in data.windows:
		if not exterior_wall or win.at!=w.at or win.axis==w.axis or win.along<w.from or win.along>w.to: continue
		var at:Vector3=along*win.along+UP*1.43+normal*.065*sign_in
		var aperture:=k.group(high,"Casement",at)
		aperture.rotation.y=atan2(normal.x*sign_in,normal.z*sign_in)
		window(aperture,win)
	k.instance_fittings(low)
	k.instance_fittings(shadow)
	k.instance_fittings(high,false,true)

func door(node:Node3D,at:Vector3,d:float):
	var doorframe:=k.group(node,"The way home",at)
	if d<0.: doorframe.rotation.y=PI
	for j in 5:
		f.rounded_box(doorframe,X*(j-2)*.189+UP*.869,Vector3(.19,1.746,.062),craft.pine)
	for side in [-1.,1.]:
		k.rod(doorframe,X*.479*side,X*.479*side+UP*1.78,.061,craft.walnut)
		k.ball(doorframe,X*.318*side+UP*.854+Z*.061,Vector3(.071,.071,.087),f.brass)
	f.rounded_box(doorframe,UP*1.795,Vector3(1.12,.169,.203),TEAL)
	f.flower(doorframe,UP*1.258+Z*.072,.181,f.brass)

func window(root,win):
	f.rounded_box(root,Vector3.ZERO,Vector3(1.163,1.147,.127),craft.pine)
	f.rounded_box(root,Z*.064,Vector3(1.033,1.017,.051),casement)
	views.picture(root,win)
	var drawn=false
	for piece in data.hung:
		if piece.kind!="curtains": continue
		var slot:Vector2=Vector2(piece.at[0],piece.at[1])
		if win.axis=="x": slot=Vector2(slot.y,slot.x)
		if slot.y==win.at and absf(slot.x-win.along)<=.51:
			drawn=true
			break
	drape(root,drawn)
	for x in [-.516,.0,.516]: k.box(root,X*x+Z*.104,Vector3(.046,1.061,.054),LIME)
	for y in [-.517,.0,.517]: k.box(root,UP*y+Z*.104,Vector3(1.071,.043,.053),LIME)
	f.rounded_box(root,Vector3(0,-.584,.129),Vector3(1.31,.086,.338),craft.walnut)
	var vase:=Vector3(.311,-.541,.129)
	f.bowl(root,vase,.132)
	f.plant(root,vase+UP*.114,.682,"fern")
	for side in [-1.,1.]:
		var p:=Vector3(.456*side,-.52,.143)
		k.ball(root,p,Vector3(.079,.341,.083),TEAL)
	k.instance_fittings(root)

func hang(piece:Dictionary):
	if piece.kind=="curtains": return
	var normal:Vector3={"n":Z,"s":-Z,"w":X,"e":-X}[piece.side]
	var at:=Vector3(piece.at[0],piece.y,piece.at[1])
	# Parent each mounting to its wall, so it cuts away with that wall.
	var support:=interior
	for part in walls:
		var w:Dictionary=part.w
		if absf(part.normal.dot(normal))<.8: continue
		var s:float=at.x if w.axis=="x" else at.z
		if absf(at.dot(part.normal)-w.at)<.01 and s>=w.from and s<w.to:
			support=part.high
			break
	var group:=k.group(support,"Mount",at-support.position+normal*.128)
	group.rotation.y=atan2(normal.x,normal.z)
	match piece.kind:
		"stringlights":
			var last:=Vector3(-.456,.124,.0)
			for i in range(1,13):
				var p:=Vector3(i*.076-.456,.124-.155*sin(PI*i/12.),.0)
				k.rod(group,last,p,.008,MARINE)
				if i%2==1:
					k.rod(group,p,p-UP*.042,.016,f.brass)
					k.ball(group,p-UP*.061,Vector3(.074,.091,.074),festoon)
				last=p
		"wallclock","mirror":
			var clock:bool=piece.kind=="wallclock"
			k.rod(group,-Z*.048,Z*.033,.269,craft.walnut)
			k.rod(group,Z*.031,Z*.053,.236,f.brass)
			k.rod(group,Z*.053,Z*.071,.224,PLASTER if clock else "8bc9cf")
			if clock:
				for i in 12:
					k.rod(group,UP.rotated(Z,i*PI/6.)*.184+Z*.082,UP.rotated(Z,i*PI/6.)*.207+Z*.082,.007,TEAL)
				var hands:=[]
				for i in 2:
					var hand:=k.group(group,"Hand",Z*(.09+i*.012))
					k.rod(hand,Vector3.ZERO,UP*(.127 if i==0 else .179),.011 if i==0 else .007,TEAL if i==0 else RUST)
					hands.append(hand)
				clocks.append(hands)
		"photoframe":
			f.rounded_box(group,Vector3.ZERO,Vector3(.772,.543,.073),craft.pine)
			f.rounded_box(group,Z*.04,Vector3(.69,.461,.016),LIME)
			var canvas:=QuadMesh.new()
			canvas.size=Vector2(.619,.348)
			frame_photos[piece.key]=k.mesh(group,canvas,Z*.054,PLASTER,false)
		"hangingplant":
			for side in [-1.,1.]:
				k.rod(group,Vector3(.168*side,-.118,.116),Vector3(0,.26,.118),.007,f.brass)
			f.bowl(group,Vector3(0,-.207,.135),.187)
			f.plant(group,Z*.163-UP*.077,.81,"fern")
		_:
			var mark:Vector3=Vector3(.0,-.158,.102) if piece.kind=="wallshelf" else Vector3.ZERO
			f.build(group,piece.kind,mark)

func refresh_view():
	if not inside: return
	var eye:Vector3=game.cam.position
	var focus:Vector3=game.hero.position
	for part in walls:
		var w:Dictionary=part.w
		var distance:float=eye.dot(part.normal)-w.at
		var player:float=focus.dot(part.normal)-w.at
		var cut:=distance*player<.0
		if cut and not part.outer:
			var alpha:=absf(player)/(absf(distance)+absf(player))
			var meet:=focus.lerp(eye,alpha)
			var u:=meet.x if w.axis=="x" else meet.z
			cut=u>=w.from-.4 and u<=w.to+.4
		part.high.visible=not cut

func tick(t:float,dt:float):
	if not inside:
		if is_instance_valid(outside_radio): dial(outside_radio,t)
		return
	refresh_view()
	var day:float=game.sun.day
	views.tick(t,day)
	game.sun.env.ambient_light_color=Color("ffe5cb")
	game.sun.env.ambient_light_energy=.302+day*.259
	game.sun.backdrop=.61+.37*day
	game.sun.key.light_energy=.049+day*.413
	game.sun.bounce.light_energy=.051+day*.121
	game.sun.bounce.light_color=Color("ffceb4")
	game.sun.glow.light_energy=.0
	game.sun.physical()
	casement.emission=Color("5788ba").lerp(Color("fff4c1"),day)
	casement.albedo_color=casement.emission
	casement.emission_energy_multiplier=.12+day*1.431
	festoon.emission_energy_multiplier=lerpf(Light.GLASS*2.56,.16,day)
	for lamp in lit: lamp.light_energy=Light.LAMP*(.498-.366*day)
	if is_instance_valid(fire):
		for j in fire.get_child_count():
			var flame:=fire.get_child(j)
			flame.material_override.set_shader_parameter("time",t)
			flame.rotation.y=.294*sin(.713*t+1.76*j)
		warmth.light_energy=Light.LAMP*(.487+.102*sin(8.234*t)+.032*cos(t*17.01))
	if furniture.has("radio"): dial(furniture.radio,t)
	for i in steam.size():
		var age:=fposmod(t*.757+i*.129,1.)
		var v:=Vector3(-.019-.066*age+.061*sin(t*2.+i)*age,.028+.449*age,.084+.071*age)
		steam[i].position=v
		steam[i].scale=Vector3.ONE*(.018+.087*age)
		steam[i].visible=(i<3 or t-cooking<4.) and age<.79
	for hands in clocks:
		var minute:float=game.info.minute
		hands[0].rotation.z=-TAU*(game.info.hour+minute/60.)/12.
		hands[1].rotation.z=-TAU*minute/60.

func dial(device:Node3D,t:float):
	if t-tune>3.2: return
	device.get_node("Tuning").position.x=.1+.082*sin(12.*(t-tune))*exp(-1.4*(t-tune))

func drape(node:Node3D,dyed:bool):
	# Gather the fabric at the tie and let it flare over the sill.
	k.rod(node,Vector3(-.716,.643,.167),Vector3(.716,.643,.167),.014,f.brass)
	for d in [-1.,1.]:
		k.ball(node,Vector3(.716*d,.643,.167),Vector3.ONE*.068,f.brass)
		for index in 4:
			var x:float=d*(.421+.059*index)
			k.rod(node,Vector3(x,.588,.157),Vector3(x,.654,.158),.014,TEAL)
		var mesh:=SurfaceTool.new()
		mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
		var cols:int=26
		var rows:int=20
		for j in rows+1:
			var v:=float(j)/rows
			var flare:=smoothstep(.0,.57,absf(v-.666))
			for i in cols+1:
				var u:=float(i)/cols
				var roll:=sin(TAU*(4.31*u-.086*v))
				var width:float=(.121+.219*flare) if dyed else (.077+.12*flare)
				var x:float=d*(.551+.041*(1.-flare)-(1.-u)*width+.063)
				var y:=.617-1.146*v-.023*roll*pow(v,9.)
				var z:=.181+.028*roll*(.33+flare)+.044*sin(PI*v*1.84)
				mesh.set_uv(Vector2(u,2.*v))
				mesh.add_vertex(Vector3(x,y,z))
				if i==0 or j==0: continue
				var n:=j*(cols+1)+i
				var a:=n-cols-2
				var b:=n-cols-1
				for k_i in ([a,b,n,a,n,n-1] if d>0. else [a,n,b,a,n-1,n]): mesh.add_index(k_i)
		mesh.generate_normals()
		var fabric:=views.fabric("linen","438579") if dyed else views.cloth
		fabric.cull_mode=BaseMaterial3D.CULL_DISABLED
		k.mesh(node,mesh.commit(),Vector3.ZERO,fabric,false)
		var tie:=Vector3(.568*d,-.146,.163)
		k.ball(node,tie,Vector3(.14,.054,.081),f.brass if dyed else TEAL)
		k.rod(node,tie,tie+Vector3(.051*d,-.124,.032),.011,f.brass)
		k.ball(node,tie+Vector3(.051*d,-.134,.032),Vector3(.027,.06,.033),f.brass)
	k.instance_fittings(node)

func porch(center:Vector3,bed:Meadow):
	var at:=k.group(facade,"The garden door",center+Vector3(.0,.0,1.244))
	for j in 2:
		var p:=Vector3(.201+j*.276,.04-j*.022,.006+j*.184)
		f.rounded_box(at,p,Vector3(1.493,.121-j*.044,.392),"c79769" if j==0 else "e9cb93")
	var boot:=k.group(at,"Wipe your feet",Vector3(.639,.062,.316))
	boot.rotation.y=-.218
	f.rounded_box(boot,Vector3.ZERO,Vector3(.684,.042,.421),TEAL)
	f.rounded_box(boot,UP*.018,Vector3(.643,.022,.392),"bd7343")
	f.flower(boot,UP*.031,.115,LIME,UP)
	var port:=k.group(at,"Lintel",Vector3(.0,.076,.0))
	port.position.z=[.0,-.086,.122,-.042,-.038][stage]
	port.scale=Vector3.ONE*(.759 if stage==1 else .617)
	f.rounded_box(port,Vector3(.0,.928,-.225),Vector3(1.177,1.83,.414),craft.walnut)
	door(port,Vector3.ZERO,1.)
	for d in [-1.,1.]:
		var support:=Vector3(d*.554,.0,.092)
		k.rod(port,support,support+UP*1.847,.09,TEAL)
		k.rod(port,support+UP*1.34,support+UP*1.829+Z*.457,.041,craft.pine)
		for j in [.09,.186,1.39,1.766]:
			k.rod(port,support+UP*j,support+UP*(j+.046),.097,f.brass)
		var base:=Vector3(d*.717,.013,-.087)
		f.bowl(at,base,.238)
		f.plant(at,base+UP*.18,.675,"lupines" if d<0 else "fern")
	for i in 9:
		var strip:=k.group(port,"Enamel",Vector3((i-4)*.163,1.892,.236))
		strip.rotation.x=.216
		f.rounded_box(strip,Vector3.ZERO,Vector3(.164,.071,.872),TEAL if i%2==0 else "336667")
		k.rod(strip,Z*.397-UP*.021,Z*.448-UP*.027,.062,f.brass)
	var light:=Vector3(-.82,1.234,.108)
	k.rod(port,light+UP*.222,light+UP*.222-Z*.391,.033,craft.walnut)
	k.lathe(port,light,[0.,-.137,.124,-.051,.109,.127,.0,.162],festoon)
	k.lathe(port,light,[0.,.1,.171,.099,.17,.133,.072,.226,.0,.247],f.brass)
	f.disc(port,-.121,.083,.037,f.brass,light)
	for j in 33:
		var s:=1. if j%2==0 else -1.
		var q:=Vector3(s*(1.035+.257*sin(j*2.41)),.0,.14*cos(j*1.133))
		var p:=at.position+q
		bed.grass(p,j*.176,.163,7)
		if j%3==1: bed.rose(p,j,.222,Color("ffac83") if s<0 else Color("c49bf9"))
	k.instance_fittings(port,false,true)

func sconce(parent:Node3D,at:Vector3):
	var node:=k.group(parent,"Porcelain wall lantern",at)
	k.rod(node,-Z*.06,Z*.037,.116,craft.walnut)
	k.rod(node,Z*.027,Z*.057,.092,f.brass)
	k.rod(node,Vector3.ZERO,Z*.226,.023,f.brass)
	var shade:=Vector3(.0,.0,.273)
	k.lathe(node,shade,[.0,-.124,.064,-.123,.127,-.026,.083,.103,.0,.104],festoon)
	for j in 5:
		var d:=Meadow.radial(j*TAU/5.)
		k.rod(node,shade+.122*d-UP*.026,shade+.082*d+UP*.096,.008,f.brass)
		k.rod(node,shade+.122*d-UP*.026,shade+.068*d-UP*.132,.008,f.brass)
	k.lathe(node,shade,[.0,.183,.073,.135,.152,.074,.157,.055,.092,.079,.0,.131],TEAL)
	k.ball(node,shade-UP*.141,Vector3.ONE*.063,f.brass)
	lit.append(lantern(node,shade+Z*.13,.34,1.796))
	k.instance_fittings(node)
	Light.fitting(node)
