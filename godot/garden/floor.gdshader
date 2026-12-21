shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "res://world/damp.gdshaderinc"
global uniform float garden_time;
global uniform vec3 gardener;
uniform sampler2D state : filter_nearest,repeat_disable;
uniform sampler2D contact : filter_linear,repeat_disable;
uniform sampler2D earth : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grass : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D brick : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D relief : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone_n : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D silt : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform float flood = 100000.;
uniform float first_drop = 100000.;
uniform vec4 culvert = vec4(7.13,9.02,2.498,11.47);
uniform float bend = .65;
uniform float night = 0.;
varying vec3 point;
void vertex(){
	point=VERTEX;
}
float hash(vec2 x){
	vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));
	p+=dot(p,p.yzx+33.33);
	return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
	vec2 i=floor(p);
	vec2 f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
// Focused light on sand. Two interfering trains of ripples distort the edges
// of each caustic cell independently of the screen-space water reflections.
float sunlight(vec2 p,float t){
	vec2 s=p*3.82;
	s+=.24*vec2(sin(s.y*1.91+t)+cos(s.x-.53*t),cos(s.x*1.74-t)+sin(s.y+1.14*t));
	float near=8.;
	float far=9.;
	for(int x=-1;x<=1;++x){
		for(int y=-1;y<=1;++y){
			vec2 q=vec2(float(x),float(y));
			float theta=6.283*hash(floor(s)+q);
			vec2 v=q+.5+.37*vec2(cos(theta+t*.92),sin(theta*5.-t*.71))-fract(s);
			float d=dot(v,v);
			far=min(far,max(near,d));
			near=min(near,d);
		}
	}
	float edge=sqrt(far)-sqrt(near);
	return .52*exp(-15.*edge)+.48*exp(-56.*edge);
}
void fragment(){
	vec2 p=point.xz;
	float patch_noise=noise(p*2.6)*.63+noise(p*10.)*.25+noise(p*32.)*.12;
	vec2 edge_pos=p+vec2(patch_noise-.5,noise(p*6.)-.5)*.065;
	vec2 lo=floor(edge_pos-.5);
	vec2 f=clamp((fract(edge_pos-.5)-.315)*2.70,0.,1.);
	f=f*f*(3.-2.*f);
	float path=0.;
	float bloom=0.;
	float glow=0.;
	for(int i=0; i<4; ++i){
		vec2 side=vec2(float(i%2),float(i/2));
		vec2 q=lo+side;
		vec4 v=texture(state,(q+.5)/16.);
		vec2 s=mix(1.-f,f,side);
		float wt=s.x*s.y;
		path+=wt*v.g;
		// Every patch records the incoming direction of its own pulse.
		float age=garden_time-v.r-.41*dot(p-q-.5,v.ba)+.46*(patch_noise-.5);
		bloom+=wt*smoothstep(-.10,.61,age);
		glow+=wt*max(0.,1.-abs(age-.14)*3.5);
	}
	float road=smoothstep(.38,.62,path);

	float k=smoothstep(.055,.92,bloom);
	vec2 bc=vec2(p.x,-p.y)/4.;
	vec2 uv=p/5.;
	vec3 clay=texture(earth,uv).rgb*vec3(.655,.667,.738);
	vec3 sod=texture(grass,p*.32).rgb;
	vec3 lawn=mix(clay,sod*mix(vec3(.52,.59,.54),vec3(1.12,.88,.63),patch_noise),k);
	lawn*=.87+.16*noise(p*.85)+.08*patch_noise;
	vec3 dry=texture(brick,bc).rgb;
	vec3 clean=texture(stone,p/3.42).rgb;
	// Fine relief survives cleaning. Dark veins live in the grout.
	float h=texture(relief,bc).r;
	float grout=smoothstep(.26,.69,h);
	vec3 paving=mix(dry*vec3(.725,.726,.786),mix(clean*vec3(.821,.738,.706),dry, .043+.067*(1.-grout)),k)*(.84+.16*grout);
	paving*=.78+.36*patch_noise+.125*noise(p*1.22);
	paving=mix(paving,paving*vec3(.61,.66,.38),k*smoothstep(.54,.86,patch_noise)*(1.-grout));
	vec3 c=mix(lawn,paving,road);
	float bank=1.-smoothstep(-.14,-.006,point.y);
	bank*=1.-smoothstep(1.64,2.,abs(p.x-2.5));
	float depth=smoothstep(.0,.38,-point.y)*bank;
	float waterline=mix(-.527,-.043,smoothstep(flood,flood+2.75,garden_time));
	float full=smoothstep(-.055,.039,waterline-point.y);
	vec3 bed=texture(silt,bc).rgb;
	if(bank>.0){
		vec3 sand=mix(vec3(.31,.243,.146),vec3(.563,.51,.307),patch_noise);
		float glint=sunlight(p,garden_time);
		sand+=vec3(.46,.73,.68)*glint*depth;
		sand*=.876+.21*noise(p*69.);
		c=mix(c,mix(bed,sand,full),bank);
	}
	float ao=texture(contact,p/16.).r;
	vec3 bot=point-gardener;
	ao*=(1.-.58*exp(-18.*dot(bot.xz,bot.xz)-7.*abs(bot.y)));
	ao*=1.-.25*(1.-smoothstep(.0,.042,abs(path-.48)));
	vec2 px=vec2(.00167,0.);
	float x=texture(relief,bc-px).r-texture(relief,bc+px).r;
	float y=texture(relief,bc-px.yx).r-texture(relief,bc+px.yx).r;
	vec2 h2=texture(stone_n,p/3.42).rg*2.-1.;
	vec2 grain=mix(vec2(x,-y),h2*1.86+vec2(x,-y)*.092,k);
	vec3 n=(VIEW_MATRIX*vec4(grain.x,0.,grain.y,0.)).xyz;
	NORMAL=normalize(NORMAL+.65*road*n);
	ALBEDO=c*ao;
	EMISSION=glow*vec3(.18,.21,.053)+c*vec3(.02,.028,.044)*ao;
	// Moisture breaks through the mortar above the buried run from basin
	// to spring. The leading edge reaches the pebble bed on the first rise.
	if(garden_time > first_drop && garden_time < flood+1.74) {
		float u=clamp((p.x-culvert.x)/(culvert.z-culvert.x),0.,1.);
		vec2 pipe=mix(culvert.xy,culvert.zw,u)+vec2(0.,bend*sin(u*3.141593));
		float distance_along=garden_time-mix(first_drop,flood,u);
		float reach=length(p-pipe)+.14*(noise(p*10.)-.5);
		float front=smoothstep(-.08,.22,distance_along)*(1.-smoothstep(.64,1.72,distance_along));
		float pool=front*(1.-smoothstep(.023,.396,reach));
		// Only the path has mortar. On the bank, follow the cracks in
		// the dried mud and carry ripples across loose ground instead.
		float silt_gap=(1.-smoothstep(.12,.25,bed.r))*bank;
		float lace=.55*mix(silt_gap,pow(1.-grout,2.),road);
		lace+=mix(.89,.31,road)*sunlight(p,garden_time);
		float flow=pool*(.5+.5*cos(24.*distance_along-6.7*reach));
		ALBEDO*=1.-pool*vec3(.37,.22,.16);
		EMISSION+=vec3(.21,.65,.61)*(.39*pool+flow)*(.23+lace);
	}
	float rough;
	ALBEDO=wet_surface(p,ALBEDO,1.,patch_noise,noise(p*.766),VIEW,mat3(VIEW_MATRIX),garden_time,rough);
	ROUGHNESS=rough;
	SPECULAR=.087+.466*weather_outside.x;
}
