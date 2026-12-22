shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,skip_vertex_transform;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform sampler2D depth : hint_depth_texture, filter_nearest, repeat_disable;
uniform float fog_amount;
uniform float retreat;
uniform float day=1.;
#include "res://water/noise.gdshaderinc"
varying vec2 seed;
varying float puff;
void vertex(){
	float phase=COLOR.r*6.28;
	float t=garden_time;
	seed=COLOR.gb*39.;
	puff=COLOR.a;
	vec3 p=VERTEX;
	p.x+=sin(t*.417+phase)*1.84+retreat*retreat*(2.+COLOR.b*7.);
	p.z+=1.53*cos(t*.331+phase)+retreat*(1.9-COLOR.g*4.);
	p.y+=sin(t*.638+phase)*.266+retreat*(.9+COLOR.r*2.);
	vec3 center=(MODELVIEW_MATRIX*vec4(p,1.)).xyz;
	vec2 scale=vec2(6.32,2.77)*(.896+COLOR.b*.853);
	float rise=abs((VIEW_MATRIX*vec4(.0,1.,.0,.0)).z);
	scale.y+=rise*2.13;
	VERTEX=center+vec3((UV-.5)*scale,.0);
}
void fragment(){
	float z=texture(depth,SCREEN_UV).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		z=z*2.-1.;
	#endif
	vec4 view=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,z,1.);
	float gap=-view.z/view.w+VERTEX.z;
	float soft=smoothstep(.0,1.88,gap)*smoothstep(4.,12.,-VERTEX.z);
	vec2 q=UV-.5;
	float t=garden_time;
	float n=noise(seed+q*vec2(4.3,2.47)-vec2(t*.291,t*.04));
	float m=noise(q*9.264+seed+n+sin(.417*t));
	float shape=1.-smoothstep(.031,.51,length(q)+.147*(.5-n));
	float b=.174+.417*UV.y+.081*m+.173*n;
	vec3 morning=mix(vec3(.473,.572,.73),vec3(.988,.931,.896),b);
	ALBEDO=mix(vec3(.137,.183,.371),morning,day);
	ALPHA=fog_amount*soft*shape*(.141+.32*n+.231*m)*(.597+.52*puff);
	ALBEDO=to_light(ALBEDO);
}
