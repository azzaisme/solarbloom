shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
varying float alpha;
varying float grey;
void vertex(){
	float t=clamp((garden_time-INSTANCE_CUSTOM.r)/INSTANCE_CUSTOM.g,0.,1.);
	float scale=INSTANCE_CUSTOM.b*(1.-t*t);
	grey=INSTANCE_CUSTOM.a;
	alpha=(1.-smoothstep(.3,.98,t))*step(.001,t);
	vec4 at=MODELVIEW_MATRIX*vec4(0.,0.,0.,1.);
	vec3 end=MODEL_MATRIX[0].xyz;
	vec3 offset=end*(1.-(1.-t)*(1.-t));
	offset.y+=MODEL_MATRIX[2].y*t*(1.-t)*4.;
	at.xyz+=mat3(VIEW_MATRIX)*offset;
	mat4 billboard=mat4(vec4(1.,0.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,0.,1.,0.),at);
	MODELVIEW_MATRIX=billboard;
	VERTEX*=scale;
}
void fragment(){
	ALBEDO=mix(vec3(.62,.786,1.),vec3(1.),grey)*(.393+weather_outside.w*.666);
	ALPHA=alpha*(1.-smoothstep(.077,.497,length(UV-.5)));
	ALBEDO=to_light(ALBEDO);
}
