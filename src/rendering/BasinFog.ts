import * as pc from 'playcanvas';
import { PALETTE } from './Palette';

/**
 * #982, story scenes 24 and 37: the fog over Cistern Basin's dry bowl. Soft grey puffs lie low in the bowl, drift
 * slowly out toward the rim and spill over it, thinning as they go, then start again deep in the bowl: fog pouring
 * out of the empty basin like water. When the basin fills (scene 37) the fog thins and the last of it slips over the
 * rim and away (`clear`). Each puff is a quad turned to face the camera, drawn by a noise shader (VFX 1's magic cloud,
 * cooled to a dull, quiet grey and slowed right down). Purely cosmetic: never picked, nothing saved; with reduced
 * motion the puffs hold still.
 */

const VS = /* glsl */ `
attribute vec3 aPosition;
attribute vec2 aUv0;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
varying vec2 vUv;
void main(void) {
	vUv = aUv0;
	gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0);
}
`;

const FS = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uSeed;
uniform float uAlpha;
uniform vec3 uLit;
uniform vec3 uShade;
float bfHash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}
float bfNoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(bfHash(i), bfHash(i + vec2(1.0, 0.0)), f.x), mix(bfHash(i + vec2(0.0, 1.0)), bfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bfFbm(vec2 p) {
	float s = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		s += a * bfNoise(p);
		p = p * 2.03 + vec2(1.7, 9.2);
		a *= 0.5;
	}
	return s;
}
void main(void) {
	vec2 p = vUv * 2.0 - 1.0;
	// wider than tall: fog lies along the ground
	p.y *= 1.6;
	float r = length(p);
	vec2 q = p * 1.3 + uSeed;
	vec2 w = vec2(bfFbm(q + vec2(0.0, uTime * 0.05)), bfFbm(q + vec2(5.2, 1.3) - uTime * 0.04));
	float d = bfFbm(q * 1.1 + 1.8 * w);
	float edge = smoothstep(1.0, 0.2, r + (d - 0.5) * 0.9);
	float dens = edge * smoothstep(0.2, 0.62, d + 0.35 * (1.0 - r));
	// lit on top, a cooler grey underneath
	vec3 col = mix(uShade, uLit, smoothstep(0.2, 0.9, vUv.y + (d - 0.5) * 0.6));
	float foot = smoothstep(0.0, 0.25, vUv.y);
	float a = clamp(dens * uAlpha * foot, 0.0, 1.0);
	gl_FragColor = vec4(col * a, a);
}
`;

/** The fog's numbers (tiles, seconds). */
export const BASIN_FOG = {
  puffs: 72,
  /** a puff's size across, from … to */
  size: [7, 13] as [number, number],
  /** how fast it drifts out toward the rim, tiles a second */
  drift: 0.35,
  /** seconds a puff lives (it fades in, drifts, fades out over the rim) */
  life: [16, 26] as [number, number],
  /** how far past the rim a puff gets before it is gone */
  over: 4,
  alpha: 0.7,
  /** the colours: its lit top and its shaded foot (sRGB) */
  lit: PALETTE.basinFog.lit,
  shade: PALETTE.basinFog.shade,
  /** seconds the fog takes to clear when the basin fills */
  clearSeconds: 7,
};

interface Puff {
  e: pc.Entity;
  m: pc.ShaderMaterial;
  x: number;
  z: number;
  /** its way out: a unit vector toward the nearest rim */
  dx: number;
  dz: number;
  size: number;
  life: number;
  max: number;
  seed: number;
}

/** sRGB hex to linear (the shader writes straight into the HDR frame) */
function linear(hex: string): number[] {
  const c = new pc.Color().fromString(hex);
  return [c.r, c.g, c.b].map((v) => Math.pow(v, 2.2));
}

/** A box of ground cells: from (x, z), w wide and d deep. */
export interface FogBox {
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * Where a puff starts and which way it goes: somewhere in the bowl (`u`, `v` 0 … 1 across it), heading for the
 * nearest edge. Pure, for the tests.
 */
export function fogPath(box: FogBox, u: number, v: number): { x: number; z: number; dx: number; dz: number } {
  const x = box.x + 1 + u * (box.w - 2);
  const z = box.z + 1 + v * (box.d - 2);
  const gaps = [
    { g: x - box.x, dx: -1, dz: 0 },
    { g: box.x + box.w - x, dx: 1, dz: 0 },
    { g: z - box.z, dx: 0, dz: -1 },
    { g: box.z + box.d - z, dx: 0, dz: 1 },
  ].sort((a, b) => a.g - b.g);
  return { x, z, dx: gaps[0].dx, dz: gaps[0].dz };
}

export class BasinFog {
  private root: pc.Entity;
  private puffs: Puff[] = [];
  /** how thick it is now (0 … 1), and where it is heading */
  private level = 0;
  private goal = 0;
  private rate = 1;
  /** the camera's position (the puffs face it) */
  eye?: () => pc.Vec3 | undefined;
  /** the ground's top at world (x, z) */
  groundAt?: (x: number, z: number) => number | undefined;
  reducedMotion = false;

  constructor(
    parent: pc.Entity,
    device: pc.GraphicsDevice,
    private box: FogBox,
  ) {
    this.root = new pc.Entity('basinFog');
    parent.addChild(this.root);
    this.root.enabled = false;
    const mesh = new pc.Mesh(device);
    mesh.setPositions([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    mesh.setUvs(0, [0, 0, 1, 0, 1, 1, 0, 1]);
    mesh.setIndices([0, 1, 2, 0, 2, 3]);
    mesh.update();
    mesh.incRefCount();
    for (let i = 0; i < BASIN_FOG.puffs; i++) {
      const m = new pc.ShaderMaterial({ uniqueName: 'basin-fog', vertexGLSL: VS, fragmentGLSL: FS, attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0 } });
      m.blendType = pc.BLEND_PREMULTIPLIED;
      m.depthWrite = false;
      m.cull = pc.CULLFACE_NONE;
      m.setParameter('uLit', linear(BASIN_FOG.lit));
      m.setParameter('uShade', linear(BASIN_FOG.shade));
      m.update();
      const e = new pc.Entity('basinFogPuff');
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, m)], castShadows: false, receiveShadows: false });
      e.render!.meshInstances[0].cull = false;
      this.root.addChild(e);
      const p: Puff = { e, m, x: 0, z: 0, dx: 0, dz: 0, size: 1, life: 0, max: 1, seed: 0 };
      this.respawn(p);
      // spread their ages so the bowl is full from the first frame
      p.life = Math.random() * p.max;
      this.puffs.push(p);
    }
  }

  /** How thick the fog is now (0 … 1): for the tests and the e2e. */
  get thickness(): number {
    return this.level;
  }

  /** The fog lies over the bowl (or not), at once. */
  set(on: boolean) {
    this.level = this.goal = on ? 1 : 0;
    this.root.enabled = on;
  }

  /** The basin fills: the fog thins and slips away over the rim over `seconds`. */
  clear(seconds = BASIN_FOG.clearSeconds) {
    if (this.level <= 0) return;
    this.goal = 0;
    this.rate = 1 / Math.max(0.1, seconds);
  }

  private respawn(p: Puff) {
    const w = fogPath(this.box, Math.random(), Math.random());
    Object.assign(p, w);
    const [s0, s1] = BASIN_FOG.size;
    const [l0, l1] = BASIN_FOG.life;
    p.size = s0 + Math.random() * (s1 - s0);
    p.max = l0 + Math.random() * (l1 - l0);
    p.life = 0;
    p.seed = Math.random() * 50;
    p.m.setParameter('uSeed', p.seed);
  }

  update(dt: number) {
    if (this.level !== this.goal) {
      this.level = Math.max(this.goal, this.level - this.rate * dt);
      if (this.level <= 0) this.root.enabled = false;
    }
    if (!this.root.enabled) return;
    const eye = this.eye?.();
    // as it clears, what is left hurries out over the rim
    const hurry = 1 + 4 * (1 - this.level);
    const b = this.box;
    for (const p of this.puffs) {
      const step = this.reducedMotion ? 0 : dt;
      p.life += step * hurry;
      p.x += p.dx * BASIN_FOG.drift * hurry * step;
      p.z += p.dz * BASIN_FOG.drift * hurry * step;
      const past = Math.max(b.x - p.x, p.x - (b.x + b.w), b.z - p.z, p.z - (b.z + b.d));
      if (p.life >= p.max || past > BASIN_FOG.over) {
        if (this.goal > 0) this.respawn(p);
        else {
          p.e.enabled = false;
          continue;
        }
      }
      const k = p.life / p.max;
      // fades in, then out as it spills over the rim and thins
      const env = Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.25) * (past > 0 ? Math.max(0, 1 - past / BASIN_FOG.over) : 1);
      const gy = this.groundAt?.(p.x, p.z) ?? 0;
      p.e.enabled = true;
      p.e.setPosition(p.x, gy + p.size * 0.22, p.z);
      if (eye) p.e.lookAt(eye);
      p.e.setLocalScale(p.size, p.size * 0.55, 1);
      p.m.setParameter('uTime', p.life + p.seed);
      p.m.setParameter('uAlpha', env * BASIN_FOG.alpha * this.level);
    }
  }
}
