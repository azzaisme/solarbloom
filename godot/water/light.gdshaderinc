// A caustic is a fold in a projected ray bundle. Its two independently
// moving highlights strengthen each other where their ridges meet.
float caustic_net(vec2 p,float t) {
	vec2 q=p*8.37;
	q+=.32*vec2(sin(q.y*1.46+t),sin(q.x*.872+t*.93));
	vec2 a=vec2(cos(q.x+.5*cos(q.y+t)),cos(q.y+.583*sin(q.x-t)));
	vec2 b=.5*vec2(cos(q.x*.58-q.y*.87-t*.63),cos(q.x*.87+q.y*.58+t*.53));
	vec2 f=abs(a+b);
	float first=1.-smoothstep(.0,.144,min(f.x,f.y));
	float second=1.-smoothstep(.0,.276,abs(f.x-f.y-.627));
	return first*.493+second*(.172+first*.616);
}
float surface_fill(float held) {
	return clamp(.068+.932*sqrt(max(held,.0)),.0,1.);
}
