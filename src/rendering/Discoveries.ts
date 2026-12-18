import { PARK } from '../core/Areas';
import { GROUND } from '../core/GameState';
import { setPieceAt } from '../core/OldCityLayout';
import { KEEPERS, type PileDef } from '../data/oldcity';
import type { Sim } from '../gameplay/Sim';
import type { Spot } from './Emblem';

export type Location = Omit<Spot, 'kind'>;
export interface Discovery extends Spot {
  pile?: PileDef;
  keeper?: string;
  size?: number;
}

export const REACH = 6;
export const MAX_LIGHTS = 10;

/** Nearby objects are independent of the advisor. Only scan the current layer's local cells. */
export function discoveries(s: Sim, bot: Location, goal?: Spot): Discovery[] {
  const { roofId } = bot;
  const ground = roofId === GROUND;
  const out: Discovery[] = [];
  const seen = new Set<string>();
  const lamp = s.drones.oldAsleep ? s.drones.oldHomeId() : undefined;
  const distance = (p: Location) => Math.hypot(p.x - bot.x, p.z - bot.z);
  for (let x = Math.floor(bot.x) - REACH; x <= bot.x + REACH; x++) {
    for (let z = Math.floor(bot.z) - REACH; z <= bot.z + REACH; z++) {
      if (Math.hypot(x + .5 - bot.x, z + .5 - bot.z) >= REACH) continue;
      if (ground && s.areas.fog(s.areas.map.areaOfCell(x, z)) === 'hidden') continue;
      const m = s.machine(s.grid.peek(roofId, x, z)?.occupantId);
      if (m && !seen.has(m.id)) {
        seen.add(m.id);
        const centre = { roofId, x: m.x + m.size / 2, z: m.z + m.size / 2, size: m.size };
        if (m.type === 'core') out.push({ ...centre, kind: ground && s.areas.areaOf(m) === PARK ? 'fountain' : 'landmark' });
        else if (m.id === lamp || s.power.isTripped(m) || !s.power.isPowered(m)) out.push({ ...centre, kind: 'machine' });
        else if (m.type === 'charger') out.push({ ...centre, kind: 'rest' });
      }
      if (!ground) continue;
      const sp = setPieceAt(x, z);
      const cell = { roofId, x: x + .5, z: z + .5 };
      if (sp?.kind === 'pile' && s.salvage.pileAt(x, z) && s.salvage.left(sp.pile.id) > 0)
        out.push({ ...cell, kind: 'pile', pile: sp.pile });
      if (sp?.kind === 'gate' && !seen.has(sp.gate.id) && s.gates.gateAt(x, z)) {
        seen.add(sp.gate.id);
        out.push({ ...cell, kind: 'gate' });
      }
    }
  }
  if (ground) for (const { id } of KEEPERS) {
    if (!s.keepers.visible(id)) continue;
    const { x, z } = s.keepers.pose(id);
    out.push({ roofId, x, z, kind: 'keeper', keeper: id });
  }
  // During a restoration objective, hint at a couple of separate patches, never every tile.
  if (goal?.roofId === roofId && (goal.kind === 'park' || goal.kind === 'spot')) {
    const patches: Discovery[] = [];
    const area = ground && s.areas.map.areaOfCell(Math.floor(goal.x), Math.floor(goal.z));
    for (const [dx, dz] of [[0, -2], [2, 0], [-2, 0], [0, 2], [2, 2], [-2, -2]]) {
      const x = Math.floor(goal.x) + dx, z = Math.floor(goal.z) + dz;
      if (ground && s.areas.map.areaOfCell(x, z) !== area) continue;
      const tile = s.grid.peek(roofId, x, z);
      if (!tile || tile.blocked || tile.occupantId || tile.ground !== 'polluted') continue;
      const patch = { roofId, x: x + .5, z: z + .5, kind: goal.kind };
      if (distance(patch) < REACH && s.restoration.checkPulse(tile).ok) patches.push(patch);
      if (patches.length === 2) break;
    }
    out.push(...patches);
  }
  return out.filter(p => distance(p) < REACH).sort((a, b) => distance(a) - distance(b)).slice(0, MAX_LIGHTS);
}
