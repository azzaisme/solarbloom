shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
global uniform vec4 weather_outside;
uniform sampler2D markings : hint_default_white, filter_linear_mipmap;
uniform vec3 dye : source_color = vec3(1.);
uniform vec3 sheen : source_color = vec3(.796,.569,.325);
uniform float chestnut=0.;
uniform float silk=0.;
uniform float sleek=0.;
uniform float bristle=0.;
uniform float plume=.036;
uniform int kind=0;
uniform bool flight_feathers=false;
uniform bool neck=false;
varying vec3 painted;

float speck(vec2 p){
	vec3 a=fract(p.xyx*vec3(.1073,.1367,.1651));
	a+=dot(a,a.zyx+31.32);
	return fract((a.x+a.y)*a.z);
}
float nap(vec2 p){
	vec2 i=floor(p),t=fract(p);
	t=t*t*(3.-2.*t);
	return mix(mix(speck(i),speck(i+vec2(1.,.0)),t.x),
		mix(speck(i+vec2(.0,1.)),speck(i+vec2(1.)),t.x),t.y);
}
// Small, overlapping coverts. Smooth out their edges at gameplay scale.
float shingle(vec2 p,float blur){
	p.x+=.5*mod(floor(p.y),2.);
	vec2 q=fract(p)-.5;
	float petal=q.y-.268+1.469*q.x*q.x;
	return (1.-smoothstep(.013,.145+blur,abs(petal)))*(1.-smoothstep(.34,.51,abs(q.x)));
}
void vertex(){
	// The GLBs store linear paint. In Compatibility lighting is in display space.
	painted=true?pow(max(COLOR.rgb,vec3(0.)),vec3(.45455)):COLOR.rgb;
}
void fragment(){
	vec3 col=painted;
	if(kind==2) col*=texture(markings,UV).rgb;
	float value=dot(col,vec3(.277,.578,.145));
	float chroma=max(max(col.r,col.g),col.b)-min(min(col.r,col.g),col.b);
	vec3 n=normalize(NORMAL);
	vec3 sun=mat3(VIEW_MATRIX)*vec3(.0,1.,.0);
	float up=.5+.5*dot(n,sun);
	float side=1.-clamp(dot(n,VIEW),.0,1.);
	float edge=side*side;
	float detail=1.-smoothstep(.009,.045,max(length(fwidth(UV2)),.0));
	float wet=sleek;
	float glitter=.0;
	float grain=.0;
	float f=.0;
	float turn=dot(normalize(VIEW),n);
	// Keep a warm, low-contrast black point in the dark pelts.
	vec3 soft=mix(col,vec3(value)*vec3(1.013,1.,.972),.079+.153*chroma);
	soft=mix(soft,vec3(.134,.102,.118),.21*(1.-smoothstep(.0,.37,value)));
	soft*=mix(.921,.625,smoothstep(.31,1.,value));
	soft*=mix(vec3(1.),vec3(1.,.638,.611),chestnut*smoothstep(.05,.465,col.r-col.b));
	soft*=to_paint(dye);
	if(kind==2){
		// Pearlescent arcs overlap towards the tail. The glint moves with
		// the observer, the individual scales stay on the bending fish.
		vec2 scale=vec2(UV2.y*11.,UV2.x*15.);
		float flank=smoothstep(.142,.29,UV2.x)*(1.-smoothstep(.642,.804,UV2.x));
		float arc=shingle(scale,.046)*detail*flank;
		f=mix(.09,.62,flank);
		glitter=arc*(.32+.68*pow(.5+.5*sin(UV2.x*19.+turn*6.3),3.));
		soft*=.973+arc*.083;
		wet=1.;
	}else if(kind==1){
		vec2 lay=vec2(UV2.x+UV2.y*.18,-UV2.y+.314*UV2.x);
		float feathers=shingle(lay*(flight_feathers?vec2(9.,6.):vec2(12.,9.)),.048);
		soft*=1.-plume*detail*feathers*(flight_feathers?1.:.61);
		f=neck?smoothstep(.53,.69,UV2.y)*(1.-smoothstep(.7,.89,UV2.y)):
			(flight_feathers?.839:smoothstep(.08,.486,col.b-col.r));
		grain=(nap(lay*vec2(114.,32.))-.5)*.077;
	}else if(kind==4){
		grain=(nap(UV2*56.)-.5)*.062;
		soft+=vec3(.036,.041,.015)*smoothstep(.077,.364,col.g-col.r);
		wet=.854;
	}else if(kind==3){
		grain=(speck(floor(UV2*175.))-.5)*.075;
		soft+=vec3(.104,.084,.025)*smoothstep(.154,.49,col.r-col.b);
		f=.581;
	}else{
		vec2 fur=vec2(UV2.x-UV2.y*(.415+.676*UV2.x),UV2.y+UV2.x*.276);
		grain=(nap(fur*vec2(146.,29.))-.5)*.086;
		grain+=(nap(fur*vec2(83.,16.))-.5)*(.041+.168*bristle);
		if(kind==5)soft+=vec3(.053,.031,.006)*smoothstep(.166,.57,col.r-col.b);
	}
	float tilt=sin(5.*turn+3.1*up);
	vec3 iridescent=mix(to_paint(sheen),to_paint(sheen).brg,.253+.158*tilt);
	float gloss=f*silk*(.066+.289*edge+.103*tilt*tilt)+.247*glitter;
	soft=mix(soft,iridescent,gloss);
	soft*=.921+.095*up+grain*detail;
	soft+=vec3(.052,.047,.039)*edge*(.77+.34*up)*(1.-wet*.57);
	ALBEDO=max(soft,vec3(.013));
	ROUGHNESS=clamp(.841-.441*wet-.54*gloss+.182*grain,.294,.935);
	SPECULAR=.19+.225*wet+.15*glitter;
	vec3 blue=vec3(.176,.231,.319)*(1.-weather_outside.w)*(.583+.462*up);
	float night=1.-smoothstep(.05,.58,weather_outside.w);
	vec3 moon=vec3(.048,.101,.18)*(.25+.75*up);
	EMISSION=soft*(.084+.049*edge+blue)+to_paint(sheen)*glitter*.092;
	if(kind==1){
		// Moonlight picks a bird out from the ground. Its feathers keep their own colour.
		EMISSION+=(soft*vec3(.1,.115,.15)+(.22+.3*edge)*moon)*night;
	}
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
