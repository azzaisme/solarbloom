shader_type spatial;
render_mode cull_disabled,specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform sampler2D roots:filter_nearest,repeat_disable;
uniform float origin;
uniform float span;
uniform float breeze=.61;
uniform float snow=0.;
varying vec3 p;
varying vec3 facing;
void vertex(){
	facing=normalize(MODEL_NORMAL_MATRIX*NORMAL);
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float wind=sin(garden_time*1.868+p.x*.71+p.z*1.37)+.5*sin(garden_time*3.17+p.x*1.9+p.z*.83);
	VERTEX.x+=UV.x*UV.x*(.27+.32*wind)*breeze*(1.+weather_outside.y*1.113);
}
void fragment(){
	vec4 root=texture(roots,(floor(p.xz)+.5-origin)/span);
	float live=smoothstep(.17,1.64,garden_time-root.x);
	if(UV.y>.5){
		// A broken crust follows the crown of a rock, then runs down
		// towards the damp soil in the cracks. Use world-space grain.
		vec2 stone=vec2(p.x+.717*p.z,p.y+.817*p.z-.21*p.x);
		float speck=noise(stone*152.);
		float broad=noise(stone*5.+speck*.067);
		float ragged=noise(stone*33.+broad*.467);
		float seam=sin(49.*stone.y+1.911*broad+1.113*ragged);
		float upper=smoothstep(.07,.947,facing.y);
		float green=smoothstep(.287,.497,.354*upper+.386*broad+.218*ragged+.062*speck-.063)*live;
		vec3 rock=COLOR.rgb*(.792+.204*speck+.214*broad+.171*ragged+.047*seam);
		vec3 cover=mix(vec3(.082,.14,.037),vec3(.32,.41,.105),.529*ragged+.411*speck+.06*broad);
		cover*=mix(vec3(1.),season_green,.613);
		vec3 weathered=mix(rock,cover,green);
		weathered*=1.-weather_outside.x*.166;
		float powder=smoothstep(.236,.819,upper+.18*speck)*max(snow,weather_outside.z);
		ALBEDO=mix(weathered,vec3(.892,.916,.961),.947*powder);
		ROUGHNESS=.962-.31*weather_outside.x;
		vec3 n=normalize(facing+vec3(.199*(ragged-.5),.137*(speck-.5),.114*(broad-.5)));
		float close=1.-smoothstep(.005,.02,length(fwidth(p)));
		NORMAL=sf_relief(normalize(mat3(VIEW_MATRIX)*n),VERTEX,(sf_noise(p*9.)*.012+sf_noise(p*41.)*.004+green*sf_noise(p*66.)*.006)*close+sf_depth(ALBEDO,VERTEX,.01));
	}else{
	float grit=.021*sin(18.*p.y+4.*sin(p.x*7.)+3.*sin(11.*p.z));
	vec3 shade=COLOR.rgb*(1.+grit);
	float plant=step(.003,UV.x);
	shade=mix(shade,shade*mix(vec3(.723,1.17,.45),vec3(.59,1.24,.35),plant),live*(.44+.56*plant));
	ALBEDO=mix(shade*mix(vec3(1.),season_green,plant),vec3(.93,.918,.96),max(snow,weather_outside.z)*.69);
	ROUGHNESS=.943;
	}
	if(!FRONT_FACING) NORMAL=-NORMAL;
	ALBEDO=to_light(ALBEDO);
}
