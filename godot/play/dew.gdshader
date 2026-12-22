shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform vec3 tint : source_color =vec3(1.,.82,.34);
uniform float soft=0.;
uniform float strength=1.;
void vertex(){
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(vec4(INV_VIEW_MATRIX[0].xyz*length(MODEL_MATRIX[0].xyz),0.),vec4(INV_VIEW_MATRIX[1].xyz*length(MODEL_MATRIX[1].xyz),0.),INV_VIEW_MATRIX[2],MODEL_MATRIX[3]);
}
void fragment(){
	vec2 d=abs(UV-.5)*2.;
	float r=length(d);
	float core=pow(max(0.,1.-r),2.7);
	float spokes=pow(max(.0,1.-min(d.x,d.y)*8.-r),2.);
	float heart=pow(max(0.,1.-r*4.),2.);
	ALBEDO=mix(to_paint(tint),vec3(1.),heart);
	ALPHA=clamp((core*.42+(heart+spokes*.82)*(1.-soft))*strength,.0,1.);
	ALBEDO=to_light(ALBEDO);
}
