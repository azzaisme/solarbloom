shader_type spatial;
render_mode cull_disabled, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform float stems=1.;
uniform float opening=-100.;
// How far strong orange has weathered to brown.
uniform float weathering=0.;
varying float growing;
varying float leaf;
varying float backlight;
varying vec3 solid;
void vertex(){
	vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	solid=p;
	// The runners closest to the spring come into leaf first. Follow
	// the wood from the ground up, leaving the old weave in silhouette.
	float birth=opening+length(p.xz-vec2(8.))*0.154+max(.0,p.y)*.99+.117*cos(p.x*9.+p.z*6.);
	growing=clamp((garden_time-birth)*1.367,.0,1.);
	leaf=stems*smoothstep(.021,.13,COLOR.g-COLOR.r);
	float gust=sin(dot(p.xz,vec2(1.2,.7))-garden_time*1.8);
	VERTEX.xz+=vec2(.022,.014)*(gust*(1.+weather_outside.y)+weather_outside.y)*leaf*clamp(p.y,.0,1.);
	backlight=smoothstep(.02,1.37,p.y);
}
void fragment(){
	if(growing<.999 && growing<=fract(sin(dot(floor(FRAGCOORD.xy),vec2(5.27,16.886)))*8321.)) discard;
	// Solarbloom's generator writes linear light into its colour attributes.
	vec3 col=COLOR.rgb;
	if(true) col=pow(max(col,vec3(.0)),vec3(.45455));
	float raw=smoothstep(.16,.4,col.r-col.b)*weathering;
	col=mix(col,vec3(.52,.36,.26)*(.55+dot(col,vec3(.35,.45,.2))),raw*.8);
	col*=mix(.86,1.,backlight);
	col+=vec3(.333,.17,.046)*(1.-growing);
	ALBEDO=col*mix(vec3(1.),season_green,leaf);
	float cap=smoothstep(.3,.78,dot(NORMAL,mat3(VIEW_MATRIX)*vec3(0.,1.,0.)));
	ALBEDO=mix(ALBEDO,vec3(.88,.913,.96),weather_outside.z*cap*.914);
	if(leaf<.4){
		float aged=.8;
		vec3 facing=NORMAL;
		weathered(ALBEDO,aged,facing,VERTEX,solid,vec3(0.,1.,0.),.47,1.);
		NORMAL=facing;
	}
	NORMAL=normalize(NORMAL+vec3(.0,.3,.0)*leaf);
	EMISSION=col*(.043+leaf*(.094+.096*backlight));
	ROUGHNESS=.945;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
