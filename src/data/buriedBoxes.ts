// #981 (script 47): the buried boxes round the island (E21.10's caches, data/oldcity `caches`). Vega sees them through
// the mended telescope and marks them on the map ("go and dig them up, the same way you dig a rubble pile"). Each is a
// small wooden box under a mound of turned earth; dug up, what is in it is what the game already keys to its id:
// plans for decorations and lamps, the old tech a research project needs, and the region's next seed packet (the
// farm's own, on `cache.opened`).
import { DECOR_OPTIONS } from './cozy';
import { DECOR_RECIPES } from './crafting';
import { LIGHTS } from './lights';
import { REGIONS, type RegionId } from './oldcity';
import { PROJECTS } from './research';

export interface BuriedBox {
  id: string;
  x: number;
  z: number;
  region: RegionId;
}

/** Every buried box on the island, with its region. */
export const BURIED_BOXES: readonly BuriedBox[] = REGIONS.flatMap((r) => r.caches.map((c) => ({ id: c.id, x: c.x, z: c.z, region: r.id })));

/** The buried box on a cell, if there is one. */
export function boxOn(x: number, z: number): BuriedBox | undefined {
  return BURIED_BOXES.find((b) => b.x === x && b.z === z);
}

/**
 * What digging up a box turns up, in plain words for the toast: the plans in it (a decoration or a lamp the workbench
 * can then make) and the old tech a research project waits on. (The seed packet is the farm's, and says itself.)
 */
export function boxFinds(id: string): string[] {
  const out: string[] = [];
  for (const r of DECOR_RECIPES) {
    if (!('find' in r.unlock) || r.unlock.find !== id) continue;
    out.push(`plans for the ${(DECOR_OPTIONS.find((d) => d.id === r.id)?.name ?? r.id).toLowerCase()}`);
  }
  for (const l of LIGHTS) if (l.unlock && 'find' in l.unlock && l.unlock.find === id) out.push(`plans for ${l.name.toLowerCase()}`);
  for (const p of PROJECTS) if (p.opens && 'tech' in p.opens && p.opens.tech === id) out.push(`old parts for ${p.name.toLowerCase()} at the workbench`);
  return out;
}
