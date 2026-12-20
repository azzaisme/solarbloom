type Point = { x: number; y: number; z: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

/** Intersect the projected shaft with the objective panel. Return a position in
 * panel fractions, so browser zoom and HUD scaling don't shift the marker. */
export function beaconEdge(base: Point, above: Point, card: Bounds): number | undefined {
  if (base.z <= 0 || above.z <= 0 || above.y >= card.bottom || base.y < card.top) return;
  const width = card.right - card.left;
  if (width <= 0 || card.bottom <= card.top) return;
  const t = base.y <= card.bottom ? 0 : (base.y - card.bottom) / (base.y - above.y);
  const x = base.x + (above.x - base.x) * t;
  if (x < card.left || x > card.right) return;
  return Math.max(.08, Math.min(.92, (x - card.left) / width));
}
