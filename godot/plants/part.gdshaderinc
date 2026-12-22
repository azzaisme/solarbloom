// Four nearest ground-level neighbours. The same motion affects the grass
// and the blooms at their feet. World-space coordinates also work on stairs.
global uniform vec4 footfall_a;
global uniform vec4 footfall_b;
global uniform vec4 footfall_c;
global uniform vec4 footfall_d;

vec3 brush_by(vec3 p,vec4 where) {
	vec2 dir=p.xz-where.xz;
	float r2=dot(dir,dir);
	float h=p.y-where.y;
	float radius2=where.w*where.w;
	if(r2>radius2 || h>.51 || h<-.13 || radius2<=.0)return vec3(.0);
	float press=(1.-smoothstep(.047*radius2,radius2,r2))*(1.-smoothstep(.243,.51,h));
	return vec3(1.26*dir.x,-.81,1.26*dir.y)*press;
}
vec3 part_low_plants(vec3 w) {
	return brush_by(w,footfall_a)+brush_by(w,footfall_b)+brush_by(w,footfall_c)+brush_by(w,footfall_d);
}
