import * as pc from 'playcanvas';
import { stridePlan, travel, turnDelta } from './WildlifeMotion';
import { GROUND } from '../core/GameState';
import type { TileData } from '../core/types';
import { TUNING } from '../data/tuning';
import type { Sim } from '../gameplay/Sim';
import { WATER } from './Water';
import { catSpots, parkCheer, type CheerSlot, fountainPond, hash01, idHash, LOCAL_SPECIES, localSlots, pickTile, supersIn, tilesIn, visitorSlots, wanderStop, sidestep, type LocalSpecies, type Rect, type VisitorKind } from './FaunaPlan';
import { mat, PALETTE } from './Materials';
import { assignBatch, group, shape, vshape } from './Shapes';
import { playClip, type Critter, type CritterKind, type CritterModels } from './CritterModels';
import { SLAB_TOP } from './SceneBuilder';

/**
 * Phase 5 E16: cosmetic fauna (koi, garden robots, songbirds on the lawns, sleeping cats, fireflies).
 *
 * - **Pooled:** every actor is made once (lazily, up to the high-tier cap) and parked at scale 0 when unused;
 *   nothing is created or destroyed while playing. Each kind is one dynamic batch (a draw call or two).
 * - **Seeded:** where they go comes from FaunaPlan (hashes of seed, actor and route leg; no Math.random).
 * - **Capped:** at most TUNING.ecosystem.caps[quality] of each kind, nearest the view first.
 * - **Inert:** no colliders, no picking (picking is plane maths), no events, no access to the economy. Nothing
 *   here writes the simulation. With reduced motion they rest in place (fireflies go away).
 *
 * Models: each kind's `make*` builds a placeholder from primitives; the animals (all but the robots, fireflies and
 * moths) then load their Tripo model (CritterModels: the visitors' own, and the duck, pigeon, rabbit and sleeping
 * cat) and hide the placeholder once it is in. A modelled animal plays its clips (its walk, hop or swim while it
 * moves, its idle while it rests) instead of the placeholder's moving parts.
 */

type Kind = 'koi' | 'robots' | 'groundBirds' | 'cats' | 'fireflies' | 'mistMoths' | LocalSpecies;
const KINDS: readonly Kind[] = ['koi', 'robots', 'groundBirds', 'cats', 'fireflies', 'mistMoths', ...LOCAL_SPECIES];
const perKind = <T,>(v: () => T) => Object.fromEntries(KINDS.map((k) => [k, v()])) as Record<Kind, T>;

interface Actor {
  root: pc.Entity;
  /** moving parts (fins, wheels, wings, tail…) */
  parts: pc.Entity[];
  used: boolean;
  /** route state */
  home: { x: number; z: number };
  from: pc.Vec3;
  to: pc.Vec3;
  leg: number;
  t: number;
  dur: number;
  rest: number;
  waryUntil?: number;
  heading: number;
  cadence: number;
  stride?: number;
  key: string;
  phase: number;
  y: number;
  /** its Tripo model, once loaded (the placeholder is hidden then) */
  model?: Critter;
  /** 0..1 while it grows in on a new slot (GROW_IN seconds) */
  grow: number;
}

/** Seconds an animal takes to grow in where it first appears. */
const GROW_IN = 0.45;

/** Which model each animal kind draws with; the koi pool mixes in the golden carp and rainbow minnow. */
const MODEL_OF: Partial<Record<Kind, (i: number) => CritterKind>> = {
  koi: (i) => (['koi', 'golden-carp', 'koi', 'rainbow-minnow'] as const)[i % 4],
  groundBirds: () => 'songbird',
  cats: () => 'sleeping-cat',
  rabbits: () => 'rabbit',
  pigeons: () => 'pigeon',
  ducks: () => 'duck',
  frogs: () => 'frog',
  squirrels: () => 'squirrel',
};

export interface FaunaOptions {
  quality: 'low' | 'medium' | 'high';
  reducedMotion: boolean;
  /** Settings → Fireflies (ambience only). */
  fireflies: boolean;
  /** E23.7.2: fog is down: pale mist moths drift over open ground (fog-only fauna) */
  fog?: boolean;
  walker?: pc.Vec3;
}

/** Placeholder scales: songbirds read at gameplay zoom; a sleeping cat stays well under a Lucky Cat's height. */
const BIRD_S = 1.7;
const ROBOT_S = 1.4;
const CAT_S = 1.4;

const COATS = [
  PALETTE.fauna.catTabby, // grey tabby
  PALETTE.fauna.catGinger, // ginger
  PALETTE.fauna.catTuxedo, // black and white
];

export class Fauna {
  private root: pc.Entity;
  private pools: Record<Kind, Actor[]> = perKind<Actor[]>(() => []);
  private batch: Record<Kind, number> = perKind(() => -1);
  private time = 0;
  private replanIn = 0;
  private seed: number;
  private walker?: pc.Vec3;
  /** actors in use, per kind (perf readout) */
  readonly active: Record<Kind, number> = perKind(() => 0);

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private batcher?: pc.BatchManager,
    private models?: CritterModels,
  ) {
    this.root = group(parent, 'fauna');
    this.seed = sim.state.seed | 0;
  }

  private groundY(): number {
    return this.sim.grid.layer(GROUND)!.height + SLAB_TOP;
  }

  private batchFor(kind: Kind): number {
    if (!this.batcher) return -1;
    if (this.batch[kind] < 0) this.batch[kind] = this.batcher.addGroup(`fauna:${kind}`, true, 200).id;
    return this.batch[kind];
  }

  // ─────────────── placeholder models (primitives; Meshy hook above) ───────────────

  private makeKoi(i: number): Actor {
    const root = group(this.root, 'koi');
    const body = group(root, 'body');
    const main = i % 3 === 2 ? PALETTE.pure.white : PALETTE.fauna.koi;
    vshape(body, 'sphere', main, { scale: [0.07, 0.04, 0.17] });
    vshape(body, 'sphere', i % 2 ? PALETTE.pure.white : PALETTE.fauna.koiPatch, { pos: [0, 0.012, 0.02], scale: [0.05, 0.03, 0.07] }); // a patch
    const tail = group(body, 'tail', [0, 0, -0.085]);
    vshape(tail, 'box', main, { pos: [0, 0, -0.035], scale: [0.07, 0.008, 0.06], rot: [0, 45, 0] });
    return this.actor(root, [tail], 'koi');
  }

  private makeRobot(i: number): Actor {
    const root = group(this.root, 'robot');
    const body = group(root, 'body');
    body.setLocalScale(ROBOT_S, ROBOT_S, ROBOT_S);
    const gold = PALETTE.trim.brass;
    const shell = PALETTE.plastic.cream;
    vshape(body, 'sphereHi', shell, { pos: [0, .11, 0], scale: [.143, .148, .132] });
    vshape(body, 'disc', gold, { pos: [0, .087, 0], scale: [.14, .013, .131] });
    vshape(body, 'disc', PALETTE.fauna.wheel, { pos: [0, .17, 0], scale: [.077,.045,.077] });
    const head = group(body, 'head', [0, 0.209, 0]);
    vshape(head, 'sphereHi', PALETTE.plastic.warm, { scale: [0.13, 0.086, 0.11] });
    vshape(head, 'box', PALETTE.plastic.visor, { pos: [0, 0.005, 0.052], scale: [0.07, 0.03, 0.02] }); // visor
    vshape(head, 'sphereHi', PALETTE.glow.eyeSoft, { pos: [-0.015, 0.006, 0.064], scale: 0.014 });
    vshape(head, 'sphereHi', PALETTE.glow.eyeSoft, { pos: [0.015, 0.006, 0.064], scale: 0.014 });
    vshape(head, 'cylinder', PALETTE.trim.brass, { pos: [0, 0.06, 0], scale: [0.006, 0.05, 0.006] });
    vshape(head, 'sphereHi', i % 2 ? PALETTE.leaf.lime : PALETTE.pink, { pos: [0, 0.09, 0], scale: 0.022 }); // a leaf bud or a flower
    // The can moves with the existing watering pivot.
    const arm = group(body, 'arm', [.075,.12,0]);
    vshape(arm,'sphereHi',gold,{pos:[0,0,0],scale:.042});
    vshape(arm,'disc',PALETTE.fauna.helperArm,{pos:[.021,-.033,.022],scale:[.058,.058,.058]});
    vshape(arm,'disc',gold,{pos:[.021,-.004,.022],scale:[.061,.006,.061]});
    vshape(arm,'cylinder',PALETTE.fauna.helperArm,{pos:[.021,-.025,.067],scale:[.012,.065,.012],rot:[56,0,0]});
    vshape(arm,'disc',gold,{pos:[.021,-.007,.094],scale:[.026,.01,.026],rot:[56,0,0]});
    const wheels = [-1,1].map(s=>{
      const w=group(body,'wheel',[s*.054,.036,0]);
      vshape(w,'disc',PALETTE.fauna.wheel,{scale:[.072,.029,.072],rot:[0,0,90]});
      vshape(w,'disc',gold,{pos:[s*.015,0,0],scale:[.046,.006,.046],rot:[0,0,90]});
      return w;
    });
    return this.actor(root, [head, arm, ...wheels], 'robots');
  }

  private makeBird(i: number): Actor {
    const root = group(this.root, 'songbird');
    const body = group(root, 'body');
    body.setLocalScale(BIRD_S, BIRD_S, BIRD_S);
    const col = PALETTE.fauna.birds[i % 4];
    vshape(body, 'sphere', col, { pos: [0, 0.05, 0], scale: [0.06, 0.055, 0.085] });
    vshape(body, 'sphere', PALETTE.fauna.gull, { pos: [0, 0.04, 0.015], scale: [0.045, 0.04, 0.05] }); // pale breast
    const head = group(body, 'head', [0, 0.085, 0.035]);
    vshape(head, 'sphere', col, { scale: 0.045 });
    vshape(head, 'cone', PALETTE.fauna.beak, { pos: [0, 0, 0.03], scale: [0.012, 0.025, 0.012], rot: [90, 0, 0] });
    vshape(body, 'box', col, { pos: [0, 0.06, -0.06], scale: [0.03, 0.01, 0.05], rot: [-20, 0, 0] }); // tail
    return this.actor(root, [head], 'groundBirds');
  }

  /**
   * E19.3.1 (#257): an animal that moves into a cleared area. Primitive placeholders at gameplay scale, in the same
   * style as the songbird; parts[0] is the piece that animates (the head, or the body for a frog).
   */
  private makeLocal(kind: LocalSpecies, i: number): Actor {
    const root = group(this.root, kind);
    const body = group(root, 'body');
    const F = PALETTE.fauna;
    const eye = (p: pc.Entity, x: number, y: number, z: number, s = 0.008) => {
      for (const side of [-1, 1]) vshape(p, 'sphere', F.eye, { pos: [side * x, y, z], scale: s });
    };
    switch (kind) {
      case 'rabbits': {
        const [fur, tail] = F.rabbit;
        body.setLocalScale(1.5, 1.5, 1.5);
        vshape(body, 'sphere', fur, { pos: [0, 0.05, 0], scale: [0.07, 0.065, 0.1] });
        const head = group(body, 'head', [0, 0.09, 0.06]);
        vshape(head, 'sphere', fur, { scale: [0.05, 0.05, 0.055] });
        for (const s of [-1, 1]) vshape(head, 'capsule', fur, { pos: [s * 0.015, 0.05, -0.01], scale: [0.012, 0.05, 0.008], rot: [-15, 0, s * 8] });
        eye(head, 0.02, 0.01, 0.022);
        vshape(body, 'sphere', tail, { pos: [0, 0.06, -0.055], scale: 0.025 });
        return this.actor(root, [body, head], kind);
      }
      case 'pigeons': {
        const [grey, neck] = F.pigeon;
        body.setLocalScale(1.6, 1.6, 1.6);
        vshape(body, 'sphere', grey, { pos: [0, 0.045, 0], scale: [0.055, 0.05, 0.08] });
        const head = group(body, 'head', [0, 0.08, 0.04]);
        vshape(head, 'sphere', neck, { pos: [0, -0.015, -0.005], scale: [0.035, 0.03, 0.035] });
        vshape(head, 'sphere', grey, { scale: 0.032 });
        vshape(head, 'cone', F.beak, { pos: [0, 0, 0.025], scale: [0.008, 0.016, 0.008], rot: [90, 0, 0] });
        vshape(body, 'box', grey, { pos: [0, 0.05, -0.065], scale: [0.03, 0.008, 0.045], rot: [-15, 0, 0] });
        return this.actor(root, [head], kind);
      }
      case 'ducks': {
        const [brown, green] = F.duck;
        body.setLocalScale(1.6, 1.6, 1.6);
        const col = i % 2 ? brown : green;
        vshape(body, 'sphere', brown, { pos: [0, 0.025, 0], scale: [0.065, 0.04, 0.1] });
        const head = group(body, 'head', [0, 0.075, 0.06]);
        vshape(head, 'sphere', col, { scale: 0.035 });
        vshape(head, 'box', F.duckBill, { pos: [0, -0.005, 0.03], scale: [0.02, 0.008, 0.03] });
        eye(head, 0.018, 0.008, 0.012, 0.006);
        return this.actor(root, [head], kind);
      }
      case 'frogs': {
        const [skin, belly] = F.frog;
        body.setLocalScale(1.3, 1.3, 1.3);
        vshape(body, 'sphere', skin, { pos: [0, 0.025, 0], scale: [0.05, 0.03, 0.055] });
        vshape(body, 'sphere', belly, { pos: [0, 0.018, 0.012], scale: [0.04, 0.02, 0.04] });
        for (const s of [-1, 1]) vshape(body, 'sphere', skin, { pos: [s * 0.02, 0.05, 0.025], scale: 0.015 });
        eye(body, 0.02, 0.058, 0.032, 0.007);
        for (const s of [-1, 1]) vshape(body, 'sphere', skin, { pos: [s * 0.045, 0.012, -0.02], scale: [0.02, 0.012, 0.035] });
        return this.actor(root, [body], kind);
      }
      case 'squirrels': {
        const [fur, belly] = F.squirrel;
        body.setLocalScale(1.5, 1.5, 1.5);
        vshape(body, 'sphere', fur, { pos: [0, 0.045, 0], scale: [0.045, 0.05, 0.07] });
        vshape(body, 'sphere', belly, { pos: [0, 0.04, 0.02], scale: [0.03, 0.035, 0.04] });
        const head = group(body, 'head', [0, 0.085, 0.045]);
        vshape(head, 'sphere', fur, { scale: 0.035 });
        for (const s of [-1, 1]) vshape(head, 'cone', fur, { pos: [s * 0.015, 0.03, -0.005], scale: [0.01, 0.018, 0.01] });
        eye(head, 0.015, 0.008, 0.022, 0.006);
        const tail = group(body, 'tail', [0, 0.05, -0.05]);
        vshape(tail, 'capsule', fur, { pos: [0, 0.05, -0.02], scale: [0.03, 0.09, 0.03], rot: [-25, 0, 0] });
        return this.actor(root, [head, tail], kind);
      }
    }
  }

  /** A sleeping cat: curled flat on its side, about half a Lucky Cat's height, no collar, coin or raised paw. */
  private makeCat(i: number): Actor {
    const root = group(this.root, 'sleepingCat');
    const body = group(root, 'body');
    body.setLocalScale(CAT_S, CAT_S, CAT_S);
    const [coat, mark] = COATS[i % COATS.length];
    vshape(body, 'sphere', coat, { pos: [0, 0.035, 0], scale: [0.15, 0.065, 0.1] }); // curled loaf
    vshape(body, 'sphere', mark, { pos: [0.01, 0.055, 0], scale: [0.08, 0.02, 0.06] }); // back patch / stripe
    const head = group(body, 'head', [0.06, 0.04, 0.035]);
    vshape(head, 'sphere', coat, { scale: [0.065, 0.05, 0.06] });
    for (const s of [-1, 1]) vshape(head, 'cone', coat, { pos: [0.005, 0.03, s * 0.018], scale: [0.018, 0.022, 0.016], rot: [s * 25, 0, -30] }); // ears folded back
    vshape(head, 'box', PALETTE.fauna.eye, { pos: [0.03, 0.006, 0.012], scale: [0.012, 0.003, 0.008] }); // closed eyes
    vshape(head, 'box', PALETTE.fauna.eye, { pos: [0.03, 0.006, -0.012], scale: [0.012, 0.003, 0.008] });
    const tail = group(body, 'tail', [-0.06, 0.02, 0]);
    vshape(tail, 'capsule', coat, { pos: [0.03, 0, 0.05], scale: [0.022, 0.07, 0.022], rot: [90, 30, 0] }); // wrapped round the front
    return this.actor(root, [body, tail], 'cats');
  }

  /**
   * The koi pond: once koi arrive, lily pads float on the flowing park fountain's basin (POND_Y sits just above the
   * fountain's water surface). One entity, made once.
   */
  static readonly POND_Y = 0.41;
  private pond?: pc.Entity;
  private showPond(at: { x: number; z: number } | undefined, y: number) {
    if (!at) {
      if (this.pond) this.pond.enabled = false;
      return;
    }
    if (!this.pond) {
      this.pond = group(this.root, 'koiPond');
      // The fountain shows its own water (MachineVisuals: surface at 0.4, radius 0.79, falls landing at 0.6): the pads
      // float in the open ring between the falls and the rim.
      for (const [px, pz, s] of [[0.62, 0.3, 0.17], [-0.38, 0.58, 0.15], [-0.5, -0.47, 0.16]]) {
        shape(this.pond, 'cylinder', mat(PALETTE.leaf.mid), { pos: [px, 0.008, pz], scale: [s, 0.006, s] });
        shape(this.pond, 'sphere', mat(PALETTE.flowers.blush), { pos: [px + 0.03, 0.03, pz], scale: 0.05 });
      }
    }
    this.pond.enabled = true;
    this.pond.setPosition(at.x, y + Fauna.POND_Y, at.z);
  }

  private mothMat?: pc.StandardMaterial;
  private mothWingMat?: pc.StandardMaterial;
  /**
   * E23.7.2: a mist moth: a small furry body and two soft wings a side, rounded like a moth's, that flutter.
   * #1086: small and pale, lit by the light round it (a lamp's glass catches on its wings), with a faint warm glow of
   * its own so it reads at night; never a flat card.
   */
  private makeMoth(): Actor {
    this.mothMat ??= mat(PALETTE.nightFind.mothBody, { emissive: PALETTE.nightFind.moth, emissiveIntensity: 0.12 });
    this.mothWingMat ??= mat(PALETTE.nightFind.moth, { emissive: PALETTE.nightFind.glint, emissiveIntensity: 0.4, doubleSided: true });
    const root = group(this.root, 'moth');
    shape(root, 'sphere', this.mothMat, { scale: [0.016, 0.016, 0.042] });
    shape(root, 'sphere', this.mothMat, { pos: [0, 0.004, 0.022], scale: 0.014 }); // its head
    const wings = (side: number) => {
      const w = group(root, side > 0 ? 'wingL' : 'wingR');
      // the forewing, swept back from the shoulder, and the smaller round hindwing under it
      shape(w, 'sphere', this.mothWingMat!, { pos: [side * 0.03, 0, 0.004], scale: [0.058, 0.0035, 0.036], rot: [0, side * -18, 0] });
      shape(w, 'sphere', this.mothWingMat!, { pos: [side * 0.022, -0.001, -0.016], scale: [0.04, 0.003, 0.03], rot: [0, side * 12, 0] });
      return w;
    };
    const l = wings(1);
    const r = wings(-1);
    return this.actor(root, [l, r], 'mistMoths');
  }

  private fireflyMat?: pc.StandardMaterial;
  private makeFirefly(): Actor {
    this.fireflyMat ??= mat(PALETTE.glow.firefly, { emissive: PALETTE.glow.fireflyCore, emissiveIntensity: 2.2 });
    const root = group(this.root, 'firefly');
    shape(root, 'sphere', this.fireflyMat, { scale: 0.035 });
    return this.actor(root, [], 'fireflies');
  }

  private actor(root: pc.Entity, parts: pc.Entity[], kind: Kind): Actor {
    root.setLocalScale(0, 0, 0);
    const id = this.batchFor(kind);
    if (id >= 0) assignBatch(root, id);
    const a: Actor = { root, parts, used: false, heading: 0, cadence: 1, home: { x: 0, z: 0 }, from: new pc.Vec3(), to: new pc.Vec3(), leg: 0, t: 1, dur: 1, rest: 0, key: '', phase: 0, y: 0, grow: 1 };
    const which = MODEL_OF[kind]?.(this.pools[kind].length);
    if (which && this.models)
      void this.models.make(which, { start: kind === 'koi' ? 'move' : 'idle' }).then((m) => {
        if (!m || !root.parent) return; // (torn down meanwhile)
        for (const c of root.children) (c as pc.Entity).enabled = false; // the placeholder
        root.addChild(m.holder);
        m.holder.enabled = a.used;
        a.model = m;
      });
    return a;
  }

  /** A modelled animal's clip: its walk (hop, swim) while it moves, its idle at rest; held still with reduced motion. */
  private clip(a: Actor, moving: boolean, rm: boolean) {
    const m = a.model!;
    playClip(m, moving ? 'move' : 'idle', moving ? .075 : .13);
    if (m.entity.anim) m.entity.anim.speed = rm ? 0 : moving ? a.cadence : 1 + .07 * Math.sin(a.phase);
  }

  private pool(kind: Kind, n: number): Actor[] {
    const p = this.pools[kind];
    while (p.length < n) {
      const i = p.length;
      const a = kind === 'koi' ? this.makeKoi(i) : kind === 'robots' ? this.makeRobot(i) : kind === 'groundBirds' ? this.makeBird(i) : kind === 'cats' ? this.makeCat(i) : kind === 'fireflies' ? this.makeFirefly() : kind === 'mistMoths' ? this.makeMoth() : this.makeLocal(kind, i);
      a.phase = i * 1.37;
      p.push(a);
    }
    return p;
  }

  // ─────────────── planning (once a second) ───────────────

  private assign(kind: Kind, slots: { key: string; home: { x: number; z: number }; y: number; rot?: number }[], opts: FaunaOptions) {
    const cap = TUNING.ecosystem.caps[opts.quality][kind] ?? Infinity;
    // E21.24: every animal stands on its terrace (the offset is 0 on flat ground)
    const g = this.sim.grid;
    // Keep actors on the slot they already have (no popping between replans). Slots arrive nearest the view first;
    // an animal already out keeps its place under the cap even when a nearer slot turns up as the camera moves,
    // or the farthest one would vanish and pop up on the new slot. New slots take whatever room is left.
    const held = this.pools[kind];
    const byKey = new Map(held.filter((a) => a.used).map((a) => [a.key, a]));
    const kept = slots.filter((s) => byKey.has(s.key)).slice(0, cap);
    const want = [...kept, ...slots.filter((s) => !byKey.has(s.key)).slice(0, cap - kept.length)].map((s) => ({ ...s, y: s.y + g.groundOffset(GROUND, Math.floor(s.home.x), Math.floor(s.home.z)) }));
    const pool = want.length ? this.pool(kind, want.length) : held;
    const keep = new Set<Actor>();
    const fresh: typeof want = [];
    for (const s of want) {
      const a = byKey.get(s.key);
      if (a) keep.add(a);
      else fresh.push(s);
    }
    for (const a of pool) if (!keep.has(a)) this.park(a);
    for (const s of fresh) {
      const a = pool.find((x) => !x.used && !keep.has(x));
      if (!a) break;
      keep.add(a);
      a.used = true;
      a.key = s.key;
      a.waryUntil = 0;
      a.home = s.home;
      a.y = s.y;
      a.leg = idHash(s.key) % 1000;
      a.from.set(s.home.x, s.y, s.home.z);
      a.to.copy(a.from);
      a.t = 1;
      a.dur = 1;
      a.rest = 0.3 + hash01(this.seed, a.leg, 3) * 2;
      a.root.setPosition(a.from);
      a.heading = (s.rot ?? hash01(this.seed, a.leg, 4) * 360) * Math.PI / 180;
      a.cadence = 1;
      a.stride = undefined;
      a.root.setEulerAngles(0, a.heading * 180 / Math.PI, 0);
      // it grows in where it appears (update) rather than blinking into being; at once with reduced motion
      a.grow = opts.reducedMotion ? 1 : 0;
      a.root.setLocalScale(a.grow, a.grow, a.grow);
      if (a.model) a.model.holder.enabled = true;
    }
    this.active[kind] = keep.size;
  }

  private park(a: Actor) {
    if (!a.used) return;
    a.used = false;
    a.key = '';
    a.root.setLocalScale(0, 0, 0);
    if (a.model) a.model.holder.enabled = false; // (its clips stop with it)
  }

  private replan(rect: Rect, opts: FaunaOptions) {
    const s = this.sim;
    const eco = s.ecosystem;
    const y = this.groundY();
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz);
    // E19.3.2 (#258): visitors to the player's chosen plots go first in their kind's list (within its cap).
    const visitors = visitorSlots(s, rect);
    const vis = (k: VisitorKind) => visitors.filter((v) => v.kind === k).map((v) => ({ key: v.key, home: v.home, y: v.water ? y - WATER.drop + 0.01 : y }));

    // Koi: a few circle the flowing fountain; the rest swim the restored water tiles in view.
    const koi: { key: string; home: { x: number; z: number }; y: number }[] = [];
    const pond = eco.has('koi') ? fountainPond(s) : undefined;
    this.showPond(pond, pond ? s.grid.surfaceY(GROUND, pond.x, pond.z) : y);
    if (eco.has('koi')) {
      if (pond && pond.x > rect.x0 - 2 && pond.x < rect.x1 + 2 && pond.z > rect.z0 - 2 && pond.z < rect.z1 + 2)
        for (let i = 0; i < 4; i++) koi.push({ key: `pond:${i}`, home: pond, y: y + Fauna.POND_Y - .11 });
      // only where the water still is: as a pond drains, its koi gather in the deeper middle (E23.4.1)
      // one koi per about three water tiles, chosen by the tile (pickTile), so moving the camera never moves a fish
      const water = tilesIn(s, rect, (t) => t.ground === 'restored' && t.feature === 'water' && s.water.covered(t) && pickTile(t.x, t.z, 11, 3), 200).sort(near);
      for (const w of water) koi.push({ key: `w:${w.x}:${w.z}`, home: { x: w.x + 0.5, z: w.z + 0.5 }, y: y - WATER.drop - .135 });
    }
    this.assign('koi', koi, opts);

    // #985: the park's milestone animals (the sparrow on the fountain's rim, rabbits by the hedge, moths at the lamps)
    const inView = (h: { x: number; z: number }) => h.x > rect.x0 - 2 && h.x < rect.x1 + 2 && h.z > rect.z0 - 2 && h.z < rect.z1 + 2;
    const cheer = parkCheer(s);
    const cheerOf = (list: CheerSlot[]) => list.filter((c) => inView(c.home)).map((c) => ({ key: c.key, home: c.home, y: y + c.lift, rot: c.rot }));

    // Robots: two around each finished superstructure in view.
    const robots: { key: string; home: { x: number; z: number }; y: number }[] = [];
    if (eco.has('robots'))
      for (const m of supersIn(s, rect).sort((a, b) => near({ x: a.x, z: a.z }, { x: b.x, z: b.z })))
        for (let i = 0; i < 2; i++) robots.push({ key: `r:${m.id}:${i}`, home: { x: m.x + m.size / 2, z: m.z + m.size / 2 }, y });
    this.assign('robots', robots, opts);

    // Songbirds: hopping on blooming lawns near the middle of the view.
    const birds: { key: string; home: { x: number; z: number }; y: number }[] = [];
    if (eco.has('birds')) {
      const lawn = tilesIn(s, rect, (t) => t.ground === 'restored' && s.water.bloomShown(t) >= 2 && !t.occupantId && !t.blocked && (t.feature ?? 'lawn') === 'lawn' && pickTile(t.x, t.z, 12, 5), 120).sort(near);
      for (const l of lawn) birds.push({ key: `b:${l.x}:${l.z}`, home: { x: l.x + 0.5, z: l.z + 0.5 }, y });
    }
    this.assign('groundBirds', [...cheerOf(cheer.sparrow), ...vis('groundBirds'), ...birds], opts);

    // Sleeping cats: curled up inside some machines' footprints (never where a Lucky Cat could be).
    const cap = TUNING.ecosystem.caps[opts.quality].cats;
    this.assign(
      'cats',
      [...vis('cats'), ...catSpots(s, rect, cap).map((c) => ({ key: `c:${c.machineId}`, home: { x: c.x, z: c.z }, y, rot: c.rot }))],
      opts,
    );
    // The coat follows the slot, not the pool index: re-tint by rebuilding is costly, so cats keep their pooled coat.

    // Fireflies (an option; not with reduced motion or high contrast): over Thriving and Radiant tiles. Emissive, so
    // the lighting epic's bloom picks them up; scene light and grading are left to that epic.
    const flies: { key: string; home: { x: number; z: number }; y: number }[] = [];
    if (opts.fireflies && !opts.reducedMotion) {
      const lush = tilesIn(s, rect, (t) => t.ground === 'restored' && s.water.bloomShown(t) >= 3 && t.feature !== 'water' && pickTile(t.x, t.z, 13, 4), 160).sort(near); // E23.4.4: faded by low water
      for (const l of lush) flies.push({ key: `f:${l.x}:${l.z}`, home: { x: l.x + 0.5, z: l.z + 0.5 }, y: y + 0.35 });
    }
    this.assign('fireflies', flies, opts);

    // E23.7.2: in fog, pale mist moths drift low over any open ground, restored or not (fog-only fauna)
    const moths: { key: string; home: { x: number; z: number }; y: number }[] = [];
    if (opts.fog && !opts.reducedMotion) {
      const open = tilesIn(s, rect, (t) => !t.blocked && !t.occupantId && t.feature !== 'water' && pickTile(t.x, t.z, 14, 7), 200).sort(near);
      for (const o of open) moths.push({ key: `m:${o.x}:${o.z}`, home: { x: o.x + 0.5, z: o.z + 0.5 }, y: y + 0.55 });
    }
    this.assign('mistMoths', [...cheerOf(cheer.moths), ...moths], opts);

    // E19.3.1 (#257): animals that moved into cleared areas (by area type), nearest the view first.
    const locals = localSlots(s, rect);
    for (const sp of LOCAL_SPECIES)
      this.assign(
        sp,
        [...(sp === 'rabbits' ? cheerOf(cheer.rabbits) : []), ...vis(sp), ...locals.filter((l) => l.species === sp).map((l) => ({ key: l.key, home: l.home, y: l.water ? y - WATER.drop + 0.01 : y }))],
        opts,
      );
  }

  // ─────────────── per frame ───────────────

  update(dt: number, rect: Rect | undefined, opts: FaunaOptions) {
    this.walker = opts.walker;
    this.time += dt;
    if (!rect) return;
    this.replanIn -= dt;
    if (this.replanIn <= 0) {
      this.replanIn = 1;
      this.replan(rect, opts);
    }
    const rm = opts.reducedMotion;
    const t = this.time;
    for (const k of KINDS)
      for (const a of this.pools[k])
        if (a.used && a.grow < 1) {
          a.grow = rm ? 1 : Math.min(1, a.grow + dt / GROW_IN);
          if (k !== 'fireflies') a.root.setLocalScale(a.grow, a.grow, a.grow); // (a firefly's glow scales it below)
        }
    const okWater = (x: number, z: number) => {
      const tile = this.tile(x, z);
      return tile?.ground === 'restored' && tile.feature === 'water' && this.sim.water.covered(tile);
    };
    const okWalk = (x: number, z: number) => {
      const tl = this.tile(x, z);
      return !!tl && tl.ground === 'restored' && !tl.blocked && !tl.occupantId && tl.feature !== 'water';
    };
    for (const a of this.pools.koi) {
      if (!a.used) continue;
      let cruising = true;
      if (a.key.startsWith('pond:')) {
        // circle the fountain basin at different radii and speeds
        const i = Number(a.key.slice(5));
        const r = .655 + .026 * i + (rm ? 0 : .014 * Math.sin(t * .81 + a.phase)); // the open water between the falls (0.6) and the basin rim (0.79)
        const ang = rm ? i * 1.6 : (t * (.35 + .08 * i) + .085 * Math.sin(t * .93 + a.phase)) * (i % 2 ? -1 : 1) + i * 1.6;
        a.root.setPosition(a.home.x + Math.cos(ang) * r, a.y, a.home.z + Math.sin(ang) * r);
        a.root.setEulerAngles(0, (-ang * 180) / Math.PI + (i % 2 ? 180 : 0), 0);
      } else if (!rm) cruising = this.walk(a, dt, .35, 2, okWater, .6, true);
      if (!rm) {
        const p = a.root.getPosition();
        a.root.setPosition(p.x, a.y + .016 * Math.sin(t * 1.21 + a.phase), p.z);
        a.cadence = 1 + .08 * Math.sin(t * .81 + a.phase);
      }
      if (a.model) {
        // The fountain's shallow ring fits smaller fish. A pooled fish may switch habitats.
        const size = a.key.startsWith('pond:') ? .86 : 1.28;
        a.model.holder.setLocalScale(size, size, size);
        this.clip(a, cruising, rm);
      }
      else if (!rm) a.parts[0].setLocalEulerAngles(0, Math.sin(t * 7 + a.phase) * 25, 0);
    }
    for (const a of this.pools.robots) {
      if (!a.used || rm) continue;
      const moving = this.walk(a, dt, 0.45, 3, okWalk, 2.5);
      const [head, arm, ...wheels] = a.parts;
      for (const w of wheels) w.setLocalEulerAngles(moving ? t * 360 : 0, 0, 0);
      head.setLocalEulerAngles(0, moving ? 0 : Math.sin(t * 1.3 + a.phase) * 35, 0);
      arm.setLocalEulerAngles(moving ? 0 : 20 + Math.sin(t * 3 + a.phase) * 15, 0, 0); // waters the flowers while it rests
    }
    for (const a of this.pools.groundBirds) {
      if (!a.used) continue;
      if (a.key.startsWith('perch:')) {
        // #985: the sparrow on the fountain's rim stays on it, looking about while it waits for water
        if (a.model) this.clip(a, false, rm);
        else if (!rm) a.parts[0].setLocalEulerAngles(0, Math.sin(t * 0.8 + a.phase) * 40 * Math.max(0, Math.sin(t * 0.37 + a.phase)), 0);
        continue;
      }
      if (a.model && rm) this.clip(a, false, rm);
      if (rm) continue;
      const moving = this.walk(a, dt, 0.9, 2, okWalk, 1.6);
      if (a.model) {
        this.clip(a, moving, rm); // its hop and its pecking idle
        continue;
      }
      // hops: short parabolas while moving; pecks while resting
      const hop = moving ? Math.abs(Math.sin(a.t * Math.PI * 4)) * 0.05 : 0;
      const p = a.root.getPosition();
      a.root.setPosition(p.x, a.y + hop, p.z);
      a.parts[0].setLocalEulerAngles(moving ? 0 : Math.max(0, Math.sin(t * 5 + a.phase)) * 45, 0, 0);
    }
    for (const a of this.pools.cats) {
      if (!a.used) continue;
      if (a.model) {
        this.clip(a, false, rm); // its clip breathes, stirs its head and sways its tail
        continue;
      }
      if (rm) continue;
      const b = 1 + Math.sin(t * 1.6 + a.phase) * 0.04; // slow breathing
      a.parts[0].setLocalScale(CAT_S, CAT_S * b, CAT_S);
      a.parts[1].setLocalEulerAngles(0, Math.sin(t * 0.7 + a.phase) * 6, 0);
    }
    if (!rm) this.updateLocals(dt, t, okWalk, okWater);
    else for (const sp of LOCAL_SPECIES) for (const a of this.pools[sp]) if (a.used && a.model) this.clip(a, false, true); // resting, held still
    for (const a of this.pools.mistMoths) {
      if (!a.used) continue;
      const k = a.phase;
      if (a.key.startsWith('lamp:')) {
        // #985: moths round a relit lamp's lantern, close in and quick; held still beside it with reduced motion.
        // #1086: each on its own ring round the glass (in and out, up and down), heading along it and banked in
        const tt = rm ? 0 : t;
        const dir = Math.sin(k * 7.3) > 0 ? 1 : -1;
        const ang = dir * tt * (1.7 + 0.4 * Math.sin(k)) + k * 2.1;
        const r = 0.17 + 0.045 * Math.sin(tt * 2.3 + k) + 0.02 * Math.sin(k * 5);
        a.root.setPosition(a.home.x + Math.cos(ang) * r, a.y + 0.07 * Math.sin(k * 3.7) + 0.05 * Math.sin(tt * 3.1 + k), a.home.z + Math.sin(ang) * r);
        a.root.setEulerAngles(10 * Math.sin(tt * 4 + k), (-ang * 180) / Math.PI - dir * 90, dir * 18);
        const flap = rm ? 20 : Math.sin(t * 18 + k) * 55;
        a.parts[0].setLocalEulerAngles(0, 0, flap);
        a.parts[1].setLocalEulerAngles(0, 0, -flap);
        continue;
      }
      const x = a.home.x + Math.sin(t * 0.35 + k) * 0.9 + Math.sin(t * 0.9 + k * 2) * 0.2;
      const z = a.home.z + Math.cos(t * 0.3 + k * 3) * 0.9;
      a.root.setPosition(x, a.y + Math.sin(t * 0.7 + k) * 0.25, z);
      a.root.setEulerAngles(0, ((t * 0.35 + k) * 180) / Math.PI, 0);
      const flap = Math.sin(t * 14 + k) * 50;
      a.parts[0].setLocalEulerAngles(0, 0, flap);
      a.parts[1].setLocalEulerAngles(0, 0, -flap);
    }
    for (const a of this.pools.fireflies) {
      if (!a.used) continue;
      const k = a.leg;
      const x = a.home.x + Math.sin(t * 0.5 + k) * 0.4 + Math.sin(t * 1.3 + k * 2) * 0.12;
      const z = a.home.z + Math.cos(t * 0.4 + k * 3) * 0.4;
      const yy = a.y + Math.sin(t * 0.9 + k) * 0.15;
      a.root.setPosition(x, yy, z);
      const glow = (0.6 + 0.4 * Math.max(0, Math.sin(t * 2.2 + k * 1.7))) * a.grow;
      a.root.setLocalScale(glow, glow, glow);
    }
  }

  /** E19.3.1: each species moves its own way: ducks swim and dabble, rabbits and frogs hop, pigeons peck, squirrels dart. */
  private updateLocals(dt: number, t: number, okWalk: (x: number, z: number) => boolean, okWater: (x: number, z: number) => boolean) {
    for (const sp of LOCAL_SPECIES)
      for (const a of this.pools[sp]) {
        if (!a.used) continue;
        if (sp === 'ducks') {
          const moving = this.walk(a, dt, 0.3, 2, okWater, 3, true);
          const p = a.root.getPosition();
          a.root.setPosition(p.x, a.y + Math.sin(t * 2 + a.phase) * 0.006, p.z);
          if (a.model) {
            this.clip(a, moving, false); // paddling, or dabbling at rest
            continue;
          }
          a.parts[0].setLocalEulerAngles(moving ? 0 : Math.max(0, Math.sin(t * 1.5 + a.phase)) * 70, 0, 0);
          continue;
        }
        const speed = sp === 'squirrels' ? 1.6 : sp === 'rabbits' ? 1.1 : sp === 'frogs' ? 0.8 : 0.5;
        const rest = sp === 'frogs' ? 5 : sp === 'squirrels' ? 1.2 : 2.2;
        const moving = this.walk(a, dt, speed, sp === 'frogs' ? 1 : 2.5, okWalk, rest);
        if (a.model) {
          this.clip(a, moving, false); // its own hop, walk or scamper (the clip lifts it), its idle at rest
          continue;
        }
        const hops = sp === 'rabbits' ? 3 : sp === 'frogs' ? 2 : sp === 'squirrels' ? 6 : 0;
        const hop = moving && hops ? Math.abs(Math.sin(a.t * Math.PI * hops)) * (sp === 'squirrels' ? 0.03 : 0.07) : 0;
        const p = a.root.getPosition();
        a.root.setPosition(p.x, a.y + hop, p.z);
        if (sp === 'pigeons') a.parts[0].setLocalEulerAngles(moving ? Math.sin(t * 12 + a.phase) * 20 : Math.max(0, Math.sin(t * 4 + a.phase)) * 50, 0, 0);
        else if (sp === 'squirrels') a.parts[1].setLocalEulerAngles(Math.sin(t * 3 + a.phase) * 12, 0, 0);
        else if (sp === 'rabbits' && !moving) a.parts[1].setLocalEulerAngles(0, Math.sin(t * 0.8 + a.phase) * 25, 0);
      }
  }

  private tile(x: number, z: number): TileData | undefined {
    return this.sim.grid.peek(GROUND, x, z);
  }

  /**
   * Seeded wander: rest, then move to the route's next stop (FaunaPlan.wanderStop), and so on. True while
   * moving. `speed` tiles/s, `radius` tiles around home, `restMax` seconds.
   */
  private walk(a: Actor, dt: number, speed: number, radius: number, ok: (x: number, z: number) => boolean, restMax: number, swimming = false): boolean {
    const visitor = this.walker;
    if (visitor && dt > 0 && a.grow >= 1 && this.time >= (a.waryUntil ?? 0) && !a.key.startsWith('r:')) {
      const p = a.root.getPosition();
      if (Math.abs(p.y - visitor.y) < 0.55 && Math.hypot(p.x - visitor.x, p.z - visitor.z) < 0.93) {
        const level = this.tile(Math.floor(p.x), Math.floor(p.z))?.level;
        const stop = sidestep(p, visitor, a.home, radius, (x, z) => ok(x, z) && this.tile(x, z)?.level === level);
        a.waryUntil = this.time + 1.8 + hash01(this.seed, a.leg, 11);
        if (stop) {
          a.from.set(p.x, a.y, p.z);
          a.to.set(stop.x, a.y, stop.z);
          a.dur = Math.max(0.36, a.from.distance(a.to) / (speed * 1.6 + 0.45));
          a.t = a.rest = 0;
          a.stride = undefined;
        }
      }
    }
    if (a.rest > 0) {
      a.rest -= dt;
      if (a.rest > 0) return false;
      a.leg++;
      const stop = wanderStop(this.seed, idHash(a.key), a.leg, a.home, radius, ok);
      a.from.copy(a.root.getPosition());
      a.from.y = a.y;
      a.to.set(stop.x, a.y, stop.z);
      const d = a.from.distance(a.to);
      a.dur = Math.max(0.2, d / speed);
      a.t = 0;
      a.stride = undefined;
    }
    const dx = a.to.x - a.from.x, dz = a.to.z - a.from.z;
    if (Math.hypot(dx, dz) > .01) {
      const delta = turnDelta(a.heading, Math.atan2(dx, dz));
      const turn = Math.min(Math.abs(delta), dt * (swimming ? 3.7 : 10));
      a.heading += Math.sign(delta) * turn;
      const bank = swimming ? -Math.sin(delta) * 8 : 0;
      a.root.setEulerAngles(0, a.heading * 180 / Math.PI, bank);
      // Pivot before pushing off. No sideways drift when a new route doubles back.
      if (a.t === 0 && Math.abs(delta) - turn > .34) return false;
    }
    if (a.stride === undefined) {
      const plan = stridePlan(a.dur, swimming ? 0 : a.model?.moveDuration ?? 0);
      a.dur = plan.duration;
      a.stride = plan.rate;
    }
    const prev = a.t;
    a.t = Math.min(1, a.t + dt / a.dur);
    const k = travel(a.t);
    if (a.t > prev) a.cadence = a.stride * (k - travel(prev)) / (a.t - prev);

    a.root.setPosition(a.from.x + (a.to.x - a.from.x) * k, a.y, a.from.z + (a.to.z - a.from.z) * k);
    if (a.t >= 1) {
      a.rest = 0.5 + hash01(this.seed, idHash(a.key), a.leg, 9) * restMax;
      return false;
    }
    return true;
  }
}
