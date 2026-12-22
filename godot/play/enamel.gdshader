shader_type spatial;
render_mode diffuse_burley,specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
global uniform vec3 gardener;
uniform vec3 clay : source_color;
uniform float metal;
varying vec3 normal_world;
varying vec3 bot;
void vertex(){
	normal_world=normalize(MODEL_NORMAL_MATRIX*NORMAL);
	bot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-gardener;
}
void fragment(){
	// Dust lives in the undersides and cuffs. The ivory crown catches a
	// cooler skylight along its outer curve, leaving room for the sunlight.
	float y=bot.y;
	float sky=.5+.5*normal_world.y;
	float undersides=1.-smoothstep(.0,.46,sky);
	float boots=1.-smoothstep(.0,.117,y);
	float albedo=.78+sky*.064-.096*undersides-.13*boots;
	vec3 glaze=mix(to_paint(clay),to_paint(clay)*vec3(1.,.86,.734),clamp(.49*undersides+.5*boots,.0,1.));
	ALBEDO=glaze*albedo;
	float edge=1.-max(0.,dot(NORMAL,VIEW));
	EMISSION=vec3(.036,.059,.069)*pow(edge,3.)*sky;
	ROUGHNESS=mix(.59,.39,metal);
	METALLIC=.067+metal*.45;
	SPECULAR=.26;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
