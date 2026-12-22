shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec3 sun_bearing;
#include "res://water/noise.gdshaderinc"
varying vec2 pool;
varying vec2 world;
void vertex(){
	pool=VERTEX.xz;
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
}
void fragment(){
	float age=garden_time;
	float radius=length(pool);
	float wave=noise(world*6.+vec2(.12*age,-.41*age));
	float grain=noise(world*27.-vec2(.55*age,.23*age)+wave);
	float ring=smoothstep(.929,.999,sin(63.*radius-2.5*age+wave*4.7));
	float meniscus=smoothstep(.641,.676,radius);
	vec2 gradient=vec2(cos(world.x*17.+wave*3.9-age),sin(world.y*11.+age*1.23+grain*2.));
	vec3 n=normalize(vec3(.087*gradient.x,1.,.073*gradient.y));
	vec3 ray=reflect(-normalize((INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz),n);
	float sun=pow(max(.0,dot(ray,sun_bearing)),136.);
	vec3 jade=mix(vec3(.012,.193,.191),vec3(.09,.733,.634),wave*.63+grain*.14);
	jade=mix(jade,vec3(.34,.83,.79),meniscus*.81+ring*.161);
	ALBEDO=jade;
	ROUGHNESS=.221;
	NORMAL=(VIEW_MATRIX*vec4(n,0.)).xyz;
	EMISSION=jade*(.08+.069*ring)+sun*vec3(1.,.91,.62);
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
