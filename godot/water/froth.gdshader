shader_type spatial;
render_mode cull_disabled, depth_draw_never, unshaded;
#include "res://garden/pigment.gdshaderinc"
// White water where a stream lands, spreading out and breaking up.
global uniform float garden_time;
#include "res://garden/surface.gdshaderinc"
uniform float launch = 1000000.;
uniform float day = 1.;
varying float phase;
void vertex(){
	phase=COLOR.r*6.283;
}
void fragment(){
	float t=garden_time-launch;
	if(t<.0) discard;
	vec2 q=UV*2.-1.;
	float r=length(q);
	float a=atan(q.y,q.x+1e-5);
	float bubble=sf_noise(vec3(q*6.-normalize(q+1e-5)*t*2.4,t*1.3+phase));
	float fine=sf_noise(vec3(q*15.-normalize(q+1e-5)*t*4.,t*2.+phase));
	float ring=smoothstep(.62,.95,sin(r*15.-t*8.+phase+1.5*bubble+.6*sin(a*5.))*.5+.5);
	float heart=1.-smoothstep(.16,.52,r+.34*(bubble-.5)+.2*(fine-.5));
	float lace=ring*smoothstep(.3,.6,bubble)*(1.-smoothstep(.5,.98,r));
	ALBEDO=mix(vec3(.74,.96,.98),vec3(1.),heart)*mix(vec3(.4,.62,.86),vec3(1.05),day);
	ALPHA=clamp(heart*.92+lace*.55,0.,.95)*smoothstep(.0,.35,t);
	ALBEDO=to_light(ALBEDO);
}
