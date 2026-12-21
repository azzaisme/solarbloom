/**
 * #982 (script scene 53): the maker's workshop, where the Long Causeway reaches the mainland. Seen only from across the
 * bay, at the end of the Great Bloom: a slipway down into the water and, above it, the workshop window from the third
 * panel of the intro, dark now. Nobody names it, and Bloombot can't get there yet (the mainland is still in its cloud).
 *
 * It stands in the bay just short of the mainland's cloud (cells x 144 and on), north of the causeway's end (z 7 to 8),
 * so it is in the picture while the mainland stays hidden. Ground cells; heights in metres above the sea.
 */
export const MAKER_WORKSHOP = {
  /** the rocky footing it stands on (cells): its west edge drops into the water at the slipway */
  footing: { x: 139, z: 2, w: 5, d: 4 },
  /** the footing's top above the water */
  footingTop: 0.55,
  /** the workshop itself on the footing (cells) */
  house: { x: 140.4, z: 2.5, w: 3.2, d: 2.8 },
  /** its walls' height above the footing, and the ridge's above the walls */
  wall: 1.9,
  ridge: 1.05,
  /** the window high in the west gable, over the boat doors, looking out to the island: width, height, sill */
  window: { w: 1.2, h: 0.8, sill: 1.55 },
  /** the slipway: timber rails running down from the footing into the sea, westward */
  slip: { z: 3.4, d: 1.2, from: 139, to: 135.6, drop: 0.85 },
  /** colours: the textures are light greys these tint (walls a weathered blue-grey, timber dark and wet) */
  colours: {
    stone: '#7a746b',
    wall: '#5c5853',
    trim: '#352c25',
    roof: '#3d3e44',
    slip: '#4a3d33',
    glass: '#1b2633',
    /** the window frame in faded sage green, as the painted workshop shows it from inside (#979's panel 3) */
    frame: '#8a9a7e',
  },
} as const;

/** The middle of the workshop's west window, in ground cells (where scene 53's camera looks). */
export function workshopWindow(): { x: number; z: number } {
  const h = MAKER_WORKSHOP.house;
  return { x: Math.floor(h.x), z: Math.floor(h.z + h.d / 2) };
}
