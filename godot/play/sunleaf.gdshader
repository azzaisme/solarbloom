shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
void fragment(){
	float span=UV.x;
	float rib=abs(UV.y-.5)*2.;
	float side=fract((span-rib*.094)*9.);
	float vein=smoothstep(.442,.5,abs(side-.5));
	float stripe=smoothstep(.462,.5,abs(fract((rib+.068*span)*4.)-.5));
	vec3 green=mix(vec3(.041,.184,.208),vec3(.283,.694,.105),rib*.716+span*.284);
	vec3 accent=vec3(.763,.929,.28);
	ALBEDO=mix(green,accent,.766*vein+.215*stripe);
	if(!FRONT_FACING) NORMAL=-NORMAL;
	ROUGHNESS=.31;
	METALLIC=.263;
	EMISSION=green*.296+accent*.116*vein;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
