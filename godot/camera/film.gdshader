shader_type canvas_item;
render_mode unshaded;
uniform sampler2D scene : hint_screen_texture, filter_linear, repeat_disable;
uniform int tint=0;
uniform float stops=0.;
uniform float corners=0.;
uniform vec2 film=vec2(1.);

void fragment(){
	vec3 c=textureLod(scene,SCREEN_UV,0.).rgb;
	float light=dot(c,vec3(.242,.672,.086));
	if(tint==1){
		vec3 sepia=vec3(dot(c,vec3(.393,.769,.189)),dot(c,vec3(.349,.686,.168)),dot(c,vec3(.272,.534,.131)));
		c=mix(vec3(light),mix(c,sepia,.25),1.15)*vec3(1.05,1.,.958);
	}else if(tint==2) c=mix(vec3(light),c,.9)*vec3(.926,1.043,1.109);
	else if(tint==3) c=((mix(vec3(light),c,.75)-.5)*.85+.5)*1.08;
	else if(tint==4) c=vec3((light-.5)*1.1+.5);
	else if(tint==5) c=(mix(vec3(light),c,1.34)-.5)*1.085+.5;
	vec2 v=(SCREEN_UV-.5)*2./film;
	float dark=smoothstep(.28,1.05,length(v)*.773);
	c*=exp2(stops*.56);
	c=mix(c,vec3(.051,.039,.031),corners*dark*dark);
	COLOR=vec4(clamp(c,vec3(0.),vec3(1.)),1.);
}
