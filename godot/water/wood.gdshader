shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
uniform float sealed=.0;
uniform float level=-4.1;
varying vec3 local;
varying vec3 world;
void vertex(){
	local=VERTEX;
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
	vec2 p=vec2(local.x+.371*local.z,local.y-.402*local.z);
	float grain=noise(p*vec2(3.7,42.));
	float saw=noise(p*175.);
	float stripe=sin(p.y*105.+grain*4.+noise(p*11.)*2.);
	float salt=noise(p*4.);
	float finish=clamp(.72*sealed+.34*salt,.0,1.);
	vec3 old=vec3(.407,.326,.256);
	vec3 c=mix(mix(old,COLOR.rgb,.296+.44*salt),COLOR.rgb,finish);
	float wet=1.-smoothstep(-.034,.296,world.y-level+.09*salt);
	float steel=smoothstep(.0,.39,UV.y);
	ALBEDO=c*(.836+.162*saw+.117*grain+.058*stripe*(1.-steel))*(1.-.231*wet);
	ROUGHNESS=clamp(UV.x-.258*wet+.124*(1.-sealed),.265,1.);
	METALLIC=UV.y;
	vec3 c2=ALBEDO;
	float r2=ROUGHNESS;
	vec3 n2=NORMAL;
	weathered(c2,r2,n2,VERTEX,local,vec3(1.,.0,.0),.41,1.);
	ALBEDO=c2;
	ROUGHNESS=r2;
	NORMAL=n2;
	ALBEDO=to_light(ALBEDO);
}
