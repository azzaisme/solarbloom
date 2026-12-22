shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform float size = 12.;
uniform float daylight = 1.;
varying vec2 floor_pos;
void vertex(){ floor_pos=VERTEX.xz; }
void fragment(){
	vec2 u=abs(floor_pos-vec2(-.24,.16))-vec2(size*.5-.194);
	float edge=max(length(max(u,vec2(0.)))-.29,0.);
	float vignette=exp(-.24*edge);
	vec3 paper=mix(vec3(.132,.105,.175),vec3(.121,.203,.221),daylight);
	vec3 glow=mix(vec3(.3,.135,.074),vec3(.252,.242,.131),daylight)*vignette;
	float dots=dot(floor_pos,vec2(.5,.866));
	float weave=sin(135.*dots)*sin(178.*floor_pos.y);
	ALBEDO=(paper + glow)*(.22+.78*smoothstep(.0,1.42,edge))+.008*weave;
	ALBEDO=to_light(ALBEDO);
}
