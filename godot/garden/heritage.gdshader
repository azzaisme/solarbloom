shader_type spatial;
render_mode cull_disabled, specular_disabled;
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform float stems=1.;
varying float leaf;
varying float backlight;
void vertex(){
	vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	leaf=stems*smoothstep(.021,.13,COLOR.g-COLOR.r);
	float gust=sin(dot(p.xz,vec2(1.2,.7))-garden_time*1.8);
	VERTEX.xz+=vec2(.022,.014)*(gust*(1.+weather_outside.y)+weather_outside.y)*leaf*clamp(p.y,.0,1.);
	backlight=smoothstep(.02,1.37,p.y);
}
void fragment(){
	// Solarbloom's generator writes linear light into its colour attributes.
	vec3 col=COLOR.rgb;
	if(OUTPUT_IS_SRGB) col=pow(max(col,vec3(.0)),vec3(.45455));
	col*=mix(.86,1.,backlight);
	ALBEDO=col*mix(vec3(1.),season_green,leaf);
	float cap=smoothstep(.3,.78,dot(NORMAL,mat3(VIEW_MATRIX)*vec3(0.,1.,0.)));
	ALBEDO=mix(ALBEDO,vec3(.88,.913,.96),weather_outside.z*cap*.914);
	NORMAL=normalize(NORMAL+vec3(.0,.3,.0)*leaf);
	EMISSION=col*(.043+leaf*(.094+.096*backlight));
	ROUGHNESS=.945;
}
