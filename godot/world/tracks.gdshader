shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
varying float fade;
varying float hue;
void vertex(){
	fade=(1.-smoothstep(.31,1.,(garden_time-INSTANCE_CUSTOM.r)/INSTANCE_CUSTOM.g));
	hue=INSTANCE_CUSTOM.b;
}
void fragment(){
	vec2 p=UV*2.-1.;
	float boot=length(vec2(p.x,p.y-.105));
	float silhouette=1.-smoothstep(.762,.887,boot);
	float outsole=smoothstep(.041,.132,abs(p.y-.356));
	float depth=.47+.53*smoothstep(.264,.877,cos(p.y*19.));
	float edge=1.-smoothstep(.0,.173,abs(boot-.831));
	vec3 brown=mix(vec3(.202,.087,.043),vec3(.167,.24,.391),hue);
	ALBEDO=mix(brown,vec3(.746,.763,.772)*(.533+.41*hue),edge*smoothstep(.18,.824,p.y));
	ALPHA=fade*silhouette*outsole*depth*(.461+.27*hue);
	ALBEDO=to_light(ALBEDO);
}
