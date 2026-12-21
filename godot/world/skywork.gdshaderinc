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
