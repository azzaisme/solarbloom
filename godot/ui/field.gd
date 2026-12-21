extends "res://ui/cards.gd"
## The objective, route and interaction prompts all describe the same target.
const Paper=preload("res://story/paper.gd")
const FOREST=Color("234c37")
const SAGE=Color("eff2df")
const COPPER=Color("a4502a")
const SEA=Color("234e60")
var world
var time_left:=0.
var speech:=[]
var speaker:=""
var reading:=.0
var hit:=[]
var options:={}
var journal:=false
var quiet:=false
var displayed:=.0
var under_charge:=98.
var last:=.0
var active:=false
var labels:={}
var zoomed:=false
var needle:=.0
var low_motion:=false
var field_note:=""
signal tapped(id:String)

func open_info(game):
	world=game
	show()
	active=true
	queue_redraw()

func region(p:Vector2)->String:
	if not visible: return ""
	for tap in hit:
		if tap[0].has_point(p): return tap[1]
	return ""

func flash(value:String,seconds:float):
	memo=value
	time_left=seconds
	queue_redraw()

func reply(body:Dictionary):
	var id:String=body.keeperId
	var next:Array=body.get("lines",[]).duplicate()
	if body.get("then"): next.append_array(body.then)
	if not next: return
	speaker=id
	speech.clear()
	for line in next:
		var text:String=world.caption(str(line))
		if not text.is_empty(): speech.append(text)
	reading=.0
	queue_redraw()

func remark():
	var actor:Dictionary=world.towns.actors.get(speaker,{})
	if not actor: return
	var obj:Node3D=actor.model
	var near:bool=obj.visible and obj.position.distance_squared_to(world.hero.position)<49.
	var point:=obj.global_position+Vector3.UP*(.79 if actor.pose=="sleep" else .997)
	var seen:bool=near and not world.cam.is_position_behind(point)
	var root:Vector2=world.cam.unproject_position(point) if seen else Vector2(size.x*.5,91.)
	var border:=minf(size.x*.429,395.)
	var lines:=Paper.wrap_text(speech[0],BODY,17,border)
	var who:=speaker.capitalize() if actor.pose!="sleep" else "A sleeping robot"
	var width:=maxf(161.,BODY.get_string_size(who,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+44.)
	for line in lines: width=maxf(width,BODY.get_string_size(line,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+39.)
	var height:=46.+23.*lines.size()
	var x:=clampf(root.x-width*.5,20.,size.x-width-20.)
	var y:=clampf(root.y-height-23.,17.,size.y-159.-height)
	if x<321. and y<262. and not world.repose.active: x=maxf(324.,size.x*.5-width*.5)
	if x+width>size.x-234. and y<95.: y=95.
	if seen and root.x>x+7. and root.x<x+width-7. and root.y>y+height and root.y<y+height+73.:
		var a:=Vector2(clampf(root.x,x+29.,x+width-29.),y+height-4.)
		draw_colored_polygon(PackedVector2Array([a-Vector2(11,0),a+Vector2(11,0),a+Vector2(2,17)]),LIGHT)
	box(x,y,width,height,LIGHT,16,true)
	text_at(who,x+18.,y+24.,17,SEA,true)
	for i in lines.size(): text_at(lines[i],x+18.,y+47.+i*23.,17,INK)
	if speech.size()>1:
		for i in 3: draw_circle(Vector2(x+width-32.+i*5.4,y+18.),1.66,COPPER)

func tick(dt:float):
	if not active: return
	if speech and not quiet:
		if reading<=.0:
			var secs:=clampf(1.86+float(speech[0].length())*.057,3.16,11.2)
			reading=secs*world.option("reading",1.)*(1.42 if world.option("text_speed","normal")=="slow" else 1.)
			var voice:=.731+.054*(speaker.hash()%9)
			world.sounds.emit("seed",-20.,voice)
			world.sounds.clocks.append([world.t+.133,"seed",-22.,voice*1.144])
		reading-=dt
		if reading<=.0: speech.pop_front()
	if time_left>.0:
		time_left-=dt
		if time_left<=0.: memo=""
	displayed=move_toward(displayed,charge,dt*1.34)
	queue_redraw()

func bind_key(code:String,x:float,y:float)->float:
	var label:String=world.glyph(code)
	var span:=maxf(31.,FACE.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+15.)
	keycap(label,x,y,span)
	return span

func action_button(code:String,verb:String,pos:Vector2,progress:=.0,c:=LIGHT)->float:
	var w:float=maxf(31.,FACE.get_string_size(world.glyph(code),HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+15.)
	var width:=BODY.get_string_size(verb,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+44.+w
	var r:=Rect2(pos.x-width*.5,pos.y-24.,width,48.)
	box(r.position.x,r.position.y,width,r.size.y,c,24,true)
	bind_key(code,r.position.x+14.,pos.y-12.)
	text_at(verb,r.position.x+22.+w,pos.y+6.,17,INK)
	if progress>0.:
		var ext:=width-48.
		box(r.position.x+24.,r.end.y-7.,ext,5.,STRAW,3)
		box(r.position.x+24.,r.end.y-7.,maxf(4.,ext*progress),5.,Color("86c549"),3)
	hit.append([r,code])
	return width

# A requirement can be "Seeds 2/6" or "Landmarks awake 10/10".
# Keep the text and its count together, then share the space left on the row.
func supplies(parts:Array)->Array:
	var rows:=[]
	var at:=0
	while at<parts.size():
		var count:=mini(3,parts.size()-at)
		var row:=[]
		while count>0:
			var sz:=15
			var width:=.0
			while sz>=13:
				row.clear()
				width=4.*(count-1)
				for i in count:
					var part:Dictionary=parts[at+i]
					var label:String=part.label
					if label=="Landmarks awake" and count==3:label="Landmarks"
					var caption:="%s %d/%d"%[label,int(part.have),int(part.need)]
					var space:=BODY.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x+14.
					width+=space
					row.append({"text":caption,"size":sz,"span":space,"done":part.have>=part.need})
				if width<=290.:break
				sz-=1
			if width<=290. or count==1:
				for entry in row:
					entry.span+=(290.-width)/count
				break
			count-=1
		rows.append(row)
		at+=count
	return rows

func mission(info:Dictionary)->float:
	var obj:Dictionary=info.objective
	var more:String=world.caption(obj.get("next","")) if world.option("hints",true) else ""
	var parts:=supplies(obj.get("parts",[]))
	var top:=Paper.wrap_text(world.caption(obj.text),FACE,20,250.)
	var follows:=Paper.wrap_text(more,BODY,16,287.) if not more.is_empty() else []
	var goal_height:=24.*top.size()+31.
	if follows.size()>0: goal_height+=follows.size()*21.+12.
	if parts.size(): goal_height+=42.+30.*(parts.size()-1)
	elif obj.has("progress"): goal_height+=17.
	var width:=324.
	var rect:=Rect2(17.,17.,width,goal_height)
	hit.append([rect,"guide"])
	box(17,17,width,goal_height,LIGHT,19,true)
	var warning:bool=obj.get("topic","")=="charge"
	box(31,28,34,34,WHEAT if warning else MINT,14)
	sprout(Vector2(48,46),COPPER if warning else FOREST,.88)
	var y:=48.
	for s in top:
		text_at(s,75.,y,20,INK,true)
		y+=24.
	if parts.size():
		y+=3.
		for row in parts:
			var x:=34.
			for entry in row:
				box(x,y-12.,entry.span,24.,MINT if entry.done else STRAW,12)
				centered(entry.text,x+entry.span*.5,y+5.,entry.size,FOREST if entry.done else INK)
				x+=entry.span+4.
			y+=30.
		y-=6.
	if obj.has("progress"):
		var ratio:=clampf(obj.progress,.0,1.)
		var right:=width-34.
		box(34,y-4.,right,8.,STRAW,4)
		if ratio>.0: box(34,y-4.,maxf(4.,right*ratio),8.,LIME,4)
		y+=17.
	if follows.size():
		y+=6.
		for s in follows:
			text_at(s,34.,y,16,FOREST)
			y+=21.
	var hint_code:="guide"
	var name_tag:String=world.glyph(hint_code)
	var key_width:float=maxf(31.,FACE.get_string_size(name_tag,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+15.)
	var clear:=info.has("pin")
	var end:String=world.caption(info.pin.get("label","")) if clear else "Show me where"
	if end.length()>31: end=end.left(29)+"…"
	var span:=maxf(151.,BODY.get_string_size(end,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+key_width+31.)
	var a:=rect.end.y+9.
	box(23.,a,span,34.,MINT if clear else LIGHT,17,true)
	bind_key(hint_code,30.,a+5.)
	text_at(end,39.+key_width,a+22.,15,FOREST)
	hit.append([Rect2(23,a,span,34),hint_code])
	return a+34.

func battery(info:Dictionary):
	var x:=size.x-211.
	var c:=LIME if charge>.41 else WHEAT if charge>.178 else Color("f57943")
	var charging:bool=info.has("charging") or info.get("soak",false)
	var reading_on:bool=world.option("numbers",false) and info.has("budget")
	var extension:=22. if reading_on else .0
	box(x,17,194,66+extension,LIGHT,18,true)
	box(x+14,28,28,25,MINT if charging else Color("ffeab7"),12)
	draw_rect(Rect2(x+21,37,12,7),GOLD,false,1.76)
	draw_rect(Rect2(x+34,38,2,4),GOLD)
	draw_line(Vector2(x+26,43),Vector2(x+28,38),GOLD,1.78,true)
	text_at("Charging" if charging else "Charge",x+49,46,18,INK,true)
	text_at(str(roundi(charge*100.))+"%",x+132,46,17,INK)
	box(x+14,59,166,12,STRAW,6)
	if displayed>.0: box(x+14,59,maxf(5.,166*displayed),12.,c,6)
	if reading_on:
		var left:="Free pulses" if info.budget<.0 else "%d %s"%[int(info.budget),"pulse" if info.budget==1 else "pulses"]
		centered("%d / %d   ·   %s"%[roundi(charge*info.cell),int(info.cell),left],x+97.,94.,15,FOREST,true)
	under_charge=98.+extension
	if charge<.22 and not world.building:
		action_button("eat","Eat",Vector2(x+129,119+extension),.0,WHEAT)
		under_charge+=56.
	elif info.get("load","none")!="none" and not world.building:
		var s:String=info.load.capitalize()+"   × "+str(int(info.stock))
		var span:=BODY.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+36.
		box(size.x-19.-span,92+extension,span,32,MINT,16,true)
		centered(s,size.x-19.-span*.5,114.+extension,16,FOREST)
		under_charge+=38.

	var chain:Dictionary=world.pollen.last
	if chain.get("until",-1.)>world.t and world.option("chains",false) and not world.option("potter",false) and not world.building and world.gridview.current=="" and world.climate.snow.pack.hint()=="":
		var label:="Bloom chain   × "+str(chain.combo)
		if chain.areas>1: label+="   ·   "+str(chain.areas)+" districts"
		elif chain.crossings>0: label+="   ·   "+str(chain.crossings)+" crossings"
		var w:=FACE.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+34.
		var y:=under_charge-4.
		box(size.x-17.-w,y,w,32,MINT,16,true)
		centered(label,size.x-17.-w*.5,y+22.,16,FOREST,true)

func prompt(info:Dictionary):
	var p:=Vector2(size.x*.5-(42. if size.x<995. and not world.building else .0),size.y-53.)
	var action=world.action
	if info.has("sleeping"):
		action_button("use","Stand up",p+Vector2(-77.,0.))
		action_button("pulse","Slow down" if info.fast else "Rest a while",p+Vector2(93.,0.))
		return
	if world.building:
		workshop(p)
		return
	var winter=world.climate.snow.pack
	var prompt_snow:String=winter.hint()
	if prompt_snow!="" and world.gridview.current=="":
		var btn:=Vector2(size.x-143.,under_charge+24.)
		action_button("snow",prompt_snow,btn,winter.progress(),Color("edf8ff"))
	if action:
		var verb:String=action.verb+" "+action.name
		if action.get("hold",.0)>.0 and not world.presses: verb="Hold to "+verb.to_lower()
		var span:=action_button("use",verb,p,world.hold_progress(),WHEAT if action.get("refused","")!="" else LIGHT)
		var extra:String=world.caption(action.get("refused",action.get("hint","") if world.option("hints",true) and not world.option("potter",false) else ""))
		if extra!="" and memo=="" and not speech:
			var lines:=Paper.wrap_text(extra,BODY,16,406.)
			var widest:=span
			for s in lines: widest=maxf(widest,BODY.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+36.)
			box(p.x-widest*.5,p.y-44.-lines.size()*21.,widest,lines.size()*21.+13.,FOREST,15)
			for i in lines.size(): centered(lines[i],p.x,p.y-43.-(lines.size()-i-1)*21.,16,LIGHT)
	elif world.focus_cell.get("ok",false):
		var strong:bool=world.focus_cell.get("strong",false) and magic>.075
		action_button("pulse","Mega pulse" if strong else "Pulse",p,magic,WHEAT if strong else LIGHT)
	if field_note!="" and memo=="":
		centered(field_note,size.x*.5,63.,18,LIGHT,true)

func workshop(p:Vector2):
	var plan=world.plan
	var tx:String=plan.fact if memo=="" else ""
	var q:=Vector2(p.x,p.y-54.)
	var extra:PackedStringArray=[]
	extra.append(world.glyph("build")+"   Change")
	if plan.tool.get("rotatable",false): extra.append(world.glyph("rotate")+"   Turn")
	if plan.tool.get("drag",false): extra.append(world.glyph("fill")+("   Line" if plan.fill else "   Fill"))
	extra.append(world.glyph("remove")+"   Pick up")
	var info_text:="     ".join(extra)
	var w:=clampf(maxf(351.,BODY.get_string_size(info_text,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+42.),310.,size.x*.495)
	var lines:=Paper.wrap_text(tx,BODY,16,w-41.)
	var cost:String=plan.prices
	var h:float=47.+(24. if cost!="" else .0)+lines.size()*22.
	box(q.x-w*.5,q.y-h,w,h,FOREST,14,true)
	centered(info_text,q.x,q.y-16.,16,STRAW)
	var at:=q.y-40.
	for i in lines.size():
		centered(lines[lines.size()-1-i],q.x,at,16,LIGHT if plan.success else WHEAT,true)
		at-=22.
	if cost!="": centered(cost,q.x,at,16,MINT,true)
	action_button("use",("Place   " if plan.success else "")+world.tool_label,p,.0,MINT if plan.success else WHEAT)
	var helper:String=world.glyph("view")+"   Networks" if gamepad else world.glyph("water")+"   Water       "+world.glyph("power")+"   Power"
	var x:=size.x-213.
	box(x,under_charge,194.,33.,LIGHT,14)
	centered(helper,x+97.,under_charge+22.,16,FOREST,true)
	hit.append([Rect2(x,under_charge,93,33),"view" if gamepad else "water"])
	hit.append([Rect2(x+94,under_charge,99,33),"view" if gamepad else "power"])
	if plan.mode!="":
		var values:PackedStringArray=world.gridview.about(plan.point())
		box(x,under_charge+40.,194,values.size()*23+15,FOREST if plan.mode=="power" else SEA,14,true)
		for j in values.size():
			centered(values[j],x+97.,under_charge+63.+j*23,16,MINT if j==0 else LIGHT,j==0)

func footer(info:Dictionary):
	var x:=size.x-18.
	var small:=size.x<1050.
	for action in ["pause","map","field","build"]:
		var label:String=({"pause":"Menu","map":"Map","field":"Pack","build":"Build"})[action]
		var w:=FACE.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+(16. if small else 32.)
		x-=w
		if world.building and action=="pause": label="Done"
		box(x,size.y-88,w,37,LIGHT,18,true)
		centered(label,x+w*.5,size.y-64,16,INK,true)
		var cap:String=world.glyph(action)
		if cap!="":
			var width:=maxf(31.,FACE.get_string_size(cap,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+15.)
			keycap(cap,x+(w-width)*.5,size.y-42.,width)
		hit.append([Rect2(x,size.y-88,w,71),action])
		x-=4. if small else 9.
	var clock:="%02d:%02d  ·  %s"%[int(info.hour),int(info.minute),info.sky]
	var span:=maxf(174.,FACE.get_string_size(clock,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+27.)
	var rect:=Rect2(18.,size.y-53,span,35)
	box(rect.position.x,rect.position.y,span,35,LIGHT,17,true)
	centered(clock,rect.get_center().x,rect.position.y+23,16,INK,true)
	var name_tag:String=info.label
	if name_tag!="":
		var tag_span:=BODY.get_string_size(name_tag,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+27.
		box(23,size.y-86,tag_span,29,FOREST,14)
		centered(name_tag,23+tag_span*.5,size.y-66,15,LIGHT)

func _draw():
	hit.clear()
	if not world or not active: return
	if not quiet and world.info.has("objective"):
		if world.info.has("sleeping"):
			var clock:="%02d:%02d  ·  %s"%[int(world.info.hour),int(world.info.minute),world.info.sky]
			var span:=maxf(174.,FACE.get_string_size(clock,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+29.)
			box(19.,23.,span,38.,LIGHT,19,true)
			centered(clock,19.+span*.5,49.,16,INK,true)
		else:
			var below:=.0 if world.option("potter",false) else mission(world.info)
			world.chart.mini(self,below)
			footer(world.info)
		battery(world.info)
		prompt(world.info)
	if not quiet and world.gridview.current!="" and not world.building:
		var mode:String=world.gridview.current
		var detail:PackedStringArray=world.gridview.about(Vector2(world.pose.x,world.pose.z))
		var x:=size.x-222.
		var y:=under_charge
		box(x,y,203.,detail.size()*22.+53.,SEA if mode=="water" else FOREST,17,true)
		for j in detail.size(): centered(detail[j],x+101.,y+27.+22*j,16,MINT if not j else LIGHT,not j)
		centered(world.glyph("pause")+"    Close",x+101.,y+33.+detail.size()*22.,15,STRAW,true)
		hit.append([Rect2(x,y,203.,detail.size()*22.+53.),"pause"])
	if speech and not quiet: remark()
	if memo!="":
		var lines:=Paper.wrap_text(world.caption(memo),BODY,17,minf(482.,size.x*.47))
		var width:=108.
		for msg in lines: width=maxf(width,BODY.get_string_size(msg,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+46.)
		var x:=size.x*.5
		var y:=size.y-228. if world.building else size.y-111.
		box(x-width*.5,y-lines.size()*22.,width,lines.size()*22.+18.,Color("1c3e33f2"),18)
		for i in lines.size():
			centered(lines[i],x,y+3.-(lines.size()-i-1)*22.,17,LIGHT)
