shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float power;
uniform float width;
uniform float day;
#include "res://water/noise.gdshaderinc"

void vertex(){
	float t=garden_time;
	float v=VERTEX.z;
	float x=VERTEX.x;
	float lift=(1.-smoothstep(.04,.55,abs(v)))*power;
	VERTEX.y+=lift*(.039+.116*noise(vec2(x*8.,v*11.-t*5.4)));
	VERTEX.z+=sin(x*16.+t*4.)*.045;
}
void fragment(){
	float t=garden_time;
	vec2 q=(UV-.5)*vec2(width*1.535,1.69);
	vec2 a=vec2(max(.0,abs(q.x)-.337*width),q.y-.047);
	float r=length(a);
	vec2 flow=vec2(q.x*.53,q.y+.377*sign(q.y));
	vec2 p=q-flow*.163*sin(t*2.1+q.x*6.);
	float grain=noise(p*7.81-vec2(.0,t*2.23));
	float bubbles=noise(p*26.+grain*1.24+vec2(t*1.437,0.));
	float boil=noise(q*39.+t*4.2);
	float puff=.8*grain+.431*bubbles+.24*boil;
	float drift=r+.128*(grain-.48)+.106*(bubbles-.49);
	float halo=1.-smoothstep(.118,.581,drift);
	float milk=smoothstep(.516,1.09,puff+.267*halo);
	float arc=cos(drift*29.-t*6.97);
	float streak=smoothstep(.913,1.,arc+.149*(puff-.52));
	float lace=halo*(.096+.653*milk)+.42*streak*halo;
	vec3 light=mix(vec3(.121,.24,.351),vec3(1.),day);
	ALBEDO=mix(vec3(.198,.734,.756),vec3(.973,1.,.98),.31+.656*milk)*light;
	ALPHA=power*clamp((1.-smoothstep(.047,.29,drift))*.54+lace,.0,1.);
	ALBEDO=to_light(ALBEDO);
}
