import * as pc from 'playcanvas';
import type { TileData } from '../core/types';
import type { Sim } from '../gameplay/Sim';
import { PALETTE } from './Materials';
import { assignBatch, group, vshape } from './Shapes';
import { SLAB_TOP } from './SceneBuilder';
import { hash01, tilesIn, type Rect } from './FaunaPlan';
import { travel, turnDelta } from './WildlifeMotion';
import { playClip, type Critter, type CritterModels } from './CritterModels';

interface Fly {
  root: pc.Entity;
  wings: pc.Entity[];
  pos: pc.Vec3;
  start: pc.Vec3;
  target: pc.Vec3;
  duration: number;
  elapsed: number;
  yaw: number;
  bank: number;
  pitch: number;
  rest: number;
  lifting?: boolean;
  phase: number;
  speed: number;
  /** route leg (seeded stops) */
  leg: number;
  used: boolean;
  /** its articulated model once loaded (a butterfly, every third a swallowtail); the placeholder is hidden then */
  model?: Critter;
}

/** Seeded paths sampled in absolute time. Excursions and their slopes vanish at each perch. */
export function butterflyPath(out: pc.Vec3, from: pc.Vec3, to: pc.Vec3, elapsed: number, duration: number, phase: number, swallow: boolean, lifting: boolean) {
  const u = Math.min(1, elapsed / duration);
  const k = travel(u, lifting ? .09 : .22);
  const dx = to.x - from.x, dz = to.z - from.z;
  const span = Math.hypot(dx, dz);
  const envelope = Math.sin(Math.PI * u) ** 2;
  // A swallowtail takes broad sailing turns. The smaller orange butterflies jink and rise in short bursts.
  const beat = elapsed * (swallow ? 3.2 : 5.6) + phase;
  const bend = Math.sin(phase + u * Math.PI) * Math.min(.55, .23 * span);
  const drift = lifting ? 0 : envelope * (bend + .12 * Math.sin(beat)) / Math.max(.5, span);
  const clearance = from.y < to.y && !lifting ? k * (2 - k) : k;
  const rise = lifting ? .14 : .27 + Math.min(.44, span * .13) + .087 * Math.sin(beat * 1.27) + .024 * Math.cos(beat * 3);
  out.set(from.x + dx * k + dz * drift, from.y + (to.y - from.y) * clearance + rise * envelope, from.z + dz * k - dx * drift);
}

const COLORS = [PALETTE.pink, PALETTE.flower[1], PALETTE.flower[2], PALETTE.pure.white, PALETTE.flower[4], PALETTE.fauna.butterflyBlue];

/**
 * Butterflies drift between blooming tiles near the view. Phase 5 E16: they arrive with the ecosystem's
 * butterfly unlock (TUNING.ecosystem.fauna), routes are seeded (no Math.random), the count follows the bloom
 * in view up to the quality tier's cap, and the tiles are gathered once a second instead of every frame.
 * Pooled: flies are made once and parked at scale 0 when not needed. Each loads the butterfly's or the swallowtail's
 * model (CritterModels) and flaps with its clips: fast beats in flight, slow open and close at rest.
 */
export class Butterflies {
  private flies: Fly[] = [];
  private time = 0;
  private recount = 0;
  private tiles: TileData[] = [];
  reducedMotion = false;
  /** Phase 5 E16: most flies at once (quality tier) and whether they have arrived yet. */
  cap = 10;
  enabled = true;

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    private batchId = -1,
    private models?: CritterModels,
  ) {}

  /** Blooming (stage 2+) tiles in view on the ground, plus any unlocked rooftops. */
  private gardenTiles(rect: Rect | undefined): TileData[] {
    const ok = (t: TileData) => t.ground === 'restored' && this.sim.water.bloomShown(t) >= 2 && // E23.4.4: not to faded banks
      !t.occupantId && t.feature !== 'water';
    const out = rect ? tilesIn(this.sim, rect, ok, 120) : [];
    for (const r of this.sim.grid.rooftops) if (r.unlocked && !r.preview && out.length < 160) for (const t of this.sim.grid.tilesOf(r.id)) if (ok(t)) out.push(t);
    return out;
  }

  private launch(f: Fly) {
    f.start.copy(f.pos);
    f.elapsed = 0;
    f.duration = f.lifting ? .58 : Math.max(1.1, f.start.distance(f.target) / f.speed);
  }

  private pickTarget(f: Fly, i: number) {
    const tiles = this.tiles;
    if (!tiles.length) return;
    f.leg++;
    const first = Math.floor(hash01(this.sim.state.seed, i, f.leg, 1) * tiles.length);
    let t = tiles[first];
    // Prefer another flower in the same patch over a long straight crossing through a building.
    if (f.used) {
      for (let j = 0; j < tiles.length; j++) {
        const candidate = tiles[(first + j) % tiles.length];
        const [cx, cy, cz] = this.sim.grid.tileWorld(candidate);
        const distance = Math.hypot(cx - f.pos.x, cz - f.pos.z);
        if (distance > .6 && distance < 4.5 && Math.abs(cy + SLAB_TOP - f.pos.y) < 1.6) {
          t = candidate;
          break;
        }
      }
    }
    const [x, y, z] = this.sim.grid.tileWorld(t);
    // Land a bit higher on lush tiles (flowers / shrubs).
    f.target.set(x + (hash01(this.sim.state.seed, i, f.leg, 2) - 0.5) * 0.5, y + SLAB_TOP + 0.12 + this.sim.water.bloomShown(t) * 0.1, z + (hash01(this.sim.state.seed, i, f.leg, 3) - 0.5) * 0.5);
  }

  private spawn() {
    const i = this.flies.length;
    const root = group(this.parent, 'butterfly');
    // Look 3.16: a little smaller, to sit right beside the new small flowers
    const body = group(root, 'body');
    body.setLocalScale(0.72, 0.72, 0.72);
    const col = COLORS[i % COLORS.length];
    const wings: pc.Entity[] = [];
    for (const s of [-1, 1]) {
      const w = group(body, 'wing');
      vshape(w, 'box', col, { pos: [s * 0.045, 0, 0], scale: [0.08, 0.004, 0.065] });
      vshape(w, 'box', col, { pos: [s * 0.035, 0, -0.045], scale: [0.05, 0.004, 0.04] });
      wings.push(w);
    }
    vshape(body, 'capsule', PALETTE.fauna.body, { scale: [0.014, 0.05, 0.014], rot: [90, 0, 0] });
    root.setLocalScale(0, 0, 0);
    if (this.batchId >= 0) assignBatch(root, this.batchId); // moving every frame: dynamic batch
    const fly: Fly = {
      root, wings, pos: new pc.Vec3(), start: new pc.Vec3(), target: new pc.Vec3(),
      elapsed: 0, duration: 1, yaw: 0, bank: 0, pitch: 0,
      rest: 0, phase: i * 1.7, speed: .83 + hash01(i, 7, 7) * .46, leg: i * 100, used: false,
    };
    this.flies.push(fly);
    void this.models?.make(i % 3 === 2 ? 'swallowtail' : 'butterfly', { start: 'move', shadows: false }).then((m) => {
      if (!m || !root.parent) return;
      body.enabled = false;
      root.addChild(m.holder);
      m.holder.enabled = fly.used;
      fly.model = m;
    });
  }

  /** Active flies (perf readout). */
  get count() {
    return this.flies.filter((f) => f.used).length;
  }

  update(dt: number, rect?: Rect, walker?: pc.Vec3) {
    this.time += dt;
    this.recount -= dt;
    if (this.recount <= 0) {
      this.recount = 1;
      this.tiles = this.enabled ? this.gardenTiles(rect) : [];
      const want = Math.min(this.cap, Math.floor(this.tiles.length / 5));
      while (this.flies.length < want) this.spawn();
      this.flies.forEach((f, i) => {
        const use = i < want;
        if (use && !f.used) {
          // fly in from above the garden
          f.lifting = false;
          this.pickTarget(f, i);
          f.pos.copy(f.target).add(new pc.Vec3((hash01(i, f.leg, 5) - 0.5) * 3, 1.5, (hash01(i, f.leg, 6) - 0.5) * 3));
          f.root.setLocalScale(0.01, 0.01, 0.01);
          f.rest = 0;
          f.yaw = Math.atan2(f.target.x - f.pos.x, f.target.z - f.pos.z);
          f.bank = f.pitch = 0;
          this.launch(f);
        }
        if (!use && f.used) f.root.setLocalScale(0, 0, 0);
        f.used = use;
        if (f.model) f.model.holder.enabled = use; // (its clips stop while it's parked)
      });
    }
    this.flies.forEach((f, i) => {
      if (!f.used) return;
      const s = Math.min(1, f.root.getLocalScale().x + dt * 2);
      f.root.setLocalScale(s, s, s);
      const swallow = i % 3 === 2;
      const rm = this.reducedMotion;
      if (rm) {
        f.pos.copy(f.target);
        f.bank = f.pitch = 0;
        f.lifting = false;
        f.rest = 2;
      } else if (dt > 0 && f.rest > 0) {
        f.rest -= dt;
        if (walker && f.pos.distance(walker) < 1.18) {
          const angle = Math.atan2(f.pos.z - walker.z, f.pos.x - walker.x) + Math.sin(f.phase) * .48;
          f.target.set(f.pos.x + Math.cos(angle) * .64, f.pos.y + .78, f.pos.z + Math.sin(angle) * .64);
          f.lifting = true;
          f.rest = 0;
          this.launch(f);
        } else if (f.rest <= 0) {
          this.pickTarget(f, i);
          this.launch(f);
        }
      } else if (dt > 0) {
        const { x, y, z } = f.pos;
        f.elapsed = Math.min(f.elapsed + dt, f.duration);
        butterflyPath(f.pos, f.start, f.target, f.elapsed, f.duration, f.phase + f.leg, swallow, !!f.lifting);
        const dx = f.pos.x - x, dz = f.pos.z - z;
        const speed = Math.hypot(dx, dz) / dt;
        const remaining = f.duration - f.elapsed;
        const turn = speed > .07 ? turnDelta(f.yaw, Math.atan2(dx, dz)) : 0;
        const follow = 1 - Math.exp(-dt * 8);
        f.yaw += turn * follow;
        const bank = -Math.atan(turn * speed * .9) * Math.min(1, remaining / .28);
        const pitch = -.35 * Math.atan2((f.pos.y - y) / dt, .45 + speed);
        f.bank += (Math.max(-.62, Math.min(.62, bank)) - f.bank) * follow;
        f.pitch += (pitch - f.pitch) * follow;
        if (remaining <= 0) {
          f.pos.copy(f.target);
          if (f.lifting) {
            f.lifting = false;
            this.pickTarget(f, i);
            this.launch(f);
          } else f.rest = 1.5 + hash01(i, f.leg, 4) * 3;
        }
      }
      if (f.rest > 0) {
        f.bank *= Math.exp(-dt * 15);
        f.pitch *= Math.exp(-dt * 15);
      }
      const deg = 180 / Math.PI;
      f.root.setEulerAngles(f.pitch * deg, f.yaw * deg, f.bank * deg);
      f.root.setPosition(f.pos);
      if (f.model) {
        const landing = !f.lifting && f.duration - f.elapsed <= .48;
        playClip(f.model, f.rest > 0 ? 'sit' : landing ? 'climb' : 'move', .09);
        if (f.model.entity.anim) f.model.entity.anim.speed = rm || dt <= 0 ? 0 : landing ? 1 : .9 + .15 * hash01(i, 5, 8);
        return;
      }
      const flap = rm ? 30 : f.rest > 0 ? Math.sin(this.time * 3 + f.phase) * 25 + 30 : Math.sin(this.time * 26 + f.phase) * 60;
      f.wings[0].setLocalEulerAngles(0, 0, flap);
      f.wings[1].setLocalEulerAngles(0, 0, -flap);
    });
  }
}
