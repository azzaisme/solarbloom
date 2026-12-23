shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_disabled;
#include "res://garden/pigment.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
global uniform vec3 gardener;
global uniform vec3 sun_bearing;
#include "res://plants/part.gdshaderinc"
#include "res://garden/surface.gdshaderinc"
global uniform bool clear_view;
uniform float retire = 1000000.;
uniform float planted = 1000000.0;
uniform vec2 pulse_dir = vec2(0.0);
uniform float rate = 1.0;
uniform float breeze = 1.0;
uniform float tree_duration=0.;
uniform float growth_stop = 1000000.;
uniform float grew_at = -2000.;
// The size a tree is growing from, when that began and how long it takes.
uniform vec3 swell = vec3(1.,0.,1.);
uniform float parched = 0.;
uniform bool copse = false;
// Blossom clusters share one mesh. Each instance opens after its own twig.
uniform bool cluster = false;
uniform bool moonflowers = false;
varying float wilt;
uniform vec3 season_tint=vec3(1.);
uniform float deciduous=0.;
uniform vec3 landing = vec3(-1.,-1.,-2.);

// Branch vertices carry two consecutive centres along a spline. The advancing
// cross-section travels between them. Children use that same distance clock.
varying float spent;
varying float from_tip;
varying float vitality;
varying float maturity;
varying float kind;
// Petals that shut by day and shine at night, among plants that do not.
varying float moon;
varying float translucence;
varying vec3 plant_pos;
// Where a point sits on the plant itself, and its place around its stem.
varying vec3 rest;
varying vec3 around_stem;
vec3 turn(vec3 p, vec3 a, float angle) {
	float s=sin(angle), c=cos(angle);
	return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);
}
void vertex() {
	if(CUSTOM1.w<0.) {
	// A plant's shadow has a mesh of its own (Seed.silhouette). It grows, sways
	// and falls with the plant, and leaves out everything a shadow cannot show.
	float code=-CUSTOM1.w-1.;
	kind=mod(code,16.);
	moon=step(9.5,kind);
	if(moon>.5) kind=2.;
	float sway=floor(code/16.)/63.5;
	bool hanging=CUSTOM1.x>=7.9;
	float born=copse ? INSTANCE_CUSTOM.x*16.+INSTANCE_CUSTOM.y : (cluster ? planted+INSTANCE_CUSTOM.x : planted);
	float clock=(garden_time-born-(hanging ? 0. : .41*dot(CUSTOM1.xy,pulse_dir)))*rate;
	clock=min(clock,growth_stop);
	float age=clock-CUSTOM0.w;
	vec3 pivot=VERTEX+CUSTOM0.xyz;
	float size;
	if(kind<.5) {
		size=smoothstep(.0,.061,age)*(.39+.61*smoothstep(.012,.48,age));
		if(tree_duration>.0) size*=.62+.38*smoothstep(.3,.95,clock/tree_duration);
	} else size=smoothstep(.0,1.,age/max(.0001,CUSTOM1.z));
	if(deciduous>.0 && kind>.5 && kind<1.5 && fract(sin(dot(pivot,vec3(88.377,78.233,34.245)))*43758.545)<deciduous) size=0.;
	spent=smoothstep(0.,.58,garden_time-retire+.16*sin(pivot.z*134.+pivot.x*15.));
	if(spent>.996) size=0.;
	VERTEX=pivot-CUSTOM0.xyz*size;
	if(hanging) {
		float drop=max(.0,CUSTOM1.x-8.);
		float since=max(.0,clock-CUSTOM1.y-drop*2.48);
		float curl=1.-smoothstep(.0,1.17,since);
		float sag=drop*min(1.,drop*5.2);
		VERTEX.xz+=vec2(cos(CUSTOM1.y*39.),sin(CUSTOM1.y*39.))*sag*(.25*curl+.129*exp(-1.86*since)*sin(6.29*since)+.052*sin(garden_time*2.48+CUSTOM1.y*7.-drop));
		VERTEX.y+=sag*.12*curl;
	}
	VERTEX.y-=spent*spent*.162;
	float kick=max(.0,garden_time-grew_at);
	VERTEX.y+=(smoothstep(.0,.19,kick)*exp(-4.71*kick)*sin(14.7*kick)*.071-.043*parched)*sway;
	if(swell.x<1.) VERTEX*=mix(swell.x,1.,smoothstep(.0,1.,(garden_time-swell.y)/swell.z));
	vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float gust=dot(w.xz,vec2(1.2,.7))-garden_time*1.8;
	float wind=sin(gust)*.019+sin(gust*1.84+w.y*2.8)*.008;
	wind*=.53+.47*sin(dot(w.xz,vec2(-.5,.8))+garden_time*.63);
	vec2 d=w.xz-gardener.xz;
	vec2 step_aside=d*(1.-smoothstep(.08,.50,length(d)))*.63*(1.-smoothstep(.27,.68,w.y));
	VERTEX.xz+=((vec2(wind,.48*wind)*breeze*(1.+.913*weather_outside.y)+vec2(.046,.018)*weather_outside.y)+step_aside)*sway;
	if(PROJECTION_MATRIX[3][3]>.5 && kind>.5) {
		vec3 behind=transpose(mat3(MODEL_MATRIX))*sun_bearing;
		VERTEX-=behind/max(dot(MODEL_MATRIX[0].xyz,MODEL_MATRIX[0].xyz),.0001)*.034;
	}
	} else {
	bool hanging = UV2.x >= 7.9;
	float born = copse ? INSTANCE_CUSTOM.x*16.+INSTANCE_CUSTOM.y : (cluster ? planted+INSTANCE_CUSTOM.x : planted);
	wilt = copse ? 1.-INSTANCE_CUSTOM.z : parched;
	float clock = (garden_time-born-(hanging ? 0. : .41*dot(UV2,pulse_dir)))*rate;
	float clock_raw=clock;
	clock=min(clock,growth_stop);
	float age = clock-CUSTOM0.w;
	// Four small traits share one number (Seed.add).
	float code = CUSTOM2.x;
	kind = mod(code,16.);
	moon=step(9.5,kind);
	if(moon>.5) kind=2.;
	code = floor(code/16.);
	float sway = mod(code,128.)/63.5;
	code = floor(code/128.);
	float exposure = mod(code,64.)/63.;
	translucence = floor(code/64.)/127.;
	bool lily = kind>3.5 && kind<4.5;
	vec3 pivot = VERTEX+CUSTOM0.xyz;
	rest=VERTEX;
	around_stem=VERTEX-pivot;
	float t = clamp(age/max(.0001,CUSTOM1.w),0.,1.);
	from_tip = age;
	maturity=t;
	// The baked surface is the mature pose. Skip the hinge and extension
	// work after it settles, including in the shadow passes.
	if (kind < .5 && (age < .48 || tree_duration>0.)) {
		// Swept stem. The end stays soft and narrow until sap reaches the ring.
		float k = clamp(1.+age/max(.0001,CUSTOM1.w),0.,1.);
		// During the interval, move the newest tip along the segment at
		// arc speed. At the joint it begins to thicken behind its successor.
		// Unreached rings have zero area, including the end of the active
		// segment. This closes the growing end of a trunk in a low view.
		vec3 center=mix(VERTEX+CUSTOM1.xyz,pivot,k);
		float width=smoothstep(.0,.061,age)*(.39+.61*smoothstep(.012,.48,age));
		if(tree_duration>.0) width*=.62+.38*smoothstep(.3,.95,clock/tree_duration);
		VERTEX=center+(VERTEX-pivot)*width;
		from_tip=k>0.?max(.0,age):age;
	} else if(kind > 8.5 || (kind > .5 && dot(CUSTOM1.xyz,CUSTOM1.xyz)<.01)) {
		// Fruit swells out from the calyx. Each entire berry shares one
		// attachment, even on a bending runner or a drooping seed head.
		float fill=smoothstep(.0,1.,t);
		vec3 fullness=vec3(fill,sqrt(fill),fill);
		VERTEX=pivot+(VERTEX-pivot)*fullness;
	} else if (kind >= .5 && age < max(CUSTOM1.w,.0001)) {
		// Rotate a furled blade about its petiole. Its base straightens before
		// the tip, and the two sides unfold about the central vein.
		float along = UV.y;
		float open = smoothstep(.035+.24*along,1.,t);
		float fold = 1.-open;
		vec3 hinge = CUSTOM1.xyz;
		vec3 delta = VERTEX-pivot;
		vec3 lateral = hinge*dot(delta,hinge);
		float roll = fold*(.67+along*1.15) - .115*sin(open*3.14159)*open;
		if (kind>1.5) roll=fold*(1.04+.48*along)-.14*sin(open*3.14159);
		if (kind>2.5) roll=fold*(.26+.52*along);
		// Young water-lily pads unroll around a floating seam.
		if (lily) roll=fold*(.22+abs(UV.x)*1.23);
		// Wisteria buds hang point down. The banner folds back first,
		// then the two wings separate and reveal a smaller cupped keel.
		if (kind>7.5) {
			// A lily opens out from an upright bud. The inner petals
			// keep a shorter, steeper cup once the others have lowered.
			open=smoothstep(.334+.087*along,.976,t);
			fold=1.-open;
			vec3 shaft=delta-lateral;
			float pitch=atan(shaft.y,max(.000001,length(shaft.xz)));
			roll=(1.462-pitch)*fold-.075*sin(open*3.14159);
		} else if (kind>4.5) {
			open=smoothstep(.35+.113*along,.954,t);
			fold=1.-open;
			float pitch=atan(delta.y,max(.000001,length(delta.xz)));
			roll=-(1.337+pitch)*fold+.109*sin(open*3.14159);
		}
		vec3 unfold = (delta-lateral)*(1.-.19*fold)+lateral*(1.-.88*fold);
		vec3 ridge = cross(hinge,delta-lateral);
		unfold += ridge*abs(UV.x)*.3*fold;
		if(lily) unfold=delta+ridge*fold*.63;
		float grow = smoothstep(.07*along,.84+.13*along,t);
		if(kind>4.5) grow=.66*smoothstep(.0,.33,t)+.34*open;
		if(kind>7.5) grow=.73*smoothstep(.0,.402,age)+.27*open;
		VERTEX = pivot+turn(unfold,hinge,roll)*grow;
		NORMAL = turn(NORMAL,hinge,roll);
	}
	if((moonflowers || moon>.5) && kind>1.5 && kind<2.5){
		// Each cup closes on its own hinge at dawn. UV.y follows the blade
		// out of the calyx so the six tips curl back towards one another.
		vec3 delta=VERTEX-pivot;
		float noon=smoothstep(.059,.429,weather_outside.w+.047*sin(36.*pivot.x+19.*pivot.z));
		float pitch=atan(delta.y,max(.00001,length(delta.xz)));
		float angle=noon*smoothstep(.0,.957,t)*(.937+.53*UV.y-pitch);
		vec3 across=CUSTOM1.xyz*dot(CUSTOM1.xyz,delta);
		VERTEX=pivot+turn(delta-.64*noon*across,CUSTOM1.xyz,angle);
		NORMAL=turn(NORMAL,CUSTOM1.xyz,angle);
	}
	// The calyx, stalk and petals share one displacement at each node.
	// A light, crooked tip straightens under the new flowers' weight.
	if (hanging) {
		float drop=max(.0,UV2.x-8.);
		float since=max(.0,clock-UV2.y-drop*2.48);
		float curl=1.-smoothstep(.0,1.17,since);
		float pendulum=.129*exp(-1.86*since)*sin(6.29*since);
		vec2 dir=vec2(cos(UV2.y*39.),sin(UV2.y*39.));
		float sag=drop*min(1.,drop*5.2);
		VERTEX.xz+=dir*sag*(.25*curl+pendulum+.052*sin(garden_time*2.48+UV2.y*7.-drop));
		VERTEX.y+=sag*.12*curl;
	}
	// Use a coherent displacement field so a flower never detaches from its stem.
	spent=smoothstep(0.,.58,garden_time-retire+.16*sin(pivot.z*134.+pivot.x*15.));
	VERTEX.y-=spent*spent*.162;
	float kick=max(.0,garden_time-grew_at);
	// New leaf springs open once the stem stops. The previous rings remain anchored.
	float pop=smoothstep(.0,.19,kick)*exp(-4.71*kick)*sin(14.7*kick);
	VERTEX.y+=pop*.071*sway;
	VERTEX.y-=.043*wilt*sway;
	if(swell.x<1.) {
		float grown=mix(swell.x,1.,smoothstep(.0,1.,(garden_time-swell.y)/swell.z));
		VERTEX*=grown;
		pivot*=grown;
	}
	vec3 w = (MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float gust = dot(w.xz,vec2(1.2,.7))-garden_time*1.8;
	float wind = sin(gust)*.019+sin(gust*1.84+w.y*2.8)*.008;
	wind *= .53+.47*sin(dot(w.xz,vec2(-.5,.8))+garden_time*.63);
	vec2 d = w.xz-gardener.xz;
	vec2 step_aside = d*(1.-smoothstep(.08,.50,length(d)))*.63*(1.-smoothstep(.27,.68,w.y));
	VERTEX.xz += ((vec2(wind,.48*wind)*breeze*(1.+.913*weather_outside.y)+vec2(.046,.018)*weather_outside.y)+step_aside)*sway;
	if(!hanging && !lily && tree_duration==.0 && sway>.0){
		vec3 movement=part_low_plants(w);
		VERTEX.xz+=movement.xz*sway;
		VERTEX.y+=.077*movement.y*sway;
	}
	if(deciduous>.0 && kind>.5 && kind<1.5) {
		// Shed complete leaves. Every vertex shares its petiole coordinate.
		float cold=fract(sin(dot(pivot,vec3(88.377,78.233,34.245)))*43758.545);
		if(cold<deciduous) from_tip=-1.;
	}
	if(lily) {
		VERTEX.y+=.0038*sin(6.*w.x+3.7*w.z-1.49*garden_time)*UV.y;
		float since=clamp(garden_time-landing.z,0.,1.);
		float pad=1.-smoothstep(.03,.12,distance(pivot.xz,landing.xy));
		VERTEX.y-=.011*sin(22.*since)*pad*exp(-6.*since)*UV.y;
	}
	// Keep the view of the gardener open while playing. Leaves, flowers and
	// twigs draw back to their stalk. A trunk stays whole and solid, and the
	// camera moves around it instead (play/view.gd).
	bool timber=kind<.5 && translucence<.1;
	// Only the player's own lens opens the leaves. The sun draws its shadows
	// through a flat projection and must see the whole tree.
	bool lens_view=clear_view && PROJECTION_MATRIX[3][3]<.5;
	if(lens_view && kind<.5) {
		vec3 heart=(MODEL_MATRIX*vec4(pivot,1.)).xyz;
		float lens=1.-smoothstep(.2,.5,length(heart-CAMERA_POSITION_WORLD));
		VERTEX=mix(VERTEX,pivot,lens);
	}
	if(lens_view && !timber) {
		// The thick end of a twig stays, and thins to nothing along its length.
		// If it were cut at one size it would leave a loose spike in the air.
		float thick=kind<.5 ? smoothstep(.017,.034,length(VERTEX-pivot)) : 0.;
		// A blossom spur folds back onto its twig as one.
		if(cluster) pivot=vec3(0.);
		vec3 root=(MODEL_MATRIX*vec4(pivot,1.)).xyz;
		if(root.y>.137) {
			vec3 focus=gardener+vec3(.0,.463,.0);
			vec3 ray=CAMERA_POSITION_WORLD-focus;
			vec3 off=root-focus;
			float u=dot(ray,off)/max(dot(ray,ray),.0001);
			float gap=length(off-u*ray);
			// Leaves close to the lens fill the screen, so they open further.
			float room=mix(.3,.95,smoothstep(.3,.85,u));
			float part=(1.-smoothstep(room,room+.32,gap))*smoothstep(.0,.17,u*length(ray))*(1.-step(1.,u));
			part=max(part,1.-smoothstep(.75,1.25,length(root-CAMERA_POSITION_WORLD)));
			VERTEX=mix(VERTEX,pivot,part*(1.-thick));
			if(part>.985 && thick<.015) from_tip=-1.;
		}
	}
	// A leaf that has gone, or has not come yet, folds to a point. Throwing its
	// pixels away instead would make every shadow and depth pass run the whole
	// of the colouring below.
	if(spent>.996 || (kind>.5 && from_tip<-.00001)) VERTEX=pivot;
	// Set each leaf's shadow just behind it, away from the sun, so the grain of
	// the shadow map never falls on the leaf that cast it.
	if(PROJECTION_MATRIX[3][3]>.5 && kind>.5) {
		vec3 behind=transpose(mat3(MODEL_MATRIX))*sun_bearing;
		VERTEX-=behind/max(dot(MODEL_MATRIX[0].xyz,MODEL_MATRIX[0].xyz),.0001)*.034;
	}
	plant_pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	vitality = (1.-smoothstep(.0,1.3,clock_raw-CUSTOM0.w))*exposure;
	}
}
float bark_hash(vec2 p){
	vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
	a+=dot(a,a.yzx+33.33);
	return fract((a.x+a.y)*a.z);
}
// Both patterns repeat around the limb, so the bark has no seam.
float bark_noise(vec2 p,float around){
	vec2 i=floor(p);
	vec2 f=fract(p);
	f=f*f*(3.-2.*f);
	float l=mod(i.x,around);
	float r=mod(i.x+1.,around);
	return mix(mix(bark_hash(vec2(l,i.y)),bark_hash(vec2(r,i.y)),f.x),mix(bark_hash(vec2(l,i.y+1.)),bark_hash(vec2(r,i.y+1.)),f.x),f.y);
}
vec3 bark_plate(vec2 p){
	p.x+=.55*sin(p.y*1.7)+.23*sin(p.y*4.3+1.7);
	vec2 cell=floor(p);
	vec2 f=fract(p);
	float near=9.;
	float next=9.;
	float tone=0.;
	for(int y=-1;y<=1;y++){
		for(int x=-1;x<=1;x++){
			vec2 g=vec2(float(x),float(y));
			vec2 id=vec2(mod(cell.x+g.x,13.),cell.y+g.y);
			vec2 spot=g+.5+.42*(vec2(bark_hash(id),bark_hash(id+31.7))*2.-1.)-f;
			float d=dot(spot,spot);
			if(d<near){
				next=near;
				near=d;
				tone=bark_hash(id+7.3);
			} else next=min(next,d);
		}
	}
	return vec3(sqrt(next)-sqrt(near),tone,p.y);
}
void fragment(){
	vec3 tint = COLOR.rgb;
	if(kind>.5){
		tint*=season_tint;
		tint=mix(tint,vec3(.61,.292,.085)*(.69+.47*tint.g),wilt);
	}
	float midrib = (1.-smoothstep(.012,.085,abs(UV.x)))*(1.-smoothstep(.7,1.,UV.y));
	if(kind>.5 && kind<1.5){
		tint = mix(tint,tint*.9,midrib*.7);
		float secondary=abs(fract(UV.y*5.3-abs(UV.x)*.62)-.5);
		float vein=(1.-smoothstep(.0,.048+fwidth(secondary),secondary))*(1.-smoothstep(.62,.92,abs(UV.x)));
		tint+=vec3(.007,.009,.001)*vein*(1.-UV.y);
		tint += .014*smoothstep(.8,1.,abs(UV.x))*vec3(1.,1.,.44);
	}
	if(kind>3.5 && kind<4.5) {
		// The large ribs fan out from the petiole. Narrow lateral veins
		// scatter before reaching the lighter margin.
		float vein_angle=(UV.x+.031*sin(UV.x*8.+UV.y*1.43))*10.;
		float radial_vein=abs(fract(vein_angle+.5)-.5);
		float opacity=smoothstep(.02,.19,UV.y)*(1.-smoothstep(.81,.998,UV.y));
		float major=1.-smoothstep(.003,.019+fwidth(vein_angle),radial_vein);
		float side=abs(fract(UV.y*12.-radial_vein*.95+.5)-.5);
		tint+=vec3(.11,.088,.016)*opacity*(major+.36*(1.-smoothstep(.0,.12,side)));
		tint*=.86+.12*smoothstep(.11,.57,UV.y)+.028*sin(vein_angle*3.14);
		tint=mix(tint,vec3(.75,.93,.27),.44*smoothstep(.976,1.,UV.y));
	}
	if(kind>8.5) {
		tint=mix(vec3(.19,.47,.053),tint,smoothstep(.26,.97,maturity));
		tint*=.97+.032*sin(UV.x*43.+2.*UV.y);
	} else if(kind>7.5) {
		float striation=cos(24.*UV.x+.6*sin(4.*UV.y));
		tint*=.78+.22*smoothstep(.0,.71,UV.y)+.036*striation;
		tint+=vec3(.11,.04,.029)*pow(abs(UV.x),4.);
	} else if(kind>4.5) {
		float rim=smoothstep(.55,1.,max(abs(UV.x),UV.y));
		tint=mix(tint,vec3(1.,.75,.88),rim*.36);
		tint*=.79+.21*smoothstep(.03,.46,UV.y);
		if(kind<5.5) {
			float guide=length(vec2(UV.x*1.06,(UV.y-.41)*1.46));
			tint=mix(tint,vec3(1.,.93,.8),.9*(1.-smoothstep(.22,.61,guide)));
			tint=mix(tint,vec3(1.,.63,.15),.94*(1.-smoothstep(.11,.238,guide)));
			float veins=cos(19.*UV.x/(UV.y+.43)+.46*sin(UV.y*10.));
			tint*=1.+.048*veins*smoothstep(.15,.48,guide)*(1.-rim);
		}
	}
	if(kind<.5 && translucence<.1) {
		// Bark breaks into long plates. The gaps between them are real relief,
		// so their edges catch the sun and nothing is drawn on the wood.
		vec2 grid=vec2(UV.x*13.,UV.y*.37);
		vec2 texel=fwidth(vec2(UV.x<.06||UV.x>.94?.0:grid.x,grid.y));
		float sharp=1.-smoothstep(.12,.55,max(texel.x,texel.y));
		vec3 plate=bark_plate(grid);
		float patches=bark_noise(vec2(UV.x*4.,UV.y*.21),4.);
		// Fissures open and close along the trunk. Worn stretches run smooth.
		float worn=smoothstep(.3,.75,bark_noise(vec2(UV.x*7.,UV.y*.53+9.),7.));
		float gap=mix(smoothstep(-.04,.52,plate.x),1.,.72*worn);
		float grain=bark_noise(vec2(UV.x*46.,UV.y*2.6),46.)*.6+bark_noise(vec2(UV.x*92.,UV.y*7.),92.)*.4;
		float height=gap*(.86+.14*plate.y)+(grain-.5)*.2;
		tint*=mix(vec3(.9),mix(vec3(.66,.6,.56),vec3(1.),gap)*(.92+.15*plate.y)*(.84+.32*grain),sharp);
		tint=mix(tint,tint*vec3(1.13,1.12,1.1),smoothstep(.45,.8,patches));
		// Moss and lichen settle on the damp foot and the tops of limbs.
		vec3 face=mat3(INV_VIEW_MATRIX)*NORMAL;
		float moss=smoothstep(.5,.86,patches*.55+.34*max(face.y,.0)+.42*(1.-smoothstep(.03,.42,plant_pos.y)))*(1.-.45*gap*sharp);
		tint=mix(tint,vec3(.17,.21,.055)*(.75+.5*grain),moss*.5);
		// Surface gradient bump, faded before the plates get finer than a pixel.
		vec3 dx=dFdx(VERTEX);
		vec3 dy=dFdy(VERTEX);
		vec3 r1=cross(dy,NORMAL);
		vec3 r2=cross(NORMAL,dx);
		float area=dot(dx,r1);
		float deep=.0105*sharp;
		vec3 slope=sign(area)*(dFdx(height)*r1+dFdy(height)*r2)*deep;
		vec3 bumped=abs(area)*NORMAL-slope;
		if(dot(bumped,bumped)>1e-20) NORMAL=normalize(mix(NORMAL,normalize(bumped),.85));
	}
	float fine=1.-smoothstep(.002,.009,length(fwidth(rest)));
	if(kind<.5 && translucence>=.1 && tint.r>tint.g*1.12) {
		// Young bark is thinner: long furrows, pale scuffs and small knots.
		// Measured from the middle of the stem, so furrows follow every bend.
		// Going by direction keeps a thin twig as furrowed as a thick one.
		vec3 q=normalize(around_stem+vec3(1e-5))*.055+dot(rest,vec3(.5,.62,.41))*vec3(.15,.13,.14);
		float furrow=sf_noise(q*58.+sf_noise(rest*17.)*1.4);
		float skin2=sf_noise(q*170.);
		float scuff=smoothstep(.55,.72,sf_noise(rest*13.+4.));
		float cleft=smoothstep(.2,.52,furrow);
		float pale=smoothstep(.56,.64,dot(tint,vec3(.3,.59,.11)));
		vec3 rough_skin=mix(vec3(.62,.57,.54),vec3(1.12),cleft)*(.9+.2*skin2)*(1.+.2*scuff);
		// A palm's fibres are fine and even, with no furrows in them.
		float palm=smoothstep(.44,.5,dot(tint,vec3(.3,.59,.11)))*(1.-pale);
		rough_skin=mix(rough_skin,vec3(.93+.16*skin2),palm*.88);
		cleft=mix(cleft,1.,palm*.85);
		// Birch peels in thin pale sheets, with short dark dashes across them.
		float dash=smoothstep(.66,.73,sf_noise(rest*vec3(13.,74.,13.)+2.))*smoothstep(.35,.5,sf_noise(rest*5.));
		vec3 sheet=vec3(1.3,1.32,1.34)*(.9+.2*sf_noise(rest*vec3(7.,38.,7.)))*mix(vec3(1.),vec3(.2,.17,.16),dash);
		tint*=mix(vec3(1.),mix(rough_skin,sheet,pale),max(fine,.35));
		NORMAL=sf_relief(NORMAL,VERTEX,(cleft*.0028+skin2*.0006)*fine);
	} else if(kind>.5 && kind<1.5) {
		// Leaves are never one flat green. They mottle, and puff up between veins.
		float mottle=sf_noise(rest*31.)*.6+sf_noise(rest*88.)*.4;
		tint*=mix(vec3(.9,.92,.86),vec3(1.09,1.07,1.1),mottle);
		float rib=abs(fract(UV.y*5.3-abs(UV.x)*.62)-.5);
		NORMAL=sf_relief(NORMAL,VERTEX,(smoothstep(.0,.2,rib)*.0009+mottle*.0004)*fine);
	} else if(kind>1.5 && kind<2.5) {
		// Fine veins fan out along a petal.
		float vein=sf_noise(vec3(UV.x*15.,UV.y*1.7,rest.x*4.));
		tint*=1.+(.13*(vein-.5)*(.4+.6*UV.y)+.08*(sf_noise(rest*60.)-.5))*fine;
	}
	ALBEDO = mix(tint,vec3(.80,.80,.19),.16*vitality);
	float leaf=smoothstep(.01,.096,tint.g-tint.r);
	if(plant_pos.y<300.){
		ALBEDO*=mix(vec3(1.),season_green,leaf);
		float cap=smoothstep(.06,.67,dot(NORMAL,mat3(VIEW_MATRIX)*vec3(0.,1.,0.)));
		ALBEDO=mix(ALBEDO,vec3(.862,.913,.96),cap*weather_outside.z*.91);
	}
	// Leave headroom above pale petals, or full sun flattens their curve.
	if(kind>1.5&&kind<2.5) ALBEDO*=1.-.3*smoothstep(.55,1.,dot(ALBEDO,vec3(.3,.6,.1)));
	// Leaves shade one another. Open sky reaches a blade only in part, which
	// leaves deep green between the lit ones.
	if(kind>.5) AO=kind<1.5||(kind>2.5&&kind<3.5)?mix(.46,.72,UV.y):mix(.72,.98,UV.y);
	ROUGHNESS=.86-.29*weather_outside.x;
	// A dry leaf hardly mirrors the sky. A wet one does.
	SPECULAR=mix(.12,.5,weather_outside.x);
	// Backlit leaves stay luminous, but hold the shape of the fold.
	vec3 skin=NORMAL;
	NORMAL = normalize(NORMAL+VIEW*.16);
	float back = 1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.);
	bool thin=kind>.5 && kind<8.5 && !(kind>2.5 && kind<3.5);
	EMISSION = tint*(.017+(thin?.07:.145)*translucence+.04*back)+vec3(.44,.31,.024)*vitality*vitality;
	if(thin){
		// Pigment tints transmitted light twice: rose in petals, lime in leaves.
		bool blossom=kind>1.5;
		vec3 dye=blossom?mix(vec3(1.),tint*1.15,.35)*vec3(1.,.95,1.12):vec3(.46,.86,.22);
		BACKLIGHT=dye*translucence*(blossom?mix(.86,1.05,UV.y):mix(1.,.62,midrib));
	}
	if(kind>4.5&&kind<8.5) EMISSION+=tint*(.076+.124*UV.y*UV.y);
	if((moonflowers || moon>.5) && kind>1.5 && kind<2.5){
		float fringe=smoothstep(.74,1.,UV.y)+.27*abs(UV.x);
		EMISSION+=mix(tint,tint*vec3(1.35,1.5,2.1),moon)*(.294+.381*fringe+midrib*.236)*(1.-smoothstep(.036,.447,weather_outside.w));
	}
	ALBEDO=to_light(ALBEDO);
	EMISSION=to_glow(EMISSION);
}
// Sun and lamps shine through thin tissue. Everything here is scaled by
// ATTENUATION, so a leaf in the shade of another tree goes dark with it.
void light(){
	float face=dot(NORMAL,LIGHT);
	float ahead=max(dot(-VIEW,LIGHT),0.);
	float through=.62*max(-face,0.)+.42*ahead*ahead*ahead+.07;
	// A lamp is weak beside the sun, so far less of it comes through a leaf.
	if(!LIGHT_IS_DIRECTIONAL) through*=.3;
	// Warm lamps would turn green leaves yellow. Leaves drink much of that red.
	float leafy=LIGHT_IS_DIRECTIONAL?0.:smoothstep(1.,1.3,BACKLIGHT.r/max(BACKLIGHT.b*2.,.001));
	vec3 beam=LIGHT_COLOR*ATTENUATION/PI*mix(vec3(1.),vec3(.5,.72,.8),leafy);
	// Direct light picks up the pigment it falls on, so full sun makes a leaf
	// or petal richer. It also stays below white, which keeps the curves.
	if(kind>.5){
		vec3 seen=to_paint(ALBEDO);
		vec3 pigment=seen/max(max(seen.r,seen.g),max(seen.b,.001));
		beam*=mix(vec3(1.),pigment,.6)*.8;
	}
	DIFFUSE_LIGHT+=beam*(max(face,0.)+BACKLIGHT*through);
	// A clear sheen where light grazes a petal's rim.
	float rim=1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.);
	// Leaves, petals and buds have a satin skin.
	if(kind>.5&&(kind<2.5||kind>8.5)) SPECULAR_LIGHT+=beam*step(0.,face)*pow(max(dot(NORMAL,normalize(LIGHT+VIEW)),0.),24.)*(kind<1.5?.13:.12);
	SPECULAR_LIGHT+=beam*rim*rim*rim*max(face,0.)*.2*min(BACKLIGHT.b*1.4,1.);
}
