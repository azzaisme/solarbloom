shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_add;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
uniform float radius=0.;
uniform float strength=1.;
varying vec2 pos;

void vertex(){
	pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xz-vec2(8.);
}
void fragment(){
	float r=length(pos);
	float curl=noise(pos*.717+.2*radius);
	float roil=noise(pos*4.71-radius*.3);
	float a=atan(pos.y,pos.x+.0001);
	float d=r-radius+.397*curl+.138*roil;
	float sun=pow(max(.0,.5+.5*sin(21.*a+6.*curl)),4.);
	float rays=pow(max(.0,.5+.5*cos(58.*a-1.36*r+9.*curl)),2.);
	float body=exp(-3.717*abs(d))+.13*exp(-1.47*abs(d+1.312));
	float edge=(1.-smoothstep(.01,.125,abs(d)))*.68+.41*(1.-smoothstep(.016,.069,abs(d+.276)));
	float veil=smoothstep(-4.6,-.12,d)*(1.-smoothstep(-.12,.1,d));
	float glow=clamp(body+edge+veil*(.17*rays+.42*sun+.1*roil),.0,1.);
	ALBEDO=mix(vec3(.983,.364,.027),vec3(1.,1.,.593),glow);
	ALPHA=glow*strength*(1.-smoothstep(9.,12.,r));
	ALBEDO=to_light(ALBEDO);
}
