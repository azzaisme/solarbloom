shader_type spatial;
render_mode depth_draw_never, blend_mix, cull_disabled, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform vec4 weather_outside;
varying vec3 p;
varying float slope;
void vertex(){
	slope=(MODEL_NORMAL_MATRIX*NORMAL).y;
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	VERTEX+=NORMAL*.002;
}
void fragment(){
	float cold=weather_outside.z;
	float scatter=sin(p.z*3.7+sin(p.x*8.61))*.106+cos(p.x*27.36+p.z*7.86)*.061+sin(p.z*81.-p.x*22.)*.038;
	float coat=smoothstep(.89-cold*.573,1.22-cold*.51,slope+scatter);
	ALBEDO=mix(vec3(.563,.637,.742),vec3(.801,.858,.927),clamp(.293+cold+scatter,.0,1.));
	ALPHA=coat*smoothstep(.0,.217,cold);
	ALBEDO=to_light(ALBEDO);
}
