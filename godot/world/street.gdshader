shader_type spatial;
render_mode cull_disabled;
#include "res://garden/pigment.gdshaderinc"

#include "res://water/noise.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
#include "res://world/hothouse.gdshaderinc"
#include "res://world/clockwork.gdshaderinc"
#include "res://world/skywork.gdshaderinc"
global uniform float garden_time;
global uniform vec3 water_marks;
global uniform vec3 gardener;
global uniform vec4 weather_outside;
uniform float began=-15.;
uniform float mended=0.;
uniform float previous=0.;
uniform float seed=0.;
uniform float first_beat=-15.;
uniform bool garland=false;
uniform bool home=false;
uniform bool instrument=false;
uniform bool copse=false;
varying float dye_seed;
uniform bool irrigated=false;
uniform float fed_since=-20.;
varying float live;
varying float facing;
varying vec3 local;
varying float sunlight;
varying float seam;
varying vec3 square_on;
varying vec2 lay;

// A furnished room behind a pane, worked out from where the eye looks in, so
// a wall of glass has real depth without a single piece of furniture.
// along: distance along the wall and height above the floor.
vec3 room_behind(vec2 along,vec3 ray,float dead,out float lamp){
	const vec3 size=vec3(1.12,.92,1.05);
	vec2 cell=floor(along/size.xy);
	vec2 p=along-cell*size.xy;
	float luck=fract(sin(dot(cell,vec2(12.99,78.23))+dye_seed*3.7)*43758.55);
	vec3 d=ray+vec3(1e-4);
	vec3 far=vec3(d.x>0.?size.x-p.x:-p.x,d.y>0.?size.y-p.y:-p.y,size.z)/vec3(d.x,d.y,max(d.z,.02));
	float hit=min(far.x,min(far.y,far.z));
	vec3 q=vec3(p,0.)+d*hit;
	vec3 tint=mix(vec3(.86,.72,.55),mix(vec3(.62,.75,.66),vec3(.8,.62,.5),step(.66,luck)),step(.33,luck));
	vec3 c=tint;
	if(hit==far.y) c=d.y>0.?vec3(.93,.88,.79):vec3(.5,.31,.18)*(.85+.2*step(.5,fract(q.x*7.)));
	else if(hit==far.z){
		// Shelves with books or a big leafy plant against the back wall.
		float shelf=step(.18,q.x)*step(q.x,.62)*step(q.y,.62);
		float book=fract(sin(floor(q.x*22.)*7.1+floor(q.y*5.)*3.3+luck*9.)*917.);
		vec3 row=mix(vec3(.55,.2,.13),vec3(.16,.36,.4),step(.5,book))*(.6+.7*book);
		c=mix(c,mix(row,vec3(.34,.2,.11),step(.84,fract(q.y*5.))),shelf*step(luck,.6));
		vec2 leaf=vec2(q.x-.84,q.y-.36);
		// Long leaves that spring from a pot.
		float bush=0.;
		for(int i=0;i<7;i++){
			float lean=(float(i)-3.)*.36;
			vec2 stalk=vec2(sin(lean),cos(lean));
			vec2 from_pot=leaf+vec2(.0,.16);
			float up=dot(from_pot,stalk);
			float off=abs(dot(from_pot,vec2(stalk.y,-stalk.x))+.25*up*up*sign(lean));
			bush=max(bush,step(0.,up)*step(up,.42)*smoothstep(.0,.012,.034*sin(clamp(up/.42,0.,1.)*3.1416)-off+.006)*(.7+.3*cos(float(i)*2.)));
		}
		c=mix(c,vec3(.33,.58,.2)*(.7+.5*bush),step(.02,bush));
		c=mix(c,vec3(.72,.38,.22),step(abs(leaf.x),.075)*step(leaf.y,-.15)*step(-.3,leaf.y));
	}
	else c*=.8;
	lamp=step(.22,luck)*(1.-.55*length((q-vec3(size.x*.5,size.y*.9,size.z*.4))/size));
	lamp=max(lamp,.12);
	c*=.62+.5*(1.-q.z/size.z);
	return c*mix(1.,.16,dead);
}

// Each repair moves along the warp and weft of one piece of cloth.
// The ragged, slumped ends pull up to their old positions on the rail.
void vertex(){
	float phase=clamp((garden_time-began)/1.897,0.,1.);
	live=mix(previous,mended,phase);
	dye_seed=seed;
	if(copse){
		dye_seed=INSTANCE_CUSTOM.w;
		float elapsed=garden_time-(INSTANCE_CUSTOM.x*16.+INSTANCE_CUSTOM.y);
		float step_up=clamp(elapsed/1.583,0.,1.);
		live=INSTANCE_CUSTOM.z>.001?step_up:1.-step_up;
	}
	square_on=NORMAL;
	lay=UV2;
	// Two sets of parts share a tower. Factory gear draws back into the shell
	// as the building wakes, and terraces and domes come out of it.
	if(home&&abs(UV.y)>.5){
		float lag=clamp(fract(VERTEX.y*.13+seed)*.3,.0,.3);
		float out_far=smoothstep(.0,1.,clamp((live-lag)/.68,0.,1.));
		if(UV.y<0.) out_far=1.-smoothstep(.0,1.,clamp((live-lag)/.5,0.,1.));
		VERTEX.xz*=mix(.62,1.,out_far);
		VERTEX.y=mix(round(UV.x)==43.?VERTEX.y:UV2.x-.1,VERTEX.y,out_far);
		if(out_far<.002) VERTEX=vec3(0.,.4,0.);
	}
	local=VERTEX;
	float sun=weather_outside.w;
	float k=UV.x;
	seam=.0;
	float kind=round(k);
	if(kind==23.){
		float k0=smoothstep(.013,.871,live);
		float high=max(.0,VERTEX.y);
		VERTEX.x+=.111*k0*high*cos(dye_seed);
		VERTEX.y-=k0*(high+.226);
	}else if(instrument&&UV.y>19.5){
		float sign_x=UV.y<20.5?-1.:1.;
		float dt=garden_time-first_beat;
		float beat=smoothstep(.0,.124,dt)*(1.-smoothstep(.793,1.144,dt));
		float rise=.67+.759*sin(15.811*dt+sign_x*.16);
		float angle=sign_x*(mix(-.936,-.043,live)+beat*rise);
		mat2 hinge=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
		vec2 root=vec2(.093*sign_x,.982);
		VERTEX.xy=root+hinge*(VERTEX.xy-root);
		NORMAL.xy=hinge*NORMAL.xy;
	}else if(instrument&&UV.y>18.5){
		float a=water_marks.z;
		mat2 turbine=mat2(vec2(cos(a),-sin(a)),vec2(sin(a),cos(a)));
		VERTEX.xz=turbine*VERTEX.xz;
		NORMAL.xz=turbine*NORMAL.xz;
	}else if(instrument&&UV.y>16.5){
		bool sea=UV.y<17.5;
		vec2 pivot=vec2(.0,sea?.607:.544);
		float fraction=sea?water_marks.x:water_marks.y;
		float angle=1.942*(1.-2.*fraction);
		mat2 dial=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
		VERTEX.xy=pivot+dial*(VERTEX.xy-pivot);
		NORMAL.xy=dial*NORMAL.xy;
	}else if(instrument&&UV.y>=13.98){
		orbit(VERTEX,NORMAL,UV.y,live,garden_time,MODEL_MATRIX,seed,began);
	}else if(instrument&&UV.y>=11.5){
		vec3 ray=normalize(transpose(mat3(MODEL_MATRIX))*sun_bearing);
		track_sky(VERTEX,NORMAL,UV.y,ray,live,sun);
	}else if(instrument&&UV.y>6.5){
		mechanism(VERTEX,NORMAL,UV.y,live,garden_time);
	}else if(instrument&&UV.y>=4.5){
		vent(VERTEX,NORMAL,UV.y,live,seed);
	} else if(instrument&&UV.y>3.5&&UV.y<4.5){
		float turn=6.28318*smoothstep(.017,.882,live);
		mat2 valve=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)));
		VERTEX.xz=valve*VERTEX.xz;
		NORMAL.xz=valve*NORMAL.xz;
	} else if(instrument&&UV.y>.5&&UV.y<3.5){
		float extension=0.;
		for(int i=1;i<=3;i++){
			float step_up=clamp(live*3.8-float(i)+.68,0.,1.);
			if(float(i)<=UV.y)extension+=1.-smoothstep(.0,1.,step_up);
		}
		VERTEX.y-=.342*extension;
	} else if(kind==3.||kind==4.){
		float u=UV2.x,v=UV2.y;
		float fixed=smoothstep(.03+u*.27,.38+u*.32,live);
		float mark=fract(u*9.+.001);
		float tear=smoothstep(.17,1.12,v);
		float cluster=sin(22.*u+seed)*sin(13.*u+seed)+.47*sin(41.*u+seed);
		float loose=(1.-fixed)*tear;
		float width=.5+.5*cos(26.*u+seed);
		VERTEX.z-=(.227+.121*cluster)*loose;
		VERTEX.y-=(.257+.102*cluster+.091*width)*loose;
		VERTEX.y+=.037*sin(7.41*fixed)*tear;
		float breeze=(.009+weather_outside.y*.014)*sin(seed+garden_time*2.33+8.47*u-5.21*v);
		VERTEX.y+=breeze*sin(3.4*v);
		VERTEX.z+=breeze*smoothstep(.87,1.16,v);
		NORMAL.z+=.54*loose;
		seam=1.-smoothstep(.0,.051,min(mark,1.-mark));
	} else if(kind==14.){
		float wave=sin(seed+VERTEX.x*4.731+VERTEX.z*2.48+garden_time*2.32);
		VERTEX+=NORMAL*UV2.y*wave*(.029+.081*weather_outside.y);
		VERTEX.y+=UV2.y*wave*wave*.026;
	} else if(kind==6.){
		float reveal=clamp((live-.28-UV.y)*2.57,.0,1.);
		// Filled trays come up on separate springs from below the counter.
		float rise=smoothstep(.0,.81,reveal)+.045*sin(reveal*9.4248)*smoothstep(.53,.66,reveal);
		VERTEX.y-=(1.-rise)*.449;
		if(reveal<=.0)VERTEX=vec3(0.,.362,.0);
	}
	sunlight=sun;
	facing=(MODEL_NORMAL_MATRIX*normalize(NORMAL)).y;
}

float chip(vec2 v){ return fract(sin(dot(v,vec2(27.17,61.31)))*8317.3); }
// Straight-edged splinters: a line between random heights.
float jag(float x){
	float n=floor(x);
	float a=fract(sin(n*41.7+3.1)*913.7);
	float b=fract(sin((n+1.)*41.7+3.1)*913.7);
	return mix(a,b,x-n);
}
void fragment(){
	float tag=round(UV.x);
	float age=1.-smoothstep(.019,.672,live);
	vec3 raw=COLOR.rgb;
	vec2 coord=local.xz+vec2(.476,-.86)*local.y;
	vec2 wood=local.xz+vec2(.014,.537)*local.y;
	float grain=sf_noise(local*118.);
	float speck=sf_noise(local*23.7+dye_seed);
	float patina=sf_noise(local*3.94+dye_seed);
	float worn=smoothstep(.515,.661,.278*grain+.39*speck+.332*patina);
	float metal=(tag==2.||tag==7.)?1.:0.;
	float cloth=(tag==3.||tag==4.)?1.:0.;
	float fresh=tag==6.?1.:0.;
	float bulb=tag==5.?1.:0.;
	float brass=tag==2.?1.:0.;
	float shade=copse?(.647*(1.-smoothstep(.0,.098,local.y))):1.-smoothstep(.0,.277,local.y);
	float stain=(.167+age*.86)*worn;
	float wash=age*.5;
	vec3 c=raw;
	// Texture in depth, so it never smears across a wall or a slope.
	float px=length(fwidth(local));
	float near=1.-smoothstep(.006,.026,px);
	float mid=1.-smoothstep(.03,.12,px);
	vec3 seat=local+dye_seed*vec3(3.1,.0,1.7);
	float cloud=sf_noise(seat*3.7)*.6+sf_noise(seat*9.7)*.4;
	float grit=sf_noise(seat*92.);
	float height=.0;
	if(tag<1.5){
		float fibre=noise(wood*vec2(17.,153.)+patina*.249);
		c*=.772+.319*fibre;
		float knot=smoothstep(.66,.8,sf_noise(seat*vec3(9.,5.,9.)));
		c*=(.88+.24*cloud)*(1.-.22*knot*near);
		height=(fibre*.0024+grit*.0006)*near;
		if(tag==1.)c=mix(c,vec3(.36,.151,.064),stain*.733);
	} else if(cloth>.5){
		c*=.896+.139*grain;
		// Threads cross over one another, and the cloth has faded in patches.
		vec2 warp=sin(vec2(local.x+local.z,local.y+.3*local.z)*560.);
		float woven=1.-smoothstep(.0015,.005,px);
		c*=(.9+.2*cloud)*(1.+.07*warp.x*warp.y*woven);
		height=(cloud*.004+.0004*warp.x*warp.y*woven)*near;
		c=mix(c,vec3(.191,.065,.039),.24*seam);
		c=mix(c,vec3(.263,.123,.065),stain*.57);
	} else if(metal>.5){
		c=mix(c,mix(vec3(.283,.076,.03),vec3(.023,.227,.144),brass),stain*.87);
	}
	if(tag==9.||tag==10.||tag==15.){
		// Rain draws dust and rust straight down from sills and eaves, and old
		// render comes away in patches with a pale broken rim.
		float drip=smoothstep(.5,.78,sf_noise(vec3(seat.x*13.,seat.y*.9,seat.z*13.))*.62+cloud*.38);
		float lost=sf_noise(seat*2.3)*.58+sf_noise(seat*7.1)*.3+sf_noise(seat*21.)*.12;
		float bare=smoothstep(.575,.6,lost)*age;
		float rim=smoothstep(.545,.575,lost)*(1.-smoothstep(.575,.605,lost))*age;
		vec3 dust=tag==9.?vec3(.5,.3,.18):vec3(.47,.31,.19);
		c*=.88+.22*cloud+.07*(grit-.5)*near;
		c=mix(c,dust,drip*(.06+.34*age));
		c=mix(c,vec3(.55,.36,.24)*(.8+.4*sf_noise(seat*33.)),bare*.62);
		c=mix(c,c*1.18+.03,rim*.8);
		height=(cloud*.004-bare*.009+grit*.0011)*near;
		c*=.973-.085*speck;
	}
	float grey=dot(c,vec3(.299,.587,.114));
	c=mix(c,vec3(1.17,.92,.7)*grey,wash);
	c*=.834+.114*grain+.078*speck+.114*patina;
	c*=1.-.1*age-.509*shade;
	float rain=weather_outside.x;
	float top=max(.0,facing);
	float snow=smoothstep(.18,.79,top)*smoothstep(.31,.958,weather_outside.z*.859+.319*patina);
	c*=1.-rain*(.193+.066*top);
	ALBEDO=mix(c,vec3(.913,.962,1.),.931*snow);
	float lit=smoothstep(.255,.689,live-(garland?.161*fract(local.x*.277+local.z*.291):.0))*(.23+3.184*(1.-sunlight));
	float fall=(garland||home||instrument||copse)?.0:1.-smoothstep(.081,.697,length(local-vec3(-.313,1.121,.201)));
	EMISSION=vec3(1.,.47,.138)*lit*(bulb+fall*fall*.123*c);
	METALLIC=metal*(1.-snow)*(.57-.236*stain);
	ROUGHNESS=clamp(.843-.39*metal-.23*fresh-.34*rain+.18*stain+.16*snow,.284,.919);
	if(tag==21.||tag==22.){
		float a=UV2.x+dye_seed*.04;
		float distance_in=UV2.y;
		float moss=smoothstep(.417,.699,.54*speck+.281*patina+.179*grain+.13*shade);
		if(tag==21.){
			float lines=.5+.5*sin(17.*a+sin(8.*a+local.y*5.41)+3.149*local.y+.509*speck);
			float dark=smoothstep(.769,.959,lines);
			ALBEDO*=1.06-.46*dark+.19*speck;
			ALBEDO=mix(ALBEDO,vec3(.14,.25,.035)*(.42+.655*speck),moss*(1.-age)*.93);
		}else{
			float rings=distance_in*71.+sin(4.*a+dye_seed)+.192*facing;
			float line=smoothstep(.56,.997,cos(rings));
			ALBEDO*=1.174-line*.367;
			ALBEDO=mix(ALBEDO,vec3(.189,.317,.051)*(.391+.91*speck),moss*live*.86);
		}
	}
	if(tag==31.){
		vec3 pos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
		// Copper gutters carry a light towards the spire from either side.
		float phase=fract(garden_time*.419+abs(pos.z+65.)*.243);
		float pulse=smoothstep(.0,.04,phase)*(1.-smoothstep(.057,.436,phase));
		EMISSION=raw*smoothstep(.38,.817,live)*(.37+lit*.529+pulse*(1.546+.927*sunlight));
	}
	if(tag==36.){
		float level=smoothstep(.0,.368,water_marks.y);
		float shimmer=noise(local.xz*14.611+vec2(.0,1.)*garden_time*1.14);
		float lace=sin(length(local.xz)*105.-garden_time*4.138+shimmer*3.713);
		vec3 flow=mix(raw,vec3(.173,.816,.849),shimmer);
		ALBEDO=mix(vec3(.048,.038,.021),flow,level);
		EMISSION=flow*level*(.176+.476*smoothstep(.644,1.,lace)+lit*.132);
		ROUGHNESS=.74-.559*level;
	}
	if(tag==38.){
		EMISSION=raw*lit*.494;
	}
	if(tag==34.||tag==35.){
		float glow=smoothstep(.316,.91,live);
		if(tag==35.)glow*=step(.0,vega_chart.x)*step(.01,dot(vega_chart.yz,vega_chart.yz));
		float beat=.811+.153*sin(garden_time*2.614+dye_seed);
		float edge=1.-abs(dot(NORMAL,VIEW));
		vec3 blue=tag==34.?raw*vec3(.614,.777,.959):raw;
		EMISSION=blue*glow*(.297+.476*edge*edge+lit*.147)*beat;
		ALBEDO=mix(ALBEDO,blue,glow);
		ROUGHNESS=.236;
	}
	if(tag==33.){
		float dist=length(local.xz);
		float reflectance=.087+.441*(1.-smoothstep(.071,.356,dist));
		EMISSION=live*(1.-sunlight)*(raw*.517+reflectance*vec3(1.,.404,.083));
		ROUGHNESS=.346;
	}
	if(tag==32.){
		// Fine luminous veins on the reverse stay visible when folded.
		float jump=.253+.107*sin(4.37*local.x+garden_time*1.977+dye_seed);
		EMISSION=raw*live*(.099+lit*(jump+.07));
		ROUGHNESS=.359;
	}
	if(tag==29.){
		float distance_out=length(local.xz);
		float active_cell=live*sunlight*(1.-snow);
		float sheen=pow(1.-abs(dot(VIEW,NORMAL)),2.4);
		float film=sin(18.*distance_out+sheen*4.32);
		vec3 dye=mix(raw,vec3(.019,.231,.459),.2+.14*film);
		ALBEDO=mix(ALBEDO,dye*(.97+.22*film)+vec3(.17,.63,.87)*sheen,active_cell);
		ROUGHNESS=.534-.311*active_cell;
		METALLIC=.387*active_cell;
		EMISSION=vec3(.033,.239,.577)*(.19+.249*sheen)*active_cell;
	}
	if(tag==30.){
		float high=smoothstep(.413,.849,live);
		float glitter=1.+.124*sin(2.25*garden_time+dye_seed);
		EMISSION=raw*high*(.793+.417*lit)*glitter;
		ALBEDO=mix(ALBEDO,raw,high);
		ROUGHNESS=.203;
	}
	if(tag==28.){
		float wound=tock_clock.y;
		float strike=1.-smoothstep(.0,2.51,mod(tock_clock.x,60.));
		float glow=(.244+.081*sin(4.84*garden_time)+strike)*wound;
		EMISSION=vec3(1.,.577,.149)*(.16*live+glow*(1.+lit));
		ALBEDO=mix(vec3(.273,.169,.054),raw,live);
		ROUGHNESS=.314;
	}
	if(tag==23.){
		ALBEDO*=.79+.434*speck;
	}
	if(tag==24.||tag==27.){
		float ridge=smoothstep(.49,.88,patina*.64+grain*.36);
		float glade=top*.38+patina*.46+speck*.16;
		float moss=smoothstep(.41,.611,glade);
		if(tag==27.)moss*=smoothstep(.13,.267,length(local.xz));
		vec3 turf=mix(vec3(.079,.146,.023),vec3(.38,.461,.069),speck);
		turf+=vec3(.039,.061,.017)*grain;
		ALBEDO=mix(c*(1.138-.207*ridge),turf,moss*live);
		ALBEDO=mix(ALBEDO,vec3(.881,.936,.972),snow);
	}
	if(tag==25.||tag==26.){
		vec3 pos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
		float near=1.-smoothstep(.47,2.613,distance(gardener,pos));
		float life=smoothstep(.279,.915,live);
		float heartbeat=.607+.161*sin(3.427*garden_time+2.37*pos.x);
		if(tag==25.){
			ALBEDO=mix(vec3(.147,.078,.039),raw,life);
			EMISSION=vec3(1.,.509,.083)*life*(heartbeat+1.771*near+.939*lit);
			ROUGHNESS=.232;
		}else{
			float carve=noise(vec2(118.*pos.x+speck,9.*pos.z));
			ALBEDO*=1.148-.242*carve;
			ALBEDO=mix(ALBEDO,raw*(.917+.132*carve),life*.588*(1.-snow));
			EMISSION=vec3(.162,.082,.014)*near*life;
		}
	}
	if(tag==19.||tag==20.){
		vec3 pos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
		float level=smoothstep(.0,.928,garden_time-fed_since);
		level*=smoothstep(.076,.8,live);
		float wet=irrigated?level:0.;
		if(tag==19.){
			ALBEDO*=1.-.26*wet;
			ROUGHNESS=.88-.25*wet;
		}else{
			float crest=noise(pos.xz*vec2(9.328,30.74)+vec2(garden_time*3.225,0.));
			float ripple=smoothstep(.514,.914,crest+.173*sin(47.*pos.x+3.8*garden_time+sin(pos.z*50.)));
			vec3 water=mix(vec3(.015,.23,.241),vec3(.45,.982,.927),ripple);
			ALBEDO=mix(ALBEDO,water,wet*(1.-snow));
			ROUGHNESS=mix(.48,.136,wet);
			EMISSION=water*wet*(.086+ripple*.3)*sunlight;
		}
	}
	if(tag==18.){
		vec3 pos=(INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz;
		float ping=fract(.51*garden_time+.12*pos.x);
		float trace=smoothstep(.0,.055,ping)*(1.-smoothstep(.06,.26,ping));
		float power=smoothstep(.41,.92,live);
		EMISSION=raw*(.283+trace*1.93+.26*lit)*power;
		ALBEDO=mix(vec3(.025,.047,.055),ALBEDO,power);
	}
	if(tag==17.){
		float ping=fract(garden_time*.184-dye_seed*.314-local.y*.053);
		float wave=pow(max(0.,1.-ping*3.2),3.);
		float on=smoothstep(.676,.949,live);
		EMISSION=raw*(.6+1.26*wave+.53*lit)*on;
		ALBEDO=mix(vec3(.027,.044,.043),ALBEDO,on);
		ROUGHNESS=.263;
	}
	if(tag==8.){
		vec3 n=normalize(NORMAL);
		float rim=pow(1.-abs(dot(VIEW,n)),3.);
		float curtains=noise(local.xz * 11. + dye_seed)+.18*noise(coord*31.);
		float hot=.247+.192*curtains+.073*grain+.317*rim;
		float lit_side=.69+.31*smoothstep(.15,.429,patina);
		float power=lit*hot*lit_side;
		// Years of dust on the glass, wiped clean when the building wakes.
		if(home) ALBEDO=mix(ALBEDO,vec3(.33,.29,.25)*(.55+.7*cloud),age*(.55+.4*smoothstep(.35,.6,cloud)));
		ALBEDO=mix(ALBEDO,vec3(.49,.72,.913),(.094+rim*.781)*sunlight);
		EMISSION=vec3(1.,.475,.119)*power;
		ROUGHNESS=.229;
	}
	if(tag==41.||home&&tag==9.){
		// Poured walls. Soot, rust runs and broken render at first; then clean
		// pale plaster with a little moss where water stands.
		float runs=smoothstep(.44,.74,sf_noise(vec3(seat.x*11.,seat.y*.7,seat.z*11.))*.6+cloud*.4);
		float lost=sf_noise(seat*1.9)*.55+sf_noise(seat*6.3)*.32+sf_noise(seat*19.)*.13;
		float open_wall=smoothstep(.61,.625,lost);
		float lip=smoothstep(.585,.61,lost)*(1.-smoothstep(.61,.635,lost));
		vec3 soot=mix(vec3(.5,.44,.39),vec3(.23,.2,.185),.65*cloud+.45*runs);
		soot*=.62+.5*dot(raw,vec3(.333));
		// Each ruin weathered its own way: pale concrete, rust, coal or clay, over what paint is left.
		float fate=fract(dye_seed*2.37);
		vec3 cast=fate<.28?vec3(1.24,1.22,1.16):fate<.5?vec3(1.22,.93,.7):fate<.72?vec3(.66,.67,.72):vec3(1.2,1.06,.84);
		soot*=cast*mix(vec3(1.),raw/max(dot(raw,vec3(.299,.587,.114)),.1),.5);
		soot=mix(soot,vec3(.47,.2,.08),runs*smoothstep(.46,.66,sf_noise(seat*2.7+4.))*.75);
		vec3 brick=mix(vec3(.4,.17,.11),vec3(.29,.13,.1),speck);
		vec2 bond=vec2(local.x+local.z,local.y)*vec2(5.4,13.);
		bond.x+=.5*mod(floor(bond.y),2.);
		vec2 gap=min(fract(bond),1.-fract(bond));
		float joint=1.-smoothstep(.03,.09,min(gap.x*.55,gap.y));
		brick=mix(brick,vec3(.3,.27,.24),joint*mid);
		soot=mix(soot,brick,open_wall*.92);
		soot+=.12*lip;
		vec3 clean=raw*(.93+.09*cloud+.05*(grit-.5)*near);
		clean=mix(clean,raw*vec3(.8,.76,.66),.28*runs);
		clean=mix(clean,vec3(.36,.45,.2),.55*smoothstep(.6,.76,lost*.6+.4*max(0.,facing)));
		// Flat roofs turn to moss and meadow.
		float turf=smoothstep(.93,.99,facing)*smoothstep(.25,.5,lost*.7+.3*cloud);
		clean=mix(clean,mix(vec3(.25,.4,.1),vec3(.5,.6,.2),cloud)*(.8+.4*speck),turf*step(1.8,local.y));
		ALBEDO=mix(clean,soot,age)*(1.-.35*shade*age);
		ALBEDO=mix(ALBEDO*(1.-rain*.16),vec3(.913,.962,1.),.931*snow);
		height=mix(cloud*.003+grit*.0009,cloud*.006-open_wall*.014-joint*open_wall*.005+grit*.002,age)*near;
		ROUGHNESS=mix(.78,.95,age)-.25*rain;
		METALLIC=0.;
		EMISSION=vec3(0.);
	}
	if(tag>43.5&&tag<46.5){
		// Brick, boards and copper: sooty and stained at first, then their own colour.
		vec3 flat_n=normalize(square_on);
		float along_wall=abs(flat_n.x)>abs(flat_n.z)?local.z:local.x;
		float up_wall=abs(flat_n.y)>.75?(abs(flat_n.x)>abs(flat_n.z)?local.x:local.z):local.y;
		float runs=smoothstep(.44,.74,sf_noise(vec3(seat.x*11.,seat.y*.7,seat.z*11.))*.6+cloud*.4);
		vec3 clean=raw;
		float deep=0.;
		if(tag==44.){
			vec2 bond=vec2(along_wall*7.,up_wall*19.);
			bond.x+=.5*mod(floor(bond.y),2.);
			vec2 cell=floor(bond);
			float luck=fract(sin(dot(cell,vec2(12.99,78.23)))*43758.55);
			vec2 gap=min(fract(bond),1.-fract(bond));
			float joint=1.-smoothstep(.03,.1,min(gap.x*.42,gap.y));
			clean=raw*mix(1.,.84+.3*luck,mid)*(.9+.18*cloud);
			clean=mix(clean,mix(vec3(.79,.7,.58),raw,.35),joint*mid*.8);
			deep=-joint*.006*near+grit*.001*near;
		}else if(tag==45.){
			float plank=up_wall*9.;
			float luck=fract(sin(floor(plank)*37.7+floor(along_wall*.8)*9.1)*917.);
			float gap=min(fract(plank),1.-fract(plank));
			float line=1.-smoothstep(.03,.09,gap);
			float fibre=sf_noise(vec3(along_wall*5.,up_wall*90.,luck*20.));
			clean=raw*mix(1.,.8+.38*luck,mid)*(.86+.28*fibre*near+.14*cloud);
			clean*=1.-.55*line*mid;
			deep=(-line*.006+fibre*.001)*near;
		}else{
			// Sheet copper in long trays, gone green.
			float tray=fract((abs(flat_n.y)<.4?atan(local.x,local.z)*2.4:along_wall*3.2));
			float ridge=1.-smoothstep(.02,.07,min(tray,1.-tray));
			clean=mix(raw,vec3(.44,.68,.6),.32+.3*cloud)*(.86+.22*sf_noise(seat*vec3(9.,1.5,9.)));
			clean*=1.+.16*ridge*mid;
			deep=ridge*.004*near;
		}
		clean=mix(clean,clean*vec3(.8,.78,.7),.3*runs);
		float tone=dot(raw,vec3(.299,.587,.114));
		vec3 dead=mix(raw,vec3(tone),.3)*mix(.74,.38,.6*cloud+.4*runs);
		dead=mix(dead,vec3(.33,.16,.08)*(.6+.5*cloud),runs*smoothstep(.44,.64,sf_noise(seat*2.7+4.))*(tag==46.?.95:.6));
		dead*=clean/max(raw,vec3(.05));
		ALBEDO=mix(clean,dead,age)*(1.-.35*shade*age);
		ALBEDO=mix(ALBEDO*(1.-rain*.16),vec3(.913,.962,1.),.931*snow);
		height=deep+(cloud*.003+age*grit*.002)*near;
		ROUGHNESS=mix(tag==46.?.52:.82,.95,age)-.25*rain;
		METALLIC=0.;
		EMISSION=vec3(0.);
	}
	// Upright panes on the small houses look into the same rooms.
	bool pane=home&&tag==8.&&abs(square_on.y)<.02;
	if(tag==42.||pane){
		vec3 eye=(inverse(MODEL_MATRIX)*vec4(CAMERA_POSITION_WORLD,1.)).xyz;
		vec3 sight=normalize(local-eye);
		vec3 n=normalize(square_on);
		vec3 side=normalize(cross(vec3(0.,1.,0.),n));
		vec3 ray=vec3(dot(sight,side),sight.y,max(.02,-dot(sight,n)));
		vec2 along=pane?vec2(dot(local,side)+20.16,local.y-.05):vec2(lay.y,local.y-lay.x);
		float lamp;
		vec3 inside=room_behind(along,ray,age,lamp);
		vec2 pane=floor(along*vec2(3.57,2.2));
		float luck=fract(sin(dot(pane,vec2(41.3,17.7))+dye_seed)*9137.1);
		// Every dead pane went its own way: fallen out, slid down, struck once,
		// only cracked, or boarded over. Two in three are just filthy.
		float fate=fract(luck*57.31+.137*pane.x);
		float hit=step(luck,.36)*age;
		vec2 within=fract(along*vec2(3.57,2.2))-.5;
		float hole=0.;
		float scratch=0.;
		float board=0.;
		float fine=clamp(1.6*length(fwidth(along))*3.,.006,.2);
		if(hit>.0){
			float roll=luck*83.;
			if(fate<.27){
				// Fallen out, with a few long splinters still in the frame.
				vec2 off=.5-abs(within);
				float side_of=off.x<off.y?within.y*5.+sign(within.x)*13.:within.x*6.+sign(within.y)*29.;
				float left=jag(side_of+roll);
				hole=smoothstep(-fine,fine,min(off.x,off.y)-.03-.36*left*left*left);
			}else if(fate<.5){
				// Snapped across, and the upper part gone.
				vec2 lean=vec2(sin(roll),1.6);
				hole=smoothstep(-fine,fine,dot(within,normalize(lean))+.12*sin(roll*3.)-.3*(jag(within.x*4.7+roll)-.5));
			}else if(fate<.85){
				// Struck once: a small hole, if any, and cracks running from it.
				vec2 heart=within-.3*vec2(sin(luck*131.),cos(luck*247.));
				float r=length(heart);
				float turn_at=atan(heart.y,heart.x)/6.2832;
				float spokes=5.+floor(fract(luck*991.)*5.);
				float bend=turn_at*spokes+.35*jag(r*9.+roll)+.8*jag(turn_at*spokes+roll);
				float away=abs(fract(bend)-.5)/spokes*6.2832*r;
				float reach_of=.3+.6*chip(vec2(floor(bend),roll));
				scratch=(1.-smoothstep(.004,.004+fine,away))*(1.-smoothstep(reach_of*.8,reach_of,r));
				if(fate<.7) hole=1.-smoothstep(-fine,fine,r-.05-.13*jag(turn_at*spokes*1.5+roll*2.));
			}else board=1.;
		}
		vec3 filth=vec3(.36,.31,.25)*(.6+.8*cloud);
		float dirt=age*(.5+.42*smoothstep(.35,.6,cloud))*(1.-hole);
		float rim=pow(1.-abs(dot(VIEW,normalize(NORMAL))),3.);
		vec3 bounce=reflect(sight,n);
		vec3 sky=mix(vec3(.75,.86,.9),vec3(.3,.56,.86),smoothstep(-.05,.6,bounce.y))*sunlight;
		float shine=(.13+.72*rim)*(1.-dirt)*(1.-hole);
		ALBEDO=mix(mix(inside,filth,dirt),sky,shine);
		ALBEDO=mix(ALBEDO,vec3(.7,.72,.68)*(.5+.5*sunlight),scratch*.55*(1.-hole));
		if(board>.0){
			// Old planks, nailed across a little crooked, with gaps to see through.
			float slat=(within.y+.09*within.x*sin(luck*71.))*4.2+luck*7.;
			float gap=smoothstep(.02,.02+fine*4.,min(fract(slat),1.-fract(slat))-.05*chip(vec2(floor(slat),luck*9.)));
			vec3 wood=mix(vec3(.3,.21,.14),vec3(.47,.37,.27),chip(vec2(floor(slat),luck*53.)))*(.72+.5*sf_noise(vec3(along.x*7.,along.y*60.,luck*9.)));
			ALBEDO=mix(ALBEDO*.45,wood,gap*age);
			dirt=max(dirt,gap*age);
			hole=max(hole,gap*age);
		}
		EMISSION=inside*vec3(1.,.72,.42)*lit*lamp*.95*(1.-dirt);
		ROUGHNESS=mix(.14,.8,max(dirt,hole));
		METALLIC=0.;
		height=.0;
	}
	if(tag==43.){
		// Water, wherever a high garden spills over.
		float run=noise(vec2(lay.x*9.,lay.y*1.7-garden_time*1.5))*.6+noise(vec2(lay.x*23.,lay.y*4.-garden_time*2.6))*.4;
		float froth=smoothstep(.42,.72,run);
		ALBEDO=mix(vec3(.33,.74,.83),vec3(.95,.99,1.),froth);
		EMISSION=ALBEDO*(.05*sunlight+.03*lit);
		ROUGHNESS=.22+.4*froth;
		METALLIC=0.;
		height=froth*.004;
	}
	if(!FRONT_FACING)NORMAL=-NORMAL;
	if(metal+bulb<.5&&(tag<42.||tag>43.5)&&tag!=17.&&tag!=18.)height+=sf_depth(ALBEDO,VERTEX,.0035);
	if(height!=.0)NORMAL=sf_relief(NORMAL,VERTEX,height);
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
