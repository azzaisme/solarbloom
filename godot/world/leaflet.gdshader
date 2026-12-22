shader_type spatial;
render_mode cull_disabled, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
uniform bool quiet;
uniform bool beacon;
uniform sampler2D ink_map : filter_linear_mipmap, repeat_disable;
uniform vec2 spot;

varying float glow;
// A pin through the fold keeps the upper edge still. The weather can lift
// either of the two lower corners, as if the page wanted to turn.
void vertex(){
	vec3 loc=MODEL_MATRIX[3].xyz;
	float phase=loc.x*47.+loc.z*8.;

	float t=quiet?1.2:garden_time;
	float flutter=.165+.5*weather_outside.y+.198*sin(phase+t*2.);
	float wind=.48+.34*sin(t*3.78-UV.y*2.+phase)+.16*sin(t*5.+UV.x*4.);
	float lift=UV.y*UV.y*UV.y;
	float turn=sin(UV.x*8.+phase+wind)*.0028+abs(UV.x-.55)*.011;
	VERTEX.z+=turn*UV.y+lift*(.008+.019*UV.x+.071*wind*flutter);
	VERTEX.y+=lift*(.004+.013*UV.x+.019*wind*flutter);
	VERTEX.x+=lift*.009*wind;
	NORMAL=normalize(NORMAL+vec3(.09*cos(8.*UV.x+phase),lift*(.44+wind*flutter),.0));
	glow=beacon ? .812+.187*sin(t*3.) : .0;
}
float stroke(float d,float width,float aa){
	return 1.-smoothstep(width-aa,width+aa,abs(d));
}
// A two-leaf signature, pressed into every sheet.
float signet(vec2 p,float aa){
	float ink=stroke(p.x+.084*sin(10.*p.y),.061,aa)*(1.-smoothstep(.13,.33,abs(p.y-.15)));
	vec2 leaf=p;
	leaf.y+=.08;
	leaf.x=abs(leaf.x)-.29;
	leaf.y+=leaf.x*.66;
	float r=length(leaf*vec2(3.37,6.87));
	ink+=1.-smoothstep(1.-aa*3.,1.+aa*3.,r);
	return clamp(ink,.0,1.);
}
void fragment(){
	vec2 p=UV;
	float aa=clamp(.6*length(fwidth(p)),.0018,.24);
	float fibre=noise(p*vec2(76.,246.));
	float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
	float wear=1.-smoothstep(-.056,.183,edge+.064*noise(p*17.1));
	vec3 vellum=vec3(1.,.895,.653)*(.9+fibre*.136);
	vellum=mix(vellum,vec3(.672,.362,.118),wear*.483);
	vellum*=.978+.022*cos(6.283*p.y*3.);

	vec2 q=p-.5;
	float seal=signet((p-vec2(.5,.146))*6.33,aa*4.53);
	float border=stroke(edge-.041,.0037,aa);
	float rule=stroke(p.y-.213,.003,aa)*(1.-smoothstep(.313,.33,abs(q.x)));
	// Atlas generated once from the very same notebook used in the pause menu.
	vec2 cell=vec2(1./6.,1./4.);
	float words=texture(ink_map,cell*(spot+p)).r;
	words*=1.-smoothstep(.009,.036,aa);
	float ink=max(seal,max((border+rule)*.75,words*.9));
	vec3 lead=mix(vec3(.258,.154,.094),vec3(.094,.32,.231),seal);
	ALBEDO=mix(vellum,lead,clamp(ink,.0,1.));
	ROUGHNESS=.91;
	EMISSION=glow*(vec3(.79,.49,.147)*(.254+.891*seal+.567*border));
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
