shader_type sky;
#include "res://garden/pigment.gdshaderinc"
// One atmosphere for every hour. Sunlight scatters through air, haze and
// ozone along the view, so noon blue, a gold horizon and blue twilight all
// follow from the height of the sun. The clouds come from vault.gdshader.
uniform float morning=0.;
uniform float evening=0.;
uniform float clouds=0.;
uniform float wind=0.;
uniform float gleam=0.;
uniform vec3 moon=vec3(0.,-1.,0.);
uniform float waxing=0.;
uniform float daylight=1.;
uniform vec3 sunlight=vec3(.76333,.487,-.424);
uniform float hours=0.;
uniform sampler2D vault : repeat_enable,filter_linear;
uniform vec3 bearing=vec3(.76333,.487,-.424);
uniform sampler3D wisps : repeat_enable,filter_linear;

const float EARTH=6371.;
const vec3 AIR=vec3(.0058,.0135,.0331);
const vec3 OZONE=vec3(.00065,.00188,.000085);
const float HAZE=.0042;

float hash(vec3 p){
	p=fract(p*vec3(.1031,.103,.0973));
	p+=dot(p,p.yxz+33.33);
	return fract((p.x+p.y)*p.z);
}

// Kilometres of air towards the sun from a height, relative to straight up.
float airmass(float c){
	if(c<0.) return 36.5*exp(min(-c*28.,5.));
	float z=degrees(acos(min(c,1.)));
	return 1./(c+.15*pow(93.885-z,-1.253));
}

vec3 sun_through(float c,float h){
	float m=airmass(c+sqrt(2.*max(h,0.)/EARTH));
	return exp(-m*(AIR*8.*exp(-h/8.)+vec3(HAZE*1.2*exp(-h/1.2))+OZONE*16.));
}

vec3 atmosphere(vec3 d,vec3 s){
	float mu=max(d.y,.004);
	float a=(1.-mu*mu)/(2.*EARTH);
	float reach=120./(mu+sqrt(mu*mu+240.*a));
	float c=dot(d,s);
	float ray_phase=.0597*(1.+c*c);
	float g=.77;
	float haze_phase=.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);
	vec3 depth=vec3(0.);
	vec3 light=vec3(0.);
	for(int i=0;i<8;i++){
		float u=(float(i)+.5)/8.;
		float t=reach*u*u;
		float dt=reach*(2.*float(i)+1.)/64.;
		float h=t*mu+t*t*a;
		float air=exp(-h/8.);
		float dust=exp(-h/1.2);
		float o3=max(0.,1.-abs(h-25.)/15.);
		depth+=(AIR*air+vec3(HAZE*dust)+OZONE*o3)*dt;
		vec3 through=exp(-depth);
		vec3 lit=sun_through(s.y,h);
		light+=through*lit*(AIR*air*ray_phase+vec3(HAZE*dust*haze_phase))*dt;
		// Light that has already bounced once fills the shaded side.
		light+=through*sqrt(lit)*(AIR*air+vec3(HAZE*dust))*.022*dt;
	}
	return light*31.;
}

float strands(vec3 d){
	vec2 p=d.xz/(d.y+.16)*vec2(.09,.24)+hours*vec2(.0005,.0002);
	float a=texture(wisps,vec3(p,.71)).r;
	float b=texture(wisps,vec3(p*vec2(3.1,2.3)+a*.18,.13)).r;
	return smoothstep(.56,.95,a*.62+b*.46)*smoothstep(.05,.35,d.y);
}

vec3 stars(vec3 d){
	vec3 total=vec3(0.);
	for(int n=0;n<2;n++){
		float scale=n==0?78.:150.;
		vec3 q=d*scale;
		vec3 cell=floor(q);
		float pin=hash(cell+float(n)*17.);
		if(pin>.955){
			vec3 spot=.5+.3*(vec3(hash(cell+1.3),hash(cell+4.7),hash(cell+8.1))-.5);
			float gap=length(fract(q)-spot);
			float bright=pow((pin-.955)/.045,7.)*16.+.75;
			float flicker=.84+.16*sin(hours*(2.+4.*pin)+pin*913.);
			vec3 tone=mix(vec3(1.,.78,.58),vec3(.68,.81,1.),hash(cell+2.9));
			total+=tone*bright*flicker*(1.-smoothstep(.03,.03+.13*(.7+.3*min(bright,2.)),gap));
		}
	}
	// A soft band of unresolved stars, split by dust.
	vec3 pole=normalize(vec3(.52,.44,-.73));
	float band=exp(-pow(dot(d,pole)*3.6,2.));
	float cloud=texture(wisps,d*.62+.2).r;
	float dust=texture(wisps,d*1.31+.6).r;
	total+=vec3(.26,.27,.36)*band*smoothstep(.3,.9,cloud)*(1.-.75*smoothstep(.45,.75,dust));
	return total;
}

void sky(){
	vec3 d=normalize(EYEDIR);
	vec3 up=normalize(vec3(d.x,max(d.y,.0),d.z));
	vec3 s=bearing;
	float height=s.y;
	// Eyes open up as the light goes, so dusk keeps its colour.
	vec3 col=atmosphere(up,s)*mix(1.,2.5,smoothstep(.3,.02,s.y));
	float night=1.-smoothstep(.05,.6,daylight);
	night*=1.-morning;
	float moon_up=smoothstep(-.05,.25,moon.y);
	float phase=clamp(1.-waxing*.72,.25,1.);
	vec3 dark=mix(vec3(.22,.42,.95),vec3(.045,.13,.5),pow(up.y,.52));
	dark*=.72+.5*moon_up*phase;
	// A clear noon is a deep, clean blue.
	float noon=smoothstep(.12,.4,s.y)*(1.-night)*(1.-smoothstep(.2,.7,clouds));
	col*=mix(vec3(1.),vec3(.8,1.02,1.36),noon);
	col+=dark*night;
	vec3 sun_tone=sun_through(s.y,1.6);
	vec3 fill=mix(vec3(.62,.72,.9),vec3(.62,.46,.6),smoothstep(.22,.03,s.y))*smoothstep(-.1,.12,s.y);
	vec3 key=sun_tone*smoothstep(-.07,.01,s.y)*mix(2.6,3.4,smoothstep(.3,.03,s.y));
	key=mix(key,vec3(1.5,2.2,3.7)*phase,night);
	fill=mix(fill,vec3(.2,.38,.95),night);
	// Fair-weather cloud is thin enough for light to fill its shaded side.
	fill=mix(fill,vec3(1.75,1.72,1.86),noon*.85);
	// Rain clouds stack up until only their bases remain.
	float heavy=smoothstep(.3,1.,clouds);
	key*=1.-.78*heavy;
	fill*=mix(vec3(1.),vec3(.72,.76,.84),heavy);
	float clear=1.;
	vec3 vapour=vec3(0.);
	if(!AT_CUBEMAP_PASS && d.y>-.02){
		float veil=strands(up)*(1.-heavy);
		col=mix(col,key*.82+fill*.6,veil*.4);
		vec4 mass=textureLod(vault,vec2(atan(d.z,d.x)/6.2831853+.5,clamp(1.-asin(up.y)/1.5707963,.0006,.9994)),0.);
		float c=dot(up,night>.5?moon:s);
		float forward=.42/pow(1.58-1.523*clamp(c,-1.,1.),1.5);
		// Thin edges near the light glow the most.
		float rim=mix(1.,min(forward,3.2),.3*(1.-.6*mass.a));
		vec3 body=key*mass.r*mass.r*rim+fill*mix(mass.g,1.,.42*noon*(1.-heavy));
		vapour=mix(col,body,mass.b)*mass.a;
		mass.a=1.-mass.a;
		clear=mass.a*(1.-.4*veil);
	}
	vec3 beyond=vec3(0.);
	if(night>.01 && !AT_CUBEMAP_PASS){
		beyond+=stars(d)*night*smoothstep(.0,.2,d.y);
		vec3 across=normalize(cross(moon,vec3(0.,1.,.001)));
		vec3 over=cross(across,moon);
		vec2 face=vec2(dot(d,across),dot(d,over))/.034;
		float r=length(face);
		if(r<1.06 && dot(d,moon)>0.){
			vec3 n=vec3(face,sqrt(max(0.,1.-r*r)));
			float turn=waxing*2.7;
			float lit=smoothstep(-.06,.16,dot(n,vec3(sin(turn),0.,cos(turn))));
			float maria=texture(wisps,n*.21+.4).r;
			float pits=texture(wisps,n*.83).r;
			vec3 ground=vec3(1.,.97,.9)*(.74+.42*smoothstep(.35,.62,maria))*(.86+.24*pits);
			float rim=1.-smoothstep(.96,1.02,r);
			beyond=mix(beyond,ground*(5.*lit+.09),rim*night);
		}
		float halo=length(d-moon);
		beyond+=vec3(.5,.62,.9)*(.55*exp(-9.*halo)+.9*exp(-38.*halo))*phase*night;
	}
	float disc=dot(d,s);
	beyond+=sun_tone*(1.-night)*(smoothstep(.99955,.99978,disc)*14.+.5*pow(max(disc,0.),900.))*smoothstep(-.03,.02,s.y);
	col=(col+beyond)*clear+vapour;
	vec3 grey=mix(vec3(.63,.68,.75),vec3(.3,.34,.41),heavy)*mix(.34,1.,1.-night);
	col=mix(col,grey*(.82+.3*up.y),smoothstep(.45,1.,clouds)*.62);
	col+=vec3(.51,.588,.726)*gleam*(1.2-.6*clear);
	// Filmic shoulder, so the glow around the sun keeps its colour.
	col=1.-exp(-col*1.18)+max(col-1.6,vec3(0.))*.35;
	col+=(hash(vec3(FRAGCOORD.xy,9.))-.5)/255.;
	COLOR=mix(col*.86,col,smoothstep(-.09,.0,d.y));
	COLOR=to_glow(COLOR);
	// What glass and polished metal see beneath them is the shaded ground, not
	// more of the sunset. Without this a dusk sky fills the visor with red.
	if(AT_CUBEMAP_PASS){
		float glow=dot(COLOR,vec3(.2126,.7152,.0722));
		COLOR=mix(COLOR,vec3(.94,1.,.93)*glow*.5,smoothstep(.09,-.16,d.y)*.88);
	}
}
