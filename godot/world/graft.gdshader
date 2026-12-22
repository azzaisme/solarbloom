shader_type spatial;
render_mode blend_add, depth_draw_never, unshaded, cull_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float live=.0;
uniform float cut=.0;
uniform float loosen=.0;
void vertex(){
	VERTEX.z+=.014*sin(garden_time*2.+VERTEX.x*4.36+VERTEX.y);
}
void fragment(){
	vec2 p=UV-.5;
	float a=garden_time*(1.+live*.67);
	float rim=max(abs(p.x),abs(p.y))+.023*sin(p.x*14.+a);
	float petal=abs(p.x*1.3)-.18+.078*cos(p.y*7.+a*.73);
	float lattice=smoothstep(.35,.51,abs(fract((petal+abs(p.y)) * 6.)-.5));
	float opened=1.-smoothstep(.33,.52,rim);
	float fill=1.-smoothstep(.04,.287,abs(p.y));
	float flicker=.77+.23*cos(p.y*3.37-a);
	float peeled=smoothstep(.0,.067,abs(p.x)-loosen*.493);
	ALBEDO=mix(vec3(.98,.41,.135),vec3(.531,1.,.229),live);
	ALPHA=(.033+fill*(.086+.091*lattice+.15*cut))*opened*flicker*peeled;
	ALBEDO=to_light(ALBEDO);
}
