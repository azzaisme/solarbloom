import { MAINLAND } from '../data/mainland';
import { rampAt } from '../core/Height';
import { ISLAND_GEN } from '../core/OldCityLayout';
import type { Sim } from '../gameplay/Sim';
import { REGIONS, type RampDef } from '../data/oldcity';

const directions = ['North', 'East', 'South', 'West'] as const;
export function uphill(r: RampDef) {
  const start = { n: 0, e: 1, s: 2, w: 3 }[r.dir];
  return (start + (r.to < r.from ? 2 : 0)) % 4;
}

// Only the walk down to the beach still has ramps; the rest of the island is open hill. Use the same ramp definitions as walking and the
// minimap so a descending run is labelled from its lower end.
const approaches = [[8,42], [4,34]];
export function islandRoutes(sim: Sim) {
  const marks: {x:number; z:number; text:string; bridge:boolean}[] = [];
  if (sim.areas.map.gen !== ISLAND_GEN) return marks;
  function mark(x: number, z: number, text: string, bridge = false) {
    if (sim.areas.fog(sim.areas.map.areaOfCell(Math.floor(x), Math.floor(z))) !== 'hidden')
      marks.push({x,z,text,bridge});
  }
  for (const [x,z] of approaches) {
    const r = rampAt(x,z,ISLAND_GEN)?.ramp;
    if (r) mark(r.x + r.w / 2, r.z + r.d / 2, directions[uphill(r)] + ' uphill');
  }
  const { x0, z0, z1 } = MAINLAND.causeway;
  if (!MAINLAND.open) mark(x0 - 0.5, (z0 + z1 + 1) / 2, 'Long Causeway · Turn back');
  mark(-18, 8, 'Timber bridge', true);
  for (const {gate} of REGIONS) {
    const open = sim.gates.isOpen(gate.id);
    const bridge = gate.kind === 'bridge' || gate.kind === 'lockBridge' || gate.id === 'g-saltwind';
    if (open && !bridge) continue;
    const [x,z] = gate.cells[0], [u,v] = gate.cells[gate.cells.length - 1];
    mark((x + u + 1) / 2, (z + v + 1) / 2, open ? 'Bridge' : bridge ? 'Bridge closed' : 'Gate closed', bridge && open);
  }
  return marks;
}
