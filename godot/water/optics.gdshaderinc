float distance_below(vec2 uv,mat4 inv){
	float z = textureLod(depth,uv,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		z = 2.*z-1.;
	#endif
	vec4 pos=inv*vec4(uv*2.-1.,z,1.);
	return -pos.z/pos.w;
}

// Walk a reflected ray in view space. The screen copy only contains opaque
// geometry. Thin occluders and rays leaving the picture fade towards the sky.
vec4 bank_echo(vec3 start, vec3 dir, mat4 proj,mat4 inv) {
	float low=.025;
	float high=.0;
	vec2 uv=vec2(.0);
	float gap=-1.;
	for(int j=0;j<14;++j){
		float i=float(j);
		high=.064+i*(.065+.024*i);
		vec3 probe=start+high*dir;
		if (probe.z>-.08) return vec4(.0);
		vec4 clip=proj*vec4(probe,1.);
		uv=clip.xy*(.5/clip.w)+.5;
		if(max(abs(uv.x-.5),abs(uv.y-.5))>=.498) return vec4(.0);
		gap=-probe.z-distance_below(uv,inv);
		if(gap>.0) break;
		low=high;
	}
	if (gap<=.0) return vec4(.0);
	for(int j=0;j<4;++j){
		float k=(low+high)*.5;
		vec3 probe=start+dir*k;
		vec4 clip=proj*vec4(probe,1.);
		vec2 q=clip.xy*(.5/clip.w)+.5;
		float g=-probe.z-distance_below(q,inv);
		if(g>=.0) { high=k; uv=q; gap=g; }
		else low=k;
	}
	float edge=max(abs(uv.x-.5),abs(uv.y-.5));
	float weight=(1.-smoothstep(.404,.499,edge))*
		(1.-smoothstep(.044,.21,gap))*smoothstep(.031,.19,high);
	// A patch of rippled water sees a small cone of light, especially from
	// distant leaves. This keeps their silhouettes without a glittery fringe.
	vec2 cone=vec2(.0007+.0008*high,0.);
	vec3 tint=to_paint(textureLod(scene,uv,0.).rgb)*.4;
	tint+=.15*(to_paint(textureLod(scene,uv+cone,.0).rgb)+to_paint(textureLod(scene,uv-cone,.0).rgb)+
		to_paint(textureLod(scene,uv+cone.yx,.0).rgb)+to_paint(textureLod(scene,uv-cone.yx,.0).rgb));
	return vec4(tint,weight);
}
