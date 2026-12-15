import * as pc from 'playcanvas';
import { WAVES_ANCHOR, waterSky } from './WaterSurface';

// Flight time across the lip is linear along the stream. The vertical
// displacement accelerates with gravity. The instance scales set the
// discharge width, head and throw for each fall or shallow race.
export function cascadeGeo() {
  const pos: number[] = [],
    nrm: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const rows = 48,
    cols = 32;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= cols; i++) {
      const s = i / cols,
        w = s - 0.5;
      pos.push(t, 1 - t * t, w * (1 - 0.09 * t + 0.18 * t * t));
      const length = Math.hypot(2 * t, 1);
      nrm.push((2 * t) / length, 1 / length, 0);
      uv.push(s, t);
      col.push(255, 255, 255, Math.round(255 * Math.min(1, 10 * s, 10 * (1 - s))));
      const a = j * (cols + 1) + i,
        b = a + cols + 1;
      if (i < cols && j < rows) idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { pos, nrm, uv, col, idx };
}

const deform = /* glsl */ `
    float flight = localPos.x;
    float seed = dot(modelMatrix[3].xz, vec2(7.1, 13.3));
    float wave = flight * 5.0 - uCascadeTime * 6.0 + seed;
    float drift = sin(wave + 15.0*localPos.z) + .5*sin(2.7*wave - 21.0*localPos.z);
    // Extend only the tall falls upstream. Remap the first fifth of the
    // flight into a shallow approach, keeping the impact point fixed.
    float height = modelMatrix[1].y;
    float drop = smoothstep(.45,.95,height);
    float run = length(modelMatrix[0].xyz);
    float arc = (flight-.22)/.78;
    float u = max(0.,arc);
    float fold = sin(17.*localPos.z+seed+sin(wave*.32)) + .42*sin(43.*localPos.z-wave*.45);
    float approach = min(.78,run*1.4);
    float forward = min(0.,arc)*approach/.28205 + run*u;
    float crown = (.032+.007*fold+.004*drift)*(1.-smoothstep(.0,.37,u));
    float side = .035*flight*drift + .025*fold*flight*flight;
    posW.xyz += modelMatrix[2].xyz * side;
    posW.xyz += modelMatrix[0].xyz * (drop*(forward/max(run,.001)-flight)
        + (.023*drift+.049*fold)*u*min(1.,height*4.));
    posW.y += drop*(height*(flight*flight-u*u)+crown+.013*drift*u-.055*smoothstep(.94,1.,u));
    vCascadeWidth = clamp(length(modelMatrix[2].xyz),.19,1.5);
    vCascadeDrop = drop;
    vCascadeSeed = fract(seed*.117)*17.;
`;

const cascadeVaryings = 'varying float vCascadeWidth;\nvarying float vCascadeDrop;\nvarying float vCascadeSeed;\n';

const surface = /* glsl */ `
uniform float uCascadeTime;
uniform float uCascadeNight;
uniform vec3 uCascadeLow;
uniform vec3 uCascadeHigh;
vec3 cascadeNormal;
vec3 cascadeLight;
float flowHash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float flowNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(flowHash(i),flowHash(i+vec2(1,0)),f.x),
               mix(flowHash(i+vec2(0,1)),flowHash(i+1.0),f.x), f.y);
}
void getAlbedo() {
    vec2 q = vUv0;
    float t = mix(q.y, (q.y-.22)/.78, vCascadeDrop);
    float age = max(t,0.);
    float clock = uCascadeTime;
    // Advect in flight time, so a bubble stretches as it accelerates.
    vec2 p = vec2(q.x*vCascadeWidth+vCascadeSeed, t-clock*1.27);
    float eddy = flowNoise(p*vec2(5.,3.));
    float curl = flowNoise(p*vec2(9.,5.) + vec2(.0,clock*.29));
    p.x += (eddy-.5)*.138 + (curl-.5)*.053;
    float streams = flowNoise(p*vec2(28.,5.));
    float strands = flowNoise(p*vec2(73.,8.)+streams);
    float lace = flowNoise(p*vec2(91.,55.)+vec2(eddy,streams)*1.6);
    float bubbles = flowNoise(p*vec2(63.,38.)+curl*1.8);
    float detail = 1.-smoothstep(.008,.042,fwidth(q.x)*vCascadeWidth);
    float filaments = mix(streams, strands, .48*detail);
    float air = .36*filaments + .21*eddy + .23*bubbles + .20*lace;
    float crest = smoothstep(-.25,.025,t);
    float plunge = smoothstep(.63,1.,age);
    float froth = smoothstep(.47,.77,air+.135*age+.115*plunge)*(.29+.59*crest);
    froth += .055*crest + .12*plunge;
    froth = clamp(froth,0.,1.);
    vec3 n = normalize(cross(dFdx(vPositionW), dFdy(vPositionW)));
    vec3 V = normalize(view_position-vPositionW);
    if(dot(n,V)<0.) n=-n;
    cascadeNormal=normalize(n+vec3(filaments-.5,bubbles-.5,eddy-.5)*(.16+.44*detail));
    float fresnel=pow(1.-clamp(dot(V,cascadeNormal),0.,1.),3.);
    vec3 reflected=reflect(-V,cascadeNormal);
    vec3 sky=mix(uCascadeLow,uCascadeHigh,smoothstep(.0,.85,reflected.y));
    sky=mix(vec3(.045,.14,.15),sky,smoothstep(-.18,.23,reflected.y));
    float glint=smoothstep(.73,.91,strands*.53+bubbles*.47)*detail;
    float day=1.-uCascadeNight;
    cascadeLight=(sky*(.055+.33*fresnel)+vec3(glint*.44+froth*.145))*(.08+.92*day);
    vec3 aqua=mix(vec3(.005,.115,.175),vec3(.08,.56,.52),smoothstep(.2,.83,.65*eddy+.35*streams));
    dAlbedo=mix(aqua,vec3(.54,.72,.79),froth)*(.27+.73*day);
}
`;

export function shadeCascade(device: pc.GraphicsDevice, mat: pc.StandardMaterial) {
  if (device.isWebGPU) return;
  const chunks = mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
  const transform = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL).get('transformVS');
  if (!transform?.includes(WAVES_ANCHOR)) return;
  chunks.set(
    'transformVS',
    cascadeVaryings + 'uniform float uCascadeTime;\n' + transform.replace(WAVES_ANCHOR, WAVES_ANCHOR + deform),
  );
  chunks.set('diffusePS', surface);
  chunks.set(
    'opacityPS',
    cascadeVaryings +
      /* glsl */ `
    void getOpacity(){
      float entry = mix(1.,smoothstep(.0,.215,vUv0.y),vCascadeDrop);
      float rim = min(vUv0.x,1.-vUv0.x);
      float fringe = .024*sin(vUv0.x*67.+vUv0.y*18.-uCascadeTime*12.+vCascadeSeed);
      float edge = smoothstep(.0,.073,rim+fringe*vUv0.y);
      float holes = smoothstep(.66,1.,vUv0.y)*(.19+.16*sin(vUv0.x*124.+fringe*50.));
      dAlpha = entry*edge*(.92-.20*vUv0.y-holes)*mix(.69,1.,smoothstep(.25,.8,vCascadeWidth));
    }
  `,
  );
  chunks.set('normalMapPS', 'void getNormal(){ dNormalW=cascadeNormal; }');
  chunks.set('emissivePS', 'void getEmission(){ dEmission=cascadeLight; }');
  mat.setParameter('uCascadeLow', waterSky.horizon);
  mat.setParameter('uCascadeHigh', waterSky.zenith);
  mat.gloss = 0.51;
  mat.specular = new pc.Color(0.085, 0.1, 0.11);
  mat.emissive = new pc.Color(1, 1, 1);
  mat.useSkybox = false;
  mat.setParameter('uCascadeTime', 0);
  mat.setParameter('uCascadeNight', 0);
  mat.update();
}

// RGB stores a stable launch phase, azimuth and speed per droplet. The
// mist uses white vertices, so it can share this instanced draw.
export function shadeSpray(device: pc.GraphicsDevice, mat: pc.StandardMaterial) {
  if (device.isWebGPU) return;
  const transform = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL).get('transformVS');
  if (!transform?.includes(WAVES_ANCHOR)) return;
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set(
    'transformVS',
    'uniform float uSprayTime;\n' +
      transform.replace(
        WAVES_ANCHOR,
        WAVES_ANCHOR +
          `
    if(vertex_color.r >= .999) {
        // Rising mist drifts in the direction of the spray. Keep its foot pinned.
        float lift = max(0., localPos.y);
        float breeze = uSprayTime*2.2 + modelMatrix[3].x*13.;
        posW.xz += length(modelMatrix[2].xyz)*lift*vec2(.17*sin(breeze+3.*lift),.1*cos(breeze));
    } else {
        float k=vertex_color.b;
        float age=fract(vertex_color.r + uSprayTime*(1.35+k) + modelMatrix[3].x*.37);
        float a=vertex_color.g*6.283185;
        float radius=(.18+.57*k)*age;
        float height=(.19+.42*k)*4.*age*(1.-age);
        posW.xyz += mat3(modelMatrix)*vec3(radius*cos(a),height,radius*sin(a));
    }
    `,
      ),
  );
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set(
    'opacityPS',
    /* glsl */ `
    uniform float uSprayTime;
    uniform float material_opacity;
    void getOpacity() {
        vec3 p = vPositionW*vec3(13.,17.,11.);
        p.y -= uSprayTime*5.;
        float vapor = sin(p.x+p.y+sin(p.z))*cos(p.z-p.y*.56);
        float mist = .55+.32*vapor;
        dAlpha = material_opacity*vVertexColor.a*mix(mist,1.,step(.99,vVertexColor.a));
    }
  `,
  );
  mat.setParameter('uSprayTime', 0);
  mat.update();
}
