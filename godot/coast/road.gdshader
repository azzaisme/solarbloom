shader_type spatial;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
uniform float sea=-3.84;
uniform float top=-2.4;
uniform float frontier=0.;
uniform float pulse=-100.;
uniform float height=0.;
uniform float gleam=0.;
global uniform vec4 weather_outside;
varying vec3 p;
varying float slope;

void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	slope=(MODEL_NORMAL_MATRIX*NORMAL).y;
}
void fragment(){
	vec2 q=p.xz+p.y*vec2(.45,-.741);
	float grain=noise(q*128.);
	float salt=noise(q*6.7+.17*p.y);
	float patches=noise(q*1.62);
	float metal=smoothstep(.18,.46,UV.y);
	float stain=smoothstep(.16,.6,sea+.638+salt*.189-p.y);
	float rain=weather_outside.x;
	float snow=smoothstep(.27,.91,slope)*smoothstep(.46,.95,weather_outside.z*.953+patches*.27);
	float damp=max(stain, max(.56*rain,height*smoothstep(116.,117.,p.x)*(1.-smoothstep(133.,134.,p.x))));
	vec3 c=COLOR.rgb*(.734+.134*patches+.102*grain+.071*salt);
	float worn_rough=.7;
	vec3 facing=NORMAL;
	weathered(c,worn_rough,facing,VERTEX,p,vec3(1.,.0,.0),.27,1.);
	NORMAL=facing;
	c=mix(c,c*vec3(.437,.61,.719),damp*.64);
	c=mix(c,c*vec3(.314,.565,.41),stain*smoothstep(.26,.623,salt+.24*patches));
	ALBEDO=mix(c,vec3(.82,.89,.95),snow*.91*(1.-damp));
	ROUGHNESS=clamp(UV.x-.486*damp+.12*grain-.21*metal,.233,.85);
	METALLIC=UV.y;
	float path=1.-smoothstep(.009,.035,abs(abs(p.z-8.)-.619));
	float glyph=(.76+.24*sin((p.x-104.)*6.283185))*path*smoothstep(.781,.92,slope)*step(top-.017,p.y);
	EMISSION=vec3(1.,.52,.133)*(glyph*.71+metal*.16)*
		(gleam*(1.-smoothstep(frontier,frontier+1.,p.x))+2.9*(1.-smoothstep(.0,2.341,abs(p.x-pulse))));
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
