shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float flow;
uniform float day;
uniform float filled;
#include "res://water/noise.gdshaderinc"
void fragment(){
	float p=UV.y-garden_time*(.37+.76*flow);
	float v=noise(vec2(UV.x*5.,p*4.));
	float wave=sin(31.*p+2.4*v);
	float rim=1.-smoothstep(.0,.081,min(UV.x,1.-UV.x));
	float glint=smoothstep(.84,.994,wave)*smoothstep(.267,.79,v);
	vec3 ambient=mix(vec3(.166,.29,.374),vec3(1.),day);
	ALBEDO=ambient*mix(vec3(.054,.458,.482)+vec3(.136,.337,.234)*v,vec3(.789,.983,.896),.714*glint+.73*rim);
	ALPHA=.89*smoothstep(-.198,.0,filled-UV.y);
	ALBEDO=to_light(ALBEDO);
}
