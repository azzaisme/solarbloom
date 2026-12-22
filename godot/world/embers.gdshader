shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, fog_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform float time;
uniform float layer;
float seed(vec2 p){
	vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
	p3+=dot(p3,p3.yzx+33.33);
	return fract((p3.x+p3.y)*p3.z);
}
float whorl(vec2 p){
	vec2 i=floor(p);
	vec2 u=fract(p); u=u*u*(3.-2.*u);
	return mix(mix(seed(i),seed(i+vec2(1,0)),u.x),mix(seed(i+vec2(0,1)),seed(i+1.),u.x),u.y);
}
void fragment(){
	float t=time*.91+layer*16.46;
	vec2 p=vec2(UV.x-.5,1.-UV.y);
	vec2 scroll=vec2(p.x*6.,p.y*3.-t*3.1);
	float bend=whorl(scroll*.76-.34)-.5;
	scroll.x+=bend*p.y*3.3+.216*sin(t*6.3-8.*p.y);
	float a=whorl(scroll)*.76+whorl(scroll*2.3+.463)*.24;
	float height=.186+.771*a;
	float core=height-p.y-1.54*pow(abs(p.x+.183*p.y*bend)*1.76,2.6);
	float edge=smoothstep(.0,.237,p.y)*.22+.046;
	float flicker=smoothstep(-edge,edge,core);
	vec3 red=vec3(1.,.21,.053);
	vec3 warm=mix(red,vec3(1.,.694,.094),smoothstep(.017,.244,core));
	vec3 flame=mix(warm,vec3(1.,.902,.52),smoothstep(.22,.53,core));
	vec2 spark=vec2(p.x*19.+sin(p.y*13.+t)*.255,p.y*5.-2.1*t);
	vec2 spark_pos=fract(spark)-.5;
	float gold=step(.88,seed(floor(spark)))*(1.-smoothstep(.016,.076,length(spark_pos*vec2(1.,2.2))))*(1.-p.y);
	float fog=exp(-length(p*vec2(3.,1.9))*2.);
	ALBEDO=flame;
	EMISSION=(.54+.618*core)*flame+vec3(1.,.646,.25)*gold;
	ALPHA=clamp(flicker+gold+.57*fog,.0,1.)*smoothstep(.0,.13,p.y);
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
