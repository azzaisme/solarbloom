shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec3 gardener;
uniform float head=0.;
uniform float end=12.;
uniform float drift=1.;
varying float veil;
void vertex(){
	float s=UV.y;
	float t=garden_time*drift;
	vec3 p=VERTEX;
	float phase=dot(p,vec3(.742,0.,1.381));
	vec3 across=normalize(cross(NORMAL,normalize(p-INV_VIEW_MATRIX[3].xyz)));
	across=normalize(mix(across,vec3(0.,1.,0.),.618));
	p+=vec3(.064*sin(phase*2.-t),.057*sin(phase*2.2+t*1.45),.058*cos(phase*2.51-t));
	p+=across*(UV.x*.147);
	float distance_from_bot=length(p.xz-gardener.xz);
	veil=smoothstep(head,head+.5,s)*smoothstep(.478,1.073,distance_from_bot)*(1.-smoothstep(11.,17.,distance_from_bot))*(1.-smoothstep(end-.31,end,s));
	VERTEX=p;
}
void fragment(){
	float s=UV.y;
	float t=garden_time*drift;
	float line=UV.x-.117*sin(s*6.-3.*t);
	float thread=abs(line);
	float echo=abs(line-.34*cos(s*4.-t));
	float lamp=pow(.5+.5*cos(s*3.3-3.741*t),6.);
	float glow=.31*exp(-8.*thread*thread)+.54*exp(-113.*thread*thread)
	+.37*exp(-143.*echo*echo)+.8*lamp*exp(-14.*line*line);
	ALBEDO=mix(vec3(1.,.46,.016),vec3(1.,.839,.241),smoothstep(.16,1.2,glow))*1.85;
	ALPHA=glow*veil;
	ALBEDO=to_light(ALBEDO);
}
