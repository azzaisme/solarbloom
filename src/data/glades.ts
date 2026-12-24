/**
 * Clearings on the finished island, as [x, z, radius]. No tree grows by itself in one, so a Keeper, a pond or a view
 * is never lost behind a trunk. Players can still plant there.
 */
export const GLADES: readonly (readonly [number, number, number])[] = [
  [-38, 3, 4.6], // Fern and her pond
  [-39, -15, 3.8], // the hollow under the glasshouse cliff
  [11.5, 18.5, 1.6], // Tide, on the beach
  [1, -70, 1.5], // the sea view at the end of the orchard walk
  [-23.5, 1, 1.6], // the first sight of the Mother Tree from the west road
  [-18, 3.6, 2.4], // the sleeper path to her from the south
  [-11.5, -2.5, 1.8], // the lookout over her pond
  [18.5, -13.5, 1.5], // the open ride up to the Signal Mast
  [50, 48.6, 3.5], // the big lawn west of the Cistern, open for a farm
  [69.2, 38.5, 1.9], // the walk along the shelf above the Cistern pool
  [72.6, 38.2, 1.5],
  [75.6, 42, 1.7], // the view of the pool from its lookout
  [63.5, 17.5, 1.5], // the view up the vale to the clock tower
  [64.5, 14.5, 2],
  [56.5, 95.5, 1.5], // the walk down through the sunflowers
  [57.5, 98.5, 1.5],
  [51.2, -67, 3.2], // the Plough, laid out on Observatory Hill
  [61.5, -74.5, 3], // the view north from the dome to the sea
  [45.5, -58.5, 1.5], // the climb from the west road
  [65, -66.5, 3.2], // the star chart
  [58.5, -70.5, 1.5],
  [103.5, 5.5, 1.5], // the first view of the island from the pier
  [94.5, 17.5, 1.5], // the south headland walk
  [-24.2, -42.6, 3], // the steps down to Atlas's garden
  [-75.9, -71, 2.7], // the steps on the west ridge
  [-47.5, -73.1, 2.4], // the steps to the tower square
];
export const inGlade = (x: number, z: number) => GLADES.some(([gx, gz, r]) => Math.hypot(x + 0.5 - gx, z + 0.5 - gz) <= r);
