shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/grain.gdshaderinc"
#include "res://world/damp.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform float garden_time;
global uniform vec3 gardener;
uniform sampler2D state : filter_nearest,repeat_disable;
uniform sampler2D verge : filter_linear,repeat_disable;
uniform sampler2D contact : filter_linear,repeat_disable;
uniform sampler2D earth : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grass : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D brick : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D relief : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone_n : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D silt : filter_linear_mipmap_anisotropic,repeat_enable;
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
float noise(vec2 p){ return grain_flat(p); }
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
// Irregular flagstones laid as one floor. Gives the distance to the nearest
// joint, the way to it, and a number for the stone.
vec4 flags(vec2 p){
	vec2 cell=floor(p);
	vec2 f=fract(p);
	vec2 near_cell=vec2(0.);
	vec2 near=vec2(0.);
	float best=9.;
	for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
		vec2 g=vec2(float(x),float(y));
		vec2 r=g+.5+.4*(vec2(hash(cell+g),hash(cell+g+57.3))*2.-1.)-f;
		float d=dot(r,r);
		if(d<best){ best=d; near=r; near_cell=g; }
	}
	float gap=9.;
	vec2 way=vec2(0.);
	for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
		vec2 g=near_cell+vec2(float(x),float(y));
		vec2 r=g+.5+.4*(vec2(hash(cell+g),hash(cell+g+57.3))*2.-1.)-f;
		vec2 apart=r-near;
		if(dot(apart,apart)<.0001) continue;
		vec2 n=normalize(apart);
		float d=dot(.5*(near+r),n);
		if(d<gap){ gap=d; way=n; }
	}
	return vec4(gap,way,hash(cell+near_cell+11.7));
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
	float bedded=texture(verge,p/16.).r;
	float soft_edge=max(fwidth(bedded),.004);
	float road=1.-smoothstep(.5-soft_edge,.5+soft_edge,bedded);

	float k=smoothstep(.055,.92,bloom);
	vec2 bc=vec2(p.x,-p.y)/4.;
	vec2 uv=p/5.;
	vec3 clay=texture(earth,uv).rgb*vec3(.655,.667,.738);
	vec3 sod=texture(grass,p*.32).rgb;
	vec3 lawn=mix(clay,sod*mix(vec3(.55,.66,.42),vec3(.78,.76,.48),patch_noise),k);
	lawn*=.87+.16*noise(p*.85)+.08*patch_noise;
	vec2 wander=(vec2(noise(p*3.1),noise(p*3.1+19.))-.5)*.05+(vec2(noise(p*13.),noise(p*13.+7.))-.5)*.012;
	const float FLAG=.54;
	vec4 flag=flags((p+wander)/FLAG);
	float seam=flag.x*FLAG;
	float line=fwidth(p.x)+fwidth(p.y);
	// Edges are chipped, so a joint is never quite the same width twice.
	float chipped=seam-.006*smoothstep(.4,.9,noise(p*17.))-.003*noise(p*57.);
	float grout=smoothstep(mix(.002,.001,k),mix(.01,.007,k)+line*.3,chipped);
	float near=1.-smoothstep(.006,.022,line);
	float close=1.-smoothstep(.002,.008,line);
	// Warm sandstone. Each slab has its own shade and a soft drift across it.
	float cloudy=noise(p*1.7+flag.w*40.)*.6+noise(p*5.3+flag.w*17.)*.4;
	vec3 slab=mix(vec3(.63,.525,.45),vec3(.745,.635,.55),flag.w);
	slab=mix(slab,vec3(.69,.55,.49),step(.72,fract(flag.w*7.31))*.6);
	slab*=.9+.2*cloudy;
	// Layers of weather: broad stains with a dried edge, pale scoured patches,
	// then grain and small pits up close.
	vec2 drift=vec2(noise(p*2.3+flag.w*9.),noise(p*2.3+31.+flag.w*5.))*1.7;
	float layer=noise(p*2.9+drift+flag.w*40.)*.56+noise(p*7.7+drift*1.6)*.28+noise(p*18.+drift)*.16;
	float stain=smoothstep(.49,.55,layer);
	float scour=1.-smoothstep(.36,.43,layer);
	float tide=1.-smoothstep(.0,.028,abs(layer-.505));
	float grain1=noise(p*vec2(46.,30.)+flag.w*20.);
	float grain2=noise(p*118.);
	float pits=smoothstep(.86,.95,noise(p*130.+flag.w*7.))*close;
	slab*=mix(vec3(1.),vec3(.9,.855,.845),stain);
	slab*=1.+scour*vec3(.08,.09,.1);
	slab*=1.-.07*tide*near;
	slab*=1.+(.13*(grain1-.5)*near+.1*(grain2-.5)*close);
	slab*=1.-.13*pits;
	float rim=(1.-smoothstep(.006,.034,chipped))*(.35+.65*noise(p*7.+3.))*near;
	slab*=1.+.3*rim;
	// Before the pulse it lies under grime and blown earth.
	float grime=smoothstep(.34,.78,patch_noise*.6+noise(p*1.3)*.5);
	vec3 worn=mix(slab*vec3(.66,.63,.62),clay*1.1,.1+.42*grime);
	float crack=step(.62,fract(flag.w*3.7))*(1.-smoothstep(.0,.05,abs(noise(p*2.9+flag.w*9.)-.5)));
	worn*=1.-.35*crack;
	vec3 joint=mix(vec3(.33,.2,.135),vec3(.5,.385,.27)*(.8+.4*noise(p*60.)),k);
	vec3 paving=mix(joint,mix(worn,slab,k),grout);
	// A laid road is tar.
	float code=texture(state,(floor(p)+.5)/16.).g;
	if(code>.7&&code<.8) paving=vec3(.115,.108,.105)*(.75+.35*grain2+.25*layer);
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
	float ao=mix(mix(.5,.22,road),1.,texture(contact,p/16.).r);
	vec3 bot=point-gardener;
	ao*=(1.-.58*exp(-18.*dot(bot.xz,bot.xz)-7.*abs(bot.y)));
	ao*=1.-.4*(1.-smoothstep(.0,.13,abs(bedded-.5)));
	// Slab edges are eased, and each stone sits at a slightly different tilt.
	vec2 h2=texture(stone_n,p/3.42).rg*2.-1.;
	// The joint's slope comes from its own direction. Taking it from the picture
	// on screen instead gave its edges stair steps.
	float ease=1.-smoothstep(.0,.03+line,seam)+.7*(1.-smoothstep(.004,.013+line*.5,chipped))*near;
	vec2 grain=flag.yz*ease*.55+h2*.3+(vec2(fract(flag.w*31.),fract(flag.w*67.))-.5)*.05;
	vec3 n=(VIEW_MATRIX*vec4(grain.x,0.,grain.y,0.)).xyz;
	NORMAL=normalize(NORMAL+road*n);
	NORMAL=sf_relief(NORMAL,VERTEX,road*(-stain*.0007*near-pits*.0005+grain1*.0011*near+grain2*.0004*close)+road*sf_depth(mix(worn,slab,k),VERTEX,.0045)+(1.-road)*sf_depth(lawn,VERTEX,.006));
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
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
