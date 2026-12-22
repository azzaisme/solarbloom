shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
// The very small inset black cabochons keep their painted catchlights.
// A softer moving reflection below gives the glass some depth as we orbit.
void fragment(){
	vec3 n=normalize(NORMAL);
	vec3 r=reflect(-VIEW,n);
	float sky=smoothstep(-.12,.92,dot(r,mat3(VIEW_MATRIX)*vec3(0.,1.,0.)));
	float rim=1.-clamp(dot(n,VIEW),.0,1.);
	float mark=smoothstep(.195,.76,dot(COLOR.rgb,vec3(.33,.48,.19)));
	vec3 shell=vec3(.048,.032,.031)+vec3(.022,.044,.068)*sky;
	vec3 silk=vec3(.97,.923,.819);
	ALBEDO=mix(shell,silk,mark);
	EMISSION=mix(vec3(.014,.012,.022)*sky+vec3(.054,.026,.008)*rim*rim,silk*.178,mark);
	ROUGHNESS=.255;
	SPECULAR=.28;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
