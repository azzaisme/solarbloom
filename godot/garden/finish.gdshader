shader_type spatial;
render_mode specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
// The everyday finish for anything built. See surface.gdshaderinc.
#include "res://garden/surface.gdshaderinc"
uniform vec4 tint : source_color = vec4(1.);
uniform sampler2D skin : hint_default_white,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D relief : hint_normal,filter_linear_mipmap_anisotropic,repeat_enable;
uniform float carved = 0.;
uniform float coloured = 0.;
uniform float metal = 0.;
uniform float rough = .58;
uniform vec3 reach = vec3(1.);
varying vec3 p;
varying flat vec3 along;
varying flat float seed;
varying flat float worn;
void vertex(){
	vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
	p=VERTEX*size;
	vec3 span=size*reach;
	along=span.x>=span.y&&span.x>=span.z?vec3(1.,0.,0.):span.y>=span.z?vec3(0.,1.,0.):vec3(0.,0.,1.);
	// Two boards cut to one size still come from different trees.
	seed=fract(sin(dot(span,vec3(127.1,311.7,74.7))+float(INSTANCE_ID)*12.9898)*4375.85);
	worn=smoothstep(.012,.045,min(span.x,min(span.y,span.z)));
}
void fragment(){
	vec3 c=to_paint(tint.rgb)*texture(skin,UV).rgb*mix(vec3(1.),COLOR.rgb,coloured);
	float r=rough;
	// Pale stone keeps some headroom, so full sun still shows its texture.
	c*=mix(vec3(1.),vec3(.83,.785,.71),smoothstep(.42,.9,dot(c,vec3(.3,.59,.11))));
	vec3 n=NORMAL;
	if(carved>.0) {
		vec3 m=texture(relief,UV).xyz*2.-1.;
		m.xy*=carved;
		m.z=sqrt(max(.0,1.-dot(m.xy,m.xy)));
		n=normalize(TANGENT*m.x+BINORMAL*m.y+NORMAL*m.z);
	}
	weathered(c,r,n,VERTEX,p,along,seed,worn);
	ALBEDO=c;
	NORMAL=n;
	METALLIC=metal;
	ROUGHNESS=r;
	SPECULAR=.42;
	ALBEDO=to_light(ALBEDO);
}
