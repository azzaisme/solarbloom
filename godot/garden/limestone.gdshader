shader_type spatial;
render_mode specular_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/grain.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform float garden_time;
uniform float began=1000000.;
uniform float plinth=.0;
varying vec3 p;
varying vec3 world;
void vertex(){
	p=VERTEX;
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
float hash(vec2 x){
	vec3 v=fract(x.xyx*vec3(.1031,.103,.0973));
	v+=dot(v,v.yzx+33.33);
	return fract((v.x+v.y)*v.z);
}
float fleck(vec2 xy){ return grain_flat(xy); }
void fragment(){
	float y=world.y;
	vec2 q=world.xz+vec2(.9,1.4)*y;
	float wash=.52*fleck(5.4*q)+.29*fleck(32.*q)+.19*fleck(89.*q);
	float tone=.874+wash*.21;
	float age=garden_time-began-.34*y+.39*(wash-.5)-.07*abs(world.x-4.);
	float fresh=smoothstep(.06,1.14,age);
	vec3 color=mix(vec3(.635,.525,.421),vec3(.974,.899,.779),fresh);
	float patina=.295*(1.-smoothstep(.0,.22,y))+.12*(1.-smoothstep(.0,.09,abs(1.167-y)));
	vec3 rock=color*tone*(1.-patina)*mix(1.,.84,plinth);
	float band=exp(-18.*abs(age-.69));
	ALBEDO=rock;
	EMISSION=vec3(1.,.685,.227)*band;
	float aged=.7;
	vec3 facing=NORMAL;
	weathered(ALBEDO,aged,facing,VERTEX,world,vec3(0.,1.,0.),.23,1.);
	NORMAL=facing;
	ROUGHNESS=.83;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
