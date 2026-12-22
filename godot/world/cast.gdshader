shader_type spatial;
#include "res://garden/pigment.gdshaderinc"
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
// Opaque castings batched by Fabricate. UV holds roughness and metal.
// Age and dirt follow the fitting, snow and rain follow the sky.
global uniform vec4 weather_outside;
uniform float age = .4;
varying vec3 p;
varying float slope;

void vertex(){
	p=VERTEX;
	slope=(MODEL_NORMAL_MATRIX*NORMAL).y;
}
void fragment(){
	vec2 q=p.xz+vec2(.57,-.817)*p.y;
	float grain=noise(q*139.);
	float flakes=noise(q*21.2+vec2(.3,p.x));
	float stain=noise(q*4.53);
	float flake=smoothstep(.61,.74,flakes*.656+grain*.196+stain*.148);
	float metal=smoothstep(.18,.47,UV.y);
	float rust=flake*(.34+.57*metal)*age;
	float depth=1.-smoothstep(-.07,.26+.108*stain,p.y);
	float rain=weather_outside.x;
	float frost=smoothstep(.15,.847,slope)*smoothstep(.274,.923,weather_outside.z*.91+stain*.286);
	vec3 worn=COLOR.rgb*(.784+.14*grain+.11*stain+.076*flakes);
	vec3 oxide=mix(vec3(.38,.176,.037),vec3(.038,.243,.201),metal);
	vec3 c=mix(worn,oxide,rust)*(1.-age*depth*.67);
	c*=1.-rain*(.1+.24*max(.0,slope));
	ALBEDO=mix(c,vec3(.87,.92,.99),frost*.97);
	float aged=.0;
	vec3 facing=NORMAL;
	weathered(ALBEDO,aged,facing,VERTEX,p,vec3(0.,1.,0.),.37,1.);
	NORMAL=facing;
	ROUGHNESS=clamp(UV.x-.287*rain+.116*grain+.19*rust-.12*metal+.49*frost,.28,.91);
	METALLIC=UV.y*(1.-frost)*(1.-.944*rust);
	ALBEDO=to_light(ALBEDO);
}
