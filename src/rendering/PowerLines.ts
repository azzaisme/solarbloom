import { GROUND } from '../core/GameState';
import { ISLAND_GEN } from '../core/OldCityLayout';
import * as pc from 'playcanvas';
import type { PowerNetwork, PowerNode } from '../gameplay/PowerGrid';
import type { Sim } from '../gameplay/Sim';
import { mat, PALETTE } from './Materials';
import { bezier, part, tube } from './MachineParts';
import { group, shape } from './Shapes';
import { glowMaterial } from './TileFx';

/** How high a cable meets a machine, by type (world units above its base). Poles carry theirs on the crossarm. */
const CABLE_Y: Record<string, number> = { windTurbine: 0.5, battery: 0.85, solar: 0.3, charger: 0.6 };

type V3 = [number, number, number];
/** Lift the cable on the approach to a cliff. Retain the exact machine
 * sockets at either end and sample both sides of every interior segment. */
export function clearCable(points: V3[], surface: (x:number,z:number)=>number){
 const path = points.map(p=>[...p] as V3);
 for(let i=1;i<points.length-1;i++){
   const [x,y,z]=points[i];
   const dx=points[i+1][0]-x,dz=points[i+1][2]-z;
   path[i][1]=Math.max(y,.22+Math.max(surface(x,z),surface(x-dx,z-dz),surface(x+dx,z+dz)));
 }
 return path;
}


/**
 * E23.3.2.3: a Bloom Relay is a power pole: a crossarm under its crystal with an insulator at each end (along world x).
 * Its height above the base, half its length, and the insulator's height. MachineVisuals draws it; lines meet it.
 */
export const POLE_ARM = { y: 0.8, half: 0.34, insulator: 0.11 };

/** Where a cable meets a machine standing at `base`: a pole's insulator on the side facing `toward`. */
export function anchorOf(m: { type: string }, base: V3, toward?: V3): V3 {
  if (m.type === 'relay') {
    const side = toward && toward[0] < base[0] - 0.05 ? -1 : 1;
    return [base[0] + side * POLE_ARM.half, base[1] + POLE_ARM.y + POLE_ARM.insulator, base[2]];
  }
  return [base[0], base[1] + (CABLE_Y[m.type] ?? 0.5), base[2]];
}

/** Height above its base where a cable meets this machine (a pole: its insulators). */
export const cableY = (m: { type: string }): number => anchorOf(m, [0, 0, 0])[1];

/**
 * E23.3.2.3: the grid's cables, drawn in the world. Linked poles are strung together with a sagging cable, and every
 * machine a pole feeds gets a thin drop cable from that pole, so you can see what a network powers without any
 * overlay. Rebuilt only when the networks change.
 */
export class PowerLines {
  private root: pc.Entity;
  private seen?: PowerNetwork[];

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private worldOf: (m: PowerNode) => [number, number, number],
  ) {
    this.root = group(parent, 'powerLines');
  }

  update(): void {
    const nets = this.sim.power.networks();
    if (nets === this.seen) return;
    this.seen = nets;
    for (const c of [...this.root.children]) c.destroy();
    const line = mat(PALETTE.grille, { gloss: 0.4 });
    const copper = mat(PALETTE.house.copper, { gloss: 0.55 });
    for (const n of nets) {
      for (const [a, b] of n.links) this.cable(a, b, line, 0.022, 0.08);
      // Lights are wired underground (no web of drop cables over a lit path); the Power overlay still shows them.
      for (const [p, m] of n.feeds) if (!m.type.startsWith('light:')) this.cable(p, m, line, 0.012, 0.12);
      // wires placed by hand: a copper cable a little heavier than a pole line, so it reads from the build view above
      for (const [a, b] of n.wires) this.cable(a, b, copper, 0.028, 0.06);
    }
  }

  private previewLine?: pc.Entity;
  private previewMats = { ok: glowMaterial(PALETTE.signal.ok, 1.4), bad: glowMaterial(PALETTE.signal.bad, 1.4) };

  /**
   * The wire tool's preview: a straight glowing line from the first end picked to `to` (a world point: the second
   * piece's anchor, or the ground aimed at), green when a wire can go there, red when not.
   */
  showPreview(from: PowerNode, to: V3, ok: boolean): void {
    const pa = this.worldOf(from);
    const A = anchorOf(from, pa, to);
    const len = Math.hypot(to[0] - A[0], to[1] - A[1], to[2] - A[2]);
    let e = this.previewLine;
    if (!e) {
      e = this.previewLine = group(this.root.parent as pc.Entity, 'wirePreview');
      shape(e, 'box', this.previewMats.ok, { receive: false, pos: [0, 0, -0.5] }); // along −z, which lookAt turns to the far end
    }
    (e.children[0] as pc.Entity).render!.meshInstances[0].material = ok ? this.previewMats.ok : this.previewMats.bad;
    e.setPosition(A[0], A[1], A[2]);
    if (len > 1e-3) e.lookAt(new pc.Vec3(to[0], to[1], to[2]));
    e.setLocalScale(0.05, 0.05, Math.max(0.01, len));
    e.enabled = true;
  }

  hidePreview(): void {
    if (this.previewLine) this.previewLine.enabled = false;
  }

  /** Where a cable meets this piece, facing `toward` (for the wire tool's preview). */
  anchor(m: PowerNode, toward?: V3): V3 {
    return anchorOf(m, this.worldOf(m), toward);
  }

  private cable(a: PowerNode, b: PowerNode, m: pc.Material, r: number, sagPerTile: number) {
    const pa = this.worldOf(a);
    const pb = this.worldOf(b);
    const { path, points, surface } = cablePath(this.sim, a, b, pa, pb, sagPerTile);
    const key = `power|${path[0].map(v => v.toFixed(2)).join(',')}|${path[path.length - 1].map(v => v.toFixed(2)).join(',')}|${r}`;
    if (!surface) {
      part(this.root, tube(key, path, r, { sides: 5 }), m, {});
      return;
    }
    part(this.root, tube(key + '|island', path, r, { sides: 5 }), m, {});
    // Support the raised section at the lip, on the upper bench.
    let last = -8;
    for (let i = 1; i < path.length - 1; i++) {
      const [x, y, z] = path[i];
      const floor = surface(x, z);
      if (i - last < 7 || y <= points[i][1] || y - floor > .45) continue;
      shape(this.root, 'cylinder', m, { pos: [x, (floor + y) / 2, z], scale: [.064, y - floor, .064] });
      last = i;
    }
  }
}

/** One polyline for the wire and the bulbs, including any lift over a terrace. */
export function cablePath(sim: Sim, a: PowerNode, b: PowerNode, pa: V3, pb: V3, sagPerTile = .08) {
  const A = anchorOf(a, pa, pb), B = anchorOf(b, pb, pa);
  const len = Math.hypot(B[0] - A[0], B[2] - A[2]);
  const sag = Math.min(1.2, len * sagPerTile);
  const mid: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - sag * 2, (A[2] + B[2]) / 2];
  const island = sim.areas.map.gen === ISLAND_GEN && a.roofId === GROUND && b.roofId === GROUND;
  const points = bezier(A, mid, B, Math.max(6, Math.ceil(len * (island ? 5 : 1))));
  if (!island) return { points, path: points };
  const grid = sim.grid, origin = grid.layer(GROUND)!.origin;
  const surface = (x: number, z: number) => grid.surfaceY(GROUND, x - origin[0], z - origin[2]);
  return { points, path: clearCable(points, surface), surface };
}

/** Centre each bulb in its interval so the two poles never double up at midspan. */
export function bulbPosition(path: V3[], index: number, count: number, size: number): V3 {
  const t = (index + .5) * (path.length - 1) / (2 * count);
  const i = Math.floor(t);
  const coord = (axis: number) => path[i][axis] + (path[i + 1][axis] - path[i][axis]) * (t - i);
  return [coord(0), coord(1) - size / 2, coord(2)];
}
