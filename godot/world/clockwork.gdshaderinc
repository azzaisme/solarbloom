// Time in minutes comes from the actual tower hands. Both share the
// same stopped time, wind-up and pause behaviour.
global uniform vec2 tock_clock;

void mechanism(inout vec3 p,inout vec3 normal,float part,float live,float time){
	float hour=tock_clock.x;
	float tick=tock_clock.y;
	float phase=mod(hour,60.);
	float strike=1.-smoothstep(.0,2.51,phase);
	float angle=.0;
	float bearing=.918;
	if(part<8.5){
		angle=-hour*(part<7.5?.00872664626:.1047197551);
	}else if(part<9.5){
		angle=.34906585*floor(time*1.54)+.34906585*smoothstep(.52,.92,fract(time*1.54));
		angle*=tick;
		bearing=.394;
	}else if(part<10.5){
		angle=.249*sin(4.84*time)*tick;
		bearing=.571;
	}else{
		angle=.192*sin(5.112*time)*(strike+.063)*tick;
		bearing=1.006;
	}
	mat2 rotation=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
	p.xy=rotation*(p.xy-vec2(.0,bearing))+vec2(.0,bearing);
	normal.xy=rotation*normal.xy;
}
