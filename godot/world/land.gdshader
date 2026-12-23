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
// What each square becomes once restored (world/estate.gd). 0 is its own ground.
uniform sampler2D plan: filter_nearest,repeat_disable,hint_default_black;
// The roads' own curves (tools/streets.py): distance to the middle, dashes, the next road, half the width.
uniform sampler2D streets: filter_linear,repeat_disable,hint_default_white;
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
// A painted line, worn through in places. x is the distance from its middle.
float stripe(float x,float half_width,float soft){ return 1.-smoothstep(half_width-soft,half_width+soft,abs(x)); }
// Soft-edged patches with no grain of their own: turned and bent octaves, so
// no edge ever lines up with the grid the noise is made on.
float patchy(vec2 v){
	mat2 turn=mat2(vec2(.8,.6),vec2(-.6,.8));
	v+=.55*vec2(noise(v*1.3+4.1),noise(v*1.3+9.7));
	float n=.5*noise(v);
	v=turn*v*2.03+3.1; n+=.25*noise(v);
	v=turn*v*2.11+7.3; n+=.14*noise(v);
	v=turn*v*2.07+1.9; n+=.07*noise(v);
	v=turn*v*2.17+5.7; n+=.04*noise(v);
	return n;
}
// The dead city's streets and car parks, with sand blown over them.
vec3 city_ground(float code,vec2 q,vec3 slab,vec3 dust,float dry,float large,float fleck,float pixel,vec4 way){
	float soft=max(.012,pixel*.7);
	dust=mix(dust,vec3(.35,.25,.17),.55);
	vec3 tar=mix(vec3(.2,.19,.185),vec3(.31,.29,.27),.55*large+.3*dry)+.05*(fleck-.5);
	// Patches laid at different times, and cracks that wander between them.
	float patch_edge=noise(floor(q*.31+.5*sin(q.yx*.7))*3.7);
	tar*=.9+.2*patch_edge;
	float vein=abs(noise(q*.9+1.7*noise(q*.4))-.5);
	float crack=(1.-smoothstep(.0,.016+pixel*.12,vein))*smoothstep(.35,.6,large);
	vec3 paint=vec3(0.);
	float ink=0.;
	float off=way.r*4.;
	float wide=way.a*4.;
	float road=1.-smoothstep(wide-soft,wide+soft,off);
	if(road>.0){
		// Dashes down the middle, an edge line each side, and a crossing before each junction.
		float clear=smoothstep(.95,1.,way.b*4.);
		ink=stripe(off,.045,soft)*smoothstep(.45-soft,.45+soft,way.g)*clear;
		paint=vec3(.86,.68,.24);
		float side=stripe(off-wide+.16,.03,soft)*clear;
		if(side>ink){ ink=side; paint=vec3(.83,.8,.74); }
		float zebra=stripe(way.b*4.-.6,.27,soft)*step(1.,wide)*stripe(fract(off*2.)-.5,.27,soft*2.);
		if(zebra>ink){ ink=zebra; paint=vec3(.86,.83,.77); }
	} else if(code==4.){
		// Two rows of bays share a long line, with a lane between the pairs.
		float row=mod(q.y+1.,6.);
		float bay=stripe(fract(q.x/1.25)*1.25-.625,.032,soft)*step(row,4.);
		ink=max(bay,stripe(row-2.,.032,soft));
		paint=vec3(.85,.82,.75);
		float spill=smoothstep(.66,.8,noise(vec2(floor(q.x/1.25),floor(row/2.))*5.3+q*.8));
		tar*=1.-.3*spill*step(row,4.);
	}
	float worn=smoothstep(.25,.62,.55*dry+.45*fleck);
	vec3 c=mix(tar,paint,ink*mix(.42,.92,worn));
	c=mix(c,vec3(.1,.09,.085),crack*.8);
	if(code==6.){
		// A bank: dry earth and rubble, with slabs of old tarmac sliding down it.
		float lump=noise(q*.93+.8*noise(q*2.1));
		float slipped=smoothstep(.52,.56,lump+.07*(dry-.5));
		float rim=smoothstep(.5,.52,lump+.07*(dry-.5))*(1.-slipped);
		vec3 soil_of=mix(vec3(.33,.22,.145),vec3(.5,.35,.225),.6*dry+.4*fleck)*(.86+.3*large);
		soil_of=mix(soil_of,vec3(.56,.5,.43)*(.75+.4*fleck),smoothstep(.62,.7,noise(q*5.3))*.7);
		vec3 bank_of=mix(soil_of*(1.-.45*rim),tar*1.12,slipped*.85);
		c=mix(bank_of,c,road);
	} else if(code!=4. && code<6.5) c=mix(mix(slab,vec3(.45,.41,.37)*(.8+.35*dry),.72),c,road);
	c=mix(c,vec3(.6,.56,.5)*(.8+.3*dry),stripe(off-wide-.075,.07,soft)*step(off,3.9)*.9);
	// Oil and soot that never got cleaned up.
	float oil=smoothstep(.58,.68,patchy(q*.62+3.1));
	c=mix(c,vec3(.085,.08,.085),oil*.62);
	c=mix(c,vec3(.42,.19,.08),smoothstep(.6,.72,patchy(q*.83+17.))*.4);
	float drift=smoothstep(.43,.68,.4*large+.6*patchy(q*.9+31.));
	return mix(c,dust,.12+.62*drift);
}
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
		// This is the backing behind the rock face, and all there is of a short
		// bank. It wears the colours of the ground around it.
		float rough=noise(a*7.+3.1*grain);
		colour=mix(colour,mix(vec3(.3,.2,.13),vec3(.5,.35,.225),.55*grain+.45*rough),.8*(1.-live));
		vec3 grassy=mix(vec3(.13,.26,.045),vec3(.36,.52,.12),.5*rough+.5*noise(a*23.))*(.7+.5*texture(turf,a*.55).g);
		colour=mix(colour,grassy,live*smoothstep(.16,.34,rough*.6+grain*.4));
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
		float want=0.;
		float street=kind<9.?round(texture(plan,(UV2-origin)/span).g*255.):0.;
		if(kind<9.){
			want=round(texture(plan,(UV2-origin)/span).r*255.);
			bool boards=kind==2. && UV2.x>-16. && UV2.x<16. && UV2.y>16. && UV2.y<45.;
			vec2 delta=q-UV2;
			vec2 edge=abs(delta);
			vec2 side=edge.x>edge.y?vec2(sign(delta.x),0.):vec2(0.,sign(delta.y));
			float next=round(texture(plan,(UV2+side-origin)/span).r*255.);
			// Turf creeps over the edge of a path. Between two kinds of planting
			// the line wanders both ways.
			float reach=max(edge.x,edge.y)-.5+.2*(.5*dry+.3*fleck+.2*noise(q*16.1));
			bool soft=next>.5&&next<4.5;
			if(next!=want && soft && reach>.03) want=next;
			if(boards) want=0.;
		}
		if(kind<9.){
			// Tarmac breaks away at its edge, and sand blows in over the break.
			// Neither knows where one square stops.
			vec2 stray=q+1.5*(vec2(patchy(q*.8+11.),patchy(q*.8+47.))-.5)+.12*(vec2(dry,fleck)-.5);
			float beyond=round(texture(plan,(floor(stray)+.5-origin)/span).g*255.);
			if(street<.5||street==6.||beyond<.5||beyond==6.) street=beyond;
		}
		// A road keeps its curve, whatever squares it runs across.
		vec4 way=kind<9.?texture(streets,(q-origin)/span):vec4(1.);
		float walk=1.-smoothstep(way.a*4.+.02,way.a*4.+.2,way.r*4.+.3*(dry-.5)+.16*(fleck-.5));
		if(street<.5 && kind<9. && way.r<way.a+.08) street=5.;
		bool planks=q.x>=-16.&&q.x<16.&&q.y>15.&&q.y<45.;
		if(planks||kind==3.) walk=kind==2.?1.:0.;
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
			colour=mix(colour,lawn,live*shore*(want==7.?0.:(.53+.47*sedge)));
		} else if(kind>=9.){
			vec4 stream=texture(supply,(UV2-origin)/span);
			float deep=smoothstep(.012,.317,stream.r)*stream.b;
			vec3 sandbed=mix(bed,sand*.862,.166+.32*large+.317*deep)*(.837+.168*dry+.178*fleck);
			vec2 refract_pos=q+vec2(.018*cos(9.*q.y-time),.023*sin(q.x*6.7+time));
			if(kind>11.5||(kind>10.5&&UV2.y>42.)){
				// Clean sand under the sea, rippled by the swell.
				float comb=.5+.5*sin(q.x*7.+q.y*11.+4.*large+2.*dry);
				sandbed=sand*(.84+.1*large+.05*dry+.05*comb);
				deep=1.-smoothstep(-4.1,-3.84,p.y);
			}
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
			// Once the beach is clean, fine sand settles in the gaps between the boards.
			colour=mix(colour,sand*.42,(1.-plank_mass)*.8*live);
		} else if(kind==0. || kind==2. || kind==7.){
			vec3 block=mix(worn,grit,smoothstep(.42,.74,large*.63+.37*dry)*.43);
			if(street>.5) block=city_ground(street,q,block,grit,dry,large,fleck,pixel,way);
			else if(kind==2.) block=mix(grit,block,walk);
			colour=mix(block,mix(kind==2.?lawn*(.81+.25*large+.078*dry):mix(pavement,lawn,.127),pavement,walk),live);
			if(want>.5) colour=mix(block,vec3(0.),live);
		} else {
			vec3 dead=street>.5&&kind!=3.?city_ground(street,q,mix(worn,grit,.3),grit,dry,large,fleck,pixel,way):mix(grit,worn,walk*.7);
			colour=mix(dead,mix(lawn*(.81+.25*large+.078*dry),pavement,walk),live);
			if(want>.5) colour=mix(dead,vec3(0.),live);
		}
		// A path or a bed laid across natural sand.
		bool laid=kind==3. && want>3.5 && want<6.5;
		if(laid) colour=mix(colour,vec3(0.),live);
		if(want>.5 && kind<9. && (kind!=3. || laid)){
			vec3 goal=lawn*(.81+.25*large+.078*dry);
			vec3 green_goal=goal;
			if(want==2.) goal*=mix(vec3(1.),vec3(1.12,1.06,.86),large);
			else if(want==3.) goal=mix(goal*vec3(.72,.76,.68),clay*vec3(.44,.43,.28),smoothstep(.42,.7,dry*.6+large*.4)*.7);
			else if(want==4.) goal=clay*vec3(.5,.41,.35)*(.8+.3*fleck);
			else if(want==5.){
				// An old stone walk through a wood: moss in the joints and over the
				// quiet corners, bare where feet go.
				float moss=smoothstep(.43,.6,.5*dry+.3*large+.2*fleck)*.85;
				goal=mix(pavement*vec3(.93,.95,.86),goal*vec3(.86,.92,.8),moss);
			}
			else if(want==6.) goal=mix(sand,pavement,.35)*(.86+.26*fleck);
			else if(want==7.) goal=sand;
			if(kind==2. && way.r*4.<3.) goal=want==5.||want==6.?green_goal:goal;
			if(walk>.0){
				float moss=smoothstep(.5,.68,.5*dry+.3*large+.2*fleck)*.7;
				goal=mix(goal,mix(pavement*vec3(.95,.96,.89),green_goal*vec3(.86,.92,.8),moss),walk);
			}
			colour+=goal*live;
		} else if(want>.5 && want<4. && kind==3.) colour=mix(colour,lawn,live*.9);
		// Clods and grit in bare ground, tufts in the lawn. Both catch the sun.
		float close=1.-smoothstep(.006,.03,length(fwidth(q)));
		// Slabs and boards are flat, with only a fine grain of their own.
		float loose=(((kind==0.||kind==2.||kind==7.)&&(want<.5||want==5.))||want==5.||(changes.z>.5&&changes.z<2.5))?0.:1.;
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
