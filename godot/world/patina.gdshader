shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
uniform vec3 paint : source_color;
uniform float running = 0.;
uniform float brass = 0.;
varying vec3 v;
varying vec3 n;
float grit(vec3 p){
	p=fract(p*.1031);p+=dot(p,p.zyx+31.32);
	return fract((p.x+p.y)*p.z);
}
float grain(vec3 p){
	vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
	vec3 d=vec3(1.,0.,1.);
	vec2 a=mix(vec2(grit(i),grit(i+d.yyx)),vec2(grit(i+d.xyy),grit(i+d.xyx)),t.x);
	vec2 b=mix(vec2(grit(i+d.yxy),grit(i+d.yxx)),vec2(grit(i+d.xxy),grit(i+d.xxx)),t.x);
	vec2 f=mix(a,b,t.y);
	return mix(f.x,f.y,t.z);
}
void vertex(){
	v=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
	float grain1=grain(v*vec3(32.,11.,27.)+.374);
	float grain2=grain(v*vec3(67.,63.,61.));
	float rust=smoothstep(.67,.8,grain1*.69+grain2*.31);
	float dust=smoothstep(.0,1.,n.y)*(.22+.51*grain2);
	float age=1.-.841*running;
	float lum=dot(to_paint(paint),vec3(.29,.542,.168));
	vec3 enamel=mix(to_paint(paint),vec3(lum)*vec3(.833,.795,.686),age*.462);
	vec3 oxide=mix(vec3(.261,.066,.022),vec3(.05,.21,.164),brass);
	enamel=mix(enamel,oxide,(.204+.773*age)*rust);
	enamel=mix(enamel,vec3(.419,.329,.243),age*dust);
	ALBEDO=enamel*(.85+.19*grain2+.042*running);
	vec3 c2=ALBEDO;
	float r2=.5;
	vec3 n2=NORMAL;
	weathered(c2,r2,n2,VERTEX,v,vec3(0.,1.,0.),.13,1.);
	ALBEDO=c2;
	// Rust stands up off the plate in a crust.
	NORMAL=sf_relief(n2,VERTEX,rust*.0016*(.4+grain2)*(1.-smoothstep(.004,.02,length(fwidth(v)))));
	METALLIC=mix(.124,.618,brass)*(1.-.85*rust);
	ROUGHNESS=clamp(.51+.263*age+.17*grain2-.231*brass,.28,.92);
	ALBEDO=to_light(ALBEDO);
}
