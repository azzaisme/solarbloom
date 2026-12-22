shader_type spatial;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
global uniform vec4 weather_outside;
uniform sampler2D turf: filter_linear_mipmap_anisotropic,repeat_enable;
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
	float clump=noise(p.xz*5.3+soil);
	vec3 meadow=texture(turf,p.xz*.627).rgb*mix(vec3(.55,.66,.42),vec3(.84,.8,.5),smoothstep(.2,.8,.6*patches+.4*soil))*(1.05+.5*clump+.2*fine);
	float spring=smoothstep(-.21,.0,lush*1.35-length(fract(p.xz)-.5)-.188*soil-.226);
	float frost=smoothstep(.43,.943,weather_outside.z+patches*.231);
	ALBEDO=mix(mix(dust,meadow,spring)*bright,vec3(.871,.898,.919),frost*.89);
	EMISSION=vec3(.442,.381,.081)*wave*spring*(1.-.65*soil);
	ROUGHNESS=.863;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
