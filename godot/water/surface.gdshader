shader_type spatial;
render_mode cull_disabled, unshaded, depth_draw_never, fog_disabled;
global uniform float garden_time;
uniform sampler2D scene : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depth : hint_depth_texture, filter_nearest, repeat_disable;
uniform float day = 1.;
uniform vec3 sun_dir = vec3(.763,.487,-.424);
uniform float pond = 1.;
uniform bool reflect_bank = true;
uniform float impact = .0;
uniform float radius=0.;
uniform float began = 1000000.;
uniform vec3 ripple_a = vec3(0.,0.,-10.);
uniform vec3 ripple_b = vec3(0.,0.,-10.);
uniform vec3 ripple_c = vec3(0.,0.,-10.);
varying vec3 point;
varying vec2 ripple_n;
varying float foam;
varying float amplitude;

vec3 ripple(vec2 q,vec3 origin){
	float age = garden_time-origin.z;
	vec2 delta=q-origin.xy;
	float d=length(delta)+.0001;
	float e=(d-age*.39);
	float ring=sin(54.*e)*exp(-44.*e*e)*smoothstep(0.,.12,age)*(1.-smoothstep(.31,1.42,age));
	return vec3(delta/d*ring,ring);
}

void vertex(){
	vec3 p = (MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float t = garden_time;
	vec3 rings=ripple(p.xz,ripple_a)+ripple(p.xz,ripple_b)+ripple(p.xz,ripple_c);
	vec2 center = p.xz-vec2(8.);
	float d=length(center);
	float a=atan(center.y,center.x);
	vec2 w=vec2(6.3*p.x+3.7*p.z-1.49*t,9.6*p.z-4.3*p.x+1.83*t);
	float arrival=smoothstep(0.,.32,t-began);
	foam=impact>.0 ? exp(-280.*pow(abs(d-impact),2.))*arrival : .0;
	float g=sin(55.*(d-impact)-7.3*t)*foam;
	float lean=mix(.4,1.,pond);
	float h=(sin(w.x)+sin(w.y)*.66)*.0042*lean+g*.006+rings.z*.006;
	VERTEX.y+=h;
	point=p+vec3(0.,h,0.);
	amplitude=h;
	ripple_n=rings.xy*.107+normalize(center+.0001)*.102*g;
}

float distance_below(vec2 uv,mat4 inv){
	float z = textureLod(depth,uv,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		z = 2.*z-1.;
	#endif
	vec4 pos=inv*vec4(uv*2.-1.,z,1.);
	return -pos.z/pos.w;
}

// Walk a reflected ray in view space. The screen copy only contains opaque
// geometry. Thin occluders and rays leaving the picture fade towards the sky.
vec4 bank_echo(vec3 start, vec3 dir, mat4 proj,mat4 inv) {
	float low=.025;
	float high=.0;
	vec2 uv=vec2(.0);
	float gap=-1.;
	for(int j=0;j<14;++j){
		float i=float(j);
		high=.064+i*(.065+.024*i);
		vec3 probe=start+high*dir;
		if (probe.z>-.08) return vec4(.0);
		vec4 clip=proj*vec4(probe,1.);
		uv=clip.xy*(.5/clip.w)+.5;
		if(max(abs(uv.x-.5),abs(uv.y-.5))>=.498) return vec4(.0);
		gap=-probe.z-distance_below(uv,inv);
		if(gap>.0) break;
		low=high;
	}
	if (gap<=.0) return vec4(.0);
	for(int j=0;j<4;++j){
		float k=(low+high)*.5;
		vec3 probe=start+dir*k;
		vec4 clip=proj*vec4(probe,1.);
		vec2 q=clip.xy*(.5/clip.w)+.5;
		float g=-probe.z-distance_below(q,inv);
		if(g>=.0) { high=k; uv=q; gap=g; }
		else low=k;
	}
	float edge=max(abs(uv.x-.5),abs(uv.y-.5));
	float weight=(1.-smoothstep(.404,.499,edge))*
		(1.-smoothstep(.044,.21,gap))*smoothstep(.031,.19,high);
	// A patch of rippled water sees a small cone of light, especially from
	// distant leaves. This keeps their silhouettes without a glittery fringe.
	vec2 cone=vec2(.0007+.0008*high,0.);
	vec3 tint=textureLod(scene,uv,0.).rgb*.4;
	tint+=.15*(textureLod(scene,uv+cone,.0).rgb+textureLod(scene,uv-cone,.0).rgb+
		textureLod(scene,uv+cone.yx,.0).rgb+textureLod(scene,uv-cone.yx,.0).rgb);
	return vec4(tint,weight);
}

void fragment(){
	if(radius>0. && distance(point.xz,vec2(8.))>radius) discard;
	vec2 p=point.xz;
	float t=garden_time;
	vec2 w=vec2(6.3*p.x+3.7*p.y-1.49*t,9.6*p.y-4.3*p.x+1.83*t);
	vec2 drift=vec2(cos(w.x)*.034-cos(w.y)*.016,cos(w.x)*.02+cos(w.y)*.036);
	vec2 fine=vec2(sin(p.x*23.+t*2.+sin(w.y)),cos(31.*p.y-t*2.3+sin(w.x*1.54)));
	vec2 chop=vec2(sin(38.*p.y+t+6.*p.x),sin(41.*p.x+2.*t-13.*p.y));
	vec2 n=drift+ripple_n+.018*fine+.009*chop;
	vec3 normal=normalize(vec3(-n.x,1.,-n.y));
	vec3 eye=normalize(CAMERA_POSITION_WORLD-point);
	vec3 ray=reflect(-eye,normal);
	float below=distance_below(SCREEN_UV,INV_PROJECTION_MATRIX)+VERTEX.z;
	float path=clamp(below,0.,1.25);
	vec2 distort=(VIEW_MATRIX*vec4(n.x,0.,n.y,0.)).xy;
	vec2 shift=distort*.11*smoothstep(.0,.07,path)*min(2.,5./max(.1,-VERTEX.z));
	vec2 uv=SCREEN_UV+shift;
	if(distance_below(uv,INV_PROJECTION_MATRIX)+VERTEX.z<0.) uv=SCREEN_UV;
	vec3 bed=textureLod(scene,uv,0.).rgb;
	float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
	float sun=max(0.,dot(ray,sun_dir));
	float key_sparkle=pow(sun,167.)*.18+pow(sun,912.)*1.52;
	float sheen=pow(max(0.,dot(ray,normalize(vec3(-.44,.56,-.74)))),355.)*.072;
	float caustic=smoothstep(.007,.013,amplitude)*smoothstep(.42,1.,.5+.3*fine.y+.26*chop.x);
	vec3 sky=mix(vec3(.29,.56,.62),vec3(.58,.8,.97),.5+.48*sin(8.*ray.x+3.*ray.z));
	// The opaque scene is sampled only behind the interface. Tiny streams
	// need a much shorter optical distance than the pond.
	float wet=clamp(path*(pond>.5?1.05:2.85),0.,1.);
	vec3 absorption=exp(-wet*vec3(3.25,1.37,.91));
	vec3 ambient=mix(vec3(.075,.139,.268),vec3(1.),day);
	vec3 shallows=mix(vec3(.066,.55,.52),vec3(.015,.25,.32),wet);
	vec3 body=bed*absorption+shallows*ambient*(1.-absorption);
	vec3 reflected=sky*ambient;
	float coverage=.0;
	if(pond>.5 && reflect_bank && ray.y>.016 && path>.014) {
		vec2 lobe=drift+ripple_n+.008*fine+.004*chop;
		vec3 echo=reflect(-eye,normalize(vec3(-lobe.x,1.,-lobe.y)));
		vec4 hit=bank_echo(VERTEX,(VIEW_MATRIX*vec4(echo,0.)).xyz,PROJECTION_MATRIX,INV_PROJECTION_MATRIX);
		coverage=hit.a;
		reflected=mix(reflected,hit.rgb,coverage);
	}
	float fresnel=clamp(.069+coverage*.15+.57*rim,.0,.85);
	body=mix(body,reflected,fresnel);
	// Subtle capillary line laps the bank, broken by ripples and the pebbles.
	float edge=(1.-smoothstep(.0,.034+.011*sin(9.*p.x+6.*p.y+t),path))*(.25+.17*fine.y);
	vec3 glitter=(vec3(1.,.93,.67)*(key_sparkle+caustic*.42)+sheen+edge)*ambient;
	float splashes=max(0.,foam*(.19+.34*sin(45.*p.x+7.*t)*cos(33.*p.y-9.*t)));
	ALBEDO=body+glitter+vec3(.54,.95,1.)*(.31+.69*day)*(splashes+.05*(1.-pond)+max(abs(ripple_n.x),abs(ripple_n.y))*.74);
	ALPHA=.982;
}
