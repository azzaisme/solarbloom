shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
uniform sampler2D scene : hint_screen_texture, filter_linear, repeat_disable;
uniform float day;
uniform vec3 sun_dir;
uniform float fall;
uniform float run;
uniform float width;
uniform float seed;
uniform float volume;
uniform float advance;
#include "res://water/noise.gdshaderinc"
varying vec3 pos;
varying vec3 axis;
varying vec3 tangent;
varying float parcel;
varying float broken;
varying float fluting;

void vertex(){
	// UV.y is flight time, not distance. A free jet has a horizontal
	// tangent where it leaves the pool and falls g*t²/2 afterwards.
	float u=UV.y*1.365-.287;
	parcel=u;
	float d=max(.0,u);
	float x=(UV.x-.5)*width;
	float t=garden_time;
	float life=sqrt(fall*.204);
	float advect=u*life-t;
	float ripple=noise(vec2(x*7.+seed,advect*5.6));
	float crest=noise(vec2(x*3.8+seed,advect*2.4));
	float drift=.044*sin(6.8*x+seed)+.043*cos(5.8*x+3.*advect);
	float stream=.052*sin(x*13.1+seed+1.6*d)+.031*sin(x*29.-d*4.+seed);
	float f=(.68+.32*volume)*(1.-.081*d);
	float side=sin(x*9.+t*5.2+seed)*.021+cos(3.2*x+u*4.+3.67*t)*.012;
	float gather=sin(d*3.47+x*6.+seed)*.026;
	float z=u*run;
	z+=d*((crest-.5)*.163+drift+stream)+.032*d*sin(x*44.+t*1.421);
	vec3 p=vec3(x*f+d*(side+gather),.002-fall*d*d,z);
	p.y+=.019*(ripple-.5)+.042*(crest-.49)*smoothstep(-.14,.22,u);
	p.z+=(ripple-.5)*.092*d;
	VERTEX=p;
	pos=(MODEL_MATRIX*vec4(p,1.)).xyz;
	axis=normalize(MODEL_MATRIX[0].xyz);
	tangent=normalize((MODEL_MATRIX*vec4(.0,run,2.*d*fall,.0)).xyz);
	broken=crest;
	fluting=ripple;
}
void fragment(){
	float t=garden_time;
	float u=parcel;
	float d=max(.0,u);
	float x=(UV.x-.5)*width;
	float life=sqrt(fall*.204);
	float f=u*life-t;
	float w=smoothstep(-.14,.435,u);
	vec2 q=vec2(x+.012*w*sin(u*6.+x*20.+seed),f);
	float l=noise(q*vec2(6.37,3.1)+seed);
	float v=noise(vec2(q.x*16.8+l*1.35,q.y*3.78+seed));
	float ridge=noise(vec2(q.x*43.+v*2.,q.y*5.81+seed));
	float fine=noise(vec2(q.x*118.+v+.33*l,q.y*11.21));
	float mist=noise(vec2(q.x*76.,q.y*32.+seed));
	float clear=1.-smoothstep(.597,.781,.38*broken+.29*fluting+.23*ridge+.278*v);
	float strand=1.-smoothstep(.40,.518,abs(UV.x-.5)+.095*(l-.42)+d*(.101*ridge-.039));
	float edge=smoothstep(-.27,-.019,u)*strand;
	edge*=1.-smoothstep(advance-.16,advance+.009,u+.114*(v-.69));
	float band=v*.42+l*.21+ridge*.31+fine*.24;
	float filaments=smoothstep(.52,.864,band+.204*d-.16*clear);
	float fizz=(.257*mist+.32*fine+.40*ridge+.391*v-.13);
	float entrain=smoothstep(.028,.936,d)*.57+smoothstep(.61,1.,d)*.36;
	float foam=smoothstep(.472,.88,fizz+.238*entrain);
	float aerated=clamp((w*.18+.57*entrain)*(.49+v*.531)+.324*foam+.38*filaments,.0,1.);
	vec3 slant=normalize(tangent+axis*((.431*(l-.48)+.583*(ridge-.48)+.23*(fine-.5))*(.23+.77*w)));
	vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
	float gleam=max(dot(reflect(-eye,slant),normalize(sun_dir)),0.);
	float rim=pow(max(0.,1.-abs(dot(slant,eye))),2.92);
	vec3 sky=mix(vec3(.146,.218,.317),vec3(1.),day);
	vec2 uv=SCREEN_UV+(.012+.017*w)*vec2(v-.5,(ridge-.53)*.24+fine*.21);
	vec3 behind=to_paint(textureLod(scene,uv,0.).rgb);
	vec3 glass=mix(vec3(.013,.298,.331),vec3(.067,.652,.601),.26+.753*l);
	vec3 body=mix(behind,sky*glass,.763+.21*rim);
	body+=sky*vec3(.311,.502,.583)*(.341*rim+.248*fluting);
	vec3 foam_color=mix(vec3(.476,.78,.836),vec3(.957,.97,.917),.26+.68*mist)*sky;
	vec3 col=mix(body,foam_color,aerated);
	col+=sky*vec3(.392,.65,.683)*filaments*fluting*.38;
	col+=vec3(1.,.926,.661)*day*(pow(gleam,60.)*.44+pow(gleam,371.)*.73);
	float fringe=1.-smoothstep(.37,.48,abs(UV.x-.5));
	float split=1.-smoothstep(.781,.978,clear*(1.-v))*(1.-fringe*.547)*w;
	ALBEDO=col;
	ALPHA=clamp(edge*split*(.838+.322*foam)*smoothstep(.001,.41,volume),.0,1.);
	ALBEDO=to_light(ALBEDO);
}
