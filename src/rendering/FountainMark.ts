import * as pc from 'playcanvas';
import { PARK } from '../core/Areas';
import { heightAt, levelY } from '../core/Height';
import { GROUND } from '../core/GameState';
import { FOUNTAIN_MARK as M } from '../data/waymark';
import type { Sim } from '../gameplay/Sim';
import { PALETTE } from './Palette';
import { pavingOverlayLift } from './PavingSurface';
import { SLAB_TOP } from './SceneBuilder';
import { group, shape } from './Shapes';
import { glowMaterial } from './TileFx';
import { clamp01, smooth } from './TrailLeaf';

const SEGMENTS = 72;

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16)) as [number, number, number];
}

/** The ring's rows from the inside out: offset from the radius, opacity and colour (the leaf trail's gold). */
const ROWS: { at: number; alpha: number; color: [number, number, number] }[] = [
  { at: -M.aura, alpha: 0, color: rgb(PALETTE.signal.trailAura) },
  { at: -M.thread, alpha: 0.75, color: rgb(PALETTE.signal.trailThread) },
  { at: 0, alpha: 1, color: rgb(PALETTE.signal.trailHeart) },
  { at: M.thread, alpha: 0.75, color: rgb(PALETTE.signal.trailThread) },
  { at: M.aura, alpha: 0, color: rgb(PALETTE.signal.trailAura) },
];

/**
 * #958: a soft gold ring of light round the fountain's foot, breathing slowly, with a few motes drifting up, shown
 * while Bloombot carries something the fountain still wants (FountainSystem.marked). Fades in and out.
 */
export class FountainMark {
  reducedMotion = false;
  private root: pc.Entity;
  private material = glowMaterial(PALETTE.pure.white, M.glow);
  private moteMat: pc.StandardMaterial;
  private motes: pc.Entity[] = [];
  private placed = '';
  private k = 0;
  private age = 0;

  constructor(
    private readonly sim: Sim,
    parent: pc.Entity,
    device: pc.GraphicsDevice,
  ) {
    this.root = group(parent, 'fountain-mark');
    this.root.enabled = false;
    const pos: number[] = [];
    const nrm: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      for (const row of ROWS) {
        const r = M.radius + row.at;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        nrm.push(0, 1, 0);
        col.push(...row.color, Math.round(row.alpha * 255));
      }
    }
    const n = ROWS.length;
    for (let i = 0; i < SEGMENTS; i++)
      for (let j = 0; j < n - 1; j++) {
        const a = i * n + j;
        const b = (i + 1) * n + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const mesh = new pc.Mesh(device);
    mesh.setPositions(pos);
    mesh.setNormals(nrm);
    mesh.setColors32(col);
    mesh.setIndices(idx);
    mesh.update();
    const ring = new pc.Entity('fountain-ring');
    ring.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, this.material)], castShadows: false, receiveShadows: false });
    this.root.addChild(ring);
    const m = new pc.StandardMaterial();
    m.useLighting = false;
    m.diffuse = new pc.Color(0, 0, 0);
    m.emissive = new pc.Color().fromString(PALETTE.signal.trailSpark);
    m.emissiveIntensity = M.glow;
    m.blendType = pc.BLEND_NORMAL;
    m.opacity = 0.85;
    m.depthWrite = false;
    m.useFog = false;
    m.update();
    this.moteMat = m;
    for (let i = 0; i < M.motes; i++) this.motes.push(shape(this.root, 'sphere', m, { scale: 0, receive: false }));
  }

  /** Moves the ring to the fountain (once, and again if it ever moves). */
  private place(): boolean {
    const f = this.sim.areas.landmark(PARK);
    if (!f) return false;
    const key = `${f.x},${f.z},${f.size}`;
    if (key === this.placed) return true;
    const layer = this.sim.grid.layer(GROUND);
    if (!layer) return false;
    const cx = f.x + f.size / 2;
    const cz = f.z + f.size / 2;
    // the highest ground under the ring, so it never sinks into raised paving
    let lift = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tile = this.sim.grid.peek(GROUND, Math.floor(cx + Math.cos(a) * M.radius), Math.floor(cz + Math.sin(a) * M.radius));
      lift = Math.max(lift, pavingOverlayLift(this.sim.grid, tile));
    }
    const terraced = this.sim.grid.terraced(GROUND);
    const y = layer.origin[1] + layer.height + SLAB_TOP + lift + (terraced ? levelY(heightAt(cx, cz, layer.gen)) : 0) + M.lift;
    this.root.setLocalPosition(layer.origin[0] + cx, y, layer.origin[2] + cz);
    this.placed = key;
    return true;
  }

  /** `show`: the fountain wants something Bloombot carries (and nothing hides the world, e.g. a cinematic). */
  update(dt: number, show: boolean, night: number) {
    const want = show && this.place();
    this.k = clamp01(this.k + (want ? dt : -dt) / M.fade);
    this.root.enabled = this.k > 0;
    if (!this.root.enabled) {
      this.age = 0;
      return;
    }
    this.age += dt;
    const breath = this.reducedMotion ? 1 : 1 - M.breathDepth * (0.5 - 0.5 * Math.cos((this.age / M.breath) * Math.PI * 2));
    const fade = smooth(this.k);
    this.material.opacity = fade * breath;
    this.material.emissiveIntensity = M.glow + (M.nightGlow - M.glow) * clamp01(night);
    this.material.update();
    this.moteMat.opacity = 0.85 * fade;
    this.moteMat.update();
    this.motes.forEach((e, i) => {
      if (this.reducedMotion) return void e.setLocalScale(0, 0, 0);
      // each mote rises from its own place on the ring, one after another, swelling then thinning out as it goes
      const t = (this.age / M.moteRise + i / this.motes.length) % 1;
      const a = i * 2.39996 + Math.floor(this.age / M.moteRise + i / this.motes.length) * 1.1;
      const r = M.radius * (1 - 0.15 * t);
      e.setLocalPosition(Math.cos(a) * r, t * M.moteTop, Math.sin(a) * r);
      const s = M.moteSize * Math.sin(t * Math.PI);
      e.setLocalScale(s, s, s);
    });
  }
}
