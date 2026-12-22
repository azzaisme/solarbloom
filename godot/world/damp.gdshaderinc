// Rain film, packed snow and small wakes in puddles. A continuous field
// in metres lets the same ring cross a paving joint and a grass boundary.
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform sampler2D hollows : filter_linear,repeat_disable;
uniform vec3 sheet = vec3(0.);

vec3 wet_surface(vec2 at,vec3 pigment,float open_sky,float grain,float basin,vec3 view_dir,mat3 camera, float time,out float gravel){
	float amount=weather_outside.x*open_sky;
	float drift=weather_outside.z*open_sky;
	vec2 st=(at-sheet.xy)*sheet.z;
	if(drift>.001 && sheet.z>.0 && all(greaterThan(st,vec2(0.))) && all(lessThan(st,vec2(1.)))){
		drift*=1.-texture(hollows,st).r;
	}
	float wet=smoothstep(.49,.65,grain*.42+basin*.58);
	float glaze=amount*wet;
	vec3 c=pigment*(1.-.178*amount);
	gravel=.91-.29*amount-.49*glaze;
	if(glaze>.001){
		vec2 cell=at*vec2(1.16,1.49);
		vec2 id=floor(cell);
		vec2 uv=fract(cell);
		vec3 dice=fract(id.xyx*vec3(.1031,.103,.0973));
		dice+=dot(dice,dice.yzx+33.33);
		vec2 pin=fract((dice.xy+dice.yz)*dice.zx);
		vec2 pos=uv-(.379+.241*pin);
		float f=fract(time*(1.16+.52*pin.y)+pin.x*4.);
		float ring=length(pos*vec2(1.18,.93))-.337*sqrt(f);
		float wave=(1.-smoothstep(.0,.013,abs(ring))+.39*(1.-smoothstep(.0,.012,abs(ring+.048))))*pow(1.-f,1.4);
		float horizon=1.-abs(dot(view_dir,camera*vec3(0.,1.,0.)));
		vec3 film=mix(vec3(.27,.38,.49),vec3(.467,.638,.701),weather_outside.w);
		c=mix(c,film,(.088+.59*horizon*horizon)*glaze);
		c+=vec3(.64,.73,.81)*glaze*wave;
	}
	float packing=smoothstep(.711-1.123*drift,.994-drift,.39*basin+.61*grain)*smoothstep(.0,.126,drift);
	vec3 snow=mix(vec3(.554,.647,.759),vec3(.776,.831,.901),grain);
	return mix(c,snow,.962*packing);
}
