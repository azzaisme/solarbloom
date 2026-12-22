shader_type spatial;
render_mode unshaded,fog_disabled,cull_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float day = 1.;
varying vec3 world;
varying vec3 nrm;
void vertex(){
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	nrm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	vec2 p=world.xz;
	float w=garden_time*.072;
	float grain=.5+.18*sin(1.7*p.x+.63*p.y-w)+.12*sin(p.y*2.5+w)+.165*cos(.56*p.x-.88*p.y);
	float light=clamp(dot(nrm,vec3(.763,.487,-.424)),0.,1.);
	vec3 far_tone=mix(vec3(.327,.384,.395),vec3(.611,.626,.591),nrm.y*.64+.24*light);
	float dist=distance(CAMERA_POSITION_WORLD.xz,world.xz);
	float fog=clamp(.77+.17*smoothstep(8.,36.,dist)-.065*world.y+.07*grain,.37,.978);
	vec3 light_mist=mix(vec3(.783,.772,.716),vec3(.764,.82,.886),smoothstep(.0,18.,world.y)*.91);
	vec3 color=mix(far_tone,light_mist,fog)+.034*grain;
	ALBEDO=mix(color*vec3(.156,.173,.283),color,day);
	ALBEDO=to_light(ALBEDO);
}
