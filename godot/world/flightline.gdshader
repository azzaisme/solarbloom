shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, world_vertex_coords;
#include "res://garden/pigment.gdshaderinc"

uniform vec3 thread : source_color;
uniform vec3 start;
uniform vec3 end;
uniform float rise;
uniform float seconds;
uniform float turns;
uniform bool ground;

void vertex() {
	if (!ground) {
		float u=UV.x;
		vec3 path=end-start;
		vec3 p=start+path*u;
		p.y+=rise*4.0*u*(1.-u);
		vec3 tangent=path+vec3(0.,4.*rise*(1.-2.*u),0.);
		vec3 eye=INV_VIEW_MATRIX[3].xyz-p;
		vec3 across=normalize(cross(eye,tangent)+.0001*INV_VIEW_MATRIX[0].xyz);
		VERTEX=p+across*(UV.y-.5)*.194;
	}
}

void fragment() {
	float line=0.;
	float glow=0.;
	if (ground) {
		vec2 q=abs(UV*2.-1.)-.365;
		float d=length(max(q,vec2(0.)))+min(0.,max(q.x,q.y))-.153;
		float radius=abs(d);
		float w=clamp(fwidth(radius),.001,.025);
		float tab=smoothstep(.18,.30,min(q.x,q.y)+.37);
		float b=.013+.022*tab;
		line=1.-smoothstep(b,b+w,radius);
		glow=.29*exp(-radius*17.)+.073*(1.-smoothstep(-.07,.01,d));
	} else {
		float across=abs(UV.y*2.-1.);
		float cycle=fract(UV.x*turns-seconds*1.78+.21*across);
		float head=1.-smoothstep(.068,.119,abs(cycle-.5));
		float fade=smoothstep(0.,.13,UV.x)*(1.-smoothstep(.94,1.,UV.x));
		line=max(.59*(1.-smoothstep(.041,.144,across)),head*(1.-smoothstep(.48,.64,across)))*fade;
		glow=.25*exp(-4.9*across*across)*fade;
	}
	ALBEDO=mix(to_paint(thread),vec3(1.,.969,.77),line*.253)*(1.13+line*.22);
	ALPHA=min(1.,line+glow);
	ALBEDO=to_light(ALBEDO);
}
