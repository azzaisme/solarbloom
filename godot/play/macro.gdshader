shader_type spatial;
render_mode unshaded, cull_disabled, depth_test_disabled, depth_draw_never, fog_disabled, shadows_disabled;
#include "res://garden/pigment.gdshaderinc"
// Close focus in the Compatibility renderer. Only the two vine cameras use
// this pass. Sampling inverse depth prevents a flower or a shaft from smearing
// across the background. The HUD, sparkles and glass are drawn afterwards.
uniform sampler2D captured : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D zbuffer : hint_depth_texture, filter_nearest, repeat_disable;
uniform float distance_to_film=1.;
uniform float aperture=1.;

void vertex(){
	POSITION=vec4(VERTEX.xy,1.,1.);
}

float diopters(vec2 uv,mat4 inv){
	float z=textureLod(zbuffer,uv,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		z=2.*z-1.;
	#endif
	vec4 h=inv*vec4(uv*2.-1.,z,1.);
	return h.w/max(.0001,-h.z);
}

void fragment(){
	vec2 uv=SCREEN_UV;
	float d=diopters(uv,INV_PROJECTION_MATRIX);
	float f=1./max(.01,distance_to_film);
	// Leave room for the thickness of a column or a cluster of flowers.
	float radius=max(0.,abs(d-f)-.117*f);
	float blur=clamp(radius*7.32*aperture,.0,6.63)*VIEWPORT_SIZE.y/720.;
	if(blur<.32) discard;
	vec3 c=to_paint(textureLod(captured,uv,0.).rgb);
	vec3 sum=c*c;
	float mass=1.;
	vec2 unit=vec2(1.,0.);
	mat2 golden=mat2(vec2(-.73737,.67549),vec2(-.67549,-.73737));
	vec2 span=vec2(blur)/VIEWPORT_SIZE;
	float lod=clamp(log2(blur*.36),.0,2.);
	for(int i=0;i<26;i++){
		unit=golden*unit;
		vec2 p=uv+unit*sqrt((float(i)+.39)/26.)*span;
		float tap=diopters(p,INV_PROJECTION_MATRIX);
		float other=abs(tap-f);
		float weight=smoothstep(radius*.17,radius*.84,other);
		// An in-focus leaf must contribute neither its shape nor its tint.
		if((tap-f)*(d-f)<.0) weight=0.;
		vec3 sample_color=to_paint(textureLod(captured,p,lod).rgb);
		float sheen=max(max(sample_color.r,sample_color.g),sample_color.b);
		weight*=1.+smoothstep(.76,.99,sheen)*.56;
		sum+=weight*sample_color*sample_color;
		mass+=weight;
	}
	ALBEDO=sqrt(sum/mass);
	ALPHA=.99*smoothstep(.32,1.56,blur);
	ALBEDO=to_light(ALBEDO);
}
