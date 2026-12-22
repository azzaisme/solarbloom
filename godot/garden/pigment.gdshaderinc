// Every surface here is mixed in the colours you see on screen. The renderer
// works in amounts of light, so each shader turns its finished colour into
// light once, at the very end, and turns the screen back into paint to read it.
vec3 to_light(vec3 c){
	c=max(c,vec3(0.));
	return mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,vec3(lessThan(c,vec3(.04045))));
}
// Something brighter than white keeps its colour and its strength.
vec3 to_glow(vec3 c){
	float peak=max(1.,max(c.r,max(c.g,c.b)));
	return to_light(c/peak)*peak;
}
vec3 to_paint(vec3 c){
	c=max(c,vec3(0.));
	return mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,vec3(lessThan(c,vec3(.0031308))));
}
