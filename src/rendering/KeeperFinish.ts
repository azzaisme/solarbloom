import * as pc from 'playcanvas';

// Preserve the original UV paintings. Read the existing linear albedo once
// to distinguish glass, enamel, brass and lit lenses without extra textures.
const finish = `
    float brightness = max(max(dAlbedo.r, dAlbedo.g), dAlbedo.b);
    float visor = 1.0 - smoothstep(0.025, 0.105, brightness);
    float enamel = smoothstep(0.19, 0.60, min(dAlbedo.r,min(dAlbedo.g,dAlbedo.b)));
    float gold = smoothstep(0.13,0.45,dAlbedo.r-dAlbedo.b) * smoothstep(0.13,0.38,dAlbedo.g);
    float cyan = smoothstep(0.06,0.34,min(dAlbedo.b,dAlbedo.g)-dAlbedo.r) * smoothstep(0.15,0.48, dAlbedo.g);
    cyan *= smoothstep(580.,640.,vKeeper.y)*smoothstep(.02,.15,dAlbedo.b-dAlbedo.g*.72);
    float shine=smoothstep(.52,1.,vNormalW.y*.8+vNormalW.z*.18+vNormalW.x*.32);
    dAlbedo = mix(dAlbedo, vec3(.007,.014,.022)+vec3(.048,.067,.081)*shine, visor*.93);
    dAlbedo = mix(dAlbedo, vec3(1.0,.875,.72), enamel*0.29);
    dAlbedo = mix(dAlbedo, vec3(.98,.58,.13), gold*.32);
    dAlbedo = mix(vec3(dot(dAlbedo,vec3(.2126,.7152,.0722))),dAlbedo,1.09);
    dAlbedo = max(dAlbedo,vec3(.002));
    keeperFinish=vec3(max(visor,enamel*.45),gold,cyan);
`;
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
      if (!m.diffuseMap) continue;
      applied.add(m);
      m.gloss = 0.55;
      m.useMetalness = true;
      if (!device.isWebGPU) {
        const shared = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL);
        const chunks = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
        chunks.set('litUserDeclarationVS', 'varying vec3 vKeeper;');
        chunks.set('litUserMainEndVS', 'vKeeper = vertex_position.xyz * 1000.;');
        chunks.set('litUserDeclarationPS', 'varying vec3 vKeeper; vec3 keeperFinish;');
        const append = (key: string, code: string) => {
          const source = shared.get(key)!;
          chunks.set(key, source.slice(0, source.lastIndexOf('}')) + code + '\n}');
        };
        append('diffusePS', finish);
        append('glossPS', 'dGlossiness = .4 + .33*keeperFinish.x + .14*keeperFinish.y;');
        append('metalnessPS', 'dMetalness = .18*keeperFinish.y;');
        append('emissivePS', 'dEmission += vec3(.05,.92,1.) * keeperFinish.z * .45;');
      }
      m.update();
    }
  }
}
