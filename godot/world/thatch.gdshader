shader_type spatial;
render_mode cull_disabled,specular_disabled;
global uniform float garden_time;
global uniform vec4 weather_outside;
global uniform vec3 season_green;
uniform sampler2D roots:filter_nearest,repeat_disable;
uniform float origin;
uniform float span;
uniform float breeze=.61;
uniform float snow=0.;
varying vec3 p;
void vertex(){
	p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	float wind=sin(garden_time*1.868+p.x*.71+p.z*1.37)+.5*sin(garden_time*3.17+p.x*1.9+p.z*.83);
	VERTEX.x+=UV.x*UV.x*(.27+.32*wind)*breeze*(1.+weather_outside.y*1.113);
}
void fragment(){
	vec4 root=texture(roots,(floor(p.xz)+.5-origin)/span);
	float live=smoothstep(.17,1.64,garden_time-root.x);
	float grit=.021*sin(18.*p.y+4.*sin(p.x*7.)+3.*sin(11.*p.z));
	vec3 shade=COLOR.rgb*(1.+grit);
	float plant=step(.003,UV.x);
	shade=mix(shade,shade*mix(vec3(.723,1.17,.45),vec3(.59,1.24,.35),plant),live*(.44+.56*plant));
	ALBEDO=mix(shade*mix(vec3(1.),season_green,plant),vec3(.93,.918,.96),max(snow,weather_outside.z)*.69);
	ROUGHNESS=.943;
	if(!FRONT_FACING) NORMAL=-NORMAL;
}
