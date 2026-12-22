shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform float time=0.;
varying float age;
void vertex(){
	vec3 loc=MODEL_MATRIX[3].xyz;
	age=time*2.8+dot(loc.xz,vec2(3.1,2.73));
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0],INV_VIEW_MATRIX[1],INV_VIEW_MATRIX[2],MODEL_MATRIX[3]);
	VERTEX.xy+=.043*vec2(sin(age*.672),cos(age*.78));
}
void fragment(){
	vec2 p=abs(UV-.5)*2.;
	float pulse=.28+.72*pow(.5+.5*sin(age),2.);
	float star=(1.-smoothstep(.23,.33,sqrt(p.x)*sqrt(p.y)+length(p)*.269))*(1.-smoothstep(.22,.88,length(p)));
	float halo=exp(-4.*length(p));
	ALBEDO=vec3(1.,.753,.362)*(1.038+star);
	ALPHA=(star+halo*.86)*pulse;
	ALBEDO=to_light(ALBEDO);
}
