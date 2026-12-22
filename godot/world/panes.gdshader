shader_type spatial;
render_mode cull_disabled,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
#include "res://world/hothouse.gdshaderinc"
#include "res://water/noise.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
uniform float began=-15.;
uniform float previous=0.;
uniform float mended=0.;
uniform float seed=0.;
varying vec2 pane;
varying float fresh;
void vertex(){
	float phase=clamp((garden_time-began)/1.897,0.,1.);
	fresh=mix(previous,mended,phase);
	pane=VERTEX.xz;
	vent(VERTEX,NORMAL,6.,fresh,seed);
}
void fragment(){
	vec3 n=normalize(NORMAL);
	float rim=pow(1.-abs(dot(n,VIEW)),2.);
	float flicker=noise(pane*27.+seed);
	float dust=noise(pane*4.86+seed)*.61+.39*flicker;
	vec3 reflection=reflect(-VIEW,n);
	float ribbon=smoothstep(.87,.914,sin(dot(reflection,vec3(6.,4.2,8.3))+.24*flicker));
	vec3 tint=mix(vec3(.47,.31,.193),vec3(.248,.763,.803),fresh);
	ALBEDO=mix(tint,vec3(.932,.976,.986),clamp(.73*ribbon+rim,.0,1.));
	METALLIC=.26;
	ROUGHNESS=.121+(1.-fresh)*.34*dust;
	ALPHA=clamp(.171+rim*.53+dust*(.04+.47*(1.-fresh))+.24*ribbon+.464*weather_outside.z, .09,.89);
	if(!FRONT_FACING)NORMAL=-NORMAL;
	ALBEDO=to_light(ALBEDO);
}
