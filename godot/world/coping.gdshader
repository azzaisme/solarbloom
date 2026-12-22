shader_type spatial;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform vec4 weather_outside;
uniform float repaired=.0;
varying vec3 p;
varying vec3 up;

void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	up=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	vec2 q=p.xz+vec2(.47,-.534)*p.y;
	float grain=noise(q*134.);
	float salt=noise((p.xz+p.y*.083)*vec2(8.,9.)+p.y*.326);
	float patches=noise(q*1.918);
	float dark=clamp(.174*(1.-repaired)+.077*(1.-up.y),.0,.32);
	float rain=weather_outside.x;
	float snow=smoothstep(.27,.91,up.y)*smoothstep(.46,.95,weather_outside.z*.953+patches*.27);
	float metal=smoothstep(.08,.46,UV.y);
	vec3 c=COLOR.rgb*(.891+.067*patches+.083*grain+.047*salt);
	c=mix(c,vec3(.289,.205,.155),dark*(.94+.41*salt)*(1.-metal*.76));
	c*=1.-(1.-repaired)*.381*smoothstep(.512,.87,salt);
	ALBEDO=mix(c*(1.-.154*rain),vec3(.82,.89,.95),snow*.91);
	float aged=.0;
	vec3 facing=NORMAL;
	weathered(ALBEDO,aged,facing,VERTEX,p,vec3(0.,1.,0.),.61,1.);
	NORMAL=facing;
	ROUGHNESS=clamp(UV.x-.23*rain+.029*grain-.07*metal,.25,.89);
	METALLIC=UV.y;
	ALBEDO=to_light(ALBEDO);
}
