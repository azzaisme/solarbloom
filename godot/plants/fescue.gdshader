shader_type spatial;
render_mode cull_disabled,specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
global uniform vec3 gardener;
#include "res://plants/part.gdshaderinc"
uniform sampler2D state : filter_nearest, repeat_disable;
uniform sampler2D verge : filter_linear, repeat_disable;
varying float clock_age;
varying float roll;

void vertex(){
	vec3 root=CUSTOM0.xyz;
	vec4 planted=textureLod(state,root.xz/16.,0.);
	vec2 where=fract(root.xz)-.5;
	float age=garden_time-planted.r-.41*dot(where,planted.ba)-CUSTOM0.w*.32;
	clock_age=age;
	float k=UV.y;
	vec3 d=VERTEX-root;
	float wave=smoothstep(.0,.63+k*.21,age);
	roll=wave;
	float sway=sin(1.25*root.x+.48*root.z-1.76*garden_time);
	float ripple=cos(4.81*root.x+.94*root.z-4.12*garden_time);
	vec2 wind=vec2(.017,.006)*(.69*sway+.31*ripple);
	vec2 step_aside=root.xz-gardener.xz;
	float near_boot=1.-smoothstep(.091,.39,length(step_aside));
	d.xz+=k*k*(wind*(1.+1.41*weather_outside.y)+vec2(.061,.033)*weather_outside.y+step_aside*near_boot*.57);
	vec3 paws=part_low_plants(root);
	d.xz+=paws.xz*k*k*.709;
	d.y*=clamp(1.+paws.y*k,.157,1.);
	d.y-=near_boot*k*k*.018;
	d.xz*=.34+.66*wave;
	d.y*=min(1.,wave*1.32);
	// Nothing grows on a path, a kerb or dug soil.
	float bed=smoothstep(.57,.63,textureLod(verge,root.xz/16.,0.).r)*step(.1,abs(planted.g-.25));
	VERTEX=root+d*wave*bed;
}
void fragment(){
	if(clock_age<0.) discard;
	vec3 leaf=COLOR.rgb;
	ALBEDO=mix(leaf*season_green,vec3(.882,.937,1.),.82*weather_outside.z*UV.y);
	NORMAL=normalize(mix(NORMAL,(VIEW_MATRIX*vec4(0.,1.,0.,0.)).xyz,.66));
	EMISSION=leaf*(.022+.056*UV.y)+vec3(.21,.244,.034)*UV.y*(1.-roll);
	ROUGHNESS=1.;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
