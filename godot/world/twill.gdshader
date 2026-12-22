shader_type spatial;
#include "res://garden/pigment.gdshaderinc"
uniform vec3 cloth : source_color;
varying vec3 p;
void vertex(){p=VERTEX;}
void fragment(){
	vec2 w=vec2(p.x+p.z,p.y+p.z-p.x)*628.;
	float fibre=sin(w.x)*cos(w.y*.751)+.47*sin(w.y+sin(w.x));
	float scale=1.-smoothstep(.55,3.,length(fwidth(w)));
	float nap=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),2.);
	ALBEDO=to_paint(cloth)*(.89+.081*fibre*scale)+vec3(.068,.073,.046)*nap;
	ROUGHNESS=.81;
	ALBEDO=to_light(ALBEDO);
}
