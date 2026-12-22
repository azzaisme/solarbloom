shader_type canvas_item;
render_mode blend_disabled,unshaded;
// Marches the cloud layer into a map of the upper sky. Across is bearing and
// up is elevation. Red holds direct light, green light from the open sky,
// blue the clear air in front, and alpha how much sky the cloud hides.
uniform sampler3D puffs : repeat_enable,filter_linear;
uniform sampler3D wisps : repeat_enable,filter_linear;
uniform vec3 aim=vec3(0.,1.,0.);
uniform float clouds=0.;
uniform float hours=0.;
uniform float wind=0.;
uniform vec2 extent=vec2(4096.,1024.);
const float BASE=1.15;
const float TOP=3.35;
const float THICK=30.;

float slab(vec3 p,bool fine){
	float h=(p.y-BASE)/(TOP-BASE);
	if(h<0.||h>1.) return 0.;
	// Keep the pattern's coordinates positive. Its tile tears at zero.
	vec3 q=p+vec3(400.+hours*(.0035+.02*wind),0.,400.+hours*.0014);
	float field=texture(wisps,vec3(q.x*.052,.37,q.z*.052)).r*.62+texture(wisps,vec3(q.z*.151,.81,q.x*.151)).r*.38;
	float edge=mix(.53,.2,smoothstep(.0,.95,clouds));
	float cover=smoothstep(edge,edge+.21,field);
	if(cover<=0.) return 0.;
	// Flat bases, with towers rising where the air is most moist.
	float roof=mix(.16,mix(.95,.55,clouds),cover);
	float form=smoothstep(.0,.055,h)*sqrt(max(0.,1.-h/roof))*mix(.55,1.,cover);
	if(form<=0.) return 0.;
	float lump=texture(puffs,q*vec3(.23,.3,.23)).r;
	float d=form-(1.-lump)*.74;
	if(fine){
		float curl=texture(puffs,q*.71+lump*.07).r;
		float lace=texture(puffs,q*1.9).r;
		float fray=texture(puffs,q.zxy*4.7).r;
		d-=(1.-curl)*.3+(1.-lace)*.15+(1.-fray)*.07;
	} else d-=.1;
	return clamp(d*4.6,0.,1.);
}

void fragment(){
	vec2 uv=FRAGCOORD.xy/extent;
	float turn=(uv.x-.5)*6.2831853;
	float rise=(1.-uv.y)*1.5707963;
	vec3 d=vec3(cos(turn)*cos(rise),sin(rise),sin(turn)*cos(rise));
	float lift=d.y+.035;
	float t=BASE/lift;
	float last=min(TOP/lift,t+15.);
	float wide=(last-t)/110.;
	float fine=wide*.4;
	float clear=1.;
	float sunny=0.;
	float open=0.;
	float near=0.;
	int inside=0;
	for(int i=0;i<330;i++){
		if(t>last||clear<.01) break;
		vec3 p=vec3(d.x*t,lift*t,d.z*t);
		// The plain form is a little larger, so the search never skips a wisp.
		float dense=slab(p,inside>0);
		if(inside==0){
			if(dense>0.){
				// Step back and walk the surface closely.
				t-=wide*.9;
				inside=4;
				continue;
			}
			t+=wide;
			continue;
		}
		if(dense>0.){
			inside=4;
			float tau=slab(p+aim*.04,true)*.07+slab(p+aim*.11,true)*.1+slab(p+aim*.24,true)*.17+slab(p+aim*.46,false)*.27+slab(p+aim*.85,false)*.45;
			tau*=15.;
			float light=.62*exp(-tau)+.27*exp(-.28*tau)+.11*exp(-.07*tau);
			float h=(p.y-BASE)/(TOP-BASE);
			float gap=1.-.42*slab(p+vec3(0.,.16,0.),false);
			float part=1.-exp(-dense*fine*THICK);
			sunny+=clear*part*light*(1.-.35*exp(-dense*6.));
			open+=clear*part*mix(.52,1.,smoothstep(.0,.6,h))*gap;
			near+=clear*part*exp(-t*.036);
			clear*=1.-part;
		} else if(slab(p,false)<=0.) inside--;
		t+=fine;
	}
	float hide=1.-clear;
	float inv=1./max(hide,.0001);
	COLOR=vec4(sqrt(sunny*inv),open*inv,near*inv,hide*smoothstep(.0,.045,rise));
}
