shader_type spatial;
render_mode unshaded, depth_draw_never,cull_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
varying vec3 p;
uniform float day = 1.;
void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
	vec2 dist=abs(p.xz-8.);
	float border=max(dist.x,dist.y);
	if(border<8.0) discard;
	float opacity=smoothstep(8.,10.,border)*.83;
	ALBEDO=mix(vec3(.65,.71,.75),vec3(.95,.91,.85),.47+.21*sin(p.z*2.+garden_time*.096)+.19*cos(p.x*3.+p.z));
	ALBEDO*=mix(vec3(.11,.151,.273),vec3(1.),day);
	ALPHA=opacity*.71;
	ALBEDO=to_light(ALBEDO);
}
