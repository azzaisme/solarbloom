shader_type spatial;
render_mode cull_disabled, unshaded, depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
uniform sampler2D scene : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depth : hint_depth_texture, filter_nearest, repeat_disable;
uniform sampler2D supply : filter_nearest,repeat_disable;
uniform float span=208.;
uniform float origin=-96.;
uniform float day=1.;
uniform vec3 sun_dir=vec3(.763,.487,-.424);
uniform bool reflect_bank=true;
uniform vec3 splash[6];
uniform vec3 impact[3];
#include "res://water/light.gdshaderinc"
#include "res://water/optics.gdshaderinc"
varying vec3 world;
varying vec3 info;
varying vec2 dir;
varying vec2 waves;
varying float froth;
varying float rain;
varying vec2 along;

vec3 ring(vec2 p,vec3 tap,float t) {
	float k=t-tap.z;
	vec2 v=p-tap.xy;
	float r=length(v);
	float q=r-k*.521;
	float a=sin(q*47.)*(1.-smoothstep(.0,.344,abs(q)))*(1.-smoothstep(.183,1.791,k))*step(.0,k);
	return vec3(v/(.001+r)*a,a);
}
#include "res://water/noise.gdshaderinc"

void vertex(){
	// The four cells sharing a corner have a single water height. Depth
	// comes from the same small field that feeds the pumps and wheel.
	vec2 p=UV;
	vec3 avg=vec3(.0);
	float sum=.0;
	float t=garden_time;
	vec2 lo=floor(p-.5)+.5;
	vec2 a=p-lo;
	for(int j=0;j<4;j++){
		vec2 s=vec2(float(j%2),float(j/2));
		vec4 v=textureLod(supply,(lo+s-origin)/span,.0);
		vec2 w=mix(1.-a,a,s);
		float b=v.a*w.x*w.y;
		avg+=v.rgb*b;
		sum+=b;
	}
	info=avg/max(.0001,sum);
	vec2 xz=VERTEX.xz;
	dir=COLOR.rg;
	float water=surface_fill(info.x);
	float running=info.y;
	vec3 wave=vec3(.0);
	for(int i=0;i<6;i++)wave+=ring(xz,splash[i],t);
	float foam=.0;
	for(int i=0;i<3;i++){
		vec3 spot=impact[i];
		vec2 d=(xz-spot.xy);
		float r=length(d);
		float e=cos(19.*r-t*6.8)*exp(-1.6*r)*spot.z;
		wave+=vec3(d/(.1+r)*e,e);
		foam+=spot.z*(1.-smoothstep(.203,.993,r*.946));
	}
	froth=foam;
	vec2 move=xz-dir*(t*1.566);
	float u=sin(xz.x*5.11+xz.y*7.1+t*2.29)+.46*cos(dot(xz,vec2(8.43,-7.32))+t*1.85);
	float v=sin(13.*move.x+move.y*7.+1.6)+.561*sin(11.*move.y-move.x*5.);
	float h=water*UV2.y+.0052*u+.0062*v*running+.0141*wave.z;
	// Bed contours only draw at wet vertices and never flood a
	// neighbouring dry garden. Incoming water fans out over the silt.
	VERTEX.y+=h;
	world=VERTEX;
	waves=wave.xy;
	rain=weather_outside.x;
	along=UV;
}
void fragment(){
	float t=garden_time;
	vec2 p=world.xz;
	vec2 centre=floor(along)+.5;
	vec4 body=texture(supply,(centre-origin)/span);
	vec2 d=along-centre;
	float wobble=noise(p*4.7+t*.116);
	float edge=length(d)+.238*(wobble-.5);
	float wet=min(smoothstep(.005,.056,info.r),smoothstep(.0,.24,info.b));
	wet*=smoothstep(.0,.087,body.b-.097*edge);
	if(wet<.024 || (body.r<.008 && body.b<.02))discard;
	vec2 flow=dir*info.g;
	float speed=length(flow);
	vec2 q=p-dir*t*.857;
	vec2 w=vec2(5.76*p.x+3.7*p.y-1.49*t,9.6*p.y-4.3*p.x+1.83*t);
	vec2 drift=vec2(cos(w.x)*.031-cos(w.y)*.017,cos(w.x)*.021+cos(w.y)*.028);
	vec2 run=vec2(cos(12.*q.x-6.*q.y+3.*sin(q.x*.723)),sin(q.y*12.-q.x*8.317+t));
	float slip=noise(q*3.);
	vec2 layer=p*13.+vec2(t*.67,-t*1.463);
	vec2 fine=vec2(sin(p.x*23.+t*2.+sin(w.y)),cos(31.*p.y-t*2.3+sin(w.x*1.54)));
	// Raindrops arrive in different places and at different times.
	vec2 cell=p*3.6;
	float time=fract(t*1.46+hash(floor(cell)));
	vec2 away=fract(cell)-.5;
	float rain_ring=rain*sin(69.*(length(away)-time*.497))*smoothstep(.0,.176,time)*(1.-smoothstep(.198,.6,time))*(1.-smoothstep(.0,.42,length(away)));
	vec2 n=drift+run*(speed*.039)+waves*.123+fine*.016+.011*cos(layer*1.758)+away*(rain_ring*.48);
	n+=froth*vec2(noise(p*10.-t*2.),noise(p*12.+t*2.)-.45)*.082;
	vec3 normal=normalize(vec3(-n.x,1.,-n.y));
	vec3 eye=normalize(CAMERA_POSITION_WORLD-world);
	vec3 ray=reflect(-eye,normal);
	float path=clamp(distance_below(SCREEN_UV,INV_PROJECTION_MATRIX)+VERTEX.z,.0,1.812);
	vec2 uv=SCREEN_UV+(VIEW_MATRIX*vec4(n.x,0.,n.y,0.)).xy*.157*smoothstep(.0,.093,path)*min(1.66,5./max(.1,-VERTEX.z));
	if(distance_below(uv,INV_PROJECTION_MATRIX)+VERTEX.z<0.)uv=SCREEN_UV;
	vec3 bed=to_paint(textureLod(scene,uv,.0).rgb);
	float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
	vec3 sun=normalize(sun_dir);
	float sparkle=max(0.,dot(ray,sun));
	vec3 sunlit=vec3(1.,.934,.68)*(.214*pow(sparkle,110.)+1.647*pow(sparkle,822.));
	vec3 ambient=mix(vec3(.138,.217,.35),vec3(1.),day);
	vec3 sky=mix(vec3(.177,.502,.55),vec3(.57,.803,.972),.51+.48*sin(8.*ray.x+3.*ray.z));
	vec3 mirror=sky*ambient;
	float weight=.0;
	if(reflect_bank && ray.y>.018 && path>.016 && VERTEX.z> -14.0){
		vec2 lobe=drift+waves*.088+run*(speed*.017)+.008*fine;
		vec3 bounce=reflect(-eye,normalize(vec3(-lobe.x,1.,-lobe.y)));
		vec4 hit=bank_echo(VERTEX,(VIEW_MATRIX*vec4(bounce,0.)).xyz,PROJECTION_MATRIX,INV_PROJECTION_MATRIX);
		weight=hit.a*(1.-smoothstep(8.,14.,-VERTEX.z));
		mirror=mix(mirror,hit.rgb,weight);
	}
	float fresnel=clamp(.077+weight*.23+.63*rim,.0,.87);
	float depth_m=min(1.,path*1.566);
	vec3 absorb=exp(-depth_m*vec3(3.87,1.7,1.097));
	vec3 clarity=mix(vec3(.066,.574,.515),vec3(.011,.269,.358),depth_m);
	vec3 water=bed*absorb+clarity*(1.-absorb)*ambient;
	water=mix(water,mirror,fresnel);
	float sheen=1.-smoothstep(.0,.042+.013*sin(9.*p.x+6.*p.y+t),path);
	float spray=noise(q*9.+n*1.489)*.77+noise(p*16.+t*1.41)*.37;
	float crest=smoothstep(.463,.716,spray+.196*froth+.34*sheen-.1);
	float wake=clamp(.65*froth+.316*sheen+.281*length(waves),.0,1.);
	float streak=noise(vec2(q.x*23.+2.9*slip,q.y*3.65+fine.y*.531));
	float foam=wake*(.306+crest)+.318*smoothstep(.837,.99,streak+.033*slip)*speed;
	ALBEDO=mix(water,sunlit+ambient*vec3(.884,.996,.986),clamp(foam,.0,1.))+
		ambient*(sunlit+vec3(.74,.941,1.)*(abs(rain_ring)*.139+sheen*.104+length(waves)*.044));
	ALPHA=wet*.992;
	ALBEDO=to_light(ALBEDO);
}
