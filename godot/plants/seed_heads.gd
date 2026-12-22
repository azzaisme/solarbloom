extends Node3D
## Dandelions mark the flowers that will give viable seed. Each parachute
## has a stalk, a seed and a fan of silk. Clipping lets a few ride the wind.
const Sprout=preload("res://plants/sprout.gd")
const UP=Vector3.UP
const COUNT=52
const HEIGHT=.39
var game
var ripe:={}
var bodies:={}
var spent:={}
var next:=INF
var motion:=[]
var stems:Mesh
var silk:Mesh
var air:Mesh
var clock:=.0

func setup(root):
	game=root

func clear():
	for row in bodies.values(): row.node.queue_free()
	for f in motion: f.body.queue_free()
	bodies.clear()
	ripe.clear()
	spent.clear()
	motion.clear()
	next=INF
	clock=.0

func prepare():
	if stems: return
	var seedling:=Sprout.new(772)
	seedling.levels=true
	for j in 7:
		var a:=Sprout.radial(j*2.4)
		seedling.blade(a*.024,a*seedling.rand(.059,.136)+UP*seedling.rand(.063,.142),.019,Color("89b842"),.02*j,.45,1,.19,.17,5)
	var tip:=Vector3(.034,HEIGHT,.0)
	seedling.stem(Sprout.arc(Vector3.ZERO,Vector3(-.066,.107,.056),Vector3(.059,.306,-.01),tip,9),.009,.0047,Color("b9c959"),.16,.528,6,.0,.66)
	for j in 9:
		seedling.blade(tip,Sprout.radial(j*2.4)*.026-UP*.026,.0069,Color("91a831"),.9,.21,1,-.13,.66,3,Vector3.ZERO,.66)
	stems=take_mesh(seedling)
	var flower:=Sprout.new(766)
	flower.levels=true
	# Spiralling phyllotaxis leaves a little open space under the head.
	for j in COUNT:
		var y:=1.-1.87*(j+.5)/COUNT
		var v:=Sprout.radial(j*2.39996323)*sqrt(1.-y*y)+UP*y
		tuft(flower,tip,v,.93+.0033*j,.66)
	silk=take_mesh(flower)
	var flying:=Sprout.new(779)
	tuft(flying,Vector3.ZERO,UP,-30.,0.)
	air=take_mesh(flying)

func take_mesh(plant)->Mesh:
	var donor:MeshInstance3D=plant.bake(self,"Thistledown",null,false)
	var mesh:=donor.mesh
	donor.free()
	return mesh

func tuft(g,p:Vector3,v:Vector3,when:float,weight:float):
	var axis:=v.cross(Vector3.RIGHT if absf(v.x)<.8 else Vector3.BACK).normalized()
	var hub:=p+v*.049
	var c:=Color("fffbdb")
	g.blade(p,.053*v,.00175,Color("f9e2a0"),when,.22,9,.0,weight,2,axis,weight)
	g.blade(p,.021*v,.0047,Color("ae642f"),when,.23,9,.0,weight,2,v.cross(axis),weight)
	for j in 7:
		var a:=axis.rotated(v,j*TAU/7.)
		g.blade(hub,a*.02+v*.016,.0032,c,when+.22,.38,9,-.146,weight,2,v.cross(a),weight)

# Paths stay clear. Paved squares still give their seeds, without a plant.
func paved(c:Dictionary)->bool:
	var laid=c.get("path")
	if laid in ["paving","road","sand"]: return true
	return c.get("feature","") in ["paving","road"] and laid!="grass"

func note(key:Vector2i,c:Dictionary,loaded:bool):
	if c.get("seeds",0)<1 or paved(c):
		ripe.erase(key)
		spent.erase(key)
		return
	var until:float=c.get("regrow",.0)
	if until>clock:
		ripe.erase(key)
		spent[key]=until
		next=minf(next,until)
	elif not ripe.has(key):
		ripe[key]=game.t-6. if loaded else game.t
		spent.erase(key)

func refill(now:float)->bool:
	clock=now
	if now<next:return false
	next=INF
	for key in spent.keys():
		if spent[key]<=now:
			ripe[key]=game.t
			spent.erase(key)
		else:next=minf(next,spent[key])
	return true

func ring(cell:Vector2i):
	for key in bodies.keys():
		if ripe.has(key) and (key-cell).length_squared()<66:continue
		bodies[key].node.queue_free()
		bodies.erase(key)
	if ripe.is_empty(): return
	for j in range(-7,8):
		for i in range(-7,8):
			if i*i+j*j>49:continue
			var key:=cell+Vector2i(i,j)
			if not ripe.has(key) or bodies.has(key):continue
			prepare()
			var spot:Vector3=game.land.midpoint(key.x,key.y)
			var n:=absi(hash(key))
			var axis:=Sprout.radial((n%3251)*.007)
			spot+=axis*(.097+float(n%81)*.00234)
			spot.y=game.land.foot(spot.x,spot.z)-.018
			var m:=Sprout.growth(ripe[key])
			var node:MeshInstance3D=game.k.mesh(self,stems,spot,m,false)
			node.rotation.y=axis.z*4.
			node.scale=Vector3.ONE*(.5+float(n%523)*.0006)
			var down:MeshInstance3D=game.k.mesh(node,silk,Vector3.ZERO,m,false)
			bodies[key]={"node":node,"silk":down}

func pick(at:Vector2i,t:float):
	if not bodies.has(at):return
	var row:Dictionary=bodies[at]
	row.silk.hide()
	var p:Vector3=row.node.to_global(Vector3(.034,HEIGHT,.0))
	var breeze:=Sprout.growth(-30.)
	for j in 14:
		if motion.size()>=70:break
		var a:=Sprout.radial(j*2.4+at.x)
		var v:=a*(.051+.074*(j%6))+UP*(.244+.073*(j%7))
		var fly:MeshInstance3D=game.k.mesh(self,air,p+a*.041,breeze,false)
		fly.hide()
		motion.append({"body":fly,"t":t+.017*j,"p":p,"v":v,"turn":j*2.544,"fall":2.19+.14*(j%11)})

func move(t:float,wind:float):
	for i in range(motion.size()-1,-1,-1):
		var f:Dictionary=motion[i]
		var dt:float=t-f.t
		if dt<.0:continue
		var u:float=dt/f.fall
		var leaf:MeshInstance3D=f.body
		if u>=1.:
			leaf.queue_free()
			motion.remove_at(i)
			continue
		leaf.show()
		var w:float=f.turn+dt*3.2
		var at:Vector3=f.p+f.v*(1.-exp(-2.8*dt))
		at+=Vector3(.27,.081,.145)*dt*wind+Vector3(.073*cos(w),.051*sin(w),.072*sin(w))
		at.y-=.68*u*u
		leaf.position=at
		leaf.rotation=Vector3(.257*sin(w),w,.316*cos(w)-.186)
		leaf.scale=Vector3.ONE*(1.-smoothstep(.69,1.,u))
