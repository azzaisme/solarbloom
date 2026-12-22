shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"

global uniform float garden_time;
global uniform vec4 weather_outside;
uniform float hue=0.;
uniform bool carried=false;
uniform float before=1.;
uniform float after=1.;
uniform float touched=-100.;
varying vec3 p;
varying float up;
varying float flash;

void vertex(){
	p=VERTEX;
	up=(MODEL_NORMAL_MATRIX*NORMAL).y;
	float cut=UV.y+.0001;
	float start=step(cut,before);
	float end=step(cut,after);
	float motion=smoothstep(.0,.354,garden_time-touched-.061*max(.0,UV.y));
	float amount=mix(start,end,motion);
	flash=(start==end)?.0:sin(3.14159*motion);
	if(amount<.001){
		VERTEX=vec3(.0);
	}else if(start!=end){
		// Loose pieces leave their seats as the little pick-ups spring out.
		VERTEX.xz=mix(UV2,VERTEX.xz,amount);
		VERTEX.y=VERTEX.y*amount+(after<before?.249:.111)*flash;
	}
}
void fragment(){
	float tag=round(UV.x);
	vec2 coord=p.xz+vec2(.613,-.438)*p.y;
	float patina=noise(coord*8.18+hue);
	float grit=noise(coord*39.47+hue);
	float dust=noise(coord*149.3);
	float metal=tag==2.||tag==7.?1.:.0;
	vec3 base=COLOR.rgb;
	float wear=smoothstep(.542,.783,.42*grit+.38*patina+.2*dust);
	float wet=weather_outside.x;
	float edge=pow(1.-clamp(abs(dot(VIEW,NORMAL)),.0,1.),3.);
	if(tag==.0){
		float grain=noise(vec2(p.x*9.+p.y*1.38,p.y*133.+p.z*88.)+vec2(hue,.77*patina));
		base*=.74+.482*grain;
	}else if(metal>.5||tag==1.){
		vec3 stain=tag==2.?vec3(.032,.293,.234):vec3(.464,.141,.048);
		base=mix(base,stain,wear*(tag==2.?.772:.85));
	}else if(tag==15.||tag==9.||tag==10.){
		float strata=noise(vec2((coord.x+coord.y)*24.,31.*p.y+patina));
		base*=.674+.427*strata+.18*dust;
		base=mix(base,vec3(.728,.529,.319),wear*.327);
	}
	float shine=tag==8.||tag==17.?1.:.0;
	if(shine<.5){
		float r2=.8;
		vec3 n2=NORMAL;
		weathered(base,r2,n2,VERTEX,p,vec3(1.,.0,.0),fract(hue*.37),1.);
		NORMAL=n2;
	}
	float contact=carried?1.12:.613+.387*smoothstep(-.01,.197,p.y);
	vec3 c=base*(.729+.212*dust+.166*grit+.141*patina)*contact*(1.-wet*.159);
	float frost=carried?0.:smoothstep(.27,.8,up)*smoothstep(.27,.967,weather_outside.z*.819+.311*grit);
	ALBEDO=mix(c,vec3(.92,.947,.997),.926*frost);
	ROUGHNESS=clamp(.814-.434*metal-.576*shine-.268*wet+.15*wear+.228*frost,.191,.954);
	METALLIC=metal*(.59-.31*wear)*(1.-frost);
	EMISSION=vec3(1.,.518,.108)*.389*flash;
	if(carried) EMISSION+=c*(.171+.283*edge);
	if(shine>.5){
		float glimmer=fract(garden_time*.143+hue-(p.x+.74*p.y-.36*p.z)*.41);
		float sweep=smoothstep(.43,.48,glimmer)*(1.-smoothstep(.48,.515,glimmer));
		EMISSION+=mix(base,vec3(1.),.347)*(.737*edge+.736*sweep+(tag==17.?.55:.134))*(1.-frost);
	}
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
