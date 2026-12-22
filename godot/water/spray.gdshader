shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,skip_vertex_transform;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float day;
uniform float width;
uniform float power;
varying float age;
varying float shine;
varying float haze;

void vertex(){
	haze=step(.87,COLOR.b);
	float life=.194+.477*COLOR.g+haze*.337;
	float f=fract(garden_time/life+COLOR.r);
	age=f;
	float t=f*life;
	float a=UV2.x*6.2831853;
	float push=(.247+.621*COLOR.b)*(1.-.67*haze);
	float speed=4.91*life;
	vec3 vel=vec3(cos(a)*push,speed,sin(a)*push+.257);
	vec3 root=vec3((COLOR.a-.5)*width*.872,.037,(UV2.y-.5)*.25);
	vec3 p=root+t*vel-vec3(.0,4.91*t*t,.0);
	p.y=mix(p.y,.137+.398*f*f+.119*UV2.y,haze);
	vec3 d=(MODELVIEW_MATRIX*vec4(vel-vec3(0.,9.82*t,.0),.0)).xyz;
	vec3 eye=(MODELVIEW_MATRIX*vec4(p,1.)).xyz;
	vec2 dir=normalize(d.xy+vec2(.001));
	float w=.003+UV2.y*.0106+haze*.202;
	vec2 q=(UV-.5)*w*(.427+.573*power);
	eye.xy+=vec2(dir.y,-dir.x)*q.x+dir*q.y*(1.+min(length(d)*.84,2.7)*(1.-haze));
	VERTEX=eye;
	shine=.521+.433*COLOR.r;
}
void fragment(){
	float r=length(UV-.5)*2.;
	vec3 light=mix(vec3(.178,.323,.418),vec3(1.),day);
	ALBEDO=vec3(.827,.97,1.)*light*(.851+.528*shine);
	float fade=smoothstep(.0,.106,age)*(1.-smoothstep(.537,1.,age));
	ALPHA=power*fade*shine*(1.-smoothstep(.13,.97,r))*(1.-haze*.874);
	ALBEDO=to_light(ALBEDO);
}
