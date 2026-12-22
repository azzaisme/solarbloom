shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float birthday;
uniform vec4 colour : source_color;
uniform float ping_count = 1.;
uniform float gap = .9;
uniform float distance_max;
uniform float speed;
varying vec3 world;
void vertex(){
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
	float t=garden_time-birthday;
	if(t<0.)discard;
	if(ping_count>1. && t<gap*ping_count) t=mod(t,gap);
	float d=length(UV);
	float r=t*speed;
	float phase=atan(UV.x,UV.y);
	float fleck=sin(33.*phase+r*5.)*.49+.51;
	float behind=r-d+.03*sin(14.*phase+5.*r)+.05*sin(5.*phase-2.*r);
	float line=exp(-56.*abs(behind))+.46*fleck*exp(-94.*abs(behind-.148));
	float gold=.26*exp(-5.4*abs(behind));
	float soft=(1.-smoothstep(.69*distance_max,distance_max,d))*smoothstep(0.,.16,r);
	ALBEDO=mix(vec3(.87,1.,.189),vec3(1.,.76,.113),fleck);
	if(colour.a>.0) {
		ALBEDO=mix(to_paint(colour.rgb),vec3(1.),fleck*.14);
		soft=(1.-smoothstep(.81*distance_max,distance_max,d))*smoothstep(0.,.103,r);
		line=exp(-abs(behind)*mix(73.,26.,smoothstep(1.,3.,distance_max)))+.31*exp(-44.*abs(behind-.105));
		gold=.13*exp(-12.*abs(behind));
	}
	ALPHA=soft*(line+gold)*.86;
	ALBEDO=to_light(ALBEDO);
}
