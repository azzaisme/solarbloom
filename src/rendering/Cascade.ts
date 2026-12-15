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
  const rows = 32,
    cols = 20;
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
    // Pin the inlet to the pool. Let the sides curl as the sheet breaks up.
    posW.xyz += modelMatrix[2].xyz * (.025*flight*drift);
    posW.xyz += modelMatrix[0].xyz * (.025*flight*drift * min(1.0,modelMatrix[1].y*4.0));
`;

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
    float t=q.y;
    vec2 p=vec2(q.x,t-uCascadeTime*1.35);
    float eddy=flowNoise(p*vec2(6.,3.));
    p.x+=(eddy-.5)*.095;
    float streams=flowNoise(p*vec2(24.,4.));
    float bubbles=flowNoise(p*vec2(53.,19.)+streams*1.2);
    float breakup=smoothstep(.49,.8,.52*streams+.28*bubbles+.2*eddy+.12*t*t);
    float froth=mix(.07,.68,t*t)*breakup + .35*smoothstep(.86,1.,t)*bubbles;
    vec3 n=normalize(cross(dFdx(vPositionW), dFdy(vPositionW)));
    vec3 V=normalize(view_position-vPositionW);
    if(dot(n,V)<0.) n=-n;
    float detail=1.-smoothstep(.016,.07,fwidth(q.x));
    cascadeNormal=normalize(n+vec3(streams-.5,bubbles-.5,eddy-.5)*(.11+.32*detail));
    float fresnel=pow(1.-clamp(dot(V,cascadeNormal),0.,1.),3.);
    vec3 reflected=reflect(-V,cascadeNormal);
    vec3 sky=mix(uCascadeLow,uCascadeHigh,smoothstep(.0,.85,reflected.y));
    sky=mix(vec3(.045,.14,.15),sky,smoothstep(-.18,.23,reflected.y));
    float glint=smoothstep(.74,.94,streams*.62+bubbles*.38)*detail;
    float day=1.-uCascadeNight;
    cascadeLight=(sky*(.08+.44*fresnel)+vec3(glint*.65+froth*.27))*(.08+.92*day);
    vec3 aqua=mix(vec3(.016,.25,.29),vec3(.13,.64,.64),.65*eddy+.35*streams);
    dAlbedo=mix(aqua,vec3(.86,.99,1.),froth)*(.27+.73*day);
}
`;

export function shadeCascade(device: pc.GraphicsDevice, mat: pc.StandardMaterial) {
  if (device.isWebGPU) return;
  const chunks = mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
  const transform = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL).get('transformVS');
  if (transform?.includes(WAVES_ANCHOR))
    chunks.set('transformVS', 'uniform float uCascadeTime;\n' + transform.replace(WAVES_ANCHOR, WAVES_ANCHOR + deform));
  chunks.set('diffusePS', surface);
  chunks.set('opacityPS', 'void getOpacity(){ dAlpha=vVertexColor.a*(.87-.17*vUv0.y); }');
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
    if(vertex_color.r < .999) {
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
  mat.setParameter('uSprayTime', 0);
  mat.update();
}
