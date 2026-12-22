#ifndef GRAIN
#define GRAIN
// Smooth noise read from one small map of random dots, instead of worked out for
// every pixel. Green holds the red channel moved by (37,17), so one read gives
// two neighbouring layers of a solid pattern. See garden/grain.png.
global uniform sampler2D grain_map : filter_linear,repeat_enable;
float grain_flat(vec2 p){
	vec2 i=floor(p);
	vec2 f=p-i;
	f=f*f*(3.-2.*f);
	return textureLod(grain_map,(i+f+.5)/256.,0.).r;
}
float grain_solid(vec3 p){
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
