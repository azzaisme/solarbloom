import type { TileData } from '../core/types';
import { DEFAULT_STYLE, groundStyle, isGroundStyle, type GroundStyle } from '../data/ground';

/**
 * #916: which surface a tile wears, for the ground surface renderer (GroundSurface). Styles come from the catalogue
 * in data/ground.ts (#915).
 *
 *  - a laid square: its style (`tile.laidStyle`). Paving always draws as a surface; sand, soil and grass join once
 *    their style has textures (until then laid grass keeps its lawn look);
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

/** The laid surface on a tile, or undefined (nothing laid, a road, or a type the renderer doesn't draw yet). */
export function laidSurface(t: TileData): GroundStyle | undefined {
  if (!t.laid || t.laid === 'road') return undefined;
  // the style decides (#915 turns `laid` into the ground type); a paved square without one is the paving default
  const kind: string = t.laid;
  const id = isGroundStyle(t.laidStyle) ? t.laidStyle : kind === 'footpath' || kind === 'paving' ? DEFAULT_STYLE.paving : undefined;
  if (!id) return undefined;
  const s = groundStyle(id);
  return s.type === 'paving' || s.textures.length > 0 ? s : undefined;
}

/** The surface restored city paving wears. */
export function restoredSurface(t: TileData): GroundStyle {
  return groundStyle(restoredPaving(t) ?? DEFAULT_STYLE.paving);
}
