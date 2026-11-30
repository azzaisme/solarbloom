import type { GroundStyle } from './ground';

/**
 * #923: the paving catalogue grown past #916's first ten, to 42 styles, in groups for the build menu: Stone, Brick,
 * Tile, Wood, Mixed, and Patterns that are laid over a whole patch.
 *
 * Every texture is painted with klad by `assets/tools/klad_paving_textures.py` (four looks, 512 px). All four looks
 * of a style have the same pieces in the same places and the same colours, and only their wear differs, so a look can
 * change at any square's edge without cutting a stone in two.
 *
 * Unlocks (owner, 30 Nov): every step of every Keeper's story gives something. Paving takes three steps of each:
 * waking it, its landmark and becoming friends; sand, soil and grass take the other two. Market slabs come from
 * restoring the Old Market (owner, #921), and one more with the house. Costs are #925's: 1 Stone, Clay, Timber or
 * Glass for every 4 squares, by what the style is made of.
 */

const tex = (id: string, n = 4): string[] => Array.from({ length: n }, (_, i) => `assets/raw/textures/ground/${id}/${i}.png`);
const STONE = { item: 'stone', per: 4 } as const;
const CLAY = { item: 'clay', per: 4 } as const;
const TIMBER = { item: 'timber', per: 4 } as const;
const GLASS = { item: 'glass', per: 4 } as const;

export const MORE_PAVING: GroundStyle[] = [
  // Stone
  { id: 'market-slabs', type: 'paving', group: 'Stone', name: 'Market slabs', textures: tex('market-slabs'), scale: 2, edge: 'kerb', mapColour: '#e2dacb', cost: STONE, unlock: { restore: 'oldMarket' } },
  { id: 'grey-flagstones', type: 'paving', group: 'Stone', name: 'Grey flagstones', textures: tex('grey-flagstones'), scale: 2, edge: 'soft', mapColour: '#a8a49c', cost: STONE, unlock: { keeper: 'clockPlaza', step: 'request1' } },
  { id: 'rose-flagstones', type: 'paving', group: 'Stone', name: 'Rose flagstones', textures: tex('rose-flagstones'), scale: 2, edge: 'soft', mapColour: '#c19c8e', cost: STONE, unlock: { keeper: 'terraces', step: 'landmark' } },
  { id: 'blue-flagstones', type: 'paving', group: 'Stone', name: 'Bluestone flags', textures: tex('blue-flagstones'), scale: 2, edge: 'soft', mapColour: '#8a9196', cost: STONE, unlock: { keeper: 'cistern', step: 'request1' } },
  { id: 'worn-limestone', type: 'paving', group: 'Stone', name: 'Worn limestone', textures: tex('worn-limestone'), scale: 2, edge: 'soft', mapColour: '#d2c9b6', cost: STONE, unlock: { keeper: 'clockPlaza', step: 'landmark' } },
  { id: 'mossy-flags', type: 'paving', group: 'Stone', name: 'Mossy flags', textures: tex('mossy-flags'), scale: 2, edge: 'soft', mapColour: '#929583', cost: STONE, unlock: { keeper: 'elderGrove', step: 'friend' } },
  { id: 'river-mosaic', type: 'paving', group: 'Stone', name: 'River stone mosaic', textures: tex('river-mosaic'), scale: 2, edge: 'kerb', mapColour: '#8d8474', cost: STONE, unlock: { keeper: 'saltwind', step: 'landmark' } },
  { id: 'pebble-rounds', type: 'paving', group: 'Stone', name: 'Pebble circles', textures: tex('pebble-rounds'), scale: 2, edge: 'soft', mapColour: '#a59a88', cost: STONE, unlock: { keeper: 'cistern', step: 'landmark' } },
  { id: 'marble-chequer', type: 'paving', group: 'Stone', name: 'Marble chequer', textures: tex('marble-chequer'), scale: 2, edge: 'kerb', mapColour: '#cac5bc', cost: STONE, unlock: { keeper: 'observatory', step: 'landmark' } },
  // Brick
  { id: 'red-running-bond', type: 'paving', group: 'Brick', name: 'Red brick', textures: tex('red-running-bond'), scale: 2, edge: 'kerb', mapColour: '#ad6a52', cost: CLAY, unlock: { keeper: 'oldMarket', step: 'request1' } },
  { id: 'cream-running-bond', type: 'paving', group: 'Brick', name: 'Cream brick', textures: tex('cream-running-bond'), scale: 2, edge: 'kerb', mapColour: '#d2c2a1', cost: CLAY, unlock: { keeper: 'spireHeights', step: 'request1' } },
  { id: 'reclaimed-brick', type: 'paving', group: 'Brick', name: 'Old reclaimed brick', textures: tex('reclaimed-brick'), scale: 2, edge: 'kerb', mapColour: '#a06f5c', cost: CLAY, unlock: { keeper: 'mastRow', step: 'request1' } },
  { id: 'charcoal-stack-bond', type: 'paving', group: 'Brick', name: 'Charcoal brick in rows', textures: tex('charcoal-stack-bond'), scale: 2, edge: 'kerb', mapColour: '#615b57', cost: CLAY, unlock: { keeper: 'mastRow', step: 'landmark' } },
  { id: 'cream-soldier-bond', type: 'paving', group: 'Brick', name: 'Cream brick on end', textures: tex('cream-soldier-bond'), scale: 2, edge: 'kerb', mapColour: '#d6c6a4', cost: CLAY, unlock: { house: 2 } },
  { id: 'red-pinwheel', type: 'paving', group: 'Brick', name: 'Red brick pinwheels', textures: tex('red-pinwheel'), scale: 2, edge: 'kerb', mapColour: '#b07560', cost: CLAY, unlock: { keeper: 'terraces', step: 'friend' } },
  { id: 'charcoal-pinwheel', type: 'paving', group: 'Brick', name: 'Charcoal brick pinwheels', textures: tex('charcoal-pinwheel'), scale: 2, edge: 'kerb', mapColour: '#6c6560', cost: CLAY, unlock: { keeper: 'observatory', step: 'request1' } },
  // Tile
  { id: 'small-mosaic', type: 'paving', group: 'Tile', name: 'Sea glass mosaic', textures: tex('small-mosaic'), scale: 2, edge: 'kerb', mapColour: '#9fc0b8', cost: GLASS, unlock: { keeper: 'cistern', step: 'friend' } },
  { id: 'hex-tiles', type: 'paving', group: 'Tile', name: 'Terracotta hexagons', textures: tex('hex-tiles'), scale: 2, edge: 'kerb', mapColour: '#b97557', cost: CLAY, unlock: { keeper: 'glasshouse', step: 'request1' } },
  { id: 'fish-scale', type: 'paving', group: 'Tile', name: 'Fish-scale tiles', textures: tex('fish-scale'), scale: 2, edge: 'kerb', mapColour: '#649e98', cost: GLASS, unlock: { keeper: 'saltwind', step: 'friend' } },
  { id: 'star-and-cross', type: 'paving', group: 'Tile', name: 'Stars and crosses', textures: tex('star-and-cross'), scale: 2, edge: 'kerb', mapColour: '#8d9eb0', cost: GLASS, unlock: { keeper: 'glasshouse', step: 'friend' } },
  { id: 'blue-white-tiles', type: 'paving', group: 'Tile', name: 'Blue and white tiles', textures: tex('blue-white-tiles'), scale: 2, edge: 'kerb', mapColour: '#d2d3d4', cost: GLASS, unlock: { keeper: 'observatory', step: 'friend' } },
  { id: 'garden-terracotta', type: 'paving', group: 'Tile', name: 'Garden terracotta', textures: tex('garden-terracotta'), scale: 2, edge: 'kerb', mapColour: '#b67a5d', cost: CLAY, unlock: { keeper: 'terraces', step: 'request1' } },
  // Wood
  { id: 'boardwalk', type: 'paving', group: 'Wood', name: 'Boardwalk', textures: tex('boardwalk'), scale: 2, edge: 'none', mapColour: '#937a5f', cost: TIMBER, unlock: { keeper: 'saltwind', step: 'request1' } },
  { id: 'log-rounds', type: 'paving', group: 'Wood', name: 'Log rounds in gravel', textures: tex('log-rounds'), scale: 2, edge: 'soft', mapColour: '#a38e73', cost: TIMBER, unlock: { keeper: 'elderGrove', step: 'request1' } },
  { id: 'railway-sleepers', type: 'paving', group: 'Wood', name: 'Railway sleepers', textures: tex('railway-sleepers'), scale: 2, edge: 'soft', mapColour: '#6d5d4c', cost: TIMBER, unlock: { keeper: 'mastRow', step: 'friend' } },
  // Mixed
  { id: 'stepping-moss', type: 'paving', group: 'Mixed', name: 'Stepping stones in moss', textures: tex('stepping-moss'), scale: 4, edge: 'soft', mapColour: '#7c8656', cost: STONE, unlock: { keeper: 'elderGrove', step: 'landmark' } },
  { id: 'stones-in-grass', type: 'paving', group: 'Mixed', name: 'Stones in grass', textures: tex('stones-in-grass'), scale: 4, edge: 'soft', mapColour: '#8a9a63', cost: STONE, unlock: { keeper: 'glasshouse', step: 'landmark' } },
  { id: 'brick-edged-gravel', type: 'paving', group: 'Mixed', name: 'Gravel with a brick edge', textures: tex('brick-edged-gravel'), scale: 2, edge: 'kerb', mapColour: '#ad9a7e', cost: STONE, unlock: { keeper: 'spireHeights', step: 'landmark' } },
  { id: 'striped-setts', type: 'paving', group: 'Mixed', name: 'Setts with a brick stripe', textures: tex('striped-setts'), scale: 2, edge: 'kerb', mapColour: '#bdb6a8', cost: STONE, unlock: { keeper: 'oldMarket', step: 'landmark' } },
  // Patterns laid over a whole patch
  { id: 'stone-rosette', type: 'paving', group: 'Patterns', name: 'Stone rosette', textures: tex('stone-rosette'), scale: 2, edge: 'kerb', mapColour: '#b7aa8f', cost: STONE, unlock: { keeper: 'clockPlaza', step: 'friend' } },
  { id: 'brick-circles', type: 'paving', group: 'Patterns', name: 'Brick circles', textures: tex('brick-circles'), scale: 2, edge: 'kerb', mapColour: '#a9654f', cost: CLAY, unlock: { keeper: 'spireHeights', step: 'friend' } },
  { id: 'cobble-fans', type: 'paving', group: 'Patterns', name: 'Cobble fans', textures: tex('cobble-fans'), scale: 4, edge: 'kerb', mapColour: '#99948b', cost: STONE, unlock: { keeper: 'oldMarket', step: 'friend' } },
];
