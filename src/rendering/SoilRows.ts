/**
 * #918: farm soil with rows (tilled rows, seedling rows, raked soil) lies with its rows the way the square was laid:
 * the drag's way, or a patch's long side (LaidPaths.dirAt, saved in `state.laidDir`). The textures are painted with
 * their rows along the texture's x, so a square laid along z turns its texture a quarter: u runs down world z.
 *
 * This is a layout for #916's shared surface renderer (`registerSurfaceLayout`), written against the shape of its
 * hook (a layout gets the cell and the style, and returns world point → UV) so it plugs in as it is:
 *
 *     registerSurfaceLayout(SOIL_ROWS_LAYOUT, soilRowsLayout((x, z) => sim.paths.dirAt(x, z)));
 *
 * with `layout: SOIL_ROWS_LAYOUT` on the styles in SOIL_ROW_STYLES. Squares running the same way share world UVs,
 * so rows meet across squares; where a turned square meets an unturned one the rows meet at a corner, as a real
 * bed's would.
 */

/** The layout's name in the renderer's registry. */
export const SOIL_ROWS_LAYOUT = 'soil-rows';
/** The soil styles painted with rows along x (the rest have no direction and lie as 'tile'). */
export const SOIL_ROW_STYLES: ReadonlySet<string> = new Set(['farm-soil', 'seedling-rows', 'raked-soil']);

/** A texture coordinate for a world point (the renderer's SurfaceUv). */
export type RowUv = (x: number, z: number) => [number, number];

/** World UVs over the style's scale, turned a quarter when the rows run along z. */
export function soilRowsUv(dir: 'x' | 'z', scale: number): RowUv {
  return dir === 'z' ? (x, z) => [z / scale, x / scale] : (x, z) => [x / scale, z / scale];
}

/** The layout: each cell's UVs from the way it was laid. */
export function soilRowsLayout(dirAt: (x: number, z: number) => 'x' | 'z') {
  return (ctx: { style: { scale: number }; x: number; z: number }): RowUv => soilRowsUv(dirAt(ctx.x, ctx.z), ctx.style.scale);
}
