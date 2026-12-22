shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform float brightness;
uniform bool reduce;
uniform vec3 steps = vec3(-200.);
global uniform float garden_time;
varying float power;
void vertex(){
	float distance_to_boot=distance(steps,MODEL_MATRIX[3].xyz);
	float phase=INSTANCE_CUSTOM.x+garden_time*INSTANCE_CUSTOM.y;
	float beat=pow(.5+.5*sin(phase),2.);
	float pause=reduce ? .0 : 1.-smoothstep(.13,.77,distance_to_boot);
	power=(reduce ? .668 : .14+.824*beat)*brightness*(1.-.964*pause);
	vec3 here=(MODEL_MATRIX*vec4(.0,.0,-.034,1.)).xyz;
	here.y+=reduce ? .0 : .002+.012*beat-.002*pause;
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(vec4(INV_VIEW_MATRIX[0].xyz,0.),vec4(INV_VIEW_MATRIX[1].xyz,0.),INV_VIEW_MATRIX[2],vec4(here,1.));
}
void fragment(){
	vec2 d=abs(UV-.5)*2.;
	float r=length(d);
	float heart=pow(max(.0,1.-r),4.);
	ALBEDO=vec3(.895,1.,.396);
	ALPHA=power*(heart*.697+exp(-r*16.)*.428);
	ALBEDO=to_light(ALBEDO);
}
