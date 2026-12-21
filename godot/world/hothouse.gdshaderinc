// The frame carries the panes up and only then opens its vents.
// The transparent light and its brass frame pivot on the same hinge.
void vent(inout vec3 v,inout vec3 n,float lid,float recovery,float variant){
	float fold=1.-smoothstep(.05,.493,recovery);
	if(lid>5.5){
		float offset=.13*(.5+.5*sin(floor((v.x+.5)*4.)*2.31+variant));
		float angle=1.31*(1.-smoothstep(.476+offset,.817+offset,recovery));
		mat2 hinge=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
		v.yz=hinge*(v.yz-vec2(1.058,-.385))+vec2(1.058,-.385);
		n.yz=hinge*n.yz;
	}
	v.y-=.339*fold;
}
