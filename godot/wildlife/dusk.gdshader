shader_type spatial;
render_mode cull_disabled, diffuse_burley;
#include "res://garden/pigment.gdshaderinc"
uniform bool moth=true;
uniform bool fore=true;
varying vec3 pigment;
void vertex(){
	pigment=true?pow(max(COLOR.rgb,vec3(.0)),vec3(.45455)):COLOR.rgb;
}
void fragment(){
	vec3 c=pigment*.809;
	vec2 p=UV2;
	float edge=pow(1.-clamp(abs(dot(VIEW,NORMAL)),.0,1.),3.);
	vec3 lustre=vec3(.369,.918,.804);
	if(moth){
		// A pale crescent moon on each wing. Veins fan out from the
		// hinge, with a scalloped, double border along the distal edge.
		float a=atan((p.y-.611)*.771,p.x+.06);
		float vein=abs(sin(a*17.9+p.x*1.371));
		float rad=p.x-.089*sin(p.y*3.14159)+.018*cos(p.y*48.);
		float margin=smoothstep(.623,.69,rad)-smoothstep(.664,.708,rad);
		float width=max(.02,fwidth(vein)*.631);
		c=mix(c,vec3(.164,.239,.314),.214*(1.-smoothstep(.02,.071+width,vein))+.573*margin);
		c+=vec3(.12,.14,.028)*smoothstep(.756,.791,rad);
		vec2 center=fore?vec2(.565,.514):vec2(.458,.474);
		vec2 offset=(p-center)*vec2(1.,fore?.634:.716);
		float r=length(offset);
		float feather=max(.006,fwidth(r)*.4);
		c=mix(c,vec3(.26,.214,.351),1.-smoothstep(.109,.113+feather,r));
		c=mix(c,vec3(.91,.647,.385),1.-smoothstep(.088,.091+feather,r));
		c=mix(c,vec3(.178,.213,.315),1.-smoothstep(.068,.071+feather,r));
		c=mix(c,vec3(.915,.975,.811),1.-smoothstep(.049,.052+feather,length(offset-vec2(-.017,.002))));
		c=mix(c,vec3(.192,.359,.454),1.-smoothstep(.044,.049+feather,length(offset-vec2(.003,.01))));
	}else{
		c=mix(c,lustre,.289*edge);
		c+=vec3(.239,.225,.064)*(smoothstep(.621,.932,p.x));
	}
	ALBEDO=c;
	EMISSION=c*(moth?.231:.086)+lustre*.181*edge;
	ROUGHNESS=moth?.729:.513;
	SPECULAR=.319;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
