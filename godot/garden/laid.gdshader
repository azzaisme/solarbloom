shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
// Ground a player has laid in the park. It is cut to the same curve as the
// kerbs, and laid turf stays bare earth until its square is restored.
#include "res://garden/surface.gdshaderinc"
global uniform float garden_time;
uniform sampler2D pattern : filter_linear_mipmap_anisotropic,repeat_disable;
uniform sampler2D state : filter_nearest,repeat_disable;
uniform sampler2D verge : filter_linear,repeat_disable;
uniform float bed = 0.;
uniform float living = 0.;
varying vec3 at;
void vertex(){ at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz; }
void fragment(){
	float deep=texture(verge,at.xz/16.).r;
	if((bed>.5)==(deep<.5)) discard;
	vec3 c=texture(pattern,UV).rgb;
	// Laid turf knits into the lawn beside it, with no straight edge.
	vec2 side=.5-abs(fract(at.xz)-.5);
	if(living>.5 && min(side.x,side.y)<.09*sf_noise(at*13.)) discard;
	float grain=sf_noise(at*21.)*.5+sf_noise(at*70.)*.5;
	if(living>.5){
		float age=garden_time-texture(state,(floor(at.xz)+.5)/16.).r;
		c=mix(vec3(.2,.105,.06)*(.75+.5*grain),c*vec3(.5,.6,.4),smoothstep(.0,.9,age+.4*(grain-.5)));
	}
	c*=.9+.2*grain;
	c*=1.-.4*(1.-smoothstep(.0,.13,abs(deep-.5)));
	NORMAL=sf_relief(NORMAL,VERTEX,(dot(c,vec3(.33))*.006+grain*.001)*(1.-smoothstep(.004,.014,length(fwidth(at)))));
	ALBEDO=c;
	ROUGHNESS=.86;
	SPECULAR=.25;
	ALBEDO=to_light(ALBEDO);
}
