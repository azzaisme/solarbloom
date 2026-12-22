shader_type spatial;
render_mode cull_disabled, unshaded, depth_draw_never, shadows_disabled;
#include "res://garden/pigment.gdshaderinc"
void fragment() {
	float radius=length((UV-.5)*vec2(.91,1.43));
	float foot=1.-smoothstep(.048,.43,radius);
	ALBEDO=vec3(.097,.054,.033);
	ALPHA=foot*.37;
	ALBEDO=to_light(ALBEDO);
}
