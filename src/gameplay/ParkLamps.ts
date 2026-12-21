import { GROUND } from '../core/GameState';
import { PARK_LAYOUT } from '../data/city';
import type { Sim } from './Sim';

/** Every old lamp post round the park's plaza (data/city PARK_LAYOUT), as ground cells. */
export const PARK_LAMP_CELLS: readonly { x: number; z: number }[] = PARK_LAYOUT.props.filter((p) => p.prop === 'lamp').map((p) => ({ x: p.at[0], z: p.at[1] }));

/** The one the park always had; #982 added the others round the plaza. */
const FIRST: readonly [number, number] = [4, 12];

/**
 * #982 (scene 38, the owner's pick): the park's four old lamp posts. They're part of the park as generated (a blocked
 * tile with the prop `lamp`, like the benches), so every save has them, old ones too. A garden saved before three of
 * them stood may already have something on a post's square (a machine, a decoration, a plant or a pipe): then that
 * post gives way for good on that save (its square stays open ground, saved as an entry fix), and the others stand.
 * The lamps light at night by themselves (Lights.all), and scene 38's ivy grows up the ones standing.
 */
export class ParkLamps {
  constructor(private sim: Sim) {}

  /**
   * Lets each new post give way to whatever the save already has on its square. Only squares already loaded (the
   * Sim calls it once everything is in place, then for each ground chunk as it loads): it never loads a chunk itself.
   * Safe to call again. It writes nothing to the save (an older save packs back exactly as it was, #1021): the post
   * gives way again on every load while the square is taken, and stands again once it is clear.
   */
  settle(): void {
    const s = this.sim;
    for (const { x, z } of PARK_LAMP_CELLS) {
      if (x === FIRST[0] && z === FIRST[1]) continue;
      const t = s.grid.peek(GROUND, x, z);
      if (!t || t.prop !== 'lamp') continue;
      const taken = t.unblocked || !!t.occupantId || !!t.plant || s.water.pipes.has(x, z) || !!s.paths?.kindAt(x, z);
      if (!taken) continue;
      t.prop = undefined;
      t.blocked = false;
      s.grid.touch(t);
    }
  }

  /** The middle of the post standing at a point (x, z in cells), else of the nearest one standing. */
  post(at: { x: number; z: number } | undefined): { x: number; z: number } | undefined {
    if (!at) return at;
    let best: { x: number; z: number } | undefined;
    let d = Infinity;
    for (const p of this.standing()) {
      const e = (p.x + 0.5 - at.x) ** 2 + (p.z + 0.5 - at.z) ** 2;
      if (e < d) [best, d] = [p, e];
    }
    return best ? { x: best.x + 0.5, z: best.z + 0.5 } : at;
  }

  /** The posts standing in this garden. */
  standing(): { x: number; z: number }[] {
    return PARK_LAMP_CELLS.filter(({ x, z }) => this.sim.grid.get(GROUND, x, z)?.prop === 'lamp');
  }
}
