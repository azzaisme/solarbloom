shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform float garden_time;
uniform float repair = 1000000.;
uniform vec3 tone : source_color;
uniform float metal = 0.;
varying vec3 p;
void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-vec3(8.,0.,8.);
}
float hash(vec2 x){
	vec3 a=fract(x.xyx*vec3(.1031,.103,.0973));
	a+=dot(a,a.yzx+33.33);
	return fract((a.x+a.y)*a.z);
}
float grain(vec2 st){
	vec2 f=fract(st);
	vec2 i=floor(st);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
void fragment(){
	vec2 q=p.xz+vec2(p.y*.75,p.y*1.27);
	float dirt=grain(q*8.)*.57+grain(q*25.)*.26+grain(q*47.)*.17;
	float age=garden_time-repair-p.y*.62-length(p.xz)*.58+.48*(dirt-.5);
	float gold=smoothstep(.26,1.74,age);
	vec3 grime=mix(vec3(.52,.41,.27),vec3(.93,.86,.76),dirt);
	float speckle=.977+.045*grain(q*121.);
	ALBEDO=to_paint(tone)*mix(grime,vec3(.885+.153*dirt),gold)*speckle;
	float aged=.0;
	vec3 facing=NORMAL;
	weathered(ALBEDO,aged,facing,VERTEX,p,vec3(0.,1.,0.),.19,1.);
	NORMAL=facing;
	METALLIC=metal*mix(.35,1.,gold);
	ROUGHNESS=mix(.91,.73-.41*metal,gold);
	EMISSION=vec3(.59,.33,.04)*.88*(1.-smoothstep(.0,.57,abs(age-.88)))+to_paint(tone)*.064*gold*metal;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
