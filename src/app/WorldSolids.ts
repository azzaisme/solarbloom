import { underArch } from '../core/IslandShore';
import { ISLAND_GEN } from '../core/OldCityLayout';
import { GROUND } from '../core/GameState';
import { buildingPlots } from '../core/Generation';
import { CHUNK } from '../core/Hash';
import { CITY_GEN } from '../data/city';
import { REGIONS } from '../data/oldcity';
import type { Sim } from '../gameplay/Sim';

/**
 * #957: how tall the solid things on a ground square stand (world units over the ground), for the follow camera.
 * Low things (benches, stashes, a page on its post) are left out: the boom passes over them.
 */
export const SOLID_TOPS = {
  /** the ruined shed, then the house by its level (HouseArt: walls and roof) */
  house: [1.15, 1.7, 2.2, 3.3, 3.3, 3.3],
  /** a hedge gate's plug of laid hedge, and a broken bridge's rubble */
  hedgeGate: 1.2,
  bridgeGate: 0.5,
  /** a sealed vault (a squat strongroom) */
  vault: 1.5,
  /** a heap of salvage rubble */
  pile: 0.9,
  /** the industrial ruins' steel frames and gantry legs */
  ruin: 2.2,
  /** a region's works (a machine-sized piece) */
  works: 1.4,
  /** a building's roof stands this far over its storeys */
  roof: 0.08,
};

/** The top (world y) of whatever solid stands on a ground square, else −Infinity. */
export function solidTileTop(sim: Sim, cx: number, cz: number, ground: number): number {
  const t = sim.grid.peek(GROUND, cx, cz);
  if (!t) return -Infinity;
  const S = SOLID_TOPS;
  if (t.feature === 'building') {
    const gen = sim.grid.layer(GROUND)?.gen ?? 1;
    if (gen < 2) return -Infinity; // no buildings are drawn before generation 2
    for (const p of buildingPlots(sim.grid.seed, Math.floor(cx / CHUNK), Math.floor(cz / CHUNK), gen))
      if (cx >= p.x && cx < p.x + p.w && cz >= p.z && cz < p.z + p.d) return ground + S.roof + p.storeys * CITY_GEN.buildings.storey;
    return -Infinity;
  }
  if (!t.blocked || !t.prop) return -Infinity;
  const prop = t.prop;
  if (sim.areas.map.gen === ISLAND_GEN) {
    if (prop === 'stall' && sim.areas.map.areaOfCell(cx, cz) === 'oldMarket') return ground + 1.4;
    if (prop === 'bollard' && sim.areas.map.areaOfCell(cx, cz) === 'mastRow') return ground + 2.14;
  }
  if (prop === 'shed') {
    const level = sim.state.salvage?.house ?? 0;
    return ground + S.house[Math.min(S.house.length - 1, Math.max(0, level))];
  }
  if (prop.startsWith('gate:')) return ground + (t.feature === 'obstacle' && regionGateKind(prop) === 'bridge' ? S.bridgeGate : S.hedgeGate);
  if (prop.startsWith('vault:')) return ground + S.vault;
  if (prop.startsWith('pile:')) return ground + S.pile;
  if (prop.startsWith('ruin:')) return ground + S.ruin;
  if (prop.startsWith('works:')) return ground + S.works;
  return -Infinity;
}

/** Each region gate's kind, by its id. */
const GATE_KINDS = new Map(REGIONS.map((r) => [r.gate.id, r.gate.kind] as const));
/** A gate's kind by its prop (`gate:<id>`). */
const regionGateKind = (prop: string) => GATE_KINDS.get(prop.slice(5));

/**
 * The follow camera's solids over a point: the standing walls (hedges, forcefields: `walls`) and the solid things on
 * the ground square under it, whichever stands taller (world y, −Infinity: nothing).
 */
export class WorldSolids {
  constructor(
    private sim: Sim,
    private groundY: (x: number, z: number) => number,
    private walls: (x: number, z: number) => number,
  ) {}

  /** Conservative underside of the two sculpted sandstone spans. */
  ceiling(x: number, z: number): number {
    if (this.sim.areas.map.gen !== ISLAND_GEN || !underArch(Math.floor(x), Math.floor(z))) return Infinity;
    const offset = Math.abs(x - (x < 8 ? 5 : 12));
    return this.groundY(x,z) + (offset > .78 ? 1.85 : 2.32);
  }

  top(x: number, z: number): number {
    const w = this.walls(x, z);
    const cx = Math.floor(x), cz = Math.floor(z);
    if (this.sim.areas.map.gen === ISLAND_GEN && underArch(cx,cz) && (cx === 3 || cx === 6 || cx === 10 || cx === 13))
      return Math.max(w, this.groundY(x,z) + 3.5);
    const t = this.sim.grid.peek(GROUND, cx, cz);
    // most squares hold nothing solid: skip the ground lookup for them
    if (!t || (t.feature !== 'building' && !(t.blocked && t.prop))) return w;
    return Math.max(w, solidTileTop(this.sim, cx, cz, this.groundY(cx + 0.5, cz + 0.5)));
  }
}
