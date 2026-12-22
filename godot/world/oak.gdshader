shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/grain.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
uniform vec3 stain : source_color = vec3(.392,.156,.048);
uniform vec3 along = vec3(1,0,0);
uniform float grain = 1.;
uniform float floorboards = 0.;
varying vec3 pos;
varying vec3 norm;

float hash(vec2 p){
	vec3 d=fract(vec3(p.xyx)*vec3(.1031,.1013,.0973));
	d+=dot(d,d.yzx+33.33);
	return fract((d.x+d.y)*d.z);
}
float soft(vec2 p){ return grain_flat(p); }
void vertex(){
	pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	vec2 coord=vec2(dot(pos,along),dot(pos,1.-along));
	float x=coord.x;
	float z=coord.y;
	float bend=soft(vec2(x*1.7,z*4.1));
	float ring=soft(vec2(.61*x,z*17.+1.23*bend));
	float fine=soft(vec2(x*1.78,z*92.+ring*3.));
	float hue=.84+.267*ring+.141*fine;
	float varnish=.57;
	if(floorboards>.5){
		// Alternating tongue-and-groove lengths and pairs of recessed pins.
		float lane=floor(pos.z*4.);
		vec2 grid=vec2(pos.x*.601+hash(vec2(lane,13.17)),pos.z*4.);
		vec2 edge=abs(fract(grid)-.5);
		vec2 w=max(fwidth(grid),vec2(.0001));
		vec2 seam=smoothstep(.5-vec2(.004,.015)-w,.5+w,edge);
		float rim=max(seam.x,seam.y);
		float knots=hash(floor(grid));
		float pin=length((edge-vec2(.465,.298))*vec2(1.674,.25));
		hue*=(.827+.381*knots)*(1.-.68*rim);
		hue*=1.-.32*(1.-smoothstep(.002,.009,pin));
		varnish+=rim*.26;
	}
	ALBEDO=to_paint(stain)*mix(1.,hue,grain);
	ROUGHNESS=varnish+.141*(1.-fine);
	vec3 c2=ALBEDO;
	float r2=ROUGHNESS;
	vec3 n2=NORMAL;
	weathered(c2,r2,n2,VERTEX,pos,along,.37,.7*grain);
	ALBEDO=c2;
	ROUGHNESS=r2;
	NORMAL=n2;
	ALBEDO=to_light(ALBEDO);
}
