import type { TileData } from '../core/types';
import { DEFAULT_STYLE, GROUND_TYPES, groundStyle, isGroundStyle, type GroundStyle, type GroundType } from '../data/ground';

const isGroundType = (k: string): k is GroundType => (GROUND_TYPES as readonly string[]).includes(k);

/**
 * #916: which surface a tile wears, for the ground surface renderer (GroundSurface). Styles come from the catalogue
 * in data/ground.ts (#915).
 *
 *  - a laid square: its style (`tile.laidStyle`, or its type's default), whatever `tile.feature` says (the feature
 *    only decides the unlaid world's ground). Paving, sand and soil always draw as their own surface (a style
 *    without textures yet shows its map colour); laid grass never does: it stays lawn, which #919 draws;
 *  - restored city paving (a plaza, a market, the park's walks): the place's restored style, which #921 sets through
 *    `setRestoredPaving`; the paving default until then.
 *
 * Roads keep their own look.
 */

/**
 * The ten paving styles #916 paints; garden-slabs, the start style, is its sandstone slabs. Their textures are in
 * assets/raw/textures/ground/<id>/.
 */
export const PAVING_916 = [
  'garden-slabs', 'crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles',
  'granite-setts', 'terracotta-tiles', 'slate', 'stepping-stones', 'timber-decking',
] as const;

let restoredPaving: (t: TileData) => string | undefined = () => undefined;
/** #921: the style an area's paving takes once restored (by tile; undefined: the paving default). */
export function setRestoredPaving(f: (t: TileData) => string | undefined) {
  restoredPaving = f;
}

/** The laid surface on a tile, or undefined (nothing laid, a road, or laid grass still on the lawn's turf). */
export function laidSurface(t: TileData): GroundStyle | undefined {
  if (!t.laid || t.laid === 'road') return undefined;
  // the style decides (`laid` is only its ground type, #915); a square without one takes its type's default
  const id = isGroundStyle(t.laidStyle) ? t.laidStyle : isGroundType(t.laid) ? DEFAULT_STYLE[t.laid] : undefined;
  if (!id) return undefined;
  const s = groundStyle(id);
  // laid grass stays lawn (dead until pulsed, the pulse, bloom, drift, wilting, plants): #919 draws it in the lawn
  // path, with these arrays through a tinted surface material
  return s.type === 'grass' ? undefined : s;
}

/** The surface restored city paving wears. */
export function restoredSurface(t: TileData): GroundStyle {
  return groundStyle(restoredPaving(t) ?? DEFAULT_STYLE.paving);
}
