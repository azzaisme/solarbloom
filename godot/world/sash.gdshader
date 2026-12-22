shader_type spatial;
render_mode cull_disabled,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
global uniform vec4 weather_outside;
uniform bool restored=false;
void fragment(){
	vec3 n=normalize(NORMAL);
	float rim=pow(1.-abs(dot(n,VIEW)),2.);
	vec3 ray=mat3(INV_VIEW_MATRIX)*reflect(-VIEW,n);
	float dust=noise(UV*13.)*.41+.59*noise(UV*24.);
	float mist=(1.-smoothstep(.0,.28,min(UV.x,1.-UV.x)))*.5+.5*dust;
	float shine=smoothstep(.035,.155,ray.y+ray.x*.22)*(1.-smoothstep(.15,.234,ray.y+ray.x*.22));
	vec3 sky=mix(vec3(.276,.665,.817),vec3(1.,.931,.838),.7*shine+.24*rim);
	vec3 stain=mix(vec3(.117,.27,.292),vec3(.638,.426,.227),dust);
	ALBEDO=restored?sky:mix(stain,sky,.271+.29*rim);
	ROUGHNESS=restored?.19:.43;
	METALLIC=.18;
	ALPHA=clamp((restored?.096:.507)+.32*rim+.181*shine+.243*mist+.21*weather_outside.z,.065,.94);
	if(!FRONT_FACING)NORMAL=-NORMAL;
	ALBEDO=to_light(ALBEDO);
}
