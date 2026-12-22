shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
// A passing foot startles the animal. Its light fades before its body
// lowers onto the blade, and returns a segment at a time as it lifts.
uniform float brightness;
uniform bool reduce;
uniform vec3 steps = vec3(-200.);
global uniform float garden_time;
varying float signal_gain;

void vertex(){
	float startled=1.-smoothstep(.13,.77,distance(steps,MODEL_MATRIX[3].xyz));
	float time=garden_time;
	float phase=INSTANCE_CUSTOM.x+time*INSTANCE_CUSTOM.y;
	float beat=pow(.5+.5*sin(phase),2.);
	float pause=reduce ? .0 : startled;
	float light=reduce ? .728 : .19+.81*beat;
	signal_gain=brightness*light*(1.-.942*pause);
	float tail=clamp(.46-VERTEX.z*12.86,.0,1.);
	float arc=sin(phase*2.52-tail*3.3);
	vec3 p=VERTEX;
	if(!reduce){
		p.x+=.006*arc*tail;
		p.z+=.01*sin(phase*1.35);
		p.y+=(.002+.012*beat)*tail*tail-.002*pause;
	}
	VERTEX=p;
}

void fragment(){
	ALBEDO=COLOR.rgb;
	EMISSION=vec3(.739,1.,.14)*UV.x*(.343+signal_gain*4.24)+vec3(.044,.019,.006)*COLOR.r;
	ROUGHNESS=.641;
	METALLIC=.03;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
