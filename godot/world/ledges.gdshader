shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform sampler2D roots:filter_nearest,repeat_disable;
uniform sampler2D supply:filter_nearest,repeat_disable;
uniform sampler2D earth: filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D turf: filter_linear_mipmap_anisotropic,repeat_enable;
uniform float origin;
uniform float span;
#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
varying vec3 pos;
varying vec3 outward;
void vertex(){
	pos=VERTEX;
	outward=NORMAL;
}
void fragment(){
	vec2 q=pos.xz;
	float h=pos.y;
	float down=COLOR.r;
	float fold=COLOR.g;
	vec3 n=normalize(outward);
	float crown=smoothstep(.07,.74,n.y);
	vec4 root=texture(roots,(UV-origin)/span);
	vec4 wet=texture(supply,(UV2-origin)/span);
	float active=root.y*smoothstep(.0,.647,garden_time-root.x);
	float pool=smoothstep(.027,.725,wet.x)*wet.z;
	float water=pool*(1.-smoothstep(1.02,3.389,length(q-UV2)));
	vec2 uv=vec2(q.x+.936*q.y,h);
	vec2 stone=uv+vec2(h*.16,.133*sin(uv.x*1.67)+.081*cos(uv.x*2.814));
	stone.y+=q.y*.217-.241*q.x;
	float beds=noise(stone*vec2(1.236,2.44));
	float large=noise(stone*.88+.053*beds);
	float edge=noise(stone*7.63+.76*beds);
	float fine=noise(stone*38.93+.63*edge);
	float grain=noise(stone*71.1);
	vec3 loam=texture(earth,stone*.57).rgb;
	float wrinkle=sin(10.51*stone.y+1.4*edge+2.6*beds);
	float upper=1.-smoothstep(.0,.217+edge*.226,down);
	float dark=1.-smoothstep(.11,.637,fold+.143*beds);
	// Sandstone laid down in beds. Hard beds stand proud, soft ones wear back,
	// and upright cracks break each bed into its own row of blocks.
	float px=length(fwidth(pos));
	float near=1.-smoothstep(.006,.03,px);
	float mid=1.-smoothstep(.02,.09,px);
	float level=h*2.5+1.1*sf_noise(pos*vec3(.45,.2,.45))+.34*sf_noise(pos*1.9)+.1*sf_noise(pos*7.);
	float bed=floor(level);
	float inbed=fract(level);
	float kind=grain_cell(vec3(bed,3.1,7.7));
	float sill=mix(1.,smoothstep(.0,.16,inbed)*(1.-smoothstep(.88,1.,inbed)),smoothstep(.2,.55,sf_noise(pos*vec3(1.3,.4,1.3)+bed)));
	float run=(uv.x+.5*sf_noise(pos*vec3(1.7,2.3,1.7))+.12*sf_noise(pos*9.))*mix(.45,1.15,kind)+kind*9.;
	float block=grain_cell(vec3(floor(run),bed,1.7));
	// Only some cracks go right through, and most fade out on the way down.
	float side=floor(run+.5);
	float split=step(.45,grain_cell(vec3(side,bed,5.3)))*smoothstep(.15,.5,sf_noise(vec3(side*3.1,h*2.3,bed)));
	float joint=mix(1.,smoothstep(.0,.05,abs(run-side)),split);
	float face=1.-smoothstep(.25,.75,n.y);
	float cracks=mix(1.,min(sill,joint),face);
	float lumps=sf_noise(pos*5.3);
	float grit3=sf_noise(pos*47.);
	float pits3=smoothstep(.8,.95,sf_noise(pos*vec3(38.,55.,38.)+lumps*3.))*near*smoothstep(.4,.65,sf_noise(pos*3.3));
	vec3 cut=mix(vec3(.63,.44,.33),vec3(.93,.73,.55),clamp(.16+.62*kind+.34*(lumps-.5)+.2*(block-.5),0.,1.));
	cut=mix(cut,mix(vec3(.8,.56,.41),vec3(.9,.7,.52),large),1.-face);
	cut*=.86+.2*loam+.12*(grit3-.5)*near+.1*fine;
	cut*=mix(1.,.7,(1.-cracks)*mid*.9);
	cut*=1.-.12*pits3;
	// Rain has run down from the lip and left pale and dark streaks.
	float streak=sf_noise(vec3(pos.x*7.,h*.55,pos.z*7.));
	cut*=mix(1.,mix(.86,1.09,smoothstep(.3,.7,streak)),face*(.3+.5*mid));
	cut=mix(cut,vec3(.95,.77,.58)*(.9+.14*grit3),upper*.3+.36*COLOR.b);
	cut*=1.-.1*dark;
	float moss=max(water*.93,active);
	float spray=moss*(.18+.389*crown+.408*upper)+water*(.637*large+.326*beds+.446*down);
	float falloff=1.-smoothstep(.02,.393+.196*beds,down);
	float seam=.41*edge+.24*grain+.202*beds+.148*large;
	float coat=smoothstep(.62,.966,spray+.17*active*falloff+.504*seam-.184);
	coat=max(coat,active*smoothstep(.623,.884,seam+.226*falloff+.023*wrinkle));
	float speckle=sin(123.3*stone.x+4.513*fine+stone.y*62.1)*.038;
	vec3 greenery=mix(vec3(.194,.277,.124),vec3(.618,.728,.212),.26*large+.332*edge+.128*grain+.211*crown+.18*fine);
	// Moss grows in soft cushions that light and shade one another.
	float tuft=sf_noise(pos*21.)*.6+sf_noise(pos*64.)*.4;
	greenery=mix(vec3(.078,.14,.036),vec3(.32,.43,.105),smoothstep(.2,.8,tuft)*.75+.2*crown);
	greenery*=.753+.289*texture(turf,stone*.55).rgb+.12*grit3;
	greenery*=mix(vec3(1.),season_green,.61);
	vec3 stone_wet=cut*mix(vec3(1.),vec3(.57,.694,.72),water*(.356+.54*down));
	vec3 col=mix(stone_wet,greenery,coat);
	float snow=weather_outside.z*smoothstep(.268,.69,n.y+.33*(fine-.5));
	ALBEDO=mix(col,vec3(.873,.922,.986),snow);
	float damp=max(water*down,weather_outside.x);
	ROUGHNESS=mix(.938,.437,damp*(1.-coat*.83));
	SPECULAR=.22+.22*damp;
	vec3 normal=normalize(n+vec3((edge-.5)*.141,.076*wrinkle+.066*(grain-.45),(fine-.5)*.118));
	NORMAL=normalize(mat3(VIEW_MATRIX)*normal);
	float height=(cracks*.03+(kind*.6+lumps*.8+block*.5)*.022*face)*mid+(grit3*.0035-pits3*.006)*near;
	NORMAL=sf_relief(NORMAL,VERTEX,height*(1.-.7*coat)+tuft*.011*coat*near);
	ALBEDO=to_light(ALBEDO);
}
