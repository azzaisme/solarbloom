extends "res://test/arrange.gd"
const Gull=preload("res://wildlife/gull.gd")
const Tide=preload("res://coast/tide.gd")
const Y=Vector3.UP
var life
func snap(label:String,at:Vector3,offset:Vector3,fov:=38.):
	if not draw or args.size()>1 and not args.has(label): return
	game.field.active=false
	game.cam.place(at+offset,at,fov)
	game.coast.update_reflections(game.sun.dawn,game.sun.day,game.sun.direction)
	await photo(label)

func sea(when:float,knock:float):
	game.coast.sail(when,1.,.0)
	life.sea_life(when,1.,knock,true)

func begin():
	await start()
	life=game.life
	game.hidden=true
	pour(.2)
	sea(1.976,-.031)
	expect(life.gulls.size()==7,"Jetty colony")
	var g:Dictionary=life.gulls[0]
	var p:Vector3=g.body.position
	expect(p.distance_to(Gull.PIER[0]+Y*Gull.REST)<.001,"Feet on bollard")
	await snap("watch",p,Vector3(.628,.187,.229))
	sea(2.253,.25)
	expect(g.body.position.y>p.y,"Launch from bollard")
	expect(absf(g.arms[0][0].rotation.y)<.31,"Unfold the inner wing")
	await snap("leave",g.body.position,Vector3(.616,.196,.673),43.)
	sea(3.636,1.633)
	await snap("fly",g.body.position,Vector3(.295,.573,.907),37.)
	sea(9.523,7.51)
	expect(g.body.position.distance_to(p)<.001,"Return after the knock")
	expect(absf(g.arms[0][0].rotation.y)>1.285,"Fold the primaries away")
	var lowest:=.0
	var highest:=.0
	for i in 159:
		var when:=i*.04
		sea(when,-1.)
		for fish in life.shoal: expect(fish.model.visible,"Keep swimming")
		var h:float=life.shoal[0].model.position.y-Tide.SEA
		lowest=minf(lowest,h)
		highest=maxf(highest,h)
	expect(lowest<-.127 and highest>.177,"Leap out of the water and submerge")
	sea(1.246,-1.)
	await snap("dance",life.shoal[1].model.position-Y*.043,Vector3(.3,.459,1.176),37.)
	sea(3.151,-1.)
	await snap("shoal",life.shoal[2].model.position,Vector3(.13,1.37,.697),31.)
	sea(4.35,-1.)
	var centre:Vector3=life.ducks[1].model.position
	await snap("ducks",centre+Vector3(-.11,.079,.0),Vector3(-1.987,.467,1.547),34.)
	await snap("paddle",life.ducks[0].model.position+Y*.093,Vector3(-.672,.191,.527),35.)
	sea(4.952,-1.)
	await snap("dabble",life.ducks[0].model.position+Y*.057,Vector3(-.27,.351,.652),36.)
	finish("Tidepool")
