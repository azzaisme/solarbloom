shader_type spatial;
render_mode cull_disabled, depth_draw_never, unshaded;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
#include "res://garden/surface.gdshaderinc"
uniform float launch = 1000000.;
uniform float flight = .31;
uniform float day = 1.;
varying float phase;
varying vec3 facing;
void vertex(){
	phase=COLOR.r*6.283;
	float t=garden_time-launch;
	float swell=sin(21.*UV.y-11.*t+phase)*.004+sin(6.*t+phase)*.003;
	vec2 unit=normalize(VERTEX.xz);
	VERTEX.xz+=unit*swell*smoothstep(.0,.64,UV.y);
	VERTEX.xz+=vec2(-unit.y,unit.x)*(.004*sin(9.*t-14.*UV.y+phase))*UV.y;
	facing=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	float t=garden_time-launch;
	if (UV.y*flight+.042*sin(phase)+.044>t) discard;
	float u=UV.x;
	float v=UV.y;
	// Water keeps speeding up, so the marks on it stretch as they fall.
	float s=sqrt(v+.02)*1.7-t/flight*.5;
	float broad=sf_noise(vec3(u*4.2+phase,s*1.6,phase));
	float cord=sf_noise(vec3(u*13.+broad*1.2,s*2.1,phase+3.));
	float fine=sf_noise(vec3(u*34.+cord,s*4.2,phase+7.));
	// A whole sheet at the lip. It thins between the cords further down.
	float side=min(u,1.-u)+(cord-.5)*.09*v;
	float sheet=smoothstep(.0,.05,side);
	float gap=smoothstep(.28,.46,cord*.6+fine*.4+.2*(1.-v));
	float bright=smoothstep(.52,.74,cord*.55+fine*.45);
	float edge=1.-smoothstep(.02,.13,side);
	float lip=1.-smoothstep(.0,.09,v);
	float froth=smoothstep(.7,1.,v+.24*(fine-.5));
	float white=clamp(bright*.8+edge*.45+lip*.35+froth*.8,0.,1.);
	vec3 clear=mix(vec3(.25,.68,.76),vec3(.52,.88,.92),broad);
	vec3 col=mix(clear,vec3(.96,1.,.99),white);
	ALBEDO=col*mix(vec3(.4,.62,.86),vec3(1.05),day);
	ALPHA=sheet*clamp(mix(.2,.52,gap)+.62*white,.0,.95);
	ALBEDO=to_light(ALBEDO);
}
