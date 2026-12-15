import type { GroundStyle } from './ground';

/**
 * #923: 32 more paving styles, which with #916's ten make 42, in groups for the build menu:
 * Stone, Brick, Clay and glaze, Timber (as #916's decking), Mixed, and Patterns that are laid over a whole patch.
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

// Logical keys into GroundSurface's Vite texture map. Only resolved URLs are fetched.
const textureKey = (id: string, name: string) => `assets/raw/textures/ground/${id}/${name}.png`;
const tex = (id: string, n = 4, prefix = ''): string[] => Array.from({ length: n }, (_, i) => textureKey(id, `${prefix}${i}`));
/** The style's one normal map, made from its klad height map by assets/tools/klad_height_to_normal.py (glazed and
 * polished styles have none: they lie flat). */
const nrm = (id: string): string[] => [textureKey(id, 'normal')];
// #925's rates, as LAY_COST in data/ground (not imported: ground.ts loads this file before it has made LAY_COST)
const STONE = { item: 'stone', per: 4 } as const;
const CLAY = { item: 'clay', per: 4 } as const;
const TIMBER = { item: 'timber', per: 4 } as const;
const GLASS = { item: 'glass', per: 4 } as const;

export const MORE_PAVING: GroundStyle[] = [
  // Stone
  { id: 'market-slabs', type: 'paving', group: 'Stone', name: 'Market slabs', textures: tex('market-slabs'), normals: nrm('market-slabs'), scale: 2, edge: 'kerb', mapColour: '#e3dccc', cost: STONE, unlock: { restore: 'oldMarket' } },
  { id: 'grey-flagstones', type: 'paving', group: 'Stone', name: 'Grey flagstones', textures: tex('grey-flagstones'), normals: nrm('grey-flagstones'), scale: 2, edge: 'soft', mapColour: '#a8a49c', cost: STONE, unlock: { keeper: 'clockPlaza', step: 'request1' } },
  { id: 'rose-flagstones', type: 'paving', group: 'Stone', name: 'Rose flagstones', textures: tex('rose-flagstones'), normals: nrm('rose-flagstones'), scale: 2, edge: 'soft', mapColour: '#bc998c', cost: STONE, unlock: { keeper: 'terraces', step: 'landmark' } },
  { id: 'blue-flagstones', type: 'paving', group: 'Stone', name: 'Bluestone slabs', textures: tex('blue-flagstones'), normals: nrm('blue-flagstones'), scale: 2, edge: 'soft', mapColour: '#8a9194', cost: STONE, unlock: { keeper: 'cistern', step: 'request1' } },
  { id: 'worn-limestone', type: 'paving', group: 'Stone', name: 'Worn limestone', textures: tex('worn-limestone'), normals: nrm('worn-limestone'), scale: 2, edge: 'soft', mapColour: '#cec6b4', cost: STONE, unlock: { keeper: 'clockPlaza', step: 'landmark' } },
  { id: 'mossy-flags', type: 'paving', group: 'Stone', name: 'Mossy slabs', textures: tex('mossy-flags'), normals: nrm('mossy-flags'), scale: 2, edge: 'soft', mapColour: '#9b9b8a', cost: STONE, unlock: { keeper: 'elderGrove', step: 'friend' } },
  { id: 'river-mosaic', type: 'paving', group: 'Stone', name: 'River stone mosaic', textures: tex('river-mosaic'), normals: nrm('river-mosaic'), scale: 2, edge: 'kerb', mapColour: '#675f55', cost: STONE, unlock: { keeper: 'saltwind', step: 'landmark' } },
  { id: 'pebble-rounds', type: 'paving', group: 'Stone', name: 'Pebble circles', textures: tex('pebble-rounds'), normals: nrm('pebble-rounds'), scale: 2, edge: 'soft', mapColour: '#9d9280', cost: STONE, unlock: { keeper: 'cistern', step: 'landmark' } },
  { id: 'marble-chequer', type: 'paving', group: 'Stone', name: 'Marble chequer', textures: tex('marble-chequer'), scale: 2, edge: 'kerb', mapColour: '#c5c0b7', cost: STONE, unlock: { keeper: 'observatory', step: 'landmark' } },
  // Brick
  { id: 'red-running-bond', type: 'paving', group: 'Brick', name: 'Red brick', textures: tex('red-running-bond'), normals: nrm('red-running-bond'), scale: 2, edge: 'kerb', mapColour: '#b2765e', cost: CLAY, unlock: { keeper: 'oldMarket', step: 'request1' } },
  { id: 'cream-running-bond', type: 'paving', group: 'Brick', name: 'Cream brick', textures: tex('cream-running-bond'), normals: nrm('cream-running-bond'), scale: 2, edge: 'kerb', mapColour: '#c9b99a', cost: CLAY, unlock: { keeper: 'spireHeights', step: 'request1' } },
  { id: 'reclaimed-brick', type: 'paving', group: 'Brick', name: 'Old reclaimed brick', textures: tex('reclaimed-brick'), normals: nrm('reclaimed-brick'), scale: 2, edge: 'kerb', mapColour: '#9e745f', cost: CLAY, unlock: { keeper: 'mastRow', step: 'request1' } },
  { id: 'charcoal-stack-bond', type: 'paving', group: 'Brick', name: 'Charcoal brick in rows', textures: tex('charcoal-stack-bond'), normals: nrm('charcoal-stack-bond'), scale: 2, edge: 'kerb', mapColour: '#6b645e', cost: CLAY, unlock: { keeper: 'mastRow', step: 'landmark' } },
  { id: 'cream-soldier-bond', type: 'paving', group: 'Brick', name: 'Cream brick on end', textures: tex('cream-soldier-bond'), normals: nrm('cream-soldier-bond'), scale: 2, edge: 'kerb', mapColour: '#cebe9c', cost: CLAY, unlock: { house: 2 } },
  { id: 'red-pinwheel', type: 'paving', group: 'Brick', name: 'Red brick pinwheels', textures: tex('red-pinwheel'), normals: nrm('red-pinwheel'), scale: 2, edge: 'kerb', mapColour: '#b2765f', cost: CLAY, unlock: { keeper: 'terraces', step: 'friend' } },
  { id: 'charcoal-pinwheel', type: 'paving', group: 'Brick', name: 'Charcoal brick pinwheels', textures: tex('charcoal-pinwheel'), normals: nrm('charcoal-pinwheel'), scale: 2, edge: 'kerb', mapColour: '#6e625c', cost: CLAY, unlock: { keeper: 'observatory', step: 'request1' } },
  // Clay and glaze
  { id: 'small-mosaic', type: 'paving', group: 'Clay and glaze', name: 'Sea glass mosaic', textures: tex('small-mosaic'), scale: 2, edge: 'kerb', mapColour: '#a4b9b2', cost: GLASS, unlock: { keeper: 'cistern', step: 'friend' } },
  { id: 'hex-tiles', type: 'paving', group: 'Clay and glaze', name: 'Terracotta hexagons', textures: tex('hex-tiles'), normals: nrm('hex-tiles'), scale: 2, edge: 'kerb', mapColour: '#b87659', cost: CLAY, unlock: { keeper: 'glasshouse', step: 'request1' } },
  { id: 'fish-scale', type: 'paving', group: 'Clay and glaze', name: 'Sea-green fish scales', textures: tex('fish-scale'), scale: 2, edge: 'kerb', mapColour: '#73a29c', cost: GLASS, unlock: { keeper: 'saltwind', step: 'friend' } },
  { id: 'star-and-cross', type: 'paving', group: 'Clay and glaze', name: 'Stars and crosses', textures: tex('star-and-cross'), scale: 2, edge: 'kerb', mapColour: '#9dabb6', cost: GLASS, unlock: { keeper: 'glasshouse', step: 'friend' } },
  { id: 'blue-white-tiles', type: 'paving', group: 'Clay and glaze', name: 'Blue and white pavers', textures: tex('blue-white-tiles'), scale: 2, edge: 'kerb', mapColour: '#e2e0d9', cost: GLASS, unlock: { keeper: 'observatory', step: 'friend' } },
  { id: 'garden-terracotta', type: 'paving', group: 'Clay and glaze', name: 'Garden terracotta', textures: tex('garden-terracotta'), normals: nrm('garden-terracotta'), scale: 2, edge: 'kerb', mapColour: '#bc8164', cost: CLAY, unlock: { keeper: 'terraces', step: 'request1' } },
  // Timber
  { id: 'boardwalk', type: 'paving', group: 'Timber', name: 'Boardwalk', textures: tex('boardwalk'), normals: nrm('boardwalk'), scale: 2, edge: 'none', mapColour: '#987f62', cost: TIMBER, unlock: { keeper: 'saltwind', step: 'request1' } },
  { id: 'log-rounds', type: 'paving', group: 'Timber', name: 'Log rounds in gravel', textures: tex('log-rounds'), normals: nrm('log-rounds'), scale: 2, edge: 'soft', mapColour: '#94826a', cost: TIMBER, unlock: { keeper: 'elderGrove', step: 'request1' } },
  { id: 'railway-sleepers', type: 'paving', group: 'Timber', name: 'Railway sleepers', textures: tex('railway-sleepers'), normals: nrm('railway-sleepers'), scale: 2, edge: 'soft', mapColour: '#6e5d4d', cost: TIMBER, unlock: { keeper: 'mastRow', step: 'friend' } },
  // Mixed
  { id: 'stepping-moss', type: 'paving', group: 'Mixed', name: 'Stepping stones in moss', textures: tex('stepping-moss'), normals: nrm('stepping-moss'), scale: 4, edge: 'soft', mapColour: '#6d7948', cost: STONE, unlock: { keeper: 'elderGrove', step: 'landmark' } },
  { id: 'stones-in-grass', type: 'paving', group: 'Mixed', name: 'Stones in grass', textures: tex('stones-in-grass'), normals: nrm('stones-in-grass'), scale: 4, edge: 'soft', mapColour: '#758c46', cost: STONE, unlock: { keeper: 'glasshouse', step: 'landmark' } },
  { id: 'brick-edged-gravel', type: 'paving', group: 'Mixed', name: 'Gravel with a brick edge', textures: tex('brick-edged-gravel'), normals: nrm('brick-edged-gravel'), scale: 2, edge: 'kerb', mapColour: '#a7947a', cost: STONE, kerb: { textures: tex('brick-edged-gravel', 4, 'edge-'), normal: textureKey('brick-edged-gravel', 'edge-normal'), width: 0.22, colour: '#a95b43' }, unlock: { keeper: 'spireHeights', step: 'landmark' } },
  { id: 'striped-setts', type: 'paving', group: 'Mixed', name: 'Cobbles with a brick stripe', textures: tex('striped-setts'), normals: nrm('striped-setts'), scale: 2, edge: 'kerb', mapColour: '#b7b1a4', cost: STONE, strip: { textures: tex('striped-setts', 4, 'stripe-'), normal: textureKey('striped-setts', 'stripe-normal') }, layout: 'strip', unlock: { keeper: 'oldMarket', step: 'landmark' } },
  // Patterns laid over a whole patch
  { id: 'stone-rosette', type: 'paving', group: 'Patterns', name: 'Stone rosette', textures: tex('stone-rosette'), normals: nrm('stone-rosette'), scale: 2, edge: 'kerb', mapColour: '#b9ac8f', cost: STONE, rings: { centre: textureKey('stone-rosette', 'centre'), centreNormal: textureKey('stone-rosette', 'centre-normal'), rows: 8 }, layout: 'rings', unlock: { keeper: 'clockPlaza', step: 'friend' } },
  { id: 'brick-circles', type: 'paving', group: 'Patterns', name: 'Brick circles', textures: tex('brick-circles'), normals: nrm('brick-circles'), scale: 2, edge: 'kerb', mapColour: '#b0745e', cost: CLAY, rings: { centre: textureKey('brick-circles', 'centre'), centreNormal: textureKey('brick-circles', 'centre-normal'), rows: 16 }, layout: 'rings', unlock: { keeper: 'spireHeights', step: 'friend' } },
  { id: 'cobble-fans', type: 'paving', group: 'Patterns', name: 'Cobble fans', textures: tex('cobble-fans'), normals: nrm('cobble-fans'), scale: 4, edge: 'kerb', mapColour: '#908a80', cost: STONE, unlock: { keeper: 'oldMarket', step: 'friend' } },
];
