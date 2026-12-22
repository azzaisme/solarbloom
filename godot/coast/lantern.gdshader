shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled,blend_add;
#include "res://garden/pigment.gdshaderinc"
void vertex(){
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(vec4(INV_VIEW_MATRIX[0].xyz*.5,0.),vec4(INV_VIEW_MATRIX[1].xyz*.5,0.),vec4(INV_VIEW_MATRIX[2].xyz*.5,0.),MODEL_MATRIX[3]);
	VERTEX.z+=.092;
}
void fragment(){
	vec2 d=UV-.5;
	float radial=length(d);
	float beam=pow(1.-smoothstep(.0,.008,abs(d.x)),2.)+pow(1.-smoothstep(.0,.006,abs(d.y)),2.);
	ALBEDO=mix(vec3(1.,.413,.061),vec3(1.,.865,.461),exp(-21.*radial));
	ALPHA=(.88*exp(-10.*radial)+.12*exp(-4.*radial)*beam)*(1.-smoothstep(.19,.48,radial));
	ALBEDO=to_light(ALBEDO);
}
