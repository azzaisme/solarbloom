shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
varying float age;
void vertex(){
	age=fract(garden_time*(1.1+.57*INSTANCE_CUSTOM.z)+INSTANCE_CUSTOM.y);
	VERTEX.xz*=.281*sqrt(age)*(.812+.26*INSTANCE_CUSTOM.x);
	VERTEX.y+=.008;
}
void fragment(){
	vec2 p=UV-.5;
	float ripple=1.-smoothstep(.006,.056,abs(length(p)-.416));
	ripple+=.56*(1.-smoothstep(.006,.074,abs(length(p)-.219)));
	ALBEDO=mix(vec3(.39,.53,.81),vec3(.85,.96,.992),weather_outside.w);
	ALPHA=ripple*(1.-age)*weather_outside.x*.683;
	ALBEDO=to_light(ALBEDO);
}
