shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform vec2 dimensions=vec2(2.);
uniform float round_edge=0.;
uniform vec3 blue : source_color = vec3(.068,.32,.342);
uniform vec3 dark : source_color = vec3(.067,.188,.213);
uniform vec3 thread : source_color = vec3(.92,.626,.196);
uniform vec3 ivory : source_color = vec3(1.,.895,.67);
uniform vec3 rose : source_color = vec3(.816,.213,.175);
varying vec3 local;

void vertex(){
	local=VERTEX;
}

float line(float d,float r,float aa){
	return 1.-smoothstep(r-aa,r+aa,abs(d));
}
void fragment(){
	vec2 q = local.xz;
	vec2 p = 2.*q/dimensions;
	float aa=clamp(length(fwidth(p)),.001,.1);
	vec2 weave_id=floor(q*194.);
	float dye=fract(52.982*fract(dot(weave_id,vec2(.06711,.00582))));
	float len=length(p);
	float rim=mix(max(abs(p.x),abs(p.y)),len,round_edge);
	float band=mix(abs(p.x)>abs(p.y)?p.y:p.x,atan(p.y,p.x+.00001)*.575,round_edge);
	vec2 u=p*3.5;
	vec2 cell=abs(fract(u+.5)-.5);
	float plaid=step(.49,fract(dot(floor(u+.5),vec2(.5))));
	vec3 paint=mix(to_paint(blue),to_paint(dark),.36*plaid);
	float rhombus=cell.x+cell.y;
	float detail=1.-smoothstep(.018,.069,aa);
	paint=mix(paint,to_paint(thread),line(rhombus-.482,.034,aa*3.)*.652*detail);
	paint=mix(paint,mix(to_paint(blue),to_paint(rose),.69),line(rhombus,.217,aa*3.)*.944);
	paint=mix(paint,to_paint(ivory),line(rhombus,.113,aa*3.));
	// Six petals picked out in a contrasting yarn.
	float angle=atan(p.y,p.x+.00001);
	float petal=len+.047*cos(angle*6.);
	paint=mix(paint,to_paint(thread),line(petal,.339,aa));
	paint=mix(paint,to_paint(dark),line(petal,.312,aa));
	float bloom=len+.067*cos(angle*6.);
	paint=mix(paint,to_paint(rose),line(bloom,.203,aa));
	paint=mix(paint,to_paint(ivory),line(bloom,.176,aa));
	paint=mix(paint,to_paint(thread),line(len,.106,aa));
	paint=mix(paint,to_paint(dark),line(len,.044,aa));
	paint=mix(paint,to_paint(thread),smoothstep(.723-aa,.745+aa,rim));
	paint=mix(paint,to_paint(rose),line(rim-.867,.114,aa));
	paint=mix(paint,to_paint(dark),line(rim-.855,.078,aa));
	float braid=abs(fract(band*9.+.5)-.5)*.12;
	paint=mix(paint,to_paint(thread),line(abs(rim-.855)+braid-.062,.013,aa)*detail);
	paint=mix(paint,to_paint(ivory),line(abs(rim-.855)+braid,.031,aa));
	paint=mix(paint,to_paint(thread),line(rim-.951,.016,aa));
	paint=mix(paint,to_paint(dark),smoothstep(.978-aa,.997+aa,rim));
	float threads=1.-smoothstep(.002,.012,length(fwidth(q)));
	float fluff=.95+.026*cos(42.*q.y)+threads*(.182*(dye-.5)+.08*cos(q.x*1016.)*sin(q.y*712.));
	ALBEDO=paint*fluff;
	ROUGHNESS=.928;
	ALBEDO=to_light(ALBEDO);
}
