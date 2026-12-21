shader_type spatial;
render_mode cull_disabled, depth_draw_never, unshaded;
global uniform float garden_time;
uniform float launch = 1000000.;
uniform float flight = .31;
uniform float day = 1.;
varying float phase;
void vertex(){
	phase=COLOR.r*6.283;
	float t=garden_time-launch;
	float swell=sin(21.*UV.y-11.*t+phase)*.004+sin(6.*t+phase)*.003;
	vec2 unit=normalize(VERTEX.xz);
	VERTEX.xz+=unit*swell*smoothstep(.0,.64,UV.y);
	VERTEX.xz+=vec2(-unit.y,unit.x)*(.005*sin(9.*t-14.*UV.y+phase))*UV.y;
}
void fragment(){
	float t=garden_time-launch;
	if (UV.y*flight+.042*sin(phase)+.044>t) discard;
	float r=UV.x;
	float s=UV.y-t/flight;
	float drop=sin(21.*s+phase+2.*sin(s*12.+13.*r))*.5+.5;
	float streak=cos(33.*r+phase+sin(s*6.)*1.25)*.5+.5;
	float feather=smoothstep(0.,.084,min(r,1.-r));
	float f=.11+.47*streak+.39*drop;
	vec3 col=mix(vec3(.123,.64,.73),vec3(.95,1.,.888),pow(f,2.));
	ALBEDO=(col+.18*(1.-feather)+smoothstep(.94,.998,f)*.42)*mix(vec3(.14,.34,.62),vec3(1.),day);
	ALPHA=(.28+.67*f)*smoothstep(.0,.03,feather);
}
