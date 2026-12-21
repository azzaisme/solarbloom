import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import type { Sim } from '../gameplay/Sim';
import { SLAB_TOP } from './SceneBuilder';

const ivyUrl = Object.values(import.meta.glob('../../assets/raw/textures/story/ivy/ivy.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>)[0];

/**
 * #982 (scene 38, the owner's pick): ivy up the park's four old lamp posts. The leaves are painted in klad
 * (assets/raw/textures/story/ivy: paint.sh, paint.py), a 512 x 1024 tile that wraps round a post, with the thick foot at
 * the bottom of the picture and the leading shoots at the top.
 */
export const IVY = {
  /** how high up the post the ivy reaches, metres (the post is about 1.14 m to the top of its lamp) */
  height: 0.88,
  /** two sleeves round the pole, the outer one turned half a round so the leaves overlap and the gaps don't line up */
  radii: [0.07, 0.095] as const,
  segments: 12,
  /** seconds it takes to climb to the top when the garden climbs (the scene's beat) */
  growSeconds: 4.5,
  /** below this alpha the painting is clear (between the leaves) */
  alphaTest: 0.45,
};

/**
 * The ivy sleeves: one pair round each post, raised from nothing (`level` 0: hidden) to the full height (1). While
 * it climbs the sleeve is cut short and shows only the picture's lower part, so the ivy fills in from the ground up
 * rather than stretching.
 */
export class IvyPosts {
  readonly entity = new pc.Entity('ivy-posts');
  private mat = new pc.StandardMaterial();
  private sleeves: pc.Entity[] = [];
  private from = 0;
  private to = 0;
  private t = 1;
  private dur = 0;
  /** 0 bare .. 1 full */
  level = 0;
  reducedMotion = false;

  constructor(sim: Sim, parent: pc.Entity, device: pc.GraphicsDevice, posts: readonly { x: number; z: number }[]) {
    const N = IVY.segments;
    const mat = this.mat;
    mat.diffuse = new pc.Color(1, 1, 1);
    mat.gloss = 0.25;
    mat.useMetalness = true;
    mat.metalness = 0;
    mat.alphaTest = IVY.alphaTest;
    mat.cull = pc.CULLFACE_NONE;
    mat.update();
    for (const p of posts) {
      const t = sim.grid.get(GROUND, p.x, p.z);
      if (!t) continue;
      const [cx, y0, cz] = sim.grid.tileWorld(t);
      const pos: number[] = [];
      const nrm: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      IVY.radii.forEach((r, layer) => {
        const turn = layer * Math.PI / N + (p.x * 7 + p.z * 3) * 0.37;
        const b = pos.length / 3;
        for (let i = 0; i <= N; i++) {
          const a = turn + (i / N) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          // the outer sleeve flares a little at the foot, where the ivy is thickest
          for (const [v, rr] of [[0, r * (layer ? 1.35 : 1.15)], [1, r * 0.8]] as [number, number][]) {
            pos.push(ca * rr, v, sa * rr);
            nrm.push(ca, 0.25, sa);
            uv.push(i / N + layer * 0.5, v);
          }
        }
        for (let i = 0; i < N; i++) {
          const a = b + i * 2;
          idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
        }
      });
      const m = new pc.Mesh(device);
      m.setPositions(pos);
      m.setNormals(nrm);
      m.setUvs(0, uv);
      m.setIndices(idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      // each sleeve is built a metre tall (v 0..1) from its post's foot, and scaled to the ivy's height as it climbs
      const e = new pc.Entity(`ivy-${p.x},${p.z}`);
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(m, mat)], castShadows: true, receiveShadows: true });
      e.setLocalPosition(cx, y0 + SLAB_TOP - 0.02, cz);
      this.entity.addChild(e);
      this.sleeves.push(e);
    }
    if (this.sleeves.length) {
      const img = new Image();
      img.onload = () => {
        const tex = new pc.Texture(device, { name: 'ivy', mipmaps: true, anisotropy: 4, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
        tex.setSource(img);
        mat.diffuseMap = tex;
        mat.opacityMap = tex;
        mat.opacityMapChannel = 'a';
        mat.update();
      };
      img.src = ivyUrl;
    }
    parent.addChild(this.entity);
    this.apply();
  }

  /** Straight to bare (false) or full (true). */
  set(full: boolean) {
    this.level = this.from = this.to = full ? 1 : 0;
    this.t = 1;
    this.apply();
  }

  /** Climbs to full over `seconds`, from where it is. */
  grow(seconds = IVY.growSeconds) {
    this.from = this.level;
    this.to = 1;
    this.t = 0;
    this.dur = this.reducedMotion ? 0.01 : seconds;
  }

  update(dt: number) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / Math.max(0.01, this.dur));
    const k = 1 - (1 - this.t) * (1 - this.t);
    this.level = this.from + (this.to - this.from) * k;
    this.apply();
  }

  private apply() {
    const k = this.level;
    this.entity.enabled = this.sleeves.length > 0 && k > 0.001;
    for (const e of this.sleeves) e.setLocalScale(1, IVY.height * Math.max(0.001, k), 1);
    this.mat.diffuseMapTiling = new pc.Vec2(1, Math.max(0.001, k));
    this.mat.opacityMapTiling = new pc.Vec2(1, Math.max(0.001, k));
    this.mat.update();
  }

  destroy() {
    this.entity.destroy();
  }
}
