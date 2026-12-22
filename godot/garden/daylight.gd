extends RefCounted
# The same air as firmament.gdshader, worked out here so that sunlight, shade
# and distance take their colours from the sky the player can see. Keep the
# constants in step with the shader.
const EARTH=6371.
const AIR=Vector3(.0058,.0135,.0331)
const OZONE=Vector3(.00065,.00188,.000085)
const HAZE=.0042
const PAVING=Vector3(.62,.5,.36)
var height:=INF
var sun:=Color.WHITE
var strength:=1.
var shade:=Color.WHITE
var horizon:=Color.WHITE

# Where the sun is drawn. It meets the horizon as the light of the day ends.
static func bearing(path:Vector3,day:float,evening:float,morning:float)->Vector3:
	var h:=lerpf(-.075,path.y,smoothstep(.02,.6,day))
	h=lerpf(h,minf(h,.07),smoothstep(.0,.55,evening))
	h=lerpf(h,.085,morning)
	var flat:=Vector2(path.x,path.z).normalized()*sqrt(1.-h*h)
	return Vector3(flat.x,h,flat.y)

static func fade(v:Vector3)->Vector3:
	return Vector3(exp(-v.x),exp(-v.y),exp(-v.z))

static func airmass(c:float)->float:
	if c<.0: return 36.5*exp(minf(-c*28.,5.))
	return 1./(c+.15*pow(93.885-rad_to_deg(acos(minf(c,1.))),-1.253))

static func sun_through(c:float,h:float)->Vector3:
	var m:=airmass(c+sqrt(2.*maxf(h,.0)/EARTH))
	return fade((AIR*8.*exp(-h/8.)+Vector3.ONE*HAZE*1.2*exp(-h/1.2)+OZONE*16.)*m)

static func atmosphere(d:Vector3,s:Vector3)->Vector3:
	var mu:=maxf(d.y,.004)
	var a:=(1.-mu*mu)/(2.*EARTH)
	var reach:=120./(mu+sqrt(mu*mu+240.*a))
	var c:=d.dot(s)
	var ray_phase:=.0597*(1.+c*c)
	var haze_phase:=.0796*(1.-.77*.77)/pow(1.+.77*.77-1.54*c,1.5)
	var depth:=Vector3.ZERO
	var light:=Vector3.ZERO
	for i in 8:
		var u:=(i+.5)/8.
		var t:=reach*u*u
		var dt:=reach*(2.*i+1.)/64.
		var h:=t*mu+t*t*a
		var air:=AIR*exp(-h/8.)
		var dust:=Vector3.ONE*HAZE*exp(-h/1.2)
		depth+=(air+dust+OZONE*maxf(.0,1.-absf(h-25.)/15.))*dt
		var through:=fade(depth)
		var lit:=sun_through(s.y,h)
		light+=through*lit*(air*ray_phase+dust*haze_phase)*dt
		light+=through*Vector3(sqrt(lit.x),sqrt(lit.y),sqrt(lit.z))*(air+dust)*.022*dt
	return light*31.

# A light's colour carries hue alone. Its energy is set by the weather.
static func hue(v:Vector3)->Color:
	v/=maxf(v[v.max_axis_index()],.00001)
	return Color(v.x,v.y,v.z).linear_to_srgb()

func update(s:Vector3):
	if absf(s.y-height)<.003: return
	height=s.y
	# The eye settles between sun and shade, which deepens the sun's warmth.
	var tone:=sun_through(maxf(s.y,.03),1.6)
	sun=hue(Vector3(pow(tone.x,2.1),pow(tone.y,2.1),pow(tone.z,2.1)))
	# Sunlight that survives the air, against a clear noon. The sky opens its
	# exposure as the sun drops, and the light keeps pace with it.
	var opened:=lerpf(1.,2.5,smoothstep(.3,.02,s.y))
	strength=sqrt(minf(tone.dot(Vector3(.213,.715,.072))/.79*opened,1.3))
	var across:=Vector3(-s.z,.0,s.x).normalized()
	var dome:=atmosphere(Vector3.UP,s)*2.
	var low:=Vector3.ZERO
	for v in [across,-across,Vector3(-s.x,.0,-s.z).normalized()]:
		dome+=atmosphere((v+Vector3.UP).normalized(),s)
		low+=atmosphere((v+Vector3.UP*.09).normalized(),s)
	# Shade is lit by the open sky and by sun returned from the warm paving.
	var fill:=dome/5.+tone*PAVING*maxf(s.y,.05)*.8
	shade=hue(fill)
	horizon=hue(low)
