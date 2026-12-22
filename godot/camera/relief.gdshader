shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, depth_test_disabled, fog_disabled, shadows_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform sampler2D zbuffer: hint_depth_texture, filter_nearest,repeat_disable;

void vertex(){ POSITION=vec4(VERTEX.xy,1.,1.); }

vec3 viewpos(vec2 uv,mat4 inverse_camera){
	float d=textureLod(zbuffer,uv,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		d=d*2.-1.;
	#endif
	vec4 hit=inverse_camera*vec4(2.*uv-1.,d,1.);
	return hit.xyz/max(.000001,hit.w);
}
void fragment(){
	vec2 uv=SCREEN_UV;
	vec2 delta=vec2(1.,0.)/VIEWPORT_SIZE;
	vec2 across=vec2(0.,1.)/VIEWPORT_SIZE;
	vec3 c=viewpos(uv,INV_PROJECTION_MATRIX);
	vec3 l=c-viewpos(uv-delta,INV_PROJECTION_MATRIX);
	vec3 r=viewpos(uv+delta,INV_PROJECTION_MATRIX)-c;
	vec3 t=c-viewpos(uv-across,INV_PROJECTION_MATRIX);
	vec3 b=viewpos(uv+across,INV_PROJECTION_MATRIX)-c;
	// Pick the continuous side of the silhouette. Crossing it turns the
	// normal sideways and produces a black halo around every leaf.
	vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(t.z)<abs(b.z)?t:b));
	ALBEDO=vec3(n.xy*.5+.5,clamp(log2(1.+abs(c.z))*.14,0.,1.));
	ALPHA=1.;
	ALBEDO=to_light(ALBEDO);
}
