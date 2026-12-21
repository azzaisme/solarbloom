shader_type sky;
uniform float morning=0.;
uniform float daylight=1.;
uniform vec3 sunlight=vec3(.76333,.487,-.424);
uniform float hours=0.;

float hash(vec2 p){
	vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
	a+=dot(a,a.yzx+33.33);
	return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
	vec2 i=floor(p);
	vec2 f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float billow(vec2 a){
	return noise(a)*.56+noise(a*2.08)*.265+noise(a*4.06)*.13+noise(a*8.)*.045;
}
void sky(){
	vec3 d=EYEDIR;
	float height=max(0.,d.y);
	float lobe=pow(max(.0,dot(d,sunlight)),8.);
	vec3 day_sky=mix(vec3(.56,.774,.928),vec3(.264,.587,.872),smoothstep(.0,.56,sqrt(height)));
	day_sky=mix(day_sky,vec3(.127,.331,.641),height*.72);
	vec3 dusk=mix(vec3(.387,.249,.343),vec3(.016,.054,.18),smoothstep(.0,.34,height));
	float a=atan(d.z,d.x);
	vec2 uv=vec2(a*4.3+hours*.0045,height*6.85);
	float shape=billow(uv);
	float fog=smoothstep(.518,.61,shape-.12*height+.051*noise(uv*12.));
	float base=smoothstep(.012,.075,height);
	float silver=clamp(14.*(shape-billow(uv+vec2(.041,.117))),.0,1.);
	vec3 cloud=mix(vec3(.687,.69,.813),vec3(1.4,1.18,1.03),silver*.56+height*.62);
	vec3 col=mix(dusk,day_sky,daylight);
	col=mix(col,cloud*mix(vec3(.17,.14,.24),vec3(1.),daylight),base*fog);
	col+=vec3(.92,.59,.3)*lobe*.64*daylight;
	col+=vec3(1.,.68,.331)*3.19*pow(lobe,20.)*daylight;
	col+=vec3(1.,.77,.43)*8.*smoothstep(.998,.9997,lobe)*daylight;
	vec2 grid=vec2(a,height)*133.;
	float pin=hash(floor(grid));
	float star=smoothstep(.988,.999,pin)*(1.-smoothstep(.0,.131,length(fract(grid)-.5)));
	col+=vec3(1.,.88,.75)*star*(1.-daylight)*(.65+.35*sin(hours+pin*237.));
	vec3 peach=mix(vec3(1.12,.714,.534),vec3(.314,.332,.633),smoothstep(.0,.53,height));
	peach+=vec3(.481,.286,.116)*lobe;
	peach=mix(peach,mix(vec3(.577,.425,.522),vec3(1.56,1.035,.682),silver+.25*lobe),base*fog*.87);
	peach+=vec3(1.,.6,.21)*1.96*pow(lobe,31.);
	peach+=vec3(1.,.81,.53)*8.*smoothstep(.997,.9994,lobe);
	col=mix(col,peach,morning);
	COLOR=mix(mix(vec3(.91,.82,.741),vec3(.993,.759,.653),morning)*(.255+.745*daylight),col,smoothstep(-.069,.116,d.y));
}
