shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
// Trees far across the island, and leaves on high roofs (world/estate.gd).
// Broken edges and patches of shade stand in for the separate leaves.
global uniform float garden_time;
varying vec3 leaf;
varying vec3 seat;
void vertex(){
	float born=INSTANCE_CUSTOM.x*16.+INSTANCE_CUSTOM.y;
	// Only trees carry a clock. A roof garden belongs to its building.
	if(INSTANCE_CUSTOM.z>.0) VERTEX*=smoothstep(.0,7.,garden_time-born);
	leaf=COLOR.rgb;
	seat=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	NORMAL=normalize(NORMAL);
}
void fragment(){
	float px=length(fwidth(seat));
	float clumps=sf_noise(seat*3.1)*.55+sf_noise(seat*7.7)*.45;
	float leaves=mix(sf_noise(seat*19.),.5,smoothstep(.02,.09,px));
	float rim=1.-abs(dot(NORMAL,VIEW));
	if(leaf.g>leaf.b*1.2 && rim>.35+.9*clumps*leaves+.25) discard;
	vec3 c=leaf*(.62+.62*clumps)*(.82+.36*leaves);
	ALBEDO=to_light(c);
	if(!FRONT_FACING) NORMAL=-NORMAL;
	NORMAL=sf_relief(NORMAL,VERTEX,(clumps*.09+leaves*.02));
	ROUGHNESS=.95;
	BACKLIGHT=to_light(c)*.22;
}
