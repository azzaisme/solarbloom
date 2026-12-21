global uniform vec3 sun_bearing;

// Shortest arc from local +Y to the actual lit direction. This is well
// defined even at solar noon, where an azimuth would be ambiguous.
vec3 face_sky(vec3 v,vec3 to){
	vec3 axis=vec3(to.z,.0,-to.x);
	return v+cross(axis,v)+cross(axis,cross(axis,v))/(1.+to.y);
}

void track_sky(inout vec3 p,inout vec3 normal,float part,vec3 sun,float life,float day){
	vec3 centre=vec3(.0,1.189,.0);
	vec3 crown=p-centre;
	float awake=smoothstep(.214,.78,life)*smoothstep(.081,.475,day);
	if(part>=13.){
		float a=fract(part)*6.283185;
		vec3 outwards=vec3(sin(a),.0,cos(a));
		vec3 side=vec3(outwards.z,.0,-outwards.x);
		// The shutters unlatch in sequence, then lie open in a single plane.
		float shut=1.-smoothstep(.21+.17*fract(a*.941),.92,awake);
		float angle=shut*(1.178+.069*cos(4.*a));
		vec3 pivot=outwards*.113;
		vec3 radius=crown-pivot;
		radius-=side*(dot(side,radius)*.407*shut);
		float sn=sin(angle),cs=cos(angle);
		crown=pivot+cs*radius-sn*cross(side,radius)+(1.-cs)*side*dot(side,radius);
		normal=cs*normal-sn*cross(side,normal)+(1.-cs)*side*dot(side,normal);
	}
	vec3 axis=normalize(mix(vec3(.0,1.,.0),sun,awake));
	p=centre+face_sky(crown,axis);
	normal=face_sky(normal,axis);
}

global uniform vec3 vega_chart;
void orbit(inout vec3 p,inout vec3 normal,float part,float life,float time,mat4 model,float seed,float began){
	float start=smoothstep(.08,.818,life);
	float theta=.39*sin(time*.359+seed);
	if(part<15.5){
		float speed=part<14.5?.331:-.673;
		// Take the short way out of the parked pose. Wrap the initial
		// phase once so the hoops do not spin faster late in the day.
		float zero=began*speed+seed;
		theta=atan(sin(zero),cos(zero))+(time-began)*speed;
	}else if(vega_chart.x>=0. && dot(vega_chart.yz,vega_chart.yz)>.01){
		vec2 target=vega_chart.yz-model[3].xz;
		vec3 sight=transpose(mat3(model))*vec3(target.x,.0,target.y);
		theta=atan(sight.x,sight.z);
	}
	theta*=start;
	mat2 spin=mat2(vec2(cos(theta),-sin(theta)),vec2(sin(theta),cos(theta)));
	p.xz=spin*p.xz;
	normal.xz=spin*normal.xz;
}
