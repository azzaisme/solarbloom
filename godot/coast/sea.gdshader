shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
#include "res://garden/pigment.gdshaderinc"
uniform sampler2D scene: hint_screen_texture,repeat_disable,filter_linear;
uniform sampler2D z_buffer: hint_depth_texture,repeat_disable,filter_nearest;
uniform sampler2D mirror: repeat_disable,filter_linear;
uniform bool reflected=false;
uniform float time;
uniform float dawn=0.;
uniform float daylight=1.;
uniform float breeze=.5;
uniform vec3 to_sun;
uniform vec3 beam;
uniform vec3 dawn_haze=vec3(.956,.726,.593);
uniform vec4 wake;
uniform float speed;
uniform vec3 ripples[8];
varying vec3 p;


float grain(vec2 x){
	vec3 a=fract(x.xyx*vec3(.103,.106,.115));
	a+=dot(a,a.yxz+27.2);
	return fract((a.x+a.y)*a.z);
}
float soft(vec2 st){
	vec2 id=floor(st);
	vec2 f=fract(st);
	f=f*f*(3.-2.*f);
	return mix(mix(grain(id),grain(id+vec2(1.,0.)),f.x),mix(grain(id+vec2(0.,1.)),grain(id+1.),f.x),f.y);
}
void vertex(){
	// Dense in the shallows, sparse in the haze. The sampling grid travels
	// with the camera while wave phases stay anchored to the coast.
	vec2 d=VERTEX.xz;
	vec2 sq=d*d;
	VERTEX.xz=CAMERA_POSITION_WORLD.xz-MODEL_MATRIX[3].xz+d*(21.+259.*sq*sq*sq);
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float a=dot(p.xz,vec2(.77,1.53))-time*1.43;
	float b=dot(p.xz,vec2(2.78,-1.18))+time*1.74;
	float h=(sin(a)*.023+cos(b)*.012)*(.71+breeze*.6);
	h*=1.-smoothstep(8.,26.,length(p.xz-CAMERA_POSITION_WORLD.xz));
	VERTEX.y+=h;
	p.y+=h;
}
float thickness(vec2 uv,mat4 inv){
	float z=textureLod(z_buffer,uv,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		z=z*2.-1.;
	#endif
	vec4 world=inv*vec4(uv*2.-1.,z,1.);
	return -world.z/world.w;
}
void fragment(){
	vec3 v=normalize(CAMERA_POSITION_WORLD-p);
	vec2 q=p.xz;
	float dist=length(CAMERA_POSITION_WORLD-p);
	float broad=soft(q*vec2(1.74,2.9)+time*.172);
	float rip=soft(q*vec2(8.,13.)+time*vec2(.41,-1.19)+broad);
	// Get the normal from the two waves themselves even beyond the last
	// close ring, so turning the camera never sweeps a highlight along it.
	vec2 first=vec2(.77,1.53);
	vec2 second=vec2(2.78,-1.18);
	vec2 rolling=first*cos(dot(q,first)-time*1.43)*.023-second*sin(dot(q,second)+time*1.74)*.012;
	vec2 sw=rolling+vec2(
		sin(q.x*9.+q.y*6.-time*1.92+broad*3.6)+.67*cos(q.y*17.-q.x*8.+time*2.1+4.*rip),
		cos(q.x*4.-q.y*11.-time*2.25+3.7*broad)+.68*sin(q.y*17.+q.x*9.-time*2.84+4.*rip)
	)*(.031+.024*breeze);
	vec2 delta=q-wake.xy;
	vec2 body=vec2(dot(delta,vec2(wake.w,-wake.z)),dot(delta,wake.zw));
	float hull=length(body*vec2(1.95,1.));
	float stern=abs(body.x)-(.27-body.y*.373);
	float trail=max(0.,1.-abs(body.y+1.85)*.32)*speed*(1.-smoothstep(.0,.44,body.y));
	float crest=exp(-21.*stern*stern)*trail;
	float lip=exp(-73.*abs(hull-.817)*abs(hull-.817));
	sw+=vec2(wake.w,-wake.z)*(.114*sin(stern*26.-5.*time)*crest*sign(body.x)+lip*.093*sign(body.x));
	float ringlets=0.;
	for(int i=0;i<8;i++){
		float age=time-ripples[i].z;
		if(age>.0 && age<2.6){
			vec2 d=q-ripples[i].xy;
			float l=length(d);
			float r=l-.42*age;
			float ring=sin(43.*r)*exp(-32.*r*r)*(1.-smoothstep(.39,2.6,age));
			sw+=.092*ring*d/max(l,.015);
			ringlets+=ring;
		}
	}
	vec3 n=normalize(vec3(-sw.x,1.,-sw.y));
	vec3 ray=reflect(-v,n);
	float glancing=pow(1.-clamp(dot(n,v),0.,1.),3.6);
	float depth=max(.0,thickness(SCREEN_UV,INV_PROJECTION_MATRIX)+VERTEX.z);
	vec2 refract_uv=clamp(SCREEN_UV+sw*vec2(.113,.093)*min(.8,depth),vec2(.002),vec2(.998));
	float column=thickness(refract_uv,INV_PROJECTION_MATRIX)+VERTEX.z;
	if(column<0. || (depth<.57 && abs(depth-column)>.31)) refract_uv=SCREEN_UV;
	vec3 floor_color=to_paint(textureLod(scene,refract_uv,0.).rgb);
	float shallows=1.-smoothstep(.17,1.58,depth);
	float glass=(1.-smoothstep(.23,.91,depth))*(1.-glancing);
	vec3 night=mix(vec3(.181,.235,.407),vec3(1.),daylight);
	vec3 body_color=mix(vec3(.06,.334,.461),vec3(.099,.664,.645),.56*shallows+.28*broad);
	body_color=mix(body_color,vec3(.223,.338,.462)+vec3(.083,.038,.047)*broad,dawn);
	body_color=mix(body_color*night,floor_color*vec3(.866,.987,.992),.511*shallows+.383*glass);
	vec3 horizon=mix(vec3(.803,.838,.901),dawn_haze,dawn);
	vec3 sky=mix(horizon,mix(vec3(.215,.586,.865),vec3(.268,.313,.561),dawn),smoothstep(.03,.64,ray.y))*night;
	vec2 ref_uv=vec2(SCREEN_UV.x,1.-SCREEN_UV.y)+sw*vec2(.11,.209);
	// The mirror is as wide as the view. Past its sides, use its last column, or
	// the sea turns pale down both edges of the screen.
	ref_uv.x=clamp(ref_uv.x,.002,.998);
	float edge=min(ref_uv.y,1.-ref_uv.y);
	if(reflected && edge>0.){
		vec3 echoed=texture(mirror,ref_uv).rgb;
		sky=mix(sky,echoed,smoothstep(.0,.052,edge)*(.84-.206*min(1.,dist/17.)));
	}
	vec3 c=mix(body_color,sky,.228+.677*glancing-.148*glass);
	float shine=max(dot(ray,to_sun),0.);
	float sunbeam=pow(shine,460.)*2.182+pow(shine,35.)*.396;
	float sparkle=smoothstep(.869,.996,rip)*smoothstep(.46,.95,shine);
	vec2 off=q-beam.xz;
	float lamplight=exp(-dot(off,off)*3.42)*beam.y;
	float glare=lamplight*(.24+pow(max(dot(ray,normalize(vec3(-off.x,.81,-off.y))),0.),36.)*2.);
	c+=vec3(1.,.672,.324)*(sunbeam*daylight+glare+sparkle);
	// Foam needs contact with air. A solid object just below the surface
	// (a fin or a submerged webbed foot) should retain its colour.
	float side=.039+.042*rip+.014*sin(27.*depth+time*1.834);
	float fringe=(1.-smoothstep(.006,side,depth))*(.47+.46*broad);
	float spray=(lip*.32+crest*.57)*smoothstep(.26,.64,rip);
	c=mix(c,mix(vec3(.77,.978,.974),vec3(1.,.85,.669),.63*dawn)*night,clamp(spray+fringe+.198*max(0.,ringlets),0.,.94));
	// Far water is a deeper blue with long swells in it, and only its last
	// stretch dissolves, so the sky itself makes the horizon.
	float swell=soft(q*vec2(.09,.16)+time*.03)*.6+soft(q*vec2(.31,.47)-time*.06)*.4;
	vec3 deep=mix(vec3(.125,.41,.6),vec3(.23,.54,.7),swell);
	deep=mix(deep,vec3(.47,.44,.56),dawn);
	float away=smoothstep(14.,95.,dist);
	float low=smoothstep(.22,.02,v.y);
	c=mix(c,mix(deep,horizon,.12+.3*low)*night+vec3(1.,.8,.55)*pow(shine,60.)*.35*daylight,away*.86);
	ALBEDO=c;
	ALPHA=1.-smoothstep(120.,240.,dist);
	ALBEDO=to_light(ALBEDO);
}
