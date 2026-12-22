shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "res://garden/pigment.gdshaderinc"
#include "res://garden/grain.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
#include "res://world/damp.gdshaderinc"
#include "res://world/orbits.gdshaderinc"
global uniform float garden_time;
#include "res://water/light.gdshaderinc"
uniform sampler2D supply: filter_nearest,repeat_disable;
uniform sampler2D roots: filter_nearest,repeat_disable;
uniform sampler2D earth: filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D brick: filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone: filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D turf: filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D silt: filter_linear_mipmap_anisotropic,repeat_enable;
uniform float origin=-96.;
uniform float span=208.;
uniform float green=0.;
uniform float rain=0.;
uniform float frost=0.;
uniform vec3 grass_hue=vec3(1.);
varying vec3 p;
varying vec3 face;

float hash(vec2 a){
	vec3 b=fract(vec3(a.xyx)*vec3(.1031,.103,.0973));
	b+=dot(b,b.yzx+33.33);
	return fract((b.x+b.y)*b.z);
}
float noise(vec2 a){ return grain_flat(a); }
void vertex(){
	p=VERTEX;
	face=NORMAL;
}
void fragment(){
	vec2 q=p.xz;
	vec4 changes=texture(roots,(UV2-origin)/span);
	float time=garden_time;
	float kind=round(UV.x);
	float fleck=noise(q*42.);
	float large=noise(q*.73);
	float age=time-changes.x;
	float radius=length(UV2-q);
	float pixel=clamp(.68*length(fwidth(q)),.002,.13);
	float live=max(green,changes.y*smoothstep(0.,.38,age-radius*.64+fleck*.111));
	float bank=step(12.5,kind);
	float splash=smoothstep(-4.05,-3.56,p.y);
	float dry=noise(q*8.1);
	float sedge=smoothstep(.39,.83,large*.75+dry*.25);
	vec3 colour;
	if(bank>.5 && kind<13.5) {
		// Weathered, wind-cut sandstone. Break up the layers in both axes.
		float seam=p.x+p.z+sin(dot(p.xz,vec2(.62,1.172)))*.57;
		vec2 a=vec2(seam,p.y);
		float grain=noise(a*vec2(1.4,.62))*.47+noise(a*vec2(3.2,1.6))*.37+noise(a*6.)*.16;
		float bedding=.5+.5*cos(6.*p.y+3.*grain+.61*sin(seam*2.3));
		vec3 wall=mix(vec3(.473,.335,.317),vec3(.967,.742,.512),grain*.84+bedding*.17);
		float top=1.-smoothstep(.0,.075+.14*grain,UV.y);
		float moss=top*(.84+.16*sin(11.*seam))*live;
		vec3 mineral=texture(earth,a*.267).rgb;
		colour=mix(wall*(.921+.251*mineral),vec3(.348,.531,.19)*(.71+grain*.58),moss);
		colour*=.64+.36*(1.-smoothstep(.76,1.,UV.y));
		vec3 axis=normalize(VIEW_MATRIX[0].xyz*face.x+VIEW_MATRIX[2].xyz*face.z);
		// A shallow broken relief has the same world phase on neighbouring spans.
		NORMAL=normalize(NORMAL+cross(axis,VIEW_MATRIX[1].xyz)*(.084*sin(seam*7.+grain*6.)+.053*sin(seam*22.+p.y)));
	} else {
		// Sample the nearest neighbour at the ragged edge, leaving no hard
		// join when a second patch grows beside the first.
		if(kind!=2. && kind<9.){
			vec2 delta=q-UV2;
			vec2 edge=abs(delta);
			vec2 side=edge.x>edge.y?vec2(sign(delta.x),0.):vec2(0.,sign(delta.y));
			float tufts=.56*dry+.27*fleck+.17*noise(q*16.1);
			float border=max(edge.x,edge.y)-.5;
			if (border>-.228) {
				vec4 around=texture(roots,(UV2+side-origin)/span);
				float there=around.y*smoothstep(.0,.414,time-around.x-length(delta-side)*.64);
				float join=smoothstep(-.195,.195,border+(tufts-.5)*.376);
				float scatter=smoothstep(-.195,.195,border-(tufts-.5)*.376);
				live=mix(live,there,there>live?scatter:join);
			}
		}
		vec3 clay=texture(earth,q*.289).rgb;
		vec3 worn=texture(brick,q*.263).rgb;
		// Glazed limestone, with warm patches left by the old seals.
		vec3 pavement=texture(stone,q*.5).rgb;
		float wash=.914+.046*dry+.106*large;
		vec3 tone=mix(vec3(.728,.587,.49),vec3(.84,.755,.67),noise(q*.477));
		pavement*=tone*wash;
		pavement=mix(pavement,pavement*vec3(.739,.68,.602),.538*smoothstep(.36,.61,dry*.536+.464*large));
		// The same turf as the park: dark at the roots, warmer where it is worn,
		// and clumped, so the far lawn matches the blades that grow near by.
		float clump=noise(q*5.3+dry);
		vec3 lawn=texture(turf,q*.627).rgb*mix(vec3(.55,.66,.42),vec3(.84,.8,.5),smoothstep(.2,.8,.6*large+.4*dry));
		lawn*=(.74+.36*clump+.16*fleck)*grass_hue;
		vec3 bed=texture(silt,q*.256).rgb;
		vec3 grit=mix(clay,worn,.12)*vec3(1.06,.93,.87);
		float line=sin(q.y*23.+q.x*7.+sin(q.x*6.)*.98+3.*large)*.5+.5;
		vec3 sand=mix(vec3(.79,.575,.36),vec3(.95,.765,.555),large*.63+dry*.27+line*.096);
		sand*=.843+.138*bed+.08*clay+.161*fleck;
		if(kind==3. || kind==14. || kind==12. || kind==8. || (kind==11. && p.y< -3.4)){
			vec3 wet=vec3(.56,.62,.71)*sand;
			float shore=smoothstep(-3.79,-3.585,p.y+.044*sin(q.x*7.+time*1.38)+(.13*dry-.066));
			colour=mix(wet,sand,shore)*(.8+.2*splash);
			colour=mix(colour,lawn,live*shore*(.53+.47*sedge));
		} else if(kind>=9.){
			vec4 stream=texture(supply,(UV2-origin)/span);
			float deep=smoothstep(.012,.317,stream.r)*stream.b;
			vec3 sandbed=mix(bed,sand*.862,.166+.32*large+.317*deep)*(.837+.168*dry+.178*fleck);
			vec2 refract_pos=q+vec2(.018*cos(9.*q.y-time),.023*sin(q.x*6.7+time));
			float caustic=caustic_net(refract_pos,time*1.08);
			colour=mix(sandbed,(sandbed*vec3(.676,.88,.91)+vec3(.251,.34,.195)*caustic*weather_outside.w),deep);
		} else if(kind==2. && q.x>=-16.&&q.x<16. && q.y>15. && q.y<45.){
			// Splintered slats in the salt. Darker end grain, paired brass nails.
			vec2 plank=vec2(q.x+mod(floor(q.y*5.),2.)*.5,q.y*5.);
			vec2 uv=fract(plank);
			vec2 id=floor(plank);
			float ring=noise(q*vec2(3.2,76.));
			float band=sin(uv.y*41.+4.*noise(q*vec2(2.,19.))+.8*sin(q.x*3.));
			vec3 timber=mix(vec3(.43,.221,.111),vec3(.88,.545,.264),hash(id)*.54+.095*band+.28*ring+.09*fleck);
			timber *= .96+.086*dry;
			vec2 bevel=min(uv,1.-uv);
			float slot=min(bevel.x*5.,bevel.y);
			float nail=1.-smoothstep(.011,.022,length((bevel-vec2(.077,.233))*vec2(1.,.2)));
			timber=mix(timber,vec3(.292,.198,.126),nail);
			float plank_mass=smoothstep(.0,.048,slot);
			colour=mix(timber*.397,timber*(1.+.21*(1.-smoothstep(.05,.093,slot))),plank_mass);
			float salt=pow(max(.0,.73*large+.27*fleck),3.)*.415;
			colour=mix(colour,sand,salt);
			colour=mix(colour,lawn,((1.-plank_mass)*.74+.18)*live);
		} else if(kind==0. || kind==2. || kind==7.){
			vec3 block=mix(worn,grit,smoothstep(.42,.74,large*.63+.37*dry)*.43);
			colour=mix(block,kind==2.?pavement:mix(pavement,lawn,.127),live);
		} else {
			colour=mix(grit,lawn*(.81+.25*large+.078*dry),live);
		}
		// Clods and grit in bare ground, tufts in the lawn. Both catch the sun.
		float close=1.-smoothstep(.006,.03,length(fwidth(q)));
		// Slabs and boards are flat, with only a fine grain of their own.
		float loose=(kind==0.||kind==2.||kind==7.||(changes.z>.5&&changes.z<2.5))?0.:1.;
		if(face.y>.5) NORMAL=sf_relief(NORMAL,VERTEX,(mix(dry*.012+fleck*.005,clump*.014+fleck*.009,live)*loose+sf_noise(p*95.)*mix(.0004,.0016,loose))*close);
		if(face.y>.5) NORMAL=sf_dark(NORMAL,VERTEX,colour,.0055);
		if(changes.z>0.){
			if(changes.z>4.5) colour=sand;
			else if(changes.z>3.5) colour=mix(colour,lawn,.985);
			else if(changes.z>2.5) colour=mix(colour,clay,.98);
			else if(changes.z>1.5){
				float tar=.13+.041*dry+.034*fleck;
				colour=vec3(tar,tar*.978,tar*.965);
			} else colour=mix(colour,pavement,.97);
		}
		vec3 inlay=vec3(.0);
		vec2 offset=q-vec2(65.,5.);
		if(changes.z<.5 && face.y>.654 && abs(length(offset)-4.68)<.47){
			float repaired=changes.y*smoothstep(.0,.786,age-radius*.639);
			colour=plaza_dial(colour,offset,repaired,dry,pixel,inlay);
		}
		vec2 summit=q-vec2(61.,-65.);
		if(changes.z<.5 && p.y>15.4 && face.y>.654 && abs(length(summit)-3.15)<.637){
			float repaired=changes.y*smoothstep(.0,.786,age-radius*.639);
			colour=star_map(colour,summit,repaired,dry,pixel,time,inlay);
		}
		float water=max(changes.w,rain*.57);
		colour*=1.-water*.19;
		colour=mix(colour,vec3(.85,.907,.965),frost*smoothstep(.33,.57,dry*.41+large*.59));
		EMISSION=vec3(.62,.43,.076)*exp(-16.*abs(age-.27-radius*.65))*live+inlay*(1.-frost);
	}
	float rough;
	ALBEDO=wet_surface(p.xz,colour,smoothstep(.34,.86,face.y),dry,large,VIEW,mat3(VIEW_MATRIX),garden_time,rough);
	ROUGHNESS=min(rough,.915-.355*changes.w);
	SPECULAR=.086+.458*weather_outside.x;
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
