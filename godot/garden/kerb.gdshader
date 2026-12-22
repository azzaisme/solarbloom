shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/grain.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
#include "res://world/damp.gdshaderinc"
// Stone kerbs. They are dusty until the pulse reaches their square, and a thin
// brass line on the path side is lit after dark.
global uniform float garden_time;
uniform sampler2D state : filter_nearest,repeat_disable;
uniform float lit=0.;
varying vec3 at;
float hash(vec2 x){
	vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));
	p+=dot(p,p.yzx+33.33);
	return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){ return grain_flat(p); }
void vertex(){ at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz; }
void fragment(){
	float first=1e6;
	for(int i=0;i<4;i++){
		vec2 q=at.xz+vec2(float(i%2)-.5,float(i/2)-.5)*.5;
		first=min(first,texture(state,(floor(q)+.5)/16.).r);
	}
	float k=smoothstep(.0,.8,garden_time-first);
	float drift=noise(at.xz*5.+at.y*3.)*.6+noise(at.xz*21.)*.4;
	vec3 stone=COLOR.rgb*(.9+.2*drift);
	vec3 dusty=mix(stone*vec3(.55,.5,.5),vec3(.34,.17,.1),.3+.4*drift);
	ALBEDO=mix(dusty,stone,k);
	float strip=step(.5,UV2.x)*k;
	ALBEDO=mix(ALBEDO,mix(vec3(.62,.44,.24),vec3(1.,.36,.06),lit),strip);
	float aged=.0;
	vec3 facing=NORMAL;
	weathered(ALBEDO,aged,facing,VERTEX,at,vec3(0.,1.,0.),COLOR.g*9.,1.);
	NORMAL=facing;
	EMISSION=vec3(1.,.33,.045)*strip*lit*1.05;
	float rough;
	ALBEDO=wet_surface(at.xz,ALBEDO,1.,drift,noise(at.xz*.766),VIEW,mat3(VIEW_MATRIX),garden_time,rough);
	ROUGHNESS=min(rough,.62);
	SPECULAR=.35;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
