import { GROUND_STYLES, SOIL_ROWS_LAYOUT } from '../data/ground';
import { registerSurfaceLayout, type SurfaceLayout, type SurfaceUv } from './GroundSurface';

/**
 * #918: farm soil with rows (tilled rows, seedling rows, raked soil) lies with its rows the way the square was laid:
 * the drag's way, or a patch's long side (LaidPaths.dirAt, saved in `state.laidDir`). The textures are painted with
 * their rows along the texture's x, so a square laid along z turns its texture a quarter: u runs down world z.
 *
 * A turned square's UVs say so (`turned`): GroundSurface then marks its vertices, and the shader swaps its normal
 * map's x and y, so the furrows light as running along z too.
 *
 * Squares running the same way share world UVs, so rows meet across squares; where a turned square meets an
 * unturned one the rows meet at a corner, as a real bed's would.
 */

export { SOIL_ROWS_LAYOUT };
/** The soil styles that lie in rows (the catalogue's styles with SOIL_ROWS_LAYOUT). */
export const SOIL_ROW_STYLES: ReadonlySet<string> = new Set(GROUND_STYLES.filter((s) => s.layout === SOIL_ROWS_LAYOUT).map((s) => s.id));

/** World UVs over the style's scale, turned a quarter (and marked turned) when the rows run along z. */
export function soilRowsUv(dir: 'x' | 'z', scale: number): SurfaceUv {
  if (dir === 'x') return (x, z) => [x / scale, z / scale];
  const uv: SurfaceUv = (x, z) => [z / scale, x / scale];
  uv.turned = true;
  return uv;
}

/** The layout: each cell's UVs from the way it was laid. */
export function soilRowsLayout(dirAt: (x: number, z: number) => 'x' | 'z'): SurfaceLayout {
  return (ctx) => soilRowsUv(dirAt(ctx.x, ctx.z), ctx.style.scale);
}

/** Registers the rows layout with the surface renderer, reading each square's way from `dirAt` (the game's LaidPaths). */
export function registerSoilRows(dirAt: (x: number, z: number) => 'x' | 'z') {
  registerSurfaceLayout(SOIL_ROWS_LAYOUT, soilRowsLayout(dirAt));
}
