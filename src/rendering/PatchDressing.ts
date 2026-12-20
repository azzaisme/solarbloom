import { inRect } from '../core/OldCityLayout';
import type { TileData } from '../core/types';
import { REGIONS, type RegionDef } from '../data/oldcity';
import type { MeshBuilder } from './ChunkRenderer';
import type { FoliageBuilder } from './Foliage';
import { flowerGeo, gardenSprayGeo, grassGeo, leafyShrubGeo, reedGeo } from './Flora';
import { PALETTE } from './Palette';
import { onPatchRim } from './RestoredGround';
import { hash01 } from './Surfaces';

/**
 * What a few Keeper patches show besides their grass (restored ground by place, 16 Dec), so each patch's Keeper line
 * is true on screen:
 *  - Mast Row's tram stop: the tram's two rails, rusty while it is dead, through the grass once it is green;
 *  - Elder Grove's ring of stumps: eight low stumps round the patch, bare while it is dead, each putting up a green
 *    shoot once it is restored (looks only: the stumps never block the patch or Moss's walk);
 *  - the Glasshouse's nursery beds: rows of young plants in dark soil strips;
 *  - Cistern Basin's spillway: reeds and irises along the channel;
 *  - Old Market's square: a ring of flower beds round its daisy lawn.
 * Pure looks from the tile, drawn into the chunk's batches.
 */

type Batch = Pick<MeshBuilder, 'add'>;
type Foliage = Pick<FoliageBuilder, 'add'>;
type Peek = (x: number, z: number) => TileData | undefined;

const region = (id: string): RegionDef => REGIONS.find((r) => r.id === id)!;
const TRAM = region('mastRow');
const GROVE = region('elderGrove');
const NURSERY = region('glasshouse');
const SPILLWAY = region('cistern');
const MARKET = region('oldMarket');

/** Half the tram's gauge (m): Bloombot's scale, not a real tram's. */
const GAUGE = 0.34;

/** The ring of stumps: where each of the eight stands (world x, z), round the middle of Elder Grove's patch. */
export const STUMP_RING: readonly [number, number][] = (() => {
  const p = GROVE.patch;
  const cx = p.x + p.w / 2, cz = p.z + p.d / 2;
  const r = Math.min(p.w, p.d) / 2 - 0.42;
  return Array.from({ length: 8 }, (_, k) => {
    const a = (k + 0.5) * (Math.PI / 4) + 0.18 * Math.sin(k * 2.3);
    const rr = r * (0.92 + 0.12 * Math.sin(k * 1.7));
    return [cx + Math.cos(a) * rr, cz + Math.sin(a) * rr] as [number, number];
  });
})();

/** The tram's rails at a road cell of the tram stop: the run's middle across, and which way it runs. */
function tramTrack(t: TileData, peek: Peek): { along: 'x' | 'z'; mid: number } | undefined {
  if (t.feature !== 'road' || !inRect(TRAM.patch, t.x, t.z)) return undefined;
  const road = (x: number, z: number) => {
    const n = peek(x, z);
    return !!n && n.feature === 'road' && inRect(TRAM.patch, x, z);
  };
  // it runs the way the road carries on inside the patch
  const along: 'x' | 'z' = road(t.x, t.z - 1) || road(t.x, t.z + 1) ? 'z' : 'x';
  let lo = along === 'z' ? t.x : t.z;
  let hi = lo;
  if (along === 'z') {
    while (road(lo - 1, t.z)) lo--;
    while (road(hi + 1, t.z)) hi++;
  } else {
    while (road(t.x, lo - 1)) lo--;
    while (road(t.x, hi + 1)) hi++;
  }
  return { along, mid: (lo + hi + 1) / 2 };
}

function tramRails(b: Batch, fb: Foliage, t: TileData, y: number, peek: Peek, alive: boolean) {
  const track = tramTrack(t, peek);
  if (!track) return;
  const { along, mid } = track;
  const lo = along === 'z' ? t.x : t.z;
  const steel = alive ? PALETTE.metal.steel : PALETTE.metal.rust;
  for (const off of [-GAUGE, GAUGE]) {
    const at = mid + off;
    if (at < lo || at >= lo + 1) continue;
    const p: [number, number, number] = along === 'z' ? [at, y + 0.03, t.z + 0.5] : [t.x + 0.5, y + 0.03, at];
    const s: [number, number, number] = along === 'z' ? [0.07, 0.05, 1] : [1, 0.05, 0.07];
    b.add('box', alive ? PALETTE.metal.iron : PALETTE.metal.dark, p, s);
    // the rail's head, worn bright by the wheels once the stop is alive again
    b.add('box', steel, [p[0], y + 0.057, p[2]], along === 'z' ? [0.045, 0.008, 1] : [1, 0.008, 0.045]);
    if (alive)
      for (let i = 0; i < 3; i++) {
        const u = (i + 0.2 + hash01(t.x, t.z, 611 + i) * 0.6) / 3;
        const g: [number, number] = along === 'z' ? [at + (i % 2 ? 0.06 : -0.06), t.z + u] : [t.x + u, at + (i % 2 ? 0.06 : -0.06)];
        fb.add(grassGeo(2, t.variant + i, 1), g[0], y, g[1], i * 1.9, 0.75);
      }
  }
}

function stumps(b: Batch, fb: Foliage, t: TileData, y: number, alive: boolean) {
  STUMP_RING.forEach(([sx, sz], k) => {
    if (Math.floor(sx) !== t.x || Math.floor(sz) !== t.z) return;
    const r = 0.13 + 0.03 * Math.sin(k * 3.1);
    const h = 0.17 + 0.06 * hash01(k, 7, 631);
    // a short dark trunk with roots spreading from its foot (so it never reads as a pot), its sawn top pale with a
    // darker heart: grey and weathered while the grove is dead
    b.add('cylinder', PALETTE.wood.bark, [sx, y + h / 2, sz], [r * 2, h, r * 2]);
    const turn = k * 1.7;
    for (let i = 0; i < 4; i++) {
      const a = turn + i * (Math.PI / 2) + 0.4 * Math.sin(k + i);
      const d = r * (1.0 + 0.15 * Math.sin(i * 2.3 + k));
      b.add('sphere', PALETTE.wood.deep, [sx + Math.cos(a) * d, y + 0.02, sz + Math.sin(a) * d], [r * 1.1, 0.07, r * 1.1]);
    }
    b.add('cylinder', alive ? PALETTE.wood.pale : PALETTE.wood.dark, [sx, y + h + 0.004, sz], [r * 1.8, 0.012, r * 1.8]);
    b.add('cylinder', alive ? PALETTE.wood.mid : PALETTE.wood.deep, [sx, y + h + 0.008, sz], [r * 0.8, 0.012, r * 0.8]);
    if (!alive) return;
    // moss over its roots and the north edge of the cut, and a new shoot pushing up beside it on the sunny side
    b.add('sphere', PALETTE.moss, [sx, y + h + 0.01, sz - r * 0.6], [r * 1.2, 0.03, r * 0.7]);
    b.add('sphere', PALETTE.moss, [sx + Math.cos(turn) * r, y + 0.04, sz + Math.sin(turn) * r], [r * 0.9, 0.05, r * 0.9]);
    fb.add(leafyShrubGeo(k, 1, false), sx + (k % 2 ? 1 : -1) * r * 0.6, y, sz + r * 1.25, k * 2.1, 0.24);
  });
}

function nursery(b: Batch, fb: Foliage, t: TileData, y: number) {
  if (!inRect(NURSERY.patch, t.x, t.z)) return;
  // two rows a square, running east and west, each a dark soil strip with young plants along it
  for (const row of [0.28, 0.72]) {
    const z = t.z + row;
    b.add('box', PALETTE.cozy.bedSoil, [t.x + 0.5, y + 0.006, z], [1, 0.016, 0.2]);
    for (let i = 0; i < 4; i++) {
      const x = t.x + 0.125 + i * 0.25;
      const v = Math.floor(hash01(x * 4, z * 4, 641) * 6);
      fb.add(leafyShrubGeo(v, 1, false), x, y + 0.01, z, v * 1.3, 0.2 + hash01(x * 4, z * 4, 642) * 0.06);
    }
  }
}

function spillwayBank(fb: Foliage, t: TileData, y: number, peek: Peek) {
  if (!inRect(SPILLWAY.patch, t.x, t.z) || t.feature === 'water') return;
  // reeds and irises on the side of the square that meets the channel (or water)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const n = peek(t.x + dx, t.z + dz);
    if (!n || (n.feature !== 'water' && !n.blocked)) continue;
    for (let i = 0; i < 3; i++) {
      const u = (i + 0.25 + hash01(t.x, t.z, 651 + i + dx * 3 + dz * 7) * 0.5) / 3;
      const x = dx ? t.x + 0.5 + dx * 0.36 : t.x + u;
      const z = dz ? t.z + 0.5 + dz * 0.36 : t.z + u;
      if (i === 1) fb.add(flowerGeo('lavender', t.variant + i, true, t.variant, 1), x, y, z, i * 2.3, 1.05);
      else fb.add(reedGeo(t.variant + i, 1), x, y, z, i * 2.3, 0.85);
    }
  }
}

function marketBeds(fb: Foliage, t: TileData, y: number) {
  if (!onPatchRim(MARKET, t.x, t.z)) return;
  const v = t.variant;
  fb.add(gardenSprayGeo(v), t.x + 0.5, y + 0.012, t.z + 0.5, v * 1.7, 0.9);
  for (let i = 0; i < 2; i++) {
    const sp = (['cosmos', 'daisy', 'wild'] as const)[(v + i) % 3];
    fb.add(flowerGeo(sp, v + i, true, v + i, 1), t.x + 0.25 + i * 0.5, y + 0.012, t.z + 0.3 + i * 0.4, v + i, 1.1);
  }
}

/** A tile's patch dressing, at its top `y` (world). Near chunks only. */
export function patchDressing(b: Batch, fb: Foliage, t: TileData, y: number, peek: Peek) {
  if (t.blocked || t.occupantId || t.laid || t.ramp || t.level === undefined) return;
  const alive = t.ground === 'restored';
  tramRails(b, fb, t, y + (alive ? 0.012 : 0), peek, alive);
  if (inRect(GROVE.patch, t.x, t.z)) stumps(b, fb, t, y, alive);
  if (!alive) return;
  nursery(b, fb, t, y);
  spillwayBank(fb, t, y, peek);
  marketBeds(fb, t, y);
}
