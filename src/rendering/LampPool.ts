import { LIGHTING } from '../data/lights';

export interface LampSource {
  id: string;
  pos: [number, number, number];
  h: number;
  range: number;
  power: number;
  tone: string;
}

interface Slot {
  source?: LampSource;
  gain: number;
}

type Point = { x: number; y: number; z: number };
type Haze = { start: number; end: number };

/** Apparent contribution of a lamp to the view. Keep a small weight beyond
 * the haze so two completely obscured lamps still sort by distance. */
function score(source: LampSource, eye?: Point, fog?: Haze) {
  if (!eye) return source.power;
  const [x, y, z] = source.pos;
  const d2 = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
  const visibility = fog ? Math.max(.02, Math.min(1, (fog.end - Math.sqrt(d2)) / Math.max(.01, fog.end - fog.start))) : 1;
  return source.power * visibility / (1 + d2);
}

/** Persistent bindings between authored bulbs and clustered point lights.
 * Swapping a bulb requires one completely dark frame at the new position. */
export class LampPool {
  readonly slots: Slot[];

  constructor(size: number) {
    this.slots = Array.from({ length: size }, () => ({ gain: 0 }));
  }

  update(sources: LampSource[], budget: number, dt: number, eye?: Point, fog?: Haze) {
    const holders = new Set<string>();
    for (const s of this.slots) if (s.source) holders.add(s.source.id);
    const limit = Math.min(budget, this.slots.length);
    const C = LIGHTING.cast;
    if (sources.length > limit) {
      const weights = new Map<string, number>();
      for (const source of sources) {
        weights.set(source.id, score(source, eye, fog) * (holders.has(source.id) ? C.hysteresis : 1));
      }
      sources.sort((a, b) => weights.get(b.id)! - weights.get(a.id)!);
    }
    const wanted = new Map<string, LampSource>();
    for (let i = 0; i < Math.min(limit, sources.length); i++) wanted.set(sources[i].id, sources[i]);
    const step = Math.max(0, dt) / C.fadeSeconds;
    let occupied = 0;
    for (const slot of this.slots) {
      if (!slot.source) continue;
      const current = wanted.get(slot.source.id);
      if (current) {
        slot.source = current;
        slot.gain = Math.min(1, slot.gain + step);
        wanted.delete(current.id);
      } else {
        slot.gain = Math.max(0, slot.gain - step);
        if (!slot.gain) slot.source = undefined;
      }
      if (slot.source) occupied++;
    }
    // Fade out excess lights on a quality drop. Don't use spare slots to
    // temporarily exceed the tier budget during a steady-state handoff.
    const next = wanted.values();
    for (const slot of this.slots) {
      if (occupied >= limit) break;
      if (slot.source) continue;
      const item = next.next();
      if (item.done) break;
      slot.source = item.value;
      occupied++;
    }
  }
}
