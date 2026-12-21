// A continuous design, in metres, on the actual walkable surface: the
// ramps need no overlapping decals and pulses reveal only their own tile.
global uniform vec2 tock_clock;

float band(float d,float width,float pixel){
	return 1.-smoothstep(max(.0,width-pixel),width+pixel,d);
}

vec3 plaza_dial(vec3 paving,vec2 q,float active,float grit,float pixel,out vec3 rays){
	float r=length(q);
	vec2 unit=q/max(.001,r);
	float a=fract(atan(unit.x,-unit.y)/6.283185307);
	float u=abs(r-4.68);
	float spoke=abs(fract(a*12.+.5)-.5)*2.45044;
	float minute=abs(fract(a*60.+.5)-.5)*.49009;
	float mark=length(vec2(spoke,u));
	float edge=max(band(u,.304,pixel),band(mark,.344,pixel));
	float bright=smoothstep(.027,.96,active);
	float light=.163+1.611*(1.-weather_outside.w);
	vec3 brass=mix(vec3(.356,.203,.094),vec3(.991,.667,.186),bright);
	vec3 tile=mix(vec3(.137,.174,.191),vec3(.074,.323,.272),bright);
	float join=abs(fract(a*72.+.5)-.5)*.408;
	float mortar=band(join,.011,pixel);
	float tessera=.92+.081*sin(floor(a*72.+.5)*9.48);
	tile*=tessera;
	tile=mix(tile,vec3(.037,.058,.047),mortar*.74);
	float diamond=abs(fract(a*120.)-.5)*.244;
	float picked=max(band(abs(u-.239),.026,pixel),band(abs(u-.294),.01,pixel));
	picked=max(picked,band(minute,.018,pixel)*band(u,.112,pixel));
	picked=max(picked,band(diamond+abs(u-.169),.034,pixel));
	float pearl=band(mark,.114,pixel);
	float d=band(abs(mark-.167),.024,pixel);
	tile=mix(tile,brass,picked);
	tile=mix(tile,vec3(.061,.11,.118),band(mark,.207,pixel));
	tile=mix(tile,brass,d);
	tile=mix(tile,mix(vec3(.422,.233,.173),vec3(.97,.882,.617),bright),pearl);
	float hour=fract(tock_clock.x/720.);
	float sweep=fract(tock_clock.x/60.);
	float hr=abs(fract(a-hour+.5)-.5)*29.405;
	float m=abs(fract(a-sweep+.5)-.5)*29.405;
	float hour_hand=band(hr,.147,pixel)*band(u,.369,pixel);
	float minute_hand=band(m,.047,pixel)*band(u,.331,pixel);
	float wind=tock_clock.y;
	float ornate=1.-smoothstep(.32,.451,u);
	float bloom=exp(-hr*2.251)+exp(-m*4.53);
	vec3 fire=vec3(1.,.57,.093);
	vec3 cool=vec3(.124,.77,.965);
	rays=(fire*hour_hand+cool*minute_hand)*(.31+.683*wind);
	rays+=light*(fire*(pearl*.63+d*.199+picked*.121)+mix(fire,cool,.43)*bloom*.461);
	rays*=bright*ornate;
	tile*=.864+.237*grit;
	tile=mix(tile,paving,.158+.137*grit);
	return mix(paving,tile,edge*mix(.622,1.,bright));
}
