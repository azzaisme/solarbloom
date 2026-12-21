shader_type spatial;
render_mode cull_disabled;

#include "res://water/noise.gdshaderinc"
global uniform float garden_time;
global uniform vec4 weather_outside;
uniform float began=-15.;
uniform float mended=0.;
uniform float previous=0.;
uniform float seed=0.;
uniform bool garland=false;
uniform bool home=false;
varying float live;
varying float facing;
varying vec3 local;
varying float sunlight;
varying float seam;

// Each repair moves along the warp and weft of one piece of cloth.
// The ragged, slumped ends pull up to their old positions on the rail.
void vertex(){
	float phase=clamp((garden_time-began)/1.897,0.,1.);
	live=mix(previous,mended,phase);
	local=VERTEX;
	float sun=weather_outside.w;
	float k=UV.x;
	seam=.0;
	float kind=round(k);
	if(kind==3.||kind==4.){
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

void fragment(){
	float tag=round(UV.x);
	float age=1.-smoothstep(.019,.672,live);
	vec3 raw=COLOR.rgb;
	vec2 coord=local.xz+vec2(.476,-.86)*local.y;
	vec2 wood=local.xz+vec2(.014,.537)*local.y;
	float grain=noise(coord*118.);
	float speck=noise(coord*23.7+seed);
	float patina=noise(coord*3.94+seed);
	float worn=smoothstep(.515,.661,.278*grain+.39*speck+.332*patina);
	float metal=(tag==2.||tag==7.)?1.:0.;
	float cloth=(tag==3.||tag==4.)?1.:0.;
	float fresh=tag==6.?1.:0.;
	float bulb=tag==5.?1.:0.;
	float brass=tag==2.?1.:0.;
	float shade=1.-smoothstep(.0,.277,local.y);
	float stain=(.167+age*.86)*worn;
	float wash=age*.661;
	vec3 c=raw;
	if(tag<1.5){
		float fibre=noise(wood*vec2(17.,153.)+patina*.249);
		c*=.772+.319*fibre;
		if(tag==1.)c=mix(c,vec3(.36,.151,.064),stain*.733);
	} else if(cloth>.5){
		c*=.896+.139*grain;
		c=mix(c,vec3(.191,.065,.039),.24*seam);
		c=mix(c,vec3(.263,.123,.065),stain*.57);
	} else if(metal>.5){
		c=mix(c,mix(vec3(.283,.076,.03),vec3(.023,.227,.144),brass),stain*.87);
	}
	if(tag==9.||tag==10.||tag==15.){
		float chip=smoothstep(.54,.763,.35*speck+.413*patina+.237*grain);
		float streak=smoothstep(.39,.677,noise(local.xz*17.+vec2(local.y*.657))*.48+.52*patina);
		vec3 patina_colour=tag==9.?vec3(.42,.269,.161):vec3(.223,.27,.161);
		c=mix(c,patina_colour,chip*(.183+age*.631)+.31*age*streak);
		c*=.973-.085*speck;
	}
	float grey=dot(c,vec3(.299,.587,.114));
	c=mix(c,vec3(1.09,.908,.736)*grey,wash);
	c*=.834+.114*grain+.078*speck+.114*patina;
	c*=1.-.27*age-.509*shade;
	float rain=weather_outside.x;
	float top=max(.0,facing);
	float snow=smoothstep(.18,.79,top)*smoothstep(.31,.958,weather_outside.z*.859+.319*patina);
	c*=1.-rain*(.193+.066*top);
	ALBEDO=mix(c,vec3(.913,.962,1.),.931*snow);
	float lit=smoothstep(.255,.689,live-(garland?.161*fract(local.x*.277+local.z*.291):.0))*(.23+3.184*(1.-sunlight));
	float fall=(garland||home)?.0:1.-smoothstep(.081,.697,length(local-vec3(-.313,1.121,.201)));
	EMISSION=vec3(1.,.47,.138)*lit*(bulb+fall*fall*.123*c);
	METALLIC=metal*(1.-snow)*(.57-.236*stain);
	ROUGHNESS=clamp(.843-.39*metal-.23*fresh-.34*rain+.18*stain+.16*snow,.284,.919);
	if(tag==8.){
		vec3 n=normalize(NORMAL);
		float rim=pow(1.-abs(dot(VIEW,n)),3.);
		float curtains=noise(local.xz * 11. + seed)+.18*noise(coord*31.);
		float hot=.247+.192*curtains+.073*grain+.317*rim;
		float lit_side=.69+.31*smoothstep(.15,.429,patina);
		float power=lit*hot*lit_side;
		ALBEDO=mix(ALBEDO,vec3(.49,.72,.913),(.094+rim*.781)*sunlight);
		EMISSION=vec3(1.,.475,.119)*power;
		ROUGHNESS=.229;
	}
	if(!FRONT_FACING)NORMAL=-NORMAL;
}
