#ifndef GRAIN
#define GRAIN
// Smooth noise read from one small map of random dots, instead of worked out for
// every pixel. Green holds the red channel moved by (37,17), so one read gives
// two neighbouring layers of a solid pattern. See garden/grain.png.
global uniform sampler2D grain_map : filter_linear,repeat_enable;
// The dots lie on a square grid. Both patterns are turned, and the flat one bent,
// so that worn paint, rust and dirt never show the squares on a wall or a floor.
float grain_flat(vec2 p){
	p=mat2(vec2(.8,.6),vec2(-.6,.8))*p;
	p+=.33*sin(p.yx*vec2(1.9,2.3)+vec2(.7,2.9));
	vec2 i=floor(p);
	vec2 f=p-i;
	f=f*f*(3.-2.*f);
	return textureLod(grain_map,(i+f+.5)/256.,0.).r;
}
float grain_solid(vec3 p){
	p=mat3(vec3(0.,.8,.6),vec3(-.8,.36,-.48),vec3(-.6,-.48,.64))*p;
	p+=.2*sin(p.yzx*2.1+vec3(.7,2.9,5.1));
	vec3 i=floor(p);
	vec3 f=p-i;
	f=f*f*(3.-2.*f);
	vec2 layers=textureLod(grain_map,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg;
	return mix(layers.x,layers.y,f.z);
}
// One plain random number for each whole cell.
float grain_cell(vec3 i){
	return texelFetch(grain_map,ivec2(mod(i.xy+vec2(37.,17.)*i.z,256.)),0).r;
}
#endif
