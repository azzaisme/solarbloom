shader_type spatial;
render_mode specular_disabled;
#include "res://garden/pigment.gdshaderinc"
varying vec3 grain;
float random_at(vec3 v){
	vec3 u=fract(v*vec3(.1031,.103,.0973));
	u+=dot(u,u.yzx+33.33);
	return fract((u.x+u.y)*u.z);
}
void vertex(){
	vec3 p=VERTEX;
	float lump=.031*sin(11.*p.x+4.14*p.y)*cos(p.z*13.)+.012*cos(34.*p.x-11.*p.z)*sin(31.*p.y+p.z);
	VERTEX+=NORMAL*lump;
	grain=p;
}
void fragment(){
	float sugar=random_at(floor(grain*102.));
	float g=random_at(floor(grain*47.));
	vec3 c=mix(vec3(.42,.529,.674),vec3(.756,.813,.883),smoothstep(-.48,.21,grain.y));
	ALBEDO=c*(.945+.054*sugar+.033*g);
	EMISSION=c*.049+vec3(.28)*smoothstep(.967,1.,g)*sugar;
	ROUGHNESS=.927;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
