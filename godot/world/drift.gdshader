shader_type spatial;
render_mode cull_disabled, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform vec4 weather_outside;
uniform sampler2D hollows : filter_linear, repeat_disable;
uniform vec3 sheet = vec3(0.);
uniform float reach = 11.;
varying vec3 place;
varying float cover;
varying vec2 print_depth;
varying float lifted;

// Aligned to the island in metres. A wave keeps its shape when the
// visible patch follows the player across a neighbourhood boundary.
float mounds(vec2 p){
	return .574+.19*sin(p.x*2.36+p.y*.83+sin(p.y*2.21))+.119*cos(4.33*p.y-1.97*p.x)+.061*sin(11.4*p.x+8.61*p.y)+.046*cos(16.2*p.y-5.9*p.x);
}
float drift(vec2 v,vec2 uv,vec4 edge,float cold,out float coat,out vec2 mark){
	float cap=mounds(v);
	vec2 side=min(uv,1.-uv);
	float corners=mix(mix(edge.r,edge.g,uv.x),mix(edge.a,edge.b,uv.x),uv.y);
	float lip=smoothstep(.013,.382,max(corners,min(side.x,side.y)));
	float fold=smoothstep(.573-cold*.92,.98-cold,cap+.035);
	mark=textureLod(hollows,(v-sheet.xy)*sheet.z,0.).rg;
	coat=lip*fold;
	// Footsteps compress powder. Shovelling exposes the ground and
	// transfers a little of the displaced volume to the outer edge.
	// A toe often fits between vertices. Keep its depression shallow
	// and let the continuous gradient supply the small-scale relief.
	float sink=mark.r*mix(.396,1.,smoothstep(.19,.68,mark.r));
	return lip*cold*(fold*(.123+.103*cap)*(1.-sink)+mark.g*.099);
}
void vertex(){
	vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	vec2 v=p.xz;
	vec2 uv=VERTEX.xz+.5;
	float cold=weather_outside.z;
	vec2 step_x=vec2(.037,0.);
	float blank;
	vec2 ignored;
	float rise=drift(v,uv,INSTANCE_CUSTOM,cold,blank,ignored);
	cover=blank;
	print_depth=ignored;
	float a=drift(v+step_x,uv+step_x,INSTANCE_CUSTOM,cold,blank,ignored)-drift(v-step_x,uv-step_x,INSTANCE_CUSTOM,cold,blank,ignored);
	float b=drift(v+step_x.yx,uv+step_x.yx,INSTANCE_CUSTOM,cold,blank,ignored)-drift(v-step_x.yx,uv-step_x.yx,INSTANCE_CUSTOM,cold,blank,ignored);
	NORMAL=normalize(vec3(-a,.074,-b));
	float rim=max(abs(v.x-sheet.x-.5/sheet.z),abs(v.y-sheet.y-.5/sheet.z));
	float weight=1.-smoothstep(reach-2.6,reach,rim);
	lifted=(rise+.0042)*weight;
	VERTEX.y+=lifted-.0016;
	place=p+vec3(0.,lifted,0.);
}
float grains(vec2 v){
	vec3 k=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
	k+=dot(k,k.yzx+33.33);
	return fract((k.x+k.y)*k.z);
}
void fragment(){
	vec2 b=place.xz;
	float crystal=grains(floor(b*263.));
	float tooth=grains(floor(b*73.));
	float glint=grains(floor(b*31.));
	float sparkle=step(.963,glint)*(1.-smoothstep(.08,.347,length(fract(b*31.)-.5)));
	sparkle*=pow(max(.0,sin(glint*492.7+VIEW.x*4.+VIEW.y*6.+place.x*2.)),5.);
	vec2 imprint=texture(hollows,(b-sheet.xy)*sheet.z).rg;
	float hole=imprint.x;
	if(hole>.001 || imprint.g>.001) {
		vec2 t=(b-sheet.xy)*sheet.z;
		vec2 h=vec2(1./float(textureSize(hollows,0).x),0.);
		vec2 curl=vec2(texture(hollows,t+h).r-texture(hollows,t-h).r,
			texture(hollows,t+h.yx).r-texture(hollows,t-h.yx).r);
		float amount=2.25-1.94*smoothstep(.18,.6,hole);
		NORMAL=normalize(NORMAL+mat3(VIEW_MATRIX)*vec3(curl.x,0.,curl.y)*amount);
	}
	float shade=mounds(b)*.613+.241*cover+.101*print_depth.g-.642*hole;
	float top=lifted+.002*(tooth-.4);
	if(top<.0039 || hole>.972 || (cover+.52*print_depth.g)<.043+.091*tooth)discard;
	vec3 colour=mix(vec3(.301,.433,.612),vec3(.776,.826,.873),smoothstep(-.25,.936,shade));
	// Compression deepens the blue at the bottom of each individual toe.
	// Cold reflected light catches the lip nearest the snow surface.
	colour*=1.-vec3(.427,.326,.212)*smoothstep(.023,.358,hole);
	colour+=.18*min(.3,imprint.y);
	ALBEDO=colour*(.946+.041*crystal+.033*tooth);
	EMISSION=colour*(.024+weather_outside.w*.518*sparkle);
	ROUGHNESS=.96;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
