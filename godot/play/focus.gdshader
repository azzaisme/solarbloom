shader_type spatial;
render_mode cull_disabled, unshaded, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform float fraction=1.;
uniform float cost=0.;
uniform float cool=0.;
uniform float ready=1.;
uniform float important=0.;
uniform float secondary=0.;

float box_distance(vec2 p,vec2 extent){
	vec2 q=abs(p)-extent;
	return length(max(q,0.))+min(0.,max(q.x,q.y));
}
float petal(vec2 p,float angle){
	vec2 v=mat2(vec2(cos(angle),-sin(angle)),vec2(sin(angle),cos(angle)))*p;
	v.y-=.092;
	return length(vec2(v.x*(1.73+abs(v.y)*4.),v.y))-.102;
}
void fragment(){
	vec2 v=UV-.5;
	v.y=-v.y;
	float t=garden_time;
	float unit=max(.001,fwidth(v.x)+fwidth(v.y));
	float corner=box_distance(v,vec2(.391))-.059;
	float lines=abs(corner);
	float bracket=smoothstep(.244,.279,min(abs(v.x),abs(v.y)));
	float tick=step(.21,fract(max(abs(v.x),abs(v.y))*15.+min(abs(v.x),abs(v.y))*14.));
	float gleam=.5+.5*sin(4.5*t+dot(v,vec2(4.,5.)));
	float width=.004+.012*bracket;
	float edge=(1.-smoothstep(width,width+unit*.71,lines))*mix(tick,1.,max(ready,bracket));
	float glow=exp(-lines*33.)*(.36+.26*gleam);
	float inside=1.-smoothstep(.0,.043,corner);
	float leaf=min(petal(v,-.94),petal(v,1.076));
	leaf=min(leaf,box_distance(v+vec2(0.,.017),vec2(.007,.056)));
	float cross_mark=min(abs(v.x+v.y),abs(v.x-v.y))-.018;
	float icon=1.-smoothstep(0.,unit,mix(max(cross_mark,length(v)-.105),leaf,ready));
	icon*=1.-secondary;
	vec3 mint=mix(vec3(1.,.235,.093),vec3(.62,1.,.146),ready);
	mint=mix(mint,vec3(1.,.63,.048),important);
	vec3 fill=mix(mint,mix(vec3(.73,.86,.45),vec3(1.,.95,.37),important),clamp(bracket+icon,.0,1.)*.55);
	ALBEDO=fill*(.91+bracket*.72+icon*.79+.54*gleam+.67*cost);
	ALPHA=clamp((glow+edge+icon+inside*(.117+cost*.138))*fraction*(1.-cool*.52),0.,.94);
	ALBEDO=to_light(ALBEDO);
}
