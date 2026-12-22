shader_type spatial;
render_mode cull_disabled, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
#include "res://garden/surface.gdshaderinc"
global uniform vec4 weather_outside;
uniform float release=1e6;
uniform vec2 start;
varying float recede;
varying float woody;
varying vec3 cane;
void vertex(){
	cane=VERTEX;
	vec3 root=MODEL_MATRIX[3].xyz;
	float rank=length(root.xz-start);
	float phase=fract(dot(root.xz,vec2(.733,.277)));
	float k=clamp((garden_time-release-.054*min(26.,rank)-.263*phase)*.874,.0,1.);
	woody=smoothstep(.012,.77,VERTEX.y);
	float tip=smoothstep(.14,1.68,VERTEX.y);
	recede=smoothstep(.14,.97,k+.126*tip);
	// The canes bend back into the sealed bank in a wave from the opening.
	float curl=1.279*recede*(.82+.17*tip);
	VERTEX.yz=mat2(vec2(cos(curl),sin(curl)),vec2(-sin(curl),cos(curl)))*VERTEX.yz;
	VERTEX.y+=tip*.013*sin(2.7*garden_time+root.x*.83)-recede*(.23+phase*.19);
	VERTEX.z+=tip*.027*sin(garden_time*1.78+phase*5.)*(1.+weather_outside.y);
}
void fragment(){
	if(recede>.86)discard;
	vec3 c=COLOR.rgb;
	if(true)c=pow(max(c,vec3(.0)),vec3(.45455));
	float close=1.-smoothstep(.003,.013,length(fwidth(cane)));
	float furrow=sf_noise(cane*vec3(90.,13.,90.));
	c*=mix(1.,.72+.5*furrow,max(close,.3));
	NORMAL=sf_relief(NORMAL,VERTEX,furrow*.0022*close);
	ALBEDO=c*mix(.61,1.21,woody)+recede*vec3(.145,.071,.014);
	ALBEDO=mix(ALBEDO,vec3(.876,.924,.985),weather_outside.z*smoothstep(.21,.786,dot(NORMAL,mat3(VIEW_MATRIX)*vec3(0.,1.,0.))));
	ROUGHNESS=.937;
	ALBEDO=to_light(ALBEDO);
}
