shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
uniform float lead=.0;
uniform float age=.0;
varying vec3 p;

void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
	float z=abs(p.z-8.);
	float t=age-.263*floor(clamp((p.x-lead)/2.,.0,4.));
	float ripple=noise(vec2(p.x*3.11,z*8.-t*3.));
	float spume=noise(vec2(p.x*16.+t*3.,z*18.-t*5.));
	float drift=clamp(t*.307,.0,.88);
	float dist=abs(z-1.041-drift+ripple*.298);
	float wake=(1.-smoothstep(.0,.642,dist))*smoothstep(.31,.76,spume+.26*ripple);
	float foam=(1.-smoothstep(.04,.14,dist))*(.392+.48*ripple);
	float trim=(1.-smoothstep(6.,8.,abs(p.x-lead-5.)));
	float strength=max(wake,foam)*smoothstep(.17,.736,t)*(1.-smoothstep(1.266,3.39,t));
	ALBEDO=mix(vec3(.24,.788,.832),vec3(1.,.968,.89),min(1.,.32+strength));
	ALPHA=strength*trim*.904;
	ALBEDO=to_light(ALBEDO);
}
