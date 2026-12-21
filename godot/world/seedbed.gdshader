shader_type spatial;
#include "res://water/noise.gdshaderinc"
global uniform vec4 weather_outside;
uniform float lush=0.;
uniform float wave=0.;
varying vec3 p;
void vertex(){ p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz; }
void fragment(){
	float soil=noise(p.xz*12.3);
	float fine=noise(p.xz*118.);
	float patches=noise(p.xz*3.5);
	float bright=.65+.18*soil+.11*fine+.09*patches;
	vec3 dust=mix(vec3(.215,.123,.084),vec3(.508,.346,.197),patches*.78+soil*.37);
	vec3 meadow=mix(vec3(.057,.159,.031),vec3(.45,.562,.127),.37*soil+.346*patches+.27*fine);
	float spring=smoothstep(-.21,.0,lush*1.35-length(fract(p.xz)-.5)-.188*soil-.226);
	float frost=smoothstep(.43,.943,weather_outside.z+patches*.231);
	ALBEDO=mix(mix(dust,meadow,spring)*bright,vec3(.871,.898,.919),frost*.89);
	EMISSION=vec3(.442,.381,.081)*wave*spring*(1.-.65*soil);
	ROUGHNESS=.863;
}
