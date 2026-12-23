shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
global uniform vec4 weather_outside;
uniform float power=0.;
uniform vec3 tint : source_color =vec3(.18,.55,.55);
varying vec3 pos;
varying vec3 front;

void vertex(){
	pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	front=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}

void fragment(){
	vec3 v=normalize(CAMERA_POSITION_WORLD-pos);
	vec3 r=reflect(-v,front);
	float day=weather_outside.w;
	float light=power*(1.-smoothstep(.08,.55,day));
	// A shallow interior for each bay. Cloth shades, the sill and the
	// mullions sit behind the glass so the reflections slide over them.
	vec2 offset=vec2(dot(v,cross(vec3(0.,1.,0.),front)),v.y);
	float angle=clamp(dot(v,front),0.,1.);
	vec2 q=UV-offset*.227/max(.37,angle);
	vec2 edge=min(q,1.-q);
	float room=smoothstep(-.063,.033,min(edge.x,edge.y));
	float curtain=(1.-smoothstep(.18,.322,edge.x))*(.544+.136*sin(q.x*91.+COLOR.r*9.));
	float shutter=step(.81,COLOR.r)*smoothstep(.26,.779,q.y)*(.31+.171*cos(q.y*75.));
	float grime=noise(pos.xz*1.61+pos.y*vec2(.291,1.));
	float wet=weather_outside.x;
	float panes=min(UV.x,min(1.-UV.x,min(1.-UV.y,UV.y)));
	float margin=smoothstep(.0,.054,panes);
	vec3 glow=vec3(1.,.524,.149)*light*smoothstep(.27,.59,COLOR.r);
	vec3 ambient=mix(to_paint(tint)*vec3(.172,.25,.382),to_paint(tint),.18+.49*room+.162*COLOR.g);
	ambient=mix(ambient,vec3(.58,.472,.255),room*(curtain*.62+shutter)*(.36+power*.51));
	float cloud=noise(r.xz*8.1+r.yy*4.7);
	float haze=smoothstep(-.153,.38,r.y+cloud*.161);
	vec3 sky=mix(vec3(.089,.159,.114),vec3(.33,.659,.859)+vec3(.24,.153,.039)*cloud,haze);
	sky+=smoothstep(.57,.723,cloud)*.276*haze;
	float fresnel=pow(1.-angle,3.);
	vec3 face=mix(ambient,sky,.167+.318*fresnel+.137*power);
	vec3 glass=mix(face,vec3(.278,.219,.149),(.292+.277*grime)*(1.-power));
	ALBEDO=glass*mix(.752,1.,margin)*(.812+.223*grime+.14*power);
	EMISSION=(sky*.14*day+.036*sky+glow*(.253+room*(.6-curtain*.4-shutter*.34)))*margin;
	// From across the island the glass is a pale mirror of the sky.
	float afar=smoothstep(38.,85.,distance(CAMERA_POSITION_WORLD,pos))*day;
	vec3 bright=mix(vec3(.4,.66,.72),vec3(.72,.9,.92),clamp(.25+.5*q.y+.45*(COLOR.r-.5)+.3*(cloud-.5),0.,1.));
	ALBEDO=mix(ALBEDO,bright*mix(.7,1.,margin),afar*.8*(.2+.8*power));
	// Years of soot, and panes that are simply gone.
	float gone=step(.68,fract(COLOR.r*7.31+COLOR.g*3.17));
	vec3 filth=mix(vec3(.24,.21,.18),vec3(.4,.31,.23),noise(pos.xz*2.3+pos.y*vec2(1.7,.6)));
	ALBEDO=mix(ALBEDO,mix(filth,vec3(.035,.032,.03),gone),(1.-power)*.86);
	ROUGHNESS=clamp(.421+.256*grime-.28*power-wet*.06,.17,.77);
	METALLIC=.18;
	SPECULAR=.368;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
