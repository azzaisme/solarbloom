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

global uniform vec3 vega_chart;

// Keep the complete ring on the summit. The eastern cliff cuts through
// a circle of radius 3.35 so the dial narrows gently under that cornice.
vec3 star_map(vec3 stone,vec2 q,float alive,float grit,float pixel,float time,out vec3 rays){
	q.x+=.247*max(.0,q.x);
	float r=length(q);
	vec2 unit=q/max(.001,r);
	float a=fract(atan(unit.x,-unit.y)/6.2831853);
	float offset=r-3.35;
	float u=abs(offset);
	float fraction=a*20.+.5;
	int id=int(floor(fraction))%20;
	float across=(fract(fraction)-.5)*1.05243;
	float x=abs(across);
	float radius=length(vec2(across,u));
	float bright=smoothstep(.024,.903,alive);
	float edge=max(band(u,.194,pixel),band(radius,.273,pixel));
	bool lens=vega_chart.x>=.0;
	bool found=lens && (int(vega_chart.x)&(1<<id))!=0;
	vec3 gold=mix(vec3(.369,.184,.081),vec3(.976,.658,.247),bright);
	vec3 china=mix(vec3(.162,.189,.207),vec3(.045,.094,.216),bright);
	vec3 tile=mix(china,vec3(.174,.283,.484),.37+.213*sin(61.*r+12.*a));
	float fine=band(abs(u-.183),.012,pixel);
	fine=max(fine,band(abs(u-.151),.007,pixel));
	float bead=abs(fract(a*120.+.5)-.5)*.1754;
	float ticks=band(bead,.011,pixel)*band(u,.113,pixel);
	float track=band(abs(.079*sin(31.415926*a)-offset),.016,pixel);
	tile=mix(tile,gold,max(ticks*.64,max(fine,track)));
	tile=mix(tile,china,band(radius,.244,pixel));
	float surround=max(band(abs(radius-.229),.031,pixel),band(abs(radius-.172),.008,pixel));
	tile=mix(tile,gold,surround);
	// Four long points with a second small cross behind them.
	float flare=band(min(2.47*x+.8*u,2.47*u+.8*x),.149,pixel);
	float diagonal=band(abs(x-u)*1.662+x+u,.147,pixel);
	float star=max(flare,diagonal);
	float gem=band(radius,.046,pixel);
	float lit=bright*(lens?1.:.286);
	float glimmer=.814+.186*sin(time*1.24+float(id)*1.65);
	vec3 lit_star=found?vec3(1.,.547,.094):vec3(.239,.707,1.);
	vec3 tint=mix(gold,lit_star,lit);
	tile=mix(tile,tint,star);
	tile=mix(tile,vec3(.997,.971,.787),gem);
	float flash=pow(max(.0,1.-radius*3.81),2.);
	vec3 signet=lit_star*(star*.84+flash*.93)+vec3(.94,.919,.724)*gem;
	float night=1.-weather_outside.w;
	float twinkle=1.-smoothstep(.0,.143,abs(fract(time*.056-a+.5)-.5));
	rays=lit*(.43+.961*night)*glimmer*signet;
	rays+=bright*night*(gold*.241*(surround+.5*fine)+lit_star*.331*track*twinkle);
	tile=mix(tile,stone,.091+.184*grit);
	return mix(stone,tile*(.88+.23*grit),edge*(.587+.413*bright));
}
