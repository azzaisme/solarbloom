shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_disabled;
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
global uniform vec3 gardener;
#include "res://plants/part.gdshaderinc"
global uniform bool clear_view;
uniform float retire = 1000000.;
uniform float planted = 1000000.0;
uniform vec2 pulse_dir = vec2(0.0);
uniform float rate = 1.0;
uniform float breeze = 1.0;
uniform float tree_duration=0.;
uniform float growth_stop = 1000000.;
uniform float grew_at = -2000.;
uniform float parched = 0.;
uniform bool copse = false;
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
varying float translucence;
varying vec3 plant_pos;
vec3 turn(vec3 p, vec3 a, float angle) {
	float s=sin(angle), c=cos(angle);
	return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);
}
void vertex() {
	bool hanging = UV2.x >= 7.9;
	float born = copse ? INSTANCE_CUSTOM.x*16.+INSTANCE_CUSTOM.y : planted;
	wilt = copse ? 1.-INSTANCE_CUSTOM.z : parched;
	float clock = (garden_time-born-(hanging ? 0. : .41*dot(UV2,pulse_dir)))*rate;
	float clock_raw=clock;
	clock=min(clock,growth_stop);
	float age = clock-CUSTOM0.w;
	kind = CUSTOM2.x;
	bool lily = kind>3.5 && kind<4.5;
	vec3 pivot = CUSTOM0.xyz;
	float exposure = CUSTOM2.z;
	translucence = CUSTOM2.w;
	float sway = CUSTOM2.y;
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
		vec3 center=mix(CUSTOM1.xyz,pivot,k);
		float width=smoothstep(.0,.061,age)*(.39+.61*smoothstep(.012,.48,age));
		if(tree_duration>.0) width*=.193+.807*smoothstep(.145,.773,clock/tree_duration);
		VERTEX=center+(VERTEX-pivot)*width;
		from_tip=k>0.?max(.0,age):age;
	} else if(kind > 8.5) {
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
	if(moonflowers && kind>1.5 && kind<2.5){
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
	plant_pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	vitality = (1.-smoothstep(.0,1.3,clock_raw-CUSTOM0.w))*exposure;
}
void fragment(){
	if (spent>.996 || from_tip < -.00001) discard;
	// Open a small sightline when the *play* camera passes through a canopy.
	// Preserve all silhouettes in the photographic and guided views.
	if(clear_view && plant_pos.y>.137){
		vec3 focus=gardener+vec3(.0,.463,.0);
		vec3 to_camera=CAMERA_POSITION_WORLD-focus;
		vec3 to_plant=plant_pos-focus;
		float u=dot(to_camera,to_plant)/max(dot(to_camera,to_camera),.0001);
		if(u>.0 && u<1.) {
			float dist=length(to_plant-u*to_camera);
			float a=(1.-smoothstep(.25,.57,dist))*smoothstep(.0,.17,u*length(to_camera));
			float dither=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711,.00584))));
			if(a>dither) discard;
		}
	}
	vec3 tint = COLOR.rgb;
	if(kind>.5){
		tint*=season_tint;
		tint=mix(tint,vec3(.61,.292,.085)*(.69+.47*tint.g),wilt);
	}
	float midrib = (1.-smoothstep(.012,.085,abs(UV.x)))*(1.-UV.y);
	if(kind>.5 && kind<1.5){
		tint = mix(tint,tint*1.26+vec3(.045,.04,.001),midrib);
		float secondary=abs(fract(UV.y*5.3-abs(UV.x)*.62)-.5);
		float vein=(1.-smoothstep(.0,.048+fwidth(secondary),secondary))*(1.-smoothstep(.62,.92,abs(UV.x)));
		tint+=vec3(.018,.022,.003)*vein*(1.-UV.y);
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
	ALBEDO = mix(tint,vec3(.80,.80,.19),.16*vitality);
	float leaf=smoothstep(.01,.096,tint.g-tint.r);
	if(plant_pos.y<300.){
		ALBEDO*=mix(vec3(1.),season_green,leaf);
		float cap=smoothstep(.06,.67,dot(NORMAL,mat3(VIEW_MATRIX)*vec3(0.,1.,0.)));
		ALBEDO=mix(ALBEDO,vec3(.862,.913,.96),cap*weather_outside.z*.91);
	}
	ROUGHNESS=.86-.29*weather_outside.x;
	// Backlit leaves stay luminous, but hold the shape of the fold.
	NORMAL = normalize(NORMAL+VIEW*.16);
	float back = 1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.);
	EMISSION = tint*(.017+.145*translucence+.04*back)+vec3(.44,.31,.024)*vitality*vitality;
	if(kind>4.5&&kind<8.5) EMISSION+=tint*(.076+.124*UV.y*UV.y);
	if(moonflowers && kind>1.5 && kind<2.5){
		float fringe=smoothstep(.74,1.,UV.y)+.27*abs(UV.x);
		EMISSION+=tint*(.294+.381*fringe+midrib*.236)*(1.-smoothstep(.036,.447,weather_outside.w));
	}
}
