shader_type spatial;
render_mode unshaded, fog_disabled;
#include "res://garden/pigment.gdshaderinc"
// Each side of the room looks into a different strip of the live park.
// Use the local eye vector so the opposite bank drifts behind the mullions.
uniform sampler2D view_out : filter_linear, repeat_disable;
uniform float offset = .5;
uniform float daylight = 1.;
varying vec3 viewer;
void vertex(){
	viewer=(inverse(MODEL_MATRIX)*vec4(CAMERA_POSITION_WORLD,1.)).xyz-VERTEX;
}
void fragment(){
	vec2 parallax=normalize(viewer).xy;
	vec2 sample_at=vec2(offset, .476)+(UV-.5)*vec2(.317,.666)+vec2(-.132,.25)*parallax;
	vec3 outside=texture(view_out,clamp(sample_at,.001,.999)).rgb;
	float low=min(min(UV.x,UV.y),min(1.-UV.x,1.-UV.y));
	float shine=UV.x+UV.y*.46-.17*parallax.x;
	float streak=smoothstep(.892,.93,shine)-smoothstep(.972,.981,shine)+.45*(smoothstep(1.02,1.041,shine)-smoothstep(1.058,1.068,shine));
	float softness=.35*(1.-smoothstep(.02,.129,low))+.132*streak+.105;
	vec3 glass=mix(vec3(.21,.27,.416),vec3(1.,.968,.806),daylight);
	ALBEDO=mix(outside*vec3(1.,1.026,1.049),glass,softness);
	ALBEDO=to_light(ALBEDO);
}
