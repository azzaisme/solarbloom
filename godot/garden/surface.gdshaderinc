// One set of worn finishes for the whole game. The pigment says what a thing is
// made of: brown is wood, gold and dark grey are metal, pale and dull is stone,
// and anything brighter is painted. Lengths are in metres on the thing itself.
#include "res://garden/grain.gdshaderinc"
float sf_noise(vec3 p){ return grain_solid(p); }
// Tilts a normal by a height in metres, from how it changes on screen.
vec3 sf_relief(vec3 n,vec3 at,float h){
	vec3 dx=dFdx(at);
	vec3 dy=dFdy(at);
	vec3 a=cross(dy,n);
	vec3 b=cross(n,dx);
	float det=dot(dx,a);
	vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);
	return normalize(abs(det)*n-clamp(g,-abs(det)*.6,abs(det)*.6));
}
// Dark parts of a texture are its low spots: joints, cracks, grain and streaks.
// This gives their depth from the colour, so the light picks them out too.
float sf_depth(vec3 c,vec3 at,float deep){
	return sqrt(max(dot(c,vec3(.3,.59,.11)),.0))*deep*(1.-smoothstep(.01,.045,length(fwidth(at))));
}
vec3 sf_dark(vec3 n,vec3 at,vec3 c,float deep){
	return sf_relief(n,at,sf_depth(c,at,deep));
}
// at: view position. along: the way the grain runs. worn: how far edges show.
void weathered(inout vec3 c,inout float matte,inout vec3 n,vec3 at,vec3 p,vec3 lengthwise,float luck,float worn){
	float px=length(fwidth(p));
	float near=1.-smoothstep(.006,.022,px);
	float close=1.-smoothstep(.002,.007,px);
	vec3 g=pow(max(c,vec3(.0)),vec3(.4545));
	float hi=max(g.r,max(g.g,g.b));
	float lo=min(g.r,min(g.g,g.b));
	float s=(hi-lo)/max(hi,.001);
	float warm=step(g.b,g.g)*step(g.g,g.r);
	float yellow=(g.g-g.b)/max(g.r-g.b,.001);
	float wood=warm*smoothstep(.25,.34,s)*(1.-smoothstep(.7,.76,hi))*smoothstep(.12,.22,yellow)*(1.-smoothstep(.62,.7,yellow));
	float gilt=warm*smoothstep(.38,.48,s)*smoothstep(.7,.76,hi)*smoothstep(.2,.3,yellow);
	float iron=(1.-wood)*(1.-gilt)*(1.-smoothstep(.46,.58,hi))*(1.-smoothstep(.5,.65,s));
	float rock=(1.-wood)*(1.-gilt)*(1.-iron)*smoothstep(.42,.55,hi)*(1.-smoothstep(.3,.42,s));
	float coat=max(.0,1.-wood-gilt-iron-rock);
	vec3 q=p+luck*vec3(3.7,5.1,2.3);
	float cloud=sf_noise(q*4.3)*.62+sf_noise(q*11.)*.38;
	// Grain runs the length of a board or a bar.
	float fibre=sf_noise(q*mix(vec3(42.),vec3(2.1),lengthwise)+cloud*1.5);
	float hair=sf_noise(q*mix(vec3(150.),vec3(5.),lengthwise));
	float grit=sf_noise(q*170.);
	float h=.0;
	vec3 tinct=vec3(1.);
	float board=.86+.28*fract(luck*7.31);
	float vein=smoothstep(.64,.8,fibre);
	tinct*=mix(vec3(1.),vec3(1.05,1.,.93)*board*(.88+.2*cloud+.2*(fibre-.5)*near+.13*(hair-.5)*close)*(1.-.24*vein*near),wood);
	tinct*=mix(1.,.82+.3*cloud+.12*(hair-.5)*close,max(gilt,iron));
	// Damp spreads softly and runs down a wall. A hard edge reads as a painted patch.
	float run=sf_noise(q*vec3(9.,1.3,9.));
	float damp=smoothstep(.38,.78,cloud*.6+run*.4);
	float water=1.-smoothstep(.0,.09,abs(cloud-.51));
	float pit=smoothstep(.84,.94,grit)*close;
	tinct*=mix(vec3(1.),mix(vec3(1.05,1.04,1.02),vec3(.9,.865,.82),damp)*(1.-.05*water)*(.95+.1*grit*close)*(1.-.1*pit),rock);
	tinct*=mix(1.,.9+.2*cloud+.05*(grit-.5)*close,coat);
	h+=wood*(fibre*.0011*near+hair*.0004*close)-rock*(damp*.0006*near+pit*.0004)+(rock*.0005+coat*.00016)*grit*close;
	// Corners rub pale, and dirt stays in the hollows.
	vec3 ax=dFdx(at);
	vec3 ay=dFdy(at);
	float crease=dot(dFdx(n),ax)/max(dot(ax,ax),1e-9)+dot(dFdy(n),ay)/max(dot(ay,ay),1e-9);
	float rub=smoothstep(16.,48.,crease)*smoothstep(.2,.62,sf_noise(q*23.)+.18)*worn*(1.-smoothstep(.008,.02,px));
	float hollow=smoothstep(9.,40.,-crease)*(1.-smoothstep(.008,.02,px));
	c*=tinct;
	h+=sf_depth(c,at,.0045*wood+.005*rock+.0015*(iron+gilt+coat));
	c=mix(c,c*1.42+vec3(.05,.045,.04),rub*(.5*wood+.6*iron+.42*gilt+.3*rock+.32*coat));
	c*=1.-.3*hollow;
	n=sf_relief(n,at,h);
	matte=clamp(matte+wood*(.1-.16*fibre)+rock*.18+(iron+gilt)*(.12*cloud-.14)+coat*.08*(cloud-.5)-.1*rub,.22,.97);
}
