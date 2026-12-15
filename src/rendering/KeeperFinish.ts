import * as pc from 'playcanvas';

// Use bind coordinates for texture detail so the weave follows each joint.
// The wide highlights represent sky and a soft window reflected by curved
// materials, including indoor scenes with no environment cube map.
const finishes: Record<string, string> = {
  gold: `
    float polish = smoothstep(.38, .94, reflection.y);
    float horizon = exp(-abs(reflection.y + .18)*8.);
    dEmission += dAlbedo * (.055 + polish*.12 + horizon*.08 + strip*.16)
        + vec3(1.,.86,.61)*(.044*rim + .095*softbox);
  `,
  glaze: `
    dEmission += vec3(.85,.93,1.) * (.028*rim + .012*softbox);
  `,
  lens: `
    float sky = smoothstep(.05,.91,reflection.y);
    dEmission += vec3(.036,.086,.132)*sky + vec3(.39,.8,1.)*.18*rim
        + vec3(.59,.81,.93)*(.44*softbox+.085*strip);
  `,
  cloth: `
    dEmission += (dAlbedo+.028)*(.13*rim+.012);
  `,
  leaf: `
    dEmission += dAlbedo*(.13 + .23*rim) + vec3(.1,.13,.034)*softbox;
  `,
};
function surface(m: pc.StandardMaterial, kind: string) {
  const shader = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
  if (kind === 'cloth' || kind === 'gold' || kind === 'glaze') {
    shader.set('litUserDeclarationVS', 'varying vec3 vKeeper;');
    shader.set('litUserMainEndVS', 'vKeeper = vertex_position.xyz * 1000.;');
    shader.set(
      'litUserDeclarationPS',
      `
      varying vec3 vKeeper;
      float clayGrain(vec3 p) {
        vec3 q = fract(p*.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
    `,
    );
  }
  shader.set(
    'emissivePS',
    `
    void getEmission() {
      vec3 n = normalize(vNormalW);
      vec3 v = normalize(view_position-vPositionW);
      float rim = pow(1. - abs(clamp(dot(n,v),-1.,1.)),3.);
      vec3 reflection = reflect(-v,n);
      float softbox = pow(max(0.,dot(reflection,normalize(vec3(-.73,.63,.36)))),32.);
      float strip = smoothstep(.91,.995,dot(reflection,normalize(vec3(.84,.24,-.18))));
      dEmission = vec3(0.);
      ${finishes[kind]}
    }`,
  );
}
// Keep the centre clear and reflect more sky at grazing angles. The GLB's
// alpha-blended material remains the fallback on devices using WGSL.
const bellReflection = /* glsl */ `
void getEmission() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(view_position - vPositionW);
    float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
    vec3 ray = reflect(-v, n);
    float sky = smoothstep(-.25, .8, ray.y);
    float glint = pow(max(0.,dot(ray,normalize(vec3(-.7,.59,.23)))),48.);
    float streak = smoothstep(.96,.997, -ray.x) * smoothstep(-.3,.2,ray.y);
    dAlpha = min(.92, .19 + .68*edge + .18*sky + .63*glint + .55*streak);
    dEmission = vec3(.014,.092,.15)*edge + vec3(.10,.25,.36)*sky + vec3(1.,.98,.9)*(glint*2.2+streak*1.6);
}
`;
const applied = new WeakSet<pc.StandardMaterial>();
export function finishKeeper(rig: pc.Entity, device: pc.GraphicsDevice) {
  for (const render of rig.findComponents('render') as pc.RenderComponent[]) {
    for (const mi of render.meshInstances) {
      const m = mi.material;
      if (!(m instanceof pc.StandardMaterial) || applied.has(m)) continue;
      if (m.name === 'Fern glass') {
        applied.add(m);
        if (!device.isWebGPU) {
          const glass = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
          glass.set('diffusePS', 'void getAlbedo() { dAlbedo = vec3(.016,.106,.15); }');
          glass.set('emissivePS', bellReflection);
        }
        m.update();
        continue;
      }
      if (!m.name?.startsWith('Keeper ') || device.isWebGPU) continue;
      const kind = m.name.slice(7);
      if (!finishes[kind]) continue;
      applied.add(m);
      surface(m, kind);
      if (kind === 'cloth' || kind === 'gold' || kind === 'glaze') {
        const chunks = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
        const src = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL).get('diffusePS')!;
        const weave =
          kind === 'glaze'
            ? '(clayGrain(floor(vKeeper*.48))-.5)*.17'
            : kind === 'cloth'
              ? 'sin(uv.x*1.65)*cos(uv.y*1.57)*.095'
              : 'sin(uv.y*3.6+sin(uv.x*.07))*.037';
        chunks.set(
          'diffusePS',
          src.slice(0, src.lastIndexOf('}')) +
            `
          vec2 uv = vKeeper.xy + vec2(.43,.57)*vKeeper.z;
          float visibility = 1. - smoothstep(1.1, 3.8, length(fwidth(uv)));
          float up = max(0.,normalize(vNormalW).y);
          dAlbedo = mix(dAlbedo, vec3(.55,.39,.24), .046 + .036*up);
          ${
            kind === 'glaze'
              ? `
            // Sparse iron flecks in the glaze. Fade before they become subpixel.
            vec3 cell = vKeeper * .102;
            float seed = clayGrain(floor(cell));
            float fleck = 1. - smoothstep(.045, .21, length(fract(cell)-.5));
            dAlbedo *= 1. - .46 * step(.72,seed) * fleck *
                (1. - smoothstep(2.,6.,length(fwidth(vKeeper))));
          `
              : ''
          }
          dAlbedo *= 1. + .024*sin(uv.x*.08+cos(uv.y*.026))*cos(uv.y*.13) + visibility * (${weave});
        }`,
        );
      }
      m.update();
    }
  }
}
