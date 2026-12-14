import { CHUNK, tileRandom } from '../core/Hash';
import { inOldCity, inRect, isSeaChunk, moveLandAt, regionOfCell, setPieceAt } from '../core/OldCityLayout';
import { OLD_CITY } from '../data/oldcity';
import type { TileData } from '../core/types';
import { groundStyle, type GroundStyle } from '../data/ground';

// Only the geometry of the fixed island is cached. Recheck occupancy and player
// overrides for each lookup, including copies used by the pulse renderer.
const width = (OLD_CITY.max - OLD_CITY.min + 1) * CHUNK;
const beds = new Map<number, GroundStyle | null>();

/** Planted insets in restored paving. Keep the underlying paving (street gardens,
 * construction, walking and saves) intact. Evaluate in world space across chunk seams. */
export function courtyard(t: TileData): GroundStyle | undefined {
  if (t.level === undefined || t.feature !== 'paving' ||
      t.laid || t.ramp || t.blocked || t.occupantId || t.prop) return;
  const { x, z } = t;
  if (!inOldCity(Math.floor(x / CHUNK), Math.floor(z / CHUNK))) return;
  const key = x * width + z;
  const cached = beds.get(key);
  if (cached !== undefined) return cached ?? undefined;
  const bed = layout(x, z);
  beds.set(key, bed ?? null);
  return bed;
}

function layout(x: number, z: number) {
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
  if (isSeaChunk(cx, cz) || (cx === 0 && cz === 0) || setPieceAt(x, z) || moveLandAt(x, z)) return;

  const r = regionOfCell(x, z);
  const meadow = groundStyle('wildflower-meadow');
  const clover = groundStyle('clover-lawn');
  if (!r) {
    // One oval court between each pair of crossing avenues. Vary its long axis
    // and offset by block so that each street has a different silhouette.
    const bx = Math.round(x / CHUNK), bz = Math.round(z / CHUNK);
    const roll = tileRandom(23, 4, bx, bz);
    const dx = x + 0.5 - bx * CHUNK - 3 * (roll - 0.5);
    const dz = z + 0.5 - bz * CHUNK - 3 * (tileRandom(24, 4, bx, bz) - 0.5);
    const [u, v] = roll < 0.5 ? [dx, dz] : [dz, dx];
    const edge = 1 + 0.15 * Math.sin(x * 0.9 + z * 0.6);
    if ((u / 6.3) ** 2 + (v / 4.8) ** 2 < edge) return roll < 0.5 ? meadow : clover;
    return;
  }

  const dx = x + 0.5 - (r.landmark.x + 1), dz = z + 0.5 - (r.landmark.z + 1);
  const radius = Math.hypot(dx, dz);
  if (radius < 5 || inRect(r.patch, x, z) || r.roads.some(q => inRect(q, x, z))) return;
  const ax = Math.abs(dx), az = Math.abs(dz);
  switch (r.id) {
    case 'oldMarket':
      // Leave the trading floor and its four entrances paved.
      if (Math.max(ax, az) > 7 && Math.min(ax, az) > 2 && radius < 16) return meadow;
      break;
    case 'clockPlaza':
    case 'observatory': {
      // Garden arcs around the tower, orbital paths around the telescope.
      const period = r.id === 'clockPlaza' ? 9 : 12;
      if (Math.min(ax, az) > 1 && Math.abs(ax - az) > 1 && radius % period > period * 0.36)
        return r.id === 'clockPlaza' ? clover : meadow;
      break;
    }
    case 'terraces':
    case 'mastRow': {
      // Long stepped borders with cross paths to the signal mast and core.
      const [along, across] = r.id === 'terraces' ? [dx, dz] : [dz, dx];
      if (Math.abs(along) > 1 && Math.abs(across + 1.6 * Math.sin(along * 0.26)) % 8 > 4) return meadow;
      break;
    }
    case 'spireHeights':
      // A winding green promenade crosses the otherwise hard downtown blocks.
      if (Math.min(ax, az) > 1 && Math.abs(Math.sin(dx * 0.19 + Math.sin(dz * 0.22)) +
          0.48 * Math.cos(dz * 0.38)) < 0.59) return clover;
  }
}

/** Former parking courts have clover between the old avenues. Other beds are dry orchards. */
export function derelictCourt(t: TileData) {
  if (t.ground !== 'polluted') return;
  const style = courtyard(t);
  if (style) return style.id === 'clover-lawn' ? 'parking' : 'orchard';
}
