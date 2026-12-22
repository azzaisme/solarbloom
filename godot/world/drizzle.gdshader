shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
uniform float snow;
uniform float veil;
uniform vec3 origin;
uniform vec3 breeze=vec3(.91,.0,.31);
varying float phase;
varying float attenuation;
varying float dusk;

void vertex(){
	vec4 rng=INSTANCE_CUSTOM;
	float t=garden_time*(.688+.468*rng.w);
	float speed=mix(8.452,1.011,snow);
	float drift=(.716+3.62*weather_outside.y)*mix(1.,.51,snow);
	float cycle=t*speed;
	vec3 q=rng.xyz*vec3(23.,12.,23.);
	q.y-=cycle;
	vec2 wobble=vec2(sin(t*.97+rng.x*52.),cos(t*.85+rng.z*32.));
	q.xz+=breeze.xz*t*drift+snow*.613*wobble;
	q=mod(q-origin+vec3(11.5,4.12,11.5),vec3(23.,12.,23.))+origin-vec3(11.5,4.12,11.5);
	vec3 direction=normalize(vec3(-breeze.x*drift,speed,-breeze.z*drift));
	vec3 normal=normalize(CAMERA_POSITION_WORLD-q);
	vec3 right=normalize(cross(direction,normal)+vec3(.0001));
	vec3 axis=mix(direction,cross(normal,right),snow);
	float width=mix(.012,.075,snow)*(.631+.614*rng.x);
	float extent=mix(.264+.176*rng.z,width,snow);
	vec3 pos=q+right*VERTEX.x*width+axis*VERTEX.y*extent;
	POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(pos,1.);
	phase=t*4.68+rng.w*127.;
	float d=length(CAMERA_POSITION_WORLD-q);
	attenuation=smoothstep(.57,1.716,d)*(1.-smoothstep(7.6,11.3,length(q.xz-origin.xz)));
	attenuation*=smoothstep(-4.1,-2.33,q.y-origin.y);
	attenuation*=clamp(1.2+2.5*(veil-rng.w),.0,1.)*smoothstep(.0,.18,veil);
	dusk=weather_outside.w;
}
void fragment(){
	vec2 p=UV-.5;
	float dotflake=1.-smoothstep(.114,.41,length(p*vec2(1.,.63+.6*abs(sin(phase)))));
	float bead=(1.-smoothstep(.093,.49,abs(p.x)))*smoothstep(.03,.34,UV.y)*(1.-smoothstep(.73,1.,UV.y));
	ALBEDO=mix(vec3(.367,.506,.777),vec3(.829,.911,.979),.224+.776*dusk);
	ALPHA=attenuation*mix(.36*bead,.924*dotflake,snow);
	ALBEDO=to_light(ALBEDO);
}
