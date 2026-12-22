shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_add, world_vertex_coords;
#include "res://garden/pigment.gdshaderinc"
varying float light;
varying float fleck;
varying float core;

void vertex(){
	float age = INSTANCE_CUSTOM.x;
	float duration = INSTANCE_CUSTOM.y;
	float lift = INSTANCE_CUSTOM.z;
	float start = INSTANCE_CUSTOM.w;
	float head = clamp(age / duration,0.,1.);
	float m = UV2.x;
	float r = fract(.3891*m+start*.493);
	float offset = m < .5 ? (1.-UV.y)*min(.37,duration*.74) : (m<1.5 ? 0. : .26*r);
	float t = clamp((age-offset) / duration,0.,1.);
	float arch = 4.*t*(1.-t);
	float phase = start+t*5.;
	vec3 along = MODEL_MATRIX[0].xyz;
	vec3 wide = MODEL_MATRIX[2].xyz;
	vec3 p = MODEL_MATRIX[3].xyz+along*t;
	p.y += lift*arch;
	p += wide*(sin(phase)*.204*arch);
	float fade = 1.-smoothstep(duration,duration+.217,age);
	core = head;
	if (m<.5){
		vec3 slope = along+vec3(0.,lift*4.*(1.-2.*t),0.)+wide*(cos(phase)*arch+sin(phase)*.8*(1.-2.*t));
		vec3 w = normalize(cross(slope,p-INV_VIEW_MATRIX[3].xyz)+wide*.0001);
		p += w*UV.x*mix(.019,.093,UV.y);
		light = fade*smoothstep(.0,.12,head)*smoothstep(.0,.871,UV.y);
		fleck = 0.;
	}else{
		float tip = 1.-step(1.5,m);
		float a = m*2.447+start+age*2.;
		float scatter = (1.-tip)*(.044+.163*r)*smoothstep(.0,.18,age);
		p += wide*cos(a)*scatter;
		p.y += scatter*(sin(a)-.84*age);
		vec2 q = vec2(UV.x,UV.y*2.-1.);
		float size = mix(.026+.026*r,.131,tip);
		p += (INV_VIEW_MATRIX[0].xyz*q.x+INV_VIEW_MATRIX[1].xyz*q.y)*size;
		light = fade*smoothstep(offset,offset+.089,age)*mix(.56,1.,tip);
		fleck = 1.+tip;
	}
	VERTEX = p;
}
void fragment(){
	vec2 q = vec2(UV.x,UV.y*2.-1.);
	float d = abs(q.x);
	float power = .17*exp(-6.*d*d)+.717*exp(-147.*d*d);
	if (fleck>.5) {
		float rr = dot(q,q);
		power = (.234*exp(-3.8*rr)+1.22*exp(-40.*rr))*(1.-smoothstep(.47,.98,rr));
		if(fleck>1.5) power += .56*pow(max(0.,1.-min(abs(q.x),abs(q.y))*15.),2.)*max(0.,1.-rr);
	}
	ALBEDO = mix(COLOR.rgb,vec3(1.,1.,.79),.343*smoothstep(.52,1.26,power))*(1.22+.19*core);
	ALPHA = light*power;
	ALBEDO=to_light(ALBEDO);
}
