import * as pc from 'playcanvas';
import type { LitLight } from '../gameplay/Lights';
import type { PowerNode } from '../gameplay/PowerGrid';
import type { Sim } from '../gameplay/Sim';
import { LIGHTING, PARK_LAMP_LIGHT, PARK_LAMP_SCALE } from '../data/lights';
import { color, glow, mat, PALETTE } from './Materials';
import { fairyIvyGeo } from './Flora';
import { FoliageBuilder, foliageMaterial } from './Foliage';
import { lampBody, lampOffset, lampShade, podSockets } from './LampArt';
import { LampPool, type LampSource } from './LampPool';
import { LampGlow } from './LampGlow';
import { ball, latheAuto, part } from './MachineParts';
import { bulbPosition, cablePath, cableY } from './PowerLines';
import { SLAB_TOP } from './SceneBuilder';
import { group } from './Shapes';
import { worldLightLayers } from './WaterSurface';

type V3 = [number, number, number];
const L = PALETTE.light;
/** Brightness steps: lights share one material per tone and step, so they batch into a few draw calls. */
const STEPS = 8;

interface View {
  root: pc.Entity;
  light: LitLight;
  parts: pc.Entity[];
  /** where the glow sits (for insects) */
  at: V3;
  step: number;
  /** E23.7.5: where this light really shines from, how high that is above the ground, and a share of its glow (which
   * already includes the lamp's own brightness) */
  casts: (LampSource & { scale: number })[];
}

interface Insect {
  e: pc.Entity;
  firefly: boolean;
  phase: number;
}

/**
 * E23.3.5 (#471): what lights look like when they're on. The bodies are decorations (DecorArt, drawn dark); this
 * draws the glowing parts (a warm bulb on each light, bulbs strung along a pole's lines), the light they cast, and
 * fireflies and moths drifting round the lit lights nearest the view. The bulbs glow by emission and share one
 * material per tone and brightness step, batched, so many lights cost a handful of draw calls.
 *
 * E23.7.5: lamps cast real light. Each lit lamp is a point light at its bulb (no shadows), so the ground, the
 * plants, machines and bloombot near it are lit from the lamp's side and the light falls off with distance, as a
 * lamp's does. PlayCanvas' clustered lighting draws them all in the one pass, so they add no draw calls; a pool of
 * LIGHTING.cast.max lights goes to the strongest lamps at the camera, and other lamps keep their glowing bulbs.
 */
export class LightVisuals {
  private root: pc.Entity;
  private views = new Map<string, View>();
  private sig = '';
  private mats = new Map<string, pc.StandardMaterial>();
  private pool: pc.Entity[] = [];
  private bindings = new LampPool(LIGHTING.cast.max);
  /** E28.W05 (#698): the lamps casting light now: where
   * each shines from, its colour (sRGB hex) and how strongly it glows (0 … 1). The water reflects these. */
  readonly shining: { x: number; y: number; z: number; tone: string; power: number }[] = [];
  private toneCol = new Map<string, pc.Color>();
  /** the most real lights at once (Game lowers it on the low graphics tier) */
  maxCast: number = LIGHTING.cast.max;
  /** the Power view's dim on the scene's lights (DayNight.lightShare): the lamps dim with them */
  share = 1;
  /** E23.7.5: photo mode's own darkness (0 day … 1 night) when it sets its own time or weather; else the game's */
  dark: number | undefined = undefined;

  /** How brightly a light glows on screen: the game's glow, or at photo mode's own darkness. */
  private glowOf(l: LitLight): number {
    return this.dark === undefined ? l.glow : this.sim.lights.glowAt(l.key, l.def, this.dark);
  }
  private fittings?: pc.Entity;
  private halos?: LampGlow;
  private bulbMesh = ball(8, 12);
  private group = -1;
  private insectGroup = -1;
  private insects: Insect[] = [];
  private time = 0;
  private dirty = false;
  reducedMotion = false;

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private machineAt: (m: PowerNode) => V3,
    private batcher?: pc.BatchManager,
  ) {
    this.root = group(parent, 'lights');
    // PlayCanvas skips zero intensity lights when building clusters.
    while (this.pool.length < this.bindings.slots.length) {
      const e = new pc.Entity('lamp-light');
      e.addComponent('light', { type: 'omni', intensity: 0, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, affectSpecularity: false, layers: worldLightLayers() });
      this.root.addChild(e);
      this.pool.push(e);
    }
    const device = pc.AppBase.getApplication()?.graphicsDevice;
    if (device && !device.isWebGPU) this.halos = new LampGlow(this.root, device);
    if (batcher) {
      this.group = batcher.addGroup('lights', true, 400).id;
      this.insectGroup = batcher.addGroup('lightInsects', true, 400).id;
    }
    const n = LIGHTING.insects.lights * LIGHTING.insects.perLight;
    for (let i = 0; i < n; i++) {
      const firefly = i % 3 !== 2; // two fireflies to a moth
      const e = new pc.Entity(firefly ? 'firefly' : 'moth');
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(this.bulbMesh, firefly ? this.mat('firefly', 1) : this.mat('moth', 1))], castShadows: false, receiveShadows: false });
      if (this.insectGroup >= 0) e.render!.batchGroupId = this.insectGroup;
      e.enabled = false;
      this.root.addChild(e);
      this.insects.push({ e, firefly, phase: i * 1.7 });
    }
  }

  /** Lights shown now (tests and the night-scene budget check). */
  stats(): { lights: number; lit: number; insects: number; cast: number } {
    let lit = 0;
    for (const v of this.views.values()) if (v.step > 0) lit++;
    return { lights: this.views.size, lit, insects: this.insects.filter((i) => i.e.enabled).length, cast: this.shining.length };
  }

  /** One shared material per tone and brightness step. `firefly` / `moth` are the insects'. */
  private mat(tone: string, step: number, shade = false): pc.StandardMaterial {
    const key = `${tone}|${step}|${shade}`;
    let m = this.mats.get(key);
    if (m) return m;
    m = new pc.StandardMaterial();
    const hex = tone === 'festoon' ? L.lamps.warm : tone === 'firefly' ? L.firefly : tone === 'moth' ? L.moth : L.lamps[tone as keyof typeof L.lamps];
    m.useLighting = tone === 'moth' || tone === 'festoon';
    m.diffuse = tone === 'moth' ? color(hex) : new pc.Color(0, 0, 0);
    m.useFog = tone === 'moth';
    if (tone !== 'moth') {
      m.emissive = color(hex);
      // bulbs are glows (into the bloom range); insects stay soft
      const [lo, hi] = LIGHTING.bulb.glow;
      m.emissiveIntensity = tone === 'firefly' ? 0.35 + step / STEPS : glow(lo + (hi - lo) * (step / STEPS));
    }
    if (shade) {
      m.useLighting = true;
      m.emissiveVertexColor = true;
      m.emissiveIntensity = (tone === 'cream' ? 1.25 : 2.1) * step / STEPS;
      m.setDefine('LAMP_SHADE', true);
    }
    if (tone === 'festoon') {
      m.setDefine('FESTOON_GLASS', true);
      m.emissiveIntensity = 2.4 * step / STEPS;
    }
    m.update();
    this.mats.set(key, m);
    return m;
  }

  private tileTop(roofId: string, x: number, z: number): V3 {
    const r = this.sim.grid.roof(roofId)!;
    return [r.origin[0] + x + 0.5, r.origin[1] + r.height + SLAB_TOP + this.sim.grid.groundOffset(roofId, x, z), r.origin[2] + z + 0.5];
  }

  private shades = new Map<string, pc.Mesh>();

  /** Shared across every placement and brightness. Keep the same profile as
   * the unlit diffuser, just outside it to avoid overlapping surfaces. */
  private shade(parent: pc.Entity, id: string, at: V3) {
    let mesh = this.shades.get(id);
    if (!mesh) {
      const g = lampShade(id);
      const vertices = g.pos.filter((_, i) => i % 4 !== 3);
      mesh = new pc.Mesh(pc.AppBase.getApplication()!.graphicsDevice);
      mesh.setPositions(vertices);
      mesh.setNormals(g.nrm);
      mesh.setColors32(g.col);
      mesh.setIndices(g.idx);
      mesh.update();
      mesh.incRefCount();
      this.shades.set(id, mesh);
    }
    // (#1086: the park's old posts are drawn a little smaller than a built lamp post, data/lights PARK_LAMP_LIGHT)
    return this.part(parent, mesh, at, id === PARK_LAMP_LIGHT.id ? 1.018 * PARK_LAMP_SCALE : 1.018);
  }

  private part(parent: pc.Entity, mesh: pc.Mesh, pos: V3, scale: V3 | number): pc.Entity {
    const e = new pc.Entity('glow');
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, this.mat('warm', 0))], castShadows: false, receiveShadows: false });
    e.setLocalPosition(pos[0], pos[1], pos[2]);
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    e.setLocalScale(s[0], s[1], s[2]);
    if (this.group >= 0) e.render!.batchGroupId = this.group;
    parent.addChild(e);
    return e;
  }

  /** A turned brass socket and a pear-shaped glass shade. The stem reaches the
   * cable even on the longer pendants. Keep the hardware visible in daylight. */
  private pendant(parent: pc.Entity, pos: V3, long: boolean) {
    const drop = long ? .088 : .043;
    const socket = latheAuto(long ? 'fairy-long' : 'fairy-short', [
      [0, 0], [.043, 0], [.043, .007], [.026, .016], [.018, .026],
      [.007, .026], [.006, drop], [0, drop],
    ], 12);
    const shade = latheAuto('fairy-dew', [
      [0, -.102], [.016, -.094], [.034, -.075], [.04, -.055],
      [.037, -.036], [.024, -.013], [.023, 0], [0, 0],
    ], 14);
    const top: V3 = [pos[0], pos[1] - drop, pos[2]];
    const cap = part(parent, socket, mat(PALETTE.brass, { metal: .45, gloss: .5 }), { pos: top });
    if (this.group >= 0) cap.render!.batchGroupId = this.group;
    return this.part(parent, shade, top, 1);
  }

  /** Ribbed brass ferrule and a round opal globe. Its origin is the light centre. */
  private festoon(parent: pc.Entity, pos: V3) {
    const socket = latheAuto('festoon-cap', [
      [0, 0], [.045, 0], [.05, .005], [.05, .012], [.04, .016],
      [.036, .03], [.039, .032], [.039, .037], [.032, .04],
      [.032, .046], [.019, .054], [.009, .055], [.009, .078], [0, .078],
    ], 20);
    const cap = part(parent, socket, mat(PALETTE.brass, { metal: .52, gloss: .46 }),
      { pos: [pos[0], pos[1] - .078, pos[2]] });
    if (this.group >= 0) cap.render!.batchGroupId = this.group;
    return this.part(parent, ball(18, 28), [pos[0], pos[1] - .148, pos[2]], .161);
  }

  /** Builds the glowing parts of one light (hidden until it is on). */
  private build(l: LitLight, fittings: FoliageBuilder): View {
    const g = group(this.root, `light-${l.key}`);
    const def = l.def;
    const parts: pc.Entity[] = [];
    const casts: { pos: V3; h: number; power: number }[] = [];
    const C = LIGHTING.cast;
    let at: V3;
    if (l.pole) {
      // Bulbs along the near half of every line from this pole (the far pole's own lights fill the other half).
      const p = this.machineAt(l.pole);
      const A: V3 = [p[0], p[1] + cableY(l.pole), p[2]];
      at = A;
      for (const o of this.sim.relays.linked(l.pole)) {
        const q = this.machineAt(o);
        const { path, surface } = cablePath(this.sim, l.pole, o, p, q);
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        const n = Math.max(1, Math.round(len / (def.spacing ?? 1) / 2));
        const fairy = def.id === 'fairylights';
        const festoon = def.id === 'festoon';
        if (fairy || festoon) {
          const start = path[0], end = path[path.length - 1];
          const yaw = Math.atan2(end[2] - start[2], end[0] - start[0]);
          const seed = l.x * 31 + l.z * 17 + o.x * 7 + o.z;
          // Three turns per wider festoon interval keep the globe under an upward loop.
          const turns = festoon ? n * 3 : n;
          fittings.add(fairyIvyGeo(path, turns, seed, surface), start[0], start[1], start[2], yaw, 1, false);
        }
        for (let i = 1; i <= n; i++) {
          const pos = bulbPosition(path, i - 1, n, 0);
          if (festoon) parts.push(this.festoon(g, pos));
          else if (fairy) parts.push(this.pendant(g, pos, i % 3 === 1));
          else {
            const centre: V3 = [pos[0], pos[1] - .165, pos[2]];
            fittings.add(lampBody(def.id), ...centre, 0, 1, false);
            parts.push(this.shade(g, def.id, centre));
          }
          // one real light for every `lineEvery` tiles of bulbs, standing in for the bulbs around it
          const every = Math.max(1, Math.round(C.lineEvery / (def.spacing ?? 1)));
          if ((i - 1) % every === Math.floor((Math.min(n, every) - 1) / 2)) casts.push({ pos: [pos[0], pos[1] - 0.15, pos[2]], h: Math.max(C.minHeight, pos[1] - 0.15 - p[1]), power: C.linePower });
        }
      }
    } else {
      const base = this.tileTop(l.roofId, l.x, l.z);
      const [x,y,z] = lampOffset(def.id);
      const [ox, oz] = turn(l.rot, x,z);
      at = [base[0]+ox, base[1]+y, base[2]+oz];
      if (def.id === 'glowpod') {
        for (const [u,h,v] of podSockets) {
          const [dx,dz] = turn(l.rot,u,v);
          parts.push(this.shade(g,def.id,[at[0]+dx,at[1]+h,at[2]+dz]));
        }
      } else parts.push(this.shade(g,def.id,at));
      // the light shines from the bulb; a very low one from a little above it, so its pool isn't a pinprick
      const h = Math.max(def.bulbY, C.minHeight);
      casts.push({ pos: [at[0], base[1] + h, at[2]], h, power: def.id === 'glowpod' ? C.glowPower : 1 });
    }
    for (const e of parts) e.enabled = false;
    const fairy = def.id === 'fairylights';
    return {
      root: g, light: l, parts, at, step: -1,
      // A rerouted cable may still belong to the same pole.
      casts: casts.map(c => ({
        ...c, id: `${l.key}:${c.pos.join(',')}`, scale: c.power,
        tone: fairy ? 'amber' : def.tone, range: fairy ? 2.35 : C.range,
      })),
    };
  }

  update(dt: number, cam?: pc.Vec3, viewDt = dt): void {
    this.time += dt;
    const lights = this.sim.lights.all();
    // No decorations at a fresh landing. Still process the last removal
    // and any pending light fades before skipping the pool and insects.
    if (!lights.length && !this.views.size && !this.shining.length) return;
    // Rebuild only when the set of lights (or a pole's lines) changes.
    const sig = lights.map((l) => (l.pole ? `${l.key}:${l.def.id}:${this.sim.relays.linked(l.pole).map((o) => o.id).join('+')}` : `${l.key}:${l.def.id}@${l.rot}`)).join(';');
    if (sig !== this.sig) {
      this.sig = sig;
      for (const v of this.views.values()) v.root.destroy();
      this.views.clear();
      this.fittings?.destroy();
      const fittings = new FoliageBuilder();
      for (const l of lights) this.views.set(l.key, this.build(l, fittings));
      const device = pc.AppBase.getApplication()?.graphicsDevice;
      const mesh = device && fittings.build(device);
      this.fittings = mesh ? part(this.root, mesh, foliageMaterial(), { name: 'line-fittings' }) : undefined;
      this.dirty = true;
    }
    for (const l of lights) {
      const v = this.views.get(l.key);
      if (!v) continue;
      v.light = l;
      const lit = this.glowOf(l);
      const step = lit < 0.02 ? 0 : Math.max(1, Math.round(lit * STEPS));
      if (step === v.step) continue;
      v.step = step;
      const on = step > 0;
      const fairy = l.def.id === 'fairylights';
      const festoon = l.def.id === 'festoon';
      const tone = festoon ? 'festoon' : fairy ? 'warm' : l.def.tone;
      const paper = l.def.id === 'paperlanterns';
      const bulb = on ? this.mat(tone, step, !fairy && !festoon)
        : paper ? mat(PALETTE.furnish.fabric) : mat(PALETTE.house.glass, { gloss: .62 });
      for (const e of v.parts) {
        e.enabled = on || !!l.def.line;
        e.render!.meshInstances[0].material = bulb;
      }
      this.dirty = true;
    }
    if (this.dirty && this.halos) {
      for (const v of this.views.values()) {
        if (!v.step) continue;
        const def = v.light.def;
        const fairy = def.id === 'fairylights';
        const tint = color(fairy ? L.lamps.amber : L.lamps[def.tone as keyof typeof L.lamps]);
        for (const e of v.parts) {
          const centre = e.getPosition().clone();
          if (fairy) centre.y -= .055;
          const radius = fairy ? .29 : def.id === 'festoon' ? .55 : def.id === 'glowpod' ? .19
            : def.id === 'solarstake' || def.id === 'uplight' ? .28 : def.id === 'floorlamp' ? .64 : .46;
          this.halos.add(centre, radius, tint, v.step / STEPS);
        }
      }
      this.halos.commit();
    }
    if (this.dirty && this.batcher && this.group >= 0) this.batcher.markGroupDirty(this.group);
    this.dirty = false;
    this.updateCast(viewDt, cam);
    this.updateInsects(cam);
  }

  /** The same faded bulb power drives ground lighting and reflections. */
  private updateCast(dt: number, cam?: pc.Vec3) {
    const C = LIGHTING.cast;
    const want: LampSource[] = [];
    for (const v of this.views.values()) {
      const glow = this.glowOf(v.light);
      if (glow < 0.02) continue;
      for (const c of v.casts) {
        c.power = c.scale * glow;
        want.push(c);
      }
    }
    this.bindings.update(want, this.maxCast, dt, cam, pc.AppBase.getApplication()?.scene.fog);
    this.shining.length = 0;
    this.pool.forEach((e, i) => {
      const { source: w, gain } = this.bindings.slots[i];
      const light = e.light!;
      if (!w) {
        if (light.intensity) light.intensity = 0;
        return;
      }
      const power = w.power * gain * this.share;
      light.intensity = C.intensity * power;
      if (gain === 0) e.setLocalPosition(...w.pos);
      const tone = L.lamps[w.tone as keyof typeof L.lamps] ?? L.lamps.warm;
      let col = this.toneCol.get(w.tone);
      if (!col) this.toneCol.set(w.tone, (col = color(tone)));
      light.color = col;
      light.range = w.range * (0.6 + 0.4 * Math.min(1, w.power)) + w.h;
      if (power > 0) this.shining.push({ x: w.pos[0], y: w.pos[1], z: w.pos[2], tone, power });
    });
  }

  /**
   * Fireflies and moths gather at the lit lights nearest the view (never a light that's out). Fireflies drift and
   * blink low around the glow; moths flutter close round the bulb. They never scare anything away.
   */
  private updateInsects(cam?: pc.Vec3) {
    const lit = [...this.views.values()].filter((v) => v.step >= STEPS * 0.35);
    if (cam) lit.sort((a, b) => dist2(a.at, cam) - dist2(b.at, cam));
    const hosts = lit.slice(0, LIGHTING.insects.lights);
    const per = LIGHTING.insects.perLight;
    const t = this.time;
    this.insects.forEach((ins, i) => {
      const host = hosts[Math.floor(i / per)];
      if (!host) {
        ins.e.enabled = false;
        return;
      }
      ins.e.enabled = true;
      const [x, y, z] = host.at;
      const ph = ins.phase;
      const tm = this.reducedMotion ? ph : t;
      if (ins.firefly) {
        const r = 0.5 + 0.35 * Math.sin(tm * 0.3 + ph);
        const a = tm * 0.35 + ph;
        ins.e.setLocalPosition(x + Math.cos(a) * r, Math.max(y - 0.6, host.at[1] - host.light.def.bulbY + 0.25) + 0.25 * Math.sin(tm * 0.7 + ph), z + Math.sin(a) * r);
        const blink = 0.5 + 0.5 * Math.sin(tm * 2.3 + ph * 3);
        const s = 0.025 + 0.025 * blink;
        ins.e.setLocalScale(s, s, s);
      } else {
        const a = tm * 2.6 + ph;
        const r = 0.22 + 0.06 * Math.sin(tm * 5 + ph);
        ins.e.setLocalPosition(x + Math.cos(a) * r, y + 0.08 * Math.sin(tm * 3.7 + ph), z + Math.sin(a * 1.3) * r);
        ins.e.setLocalScale(0.035, 0.012, 0.03);
      }
    });
  }
}

function dist2(a: V3, b: pc.Vec3): number {
  return (a[0] - b.x) ** 2 + (a[1] - b.y) ** 2 + (a[2] - b.z) ** 2;
}

/** A quarter-turned local offset (as DecorArt turns its parts). */
function turn(rot: number, dx: number, dz: number): [number, number] {
  switch (rot & 3) {
    case 1:
      return [dz, -dx];
    case 2:
      return [-dx, -dz];
    case 3:
      return [-dz, dx];
    default:
      return [dx, dz];
  }
}
