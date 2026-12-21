/**
 * Look 2: the one place colours live (docs/art/palette.md). Pure data, no engine imports, so geometry builders
 * (TreeGen) and tests can read it. Renderers take every colour from here; tests/palette-lint.test.ts enforces it.
 *
 * Families are named swatches with variants. The flat keys at the bottom (`concrete`, `grass`, `flower`, `gold`…)
 * are the pre-Look-2 names, kept as aliases so code written against them keeps working.
 */

const stone = {
  /** Look 2.3: warm limestone (palette.md) for planters, plinths, basins, statues and clean parapets */
  light: '#d6d0c6',
  cream: '#dfdad2',
  white: '#e6e2da',
  bright: '#e9e5de',
  warm: '#cac4b9',
  sand: '#c0baae',
  mid: '#b0a99e',
  grey: '#9c968d',
  dark: '#8f887e',
  shadow: '#77716a',
  pebble: '#aca69d',
};

const paving = {
  /**
   * restored slab; each slab takes one of `slabs` by hash. #916: warm ivory and cream sandstone (was a cool grey,
   * #b4afa5), gentle variation, low contrast between stones. Restored and laid paving draws through GroundSurface now;
   * these are its plain stand-ins (a tile under a machine, the far view of untextured paving).
   */
  alive: '#e3d4b7',
  slabs: ['#e3d4b7', '#dccbab', '#e8dbc1', '#d8c6a5'] as string[],
  /** swept but not yet restored */
  swept: '#9d978c',
  grout: '#766f67',
  crack: '#58534d',
  /** raised border where restored paving meets lawn */
  border: '#efe5d1',
  roadLine: '#b9b19a',
  /** Look 2.5: a restored road keeps its (cleaner) surface */
  roadAlive: '#696662',
  /** City 16.6: arterials are a shade darker and carry a double centre line and edge lines */
  arterialAlive: '#5d5a56',
  roadEdgeLine: '#d9d3c5',
  /** kerbs on a road's open sides: dead, then restored */
  kerbDead: '#6e6961',
  kerb: '#cac4b9',
  /** bridges over canals: deck (dead, restored) and rail */
  bridgeDeckDead: '#6b5d50',
  bridgeDeck: '#9c8268',
  bridgeRail: '#4b4641',
};

/** Tile ground by feature: dead (polluted) tones, three per feature. */
const ground = {
  dead: {
    lawn: ['#968d7c', '#8e8574', '#9d9484'],
    paving: ['#8a8276', '#827a6f', '#91897d'],
    road: ['#58554f', '#514e49', '#5e5b55'],
    water: ['#4e5a52', '#475249', '#56625a'],
    clay: ['#ae9c84', '#a49279', '#b8a68d'],
    litter: ['#7f7563', '#776d5c', '#877c69'],
    obstacle: ['#837b70', '#7b7368', '#8b8377'],
    building: ['#90887c', '#898175', '#978f83'],
    sand: ['#d1bd8e', '#c9b484', '#d8c69a'],
  } as Record<string, string[]>,
  /**
   * E21.4: the Old City's sea (open water nothing crosses), its surf, and the beach once restored. E27.1 (#679): the sea
   * and the shallows are the old colours (#2f6f8a, #4f8592 …) lifted by Water.SEA_LIFT, a clear aqua under the true
   * sunlit light; their mesh takes the lift back out by night, so the moonlit sea keeps its approved colour.
   */
  sea: ['#499fc1', '#4295b3', '#4fa9ce'],
  /** the beach's shallow surf while dead: murky shallow sea (it clears to bright pool water once restored) */
  shallows: ['#7abecd', '#72b6c3', '#85c7d5'],
  surf: '#9fdcef',
  /** the slab under painted dead ground (GroundTex): each painting's average colour, for its sides and the far view */
  /** the stone edge of dead paving where it stands above the earth beside it */
  pavingKerb: '#a48a72',
  painted: { sand: ['#c2a07c'], 'dead-earth': ['#b06e4a'], 'dead-paving': ['#d2bfa8'] } as Record<string, string[]>,
  /**
   * E25 (#626): the sandbar out in the sea is wet sand: the painted sand is tinted by `wetSandTint` and its sides take
   * `wetSand`: a little darker than the dry beach.
   */
  wetSandTint: '#c4b6a4',
  wetSand: ['#b39c78'],
  seaFoam: '#eaf8fb',
  /** restored ground that isn't lawn ('' = use the stage grass) */
  alive: { lawn: '', paving: '#b4afa5', road: '#6c675e', water: '#5cc6e6', clay: '', litter: '', obstacle: '#d6d0c6', sand: '#e6d3a0' } as Record<string, string>,
  /**
   * Look 2.9: prepared and growing must read apart for every vision type, so they differ in lightness, not just
   * in their small details: prepared is dark tilled soil, growing a lighter olive soil hazed with sprouts.
   */
  prepared: '#5f4733',
  growing: '#6a6536',
  /** prepared / growing water tiles */
  wetSoil: '#4f7f86',
  /** dead water surface scum */
  scum: '#3e4a43',
  /** dead debris on unrestored ground */
  debrisStreak: '#5e564b',
  leafLitter: ['#6b5d4a', '#7d6648', '#6e5240'],
  /** Look 2.6: weathering on dead ground: rust streaks, dirt patches */
  rustStreak: '#7d5a44',
  dirt: '#6f6352',
};

/** Rooftop dead looks (GridRenderer): sun-baked clay and withered leaf litter (concrete uses the legacy keys). */
const roof = {
  reservoir: { base: ['#bda78a', '#b29c7f', '#c6b195', '#a99377'], dark: '#97806a', crack: '#6e5a48', debris: '#8a7560' },
  canopy: { base: ['#867c6a', '#7c7261', '#908571', '#776d5d'], dark: '#655c4e', crack: '#4e463b', debris: '#6b5a45' },
};

const lawn = {
  /** P7-E28 (#714): every lawn green below pulled toward a natural mid-green (less yellow, a touch bluer, a little
   * darker: R ×0.85, G ×0.91, B ×1.3 but kept under R), so open lawn no longer reads lime once the flower carpet is gone. */
  /** Look 2.2: slightly golden, less saturated greens (palette.md). Fresh restored grass, picked per tile by noise. */
  tones: ['#659d53', '#6da459', '#5d934c', '#73a75e', '#558c46'],
  /** large sunlit / shaded patches pull the tile tone toward these */
  sunlit: '#78a962',
  shadow: '#2f6027',
  dryTip: '#b7c25c',
  wilted: ['#91905a', '#a39a60', '#aba269'],
  /**
   * Grass by bloom stage: index 1 Restored … 4 Radiant. Each stage keeps its own brightness so stages read apart:
   * young grass is light and yellow-green, Blooming mid, Thriving deep, Radiant warm and golden.
   */
  stage: [
    [],
    ['#85b26d', '#8cb773', '#7dac66', '#92bb78', '#7ba765'],
    ['#659d53', '#6da459', '#5d934c', '#73a75e', '#558c46'],
    ['#47823a', '#4e8940', '#417b35', '#548e45', '#3c7431'],
    // P7-E27 (#713): Radiant less yellow (was #80ae3a …): still the warmest stage, but a natural green in the sun.
    // P7-E28: pulled less than the other stages, so it stays the warm, bright one
    ['#6ba949', '#73af50', '#63a044', '#7ab357', '#5e9640'],
  ] as string[][],
  /** tufts: darker base, lighter tips (MeshBuilder.tip) */
  tuft: ['#4a7f2c', '#538a31', '#5f9337'],
  tuftTip: ['#9ac55a', '#a7c964', '#b7c25c'],
  youngTuft: ['#79ab4c', '#82b254', '#8db85c'],
  youngTuftTip: ['#b9d282', '#c1d58a', '#c9d38c'],
  /** trimmed darker edge where lawn meets paving */
  edge: '#457a2c',
  moss: '#7f9a45',
  sprout: '#73a046',
  clover: '#96c25e',
  /** dead-state weeds: dry and dusty, never fresh green */
  weed: '#8a8a5a',
  weedDry: '#9a9460',
  weedDark: '#6f7550',
};

const flowers = {
  /** the bed mix in legacy order (pink, yellow, lavender, white, orange); pick with flowerPick() for the weighted mix */
  mix: ['#f2689f', '#f9d23a', '#a983d6', '#f8f6ee', '#ee8a2c'],
  /** Look 2.4 (palette.md): hot pink and magenta lead, then white, lavender and purple, yellow, a little orange */
  pink: '#f2689f',
  magenta: '#d63d84',
  blush: '#f58cb8',
  rose: '#f59ab5',
  pastelPink: '#f9b6d2',
  red: '#e8574f',
  orange: '#ee8a2c',
  yellow: '#f9d23a',
  sunflower: '#f6c22e',
  pastelYellow: '#fbeaa0',
  lavender: '#a983d6',
  lavenderDeep: '#9270cc',
  purple: '#7d58b5',
  blue: '#8fa8e8',
  white: '#f8f6ee',
  /** centres: generic, daisy (yellow on white), sunflower (dark brown) */
  core: '#f0c43a',
  daisyCore: '#f0d22e',
  sunflowerCore: '#6b4219',
  petalShade: '#d9789c',
  stem: '#4f8a32',
  stemSoft: '#6c9a4f',
  /** Radiant: luminous gold flowers and their ground glow */
  radiant: ['#ffe066', '#fff6c2'],
  radiantDisc: '#fff1b8',
  /** far level of detail: the gold disc on a Radiant tile */
  radiantFar: '#ffe9a0',
  /** tall spikes on Thriving tiles (lupins, foxgloves) */
  spikes: ['#a983d6', '#f2689f', '#7d58b5', '#f8f6ee'],
};;

const leaf = {
  light: '#7fb35a',
  mid: '#5fb24a',
  bright: '#5fc25a',
  dark: '#4f9a4a',
  stalk: '#4f9a3c',
  deep: '#3f8f3a',
  forest: '#3f7a52',
  dusk: '#3f6b4a',
  lime: '#7fd36a',
  teal: '#4fb0ad',
  shrub: ['#4f8a35', '#5f9a3c', '#3f7a2e'],
  /** Look 2.2: leaf hue ranges (HSL degrees) per tree species, warmer and more varied than one lime green */
  hue: { oak: [92, 112], birch: [78, 94], willow: [82, 98], pine: [130, 146], cherry: [330, 346], shrub: [80, 112] } as Record<string, [number, number]>,
  shrubTip: '#5fbf43',
  ivy: '#4f9a4a',
  /** Tree leaves through a tree's life: Frog Green on a sapling, deepening to Leaf Green once grown. */
  young: '#8eb94a',
  grown: '#5f9537',
};

const wood = {
  pale: '#d8b98d',
  light: '#c9a77a',
  mid: '#b9824f',
  twig: '#b48a5a',
  stake: '#d8c07a',
  crate: '#9a8a70',
  trunk: '#8b6243',
  dark: '#6e5a48',
  bark: '#6b5a45',
  deep: '#5f4d3d',
  post: '#5a4636',
};

const soil = {
  base: '#8a6a4b',
  dark: '#6f533a',
  mud: '#6b5a45',
};

const metal = {
  dark: '#3f4246',
  mid: '#4a4c50',
  iron: '#5b5d60',
  grey: '#6f7175',
  slate: '#6e7a80',
  steel: '#8a9097',
  drain: '#3d3a35',
  rust: '#8a5a40',
  bronze: '#8a5a1c',
  vent: '#8a7d70',
};

/** Machine and drone shells (drone redesign D02: warm ceramic shell, soft gold, navy glass). */
const plastic = {
  shell: '#f5f3e8',
  shellLow: '#bebba7',
  /** Look 2.8: machine shells, cream plastic with slight gloss (surface('shell')) */
  cream: '#f1ede4',
  warm: '#fbf6ec',
  lantern: '#f6efdc',
  aged: '#d9cbb0',
  agedLow: '#9a8a70',
  agedLeaf: '#b5a27e',
  agedVein: '#7d6e50',
  agedDark: '#8a7a60',
  face: '#101d26',
  visor: '#1d2633',
};

const trim = {
  gold: '#e8ba40',
  brass: '#d9a441',
  amber: '#ffcf4a',
  bronzeAged: '#a88f5a',
  goldLow: '#7a5a10',
  goldGlow: '#a07a20',
};

const solar = {
  /** Look 2.8: deep navy cells with a lighter grid */
  panel: '#233f7a',
  glint: '#4f6fbf',
  navy: '#24406e',
};

const aqua = {
  water: '#4cc3ea',
  glass: '#7fd6f0',
  deep: '#2aa6d6',
  abyss: '#1a6f8a',
  pale: '#9fe3f5',
  mist: '#d8f4ff',
  pipe: '#5aa3c9',
  surface: '#7fd0f0',
  /** E23.4.1: a drained bed (damp silt), and its darker wet rim at the waterline */
  bed: '#5e4b39',
  bedWet: '#3f3328',
  /** E23.4.5: the Water view: a dry pipe tile, and the ring round a dry planter */
  viewDry: '#8f9aa0',
  viewThirsty: '#e2674f',
  foam: '#a8ecff',
  teal: '#6fe3e0',
};

/** Emissive and glow tints (keep intensities 1–2; Look 1 blooms anything at 1 or above). */
const glow = {
  warm: '#fff1b8',
  gold: '#ffd34d',
  amber: '#ffe27a',
  cream: '#ffe9a0',
  honey: '#ffe9a3',
  lamp: '#ffe58a',
  firefly: '#fff3a0',
  fireflyCore: '#ffe066',
  sun: '#fff3b0',
  sunDark: '#e7b54a',
  panel: '#ffd56a',
  cyan: '#6fd3ff',
  cyanPale: '#9ff7ff',
  cyanSoft: '#a8ecff',
  eye: '#71f5ff',
  eyeSoft: '#6ff3ff',
  beam: '#d8fdff',
  star: '#8fe3ff',
  mint: '#7cf7c8',
  mintPale: '#b6ffe0',
  jade: '#8ff0c2',
  pink: '#ff9ccf',
  halo: '#ff9de2',
  orange: '#ffb347',
  lampBulb: '#fff1b8',
  gem: { solar: '#ffd34d', condenser: '#6fe3ff', pollinator: '#ff9ccf', droneHub: '#8ff0c2' } as Record<string, string>,
};

const building = {
  wallsDead: ['#a29a8c', '#9a8f80', '#958f86', '#a8a093', '#97908a'],
  wallsAlive: ['#efe8da', '#ebe6d8', '#f1e8d8', '#e6e8dc', '#efe9e0'],
  wallDead: '#9d958a',
  wallAlive: '#ece4d4',
  roofDead: '#7f786e',
  roofGarden: '#7cc576',
  gardenBed: '#6fbf5e',
  glassDead: '#4b4f54',
  glassAlive: '#9fd6e8',
  parapetDead: '#80786c',
  parapetAlive: '#ddd2bf',
  tank: '#6e655a',
  facade: '#aea596',
  facadeDark: '#857d72',
  window: '#3b4652',
  windowLit: '#ffe6a6',
  parapet: '#a8a195',
  parapetClean: '#ece4d4',
};

/** Park props: benches, gazebo, stalls, lamps. */
const props = {
  benchWood: '#b98a63',
  benchFrame: '#5a4a3e',
  benchRotten: '#6e5a48',
  benchRottenLow: '#5f4d3d',
  benchRustFrame: '#5b5d60',
  gazeboBase: ['#cfc8b8', '#e6dfcf'],
  gazeboPost: ['#a9a293', '#f3efe4'],
  gazeboRoof: ['#7d6656', '#a8714c', '#d2553f'],
  gazeboFinial: ['#8f8160', '#e8c04f'],
  bunting: ['#ff6f91', '#ffd25e', '#6fd3ff', '#8be06b', '#c38bff'],
  lampToppled: '#8d8a78',
  /** E23.8.3.2: the industrial ruins: deep-rusted girders and the rust run-off staining the ground round them */
  girderRust: '#6b4330',
  /** E25 (#626): the dark inside of a forced vault, and a stash box's iron bands */
  vaultInside: '#2a2622',
  stashBand: '#4a4038',
  /** E25 (#626): the ruins the level II moves reach: bricked-up windows, a dark doorway; the sandbar's driftwood, shells and tufts of grass */
  brickedUp: '#7a6a5c',
  doorwayDark: '#2f2a25',
  driftwood: '#b9a88e',
  driftwoodEnd: '#8f7c64',
  dryGrass: '#9a8c55',
  shells: ['#efe4d2', '#e8c6b4', '#d9cbb3'],
  tuftGreen: '#6d7a45',
  rustStain: '#5e3a28',
  stallDead: '#9a8a70',
  stallAlive: '#c9a77a',
  awning: ['#b5655a', '#5a7fb5'],
  produce: ['#ee8a2c', '#8fb443', '#f9d23a'],
  mushroom: '#e2483c',
  mushroomStem: '#f4efe6',
  bin: '#6b7378',
  binAlive: '#5aa3c9',
  bollard: '#6f7175',
  pillar: '#b8b4aa',
  pillarCap: '#9d998f',
  planterDead: '#9d978a',
  planterSoilDead: '#7d6a55',
  rockMoss: '#7fb35a',
};

/** Superstructure cores and machine bases. */
const core = {
  dormant: '#6f747a',
  glow: '#7cf7c8',
  steel: '#8a9097',
  slate: '#6e7a80',
  moss: '#55604f',
  base: '#8f8b82',
  baseWarm: '#8a8478',
  baseEarth: '#7d6a58',
  plinth: '#6b6156',
  ring: '#7a6553',
  deck: '#4a463f',
  orbOn: '#b6ffe0',
  orbOff: '#3f6b4a',
};

const sky = {
  /**
   * Look 2.7 (palette.md): a clear zenith blue over a pale warm horizon. The haze is the horizon colour, so distant
   * ground fades into the sky with no blue-grey seam. Look 4's sky block (src/data/sky.ts, [fogged, clear] pairs)
   * carries the live values; these are the clear ones it should match.
   */
  zenith: '#78afe6',
  /** Zoomed-out puffy clouds between the camera and the city: bright tops, a cool belly, sleepy faces */
  cloud: '#ffffff',
  /** baked soft shading: warm sunlit tops, lavender-blue shade, a cooler belly, a bright silver rim */
  cloudSun: '#fff4e2',
  cloudShade: '#c6d0f2',
  cloudBelly: '#d6ddf6',
  cloudRim: '#ffffff',
  cloudRain: '#7cc4f2',
  cloudShadow: '#2f3a5c',
  upper: '#a4cdee',
  horizon: '#e6e2d4',
  haze: '#e6e2d4',
  /** linear distance fog (SceneBuilder, until Look 4's sky sets the fog from its haze) */
  fog: '#e6e2d4',
  bridge: '#eeeae2',
  /**
   * gameplay fog of war (the fog sheets in ChunkRenderer.buildFog, Look 4's curtains): a cool gloomy grey, darker
   * than the warm haze (L* ~71 vs ~90) and opposite in temperature, so it never reads as sky. Lower and upper sheet.
   */
  fogOfWar: ['#aab0b8', '#bac0c6'],
};;

const fauna = {
  catTabby: ['#9a948c', '#6f6a63'],
  catGinger: ['#e59a4f', '#c9773a'],
  catTuxedo: ['#2f2f35', '#f4f1ea'],
  koi: '#ff8a3d',
  koiPatch: '#e84a2a',
  birds: ['#6f8fd6', '#e58b4f', '#9a7b5a', '#f2d24a'],
  breast: '#f4efe6',
  beak: '#f0a23a',
  eye: '#2b2b33',
  body: '#3b3b45',
  gull: '#f4efe6',
  gullBeak: '#ffb347',
  /** #689: the Great Bloom's heart gulls: pale backs, soft grey inner wings, dark tips (they show against a pale sky) */
  heartGull: { back: '#fbf8f1', wing: '#e3e6ea', tip: '#3f4652' },
  butterflyBlue: '#8fd3ff',
  pond: '#4cc3ea',
  helperArm: '#4fa3c9',
  wheel: '#5d6166',
  cat: '#fbfaf7',
  catRed: '#e2483c',
  catBlanket: '#6b5a4a',
  /** E19.3.1 (#257): animals that move into cleared areas */
  rabbit: ['#b8a48c', '#f4efe6'],
  pigeon: ['#8e95a3', '#5f8f86'],
  duck: ['#7a5a3a', '#2f7a4a'],
  duckBill: '#f2b33d',
  frog: ['#6aa84f', '#c7d98a'],
  squirrel: ['#b5652e', '#e8c9a0'],
  /** E23.2.4: visitors who come to sit with bloombot (coat, light, dark or accent) */
  fox: ['#d9692c', '#f4efe6', '#3b2e28'],
  hedgehog: ['#8a6a4f', '#d9c3a3', '#3b2e28'],
  owl: ['#8b6f52', '#e9dcc0', '#f2b33d'],
  otter: ['#6e4f39', '#c8ab8a', '#2b2b33'],
  magpie: ['#24242b', '#f4efe6', '#3a5aa8'],
  kingfisher: ['#2f8fc9', '#e87a2f', '#f4efe6'],
  fawn: ['#b5774a', '#f4efe6', '#3b2e28'],
  badger: ['#6b6b70', '#f4efe6', '#24242b'],
  heron: ['#9aa3ad', '#f4efe6', '#e2b23a'],
  swallowtail: ['#f2d24a', '#2b2b33', '#3a6fd1'],
  bumble: ['#f2b630', '#2b2620', '#eef6ff'],
};

/** Overlays: hover frames, placement tones, the waymark. */
const signal = {
  hover: '#ffffff',
  ok: '#7dff9a',
  bad: '#ff6b6b',
  info: '#fff0a0',
  gridLine: '#1d3640',
  /** E24 (#609): the waymark, a tall shaft of mint light on the current goal: its white core, soft glow, ground ring,
   * the gold ribbon winding up it and the leaves drifting through it (the emblem's colours are in Emblem.ts) */
  waymarkCore: '#f2fff8',
  waymarkGlow: '#6ff5c4',
  waymarkRing: '#b6ffe0',
  waymarkRibbon: '#ffd25a',
  waymarkLeaf: '#c9ff9a',
  waymarkLeafGold: '#ffe9a0',
  /** the Bloom Pulse's ring racing out over the ground, and its sparks */
  bloomPulse: '#ffe27a',
  bloomPulseGreen: '#8dffb4',
  /** #784: Bloombot charging (a bench, the fountain, a Charger, a snack): warm gold motes and mint ones rising off it */
  chargeSpark: '#ffd968',
  chargeSparkMint: '#9dffc8',
  /** the Solarbloom lotus (Emblem.ts), drawn in outline. In the world: its light (the halo, the glow along its lines
   * and the bright thread in them, leaves greener), its painted line under the light by day (gold, the leaves green),
   * and the goal's symbol in the centre petal, painted and glowing (rest in blue and cyan, so low charge stands apart).
   * As the logo: a gold line and a green one on the paper badge. */
  emblem: {
    halo: '#6ff5c4',
    petalBase: '#fff6d2',
    petalTip: '#ffd968',
    leaf: '#5fe8a0',
    leafHeart: '#c8ffdc',
    bodyBase: '#e8a62a',
    bodyLeaf: '#2f8a52',
    symbol: '#b8700f',
    symbolGlow: '#fff4cf',
    rest: '#2a6fd6',
    restGlow: '#8ff4ff',
    logoEdge: '#e09a1c',
    logoLeafEdge: '#4f9e3f',
  },
  /** Compass leaves and the restoration target stroke. */
  trailLeaves: ['#ffb035', '#ffc95d', '#f4aa3d', '#ffdd87'],
  trailVein: '#ffea9c',
  trailHeart: '#ffdb79',
  trailThread: '#ffb52e',
  trailAura: '#e99418',
  trailSpark: '#ffe49a',
  /** E19: the build hologram bloombot projects */
  holo: '#a6ff86',
  /** E23.3.4: the Power overlay. Each network gets one of `nets` (warm, bright, readable at night). */
  power: {
    // the biggest network is pure yellow (the owner's call: 100% yellow, like the machines' outline)
    nets: ['#ffff00', '#6fe3ff', '#b6ff6a', '#ff9ed8', '#ffb15c', '#a9a2ff'],
    dark: '#ff6b6b',
    tripped: '#ff3b3b',
    cell: '#8ff5c8',
    cellBack: '#1d3640',
    /** the Power view: powered electrical machines become holograms in pure yellow, RGB (255, 255, 0) (the owner's call) */
    machineHolo: '#ffff00',
    /** the network under the cursor, in the Power view: near white, so it stands out from the yellow */
    focus: '#fff6d8',
    /** the Power view's light: the world goes cool and grey under it, so the yellow grid pops */
    viewLight: '#8c98ab',
  },
  /** E23.4.5: the Water view */
  water: {
    /**
     * water machines and pipes that hold or carry water become holograms in this blue: fully saturated, as the
     * Power view's yellow is (pure #0000ff reads near black at 35% opacity, so a sky-leaning blue, RGB (0, 136, 255))
     */
    machineHolo: '#0088ff',
  },
};

const tileMarker = {
  hover: { line: '#ffe2b4', tip: '#fff4dd', shadow: '#493129' },
  selected: { line: '#63f5da', tip: '#d5fff3', shadow: '#184f50' },
  valid: { line: '#98e74e', tip: '#e1ff9c', shadow: '#37531c' },
  invalid: { line: '#d9532e', tip: '#ff9658', shadow: '#733423' },
  objective: { line: '#ffbd43', tip: '#ffefa9', shadow: '#77401d' },
};

/** Scene lights (Look 1 owns lighting; on its branch these move to src/data/look.ts). */
const light = {
  ambient: '#8a90a3',
  sun: '#ffe6bd',
  fill: '#b9d7ff',
  /** E23.3.5: night lights, warm and low (data/lights.ts `tone`), and the insects that gather round them */
  lamps: { warm: '#ffc46b', amber: '#ffa94d', rose: '#ff9fa8', cream: '#fff0c8', green: '#9dffb0' },
  firefly: '#e9ff8a',
  moth: '#f3eadb',
  bulbOff: '#8a7e6c',
};

/**
 * Look 2.8: shared surface definitions for machines and props (colour plus gloss and metalness), read through
 * surface() in Materials.ts so every machine material is one cached definition. Tuned for Look 1's key light:
 * plastic has a soft sheen, trims a metallic highlight, solar cells a sharp glint. The drone keeps its own
 * redesign materials (DroneVisuals); these sit around it: same soft gold, same cream family.
 */
const surfaces = {
  shell: { hex: '#f1ede4', gloss: 0.62, metal: 0 },
  trim: { hex: '#e8ba40', gloss: 0.72, metal: 0.55 },
  banner: { hex: '#f5b23c', gloss: 0.3, metal: 0 },
  solar: { hex: '#233f7a', gloss: 0.85, metal: 0.2 },
  glass: { hex: '#9fe2f8', gloss: 0.9, metal: 0 },
  rust: { hex: '#8a5a40', gloss: 0.25, metal: 0.4 },
  wood: { hex: '#b98a63', gloss: 0.2, metal: 0 },
  visor: { hex: '#101d26', gloss: 0.8, metal: 0 },
};

const pure = {
  white: '#ffffff',
  black: '#000000',
  clear: '#00000000',
};

/** Look 4.9: the kerb and retaining wall where the revealed city drops to a sunk (unrevealed) area. [alive, fogged] pairs. */
const retaining = {
  stone: ['#e7decb', '#a8a196'],
  coping: ['#f3eee2', '#b3ada2'],
  plinth: ['#cfc4ae', '#8f897f'],
  rail: '#7c6f5e',
  glass: ['#9fd6e8', '#596067'],
  sill: ['#f6f1e6', '#a49e93'],
  cornice: ['#efe7d6', '#a7a196'],
  pilaster: ['#ddd3bf', '#9d978c'],
  balcony: ['#efe7d6', '#a49e93'],
  vine: ['#4f9a4a', '#5aa94f'],
};

/** E19 (#245): the cozy city's plots (and later decorations): warm wood, striped canvas, play colours. */
const cozy = {
  kerb: '#e3dccb',
  stake: '#c9a77a',
  string: '#f1ede4',
  bedSoil: '#5f4733',
  deck: '#c69c6d',
  deckDark: '#8f6a48',
  canvas: ['#f2689f', '#f9d23a', '#7fc8e8', '#9fd27a'] as string[],
  canvasWhite: '#fbf6ec',
  table: '#f1ede4',
  play: ['#e8574f', '#f9d23a', '#5aa3c9', '#7cc26a'] as string[],
  sand: '#ecd9a6',
  boat: ['#e8574f', '#5aa3c9', '#f6c22e'] as string[],
  reed: '#8db85c',
  reedHead: '#7d5a3a',
  iris: '#7d58b5',
  blanket: ['#e8574f', '#f8f6ee'] as string[],
  basket: '#b48a5a',
  thatch: '#a5855a',
  moss: '#6f9a45',
  glass: '#bfe9f5',
  frame: '#f4f1ea',
  fruit: ['#e8574f', '#f6c22e', '#ee8a2c'] as string[],
  veg: ['#ee8a2c', '#4f8a32', '#a983d6'] as string[],
  rose: ['#f59ab5', '#e8574f', '#f8f6ee'] as string[],
  metal: '#5b6670',
  waterShallow: '#7fd0f0',
};

/**
 * #916 (epic #914): laid ground (rendering/GroundSurface). A style's own colour is its `mapColour` (data/ground);
 * `fallback`: by type, for a style without one.
 */
const laid = {
  fallback: { paving: '#e3d4b8', sand: '#dcc9a2', soil: '#7a5a3e', grass: '#8fb46a' },
};

const families = { laid, cozy, retaining, stone, paving, ground, roof, lawn, flowers, leaf, wood, soil, metal, plastic, trim, solar, aqua, glow, building, props, core, sky, fauna, signal, tileMarker, light, surfaces, pure };

/** Island materials by hue, numbered from dark to light within each family. */
export const islandTones = {
  cedar1: '#563726',
  cedar2: '#614838',
  cedar3: '#684933',
  cedar4: '#704a33',
  cedar5: '#625147',
  cedar6: '#665345',
  cedar7: '#755039',
  cedar8: '#735440',
  cedar9: '#85512e',
  cedar10: '#895331',
  cedar11: '#785745',
  cedar12: '#705d50',
  cedar13: '#885939',
  cedar14: '#8c5636',
  cedar15: '#88593e',
  cedar16: '#776050',
  cedar17: '#736055',
  cedar18: '#896045',
  cedar19: '#896048',
  cedar20: '#816756',
  cedar21: '#856452',
  cedar22: '#af5e29',
  cedar23: '#a56235',
  cedar24: '#806b5b',
  cedar25: '#ab6334',
  cedar26: '#ae6332',
  cedar27: '#907059',
  cedar28: '#947059',
  cedar29: '#976f56',
  cedar30: '#ab6943',
  cedar31: '#92725d',
  cedar32: '#ad7042',
  cedar33: '#96705b',
  cedar34: '#907462',
  cedar35: '#ab7047',
  cedar36: '#94745e',
  cedar37: '#927565',
  cedar38: '#947965',
  cedar39: '#a57655',
  cedar40: '#947967',
  cedar41: '#ba7442',
  cedar42: '#ac7953',
  cedar43: '#a4775c',
  cedar44: '#c5753c',
  cedar45: '#967e6d',
  cedar46: '#a37e65',
  cedar47: '#bf744a',
  cedar48: '#ad7c61',
  cedar49: '#b58464',
  cedar50: '#ba8968',
  cedar51: '#b68a6d',
  cedar52: '#bf8d6a',
  cedar53: '#c3926e',
  cedar54: '#c59472',
  cedar55: '#e2945a',
  cedar56: '#ec9960',
  cedar57: '#f5aa73',
  clay1: '#593725',
  clay2: '#594236',
  clay3: '#5b4035',
  clay4: '#653c2b',
  clay5: '#57463e',
  clay6: '#704029',
  clay7: '#744026',
  clay8: '#72422f',
  clay9: '#763e2b',
  clay10: '#734333',
  clay11: '#704b39',
  clay12: '#674d42',
  clay13: '#884225',
  clay14: '#83432c',
  clay15: '#814530',
  clay16: '#775848',
  clay17: '#974a29',
  clay18: '#73564e',
  clay19: '#78594b',
  clay20: '#98512b',
  clay21: '#835743',
  clay22: '#98502e',
  clay23: '#786058',
  clay24: '#a35432',
  clay25: '#826454',
  clay26: '#986043',
  clay27: '#956047',
  clay28: '#ac5031',
  clay29: '#ad5432',
  clay30: '#ba5a28',
  clay31: '#b65f39',
  clay32: '#986e59',
  clay33: '#bc6037',
  clay34: '#be5a37',
  clay35: '#967260',
  clay36: '#ab7356',
  clay37: '#c66840',
  clay38: '#ee723a',
  clay39: '#ff956c',
  clay40: '#ff976c',
  clay41: '#ff8d70',
  coral1: '#593f40',
  coral2: '#714f48',
  coral3: '#c74636',
  coral4: '#eb5130',
  coral5: '#ef5332',
  coral6: '#ff775d',
  coral7: '#ff7567',
  coral8: '#fc897b',
  coral9: '#ff947a',
  coral10: '#ff9880',
  fern1: '#35552f',
  fern2: '#365730',
  fern3: '#43753b',
  fern4: '#487e39',
  fern5: '#529843',
  gold1: '#af924d',
  gold2: '#ffcc47',
  gold3: '#ffcd48',
  gold4: '#ffd253',
  gold5: '#ffdc69',
  gold6: '#ffe17c',
  gold7: '#ffdf83',
  gold8: '#ffe18a',
  gold9: '#ffe897',
  gold10: '#fff0a4',
  gold11: '#fff1ba',
  gold12: '#fff1c3',
  gold13: '#fff1cc',
  gold14: '#fff1cf',
  gold15: '#fff4d3',
  honey1: '#75654d',
  honey2: '#d59535',
  honey3: '#cb9946',
  honey4: '#d39a43',
  honey5: '#a49273',
  honey6: '#b99b68',
  honey7: '#ffb427',
  honey8: '#f6ad32',
  honey9: '#ffac2a',
  honey10: '#ffb12a',
  honey11: '#d3a558',
  honey12: '#dfaa50',
  honey13: '#ffbf31',
  honey14: '#ffbd35',
  honey15: '#ffbb36',
  honey16: '#d4ab61',
  honey17: '#ffbd37',
  honey18: '#ffba38',
  honey19: '#f4b345',
  honey20: '#ffbb45',
  honey21: '#cfac76',
  honey22: '#ffbe49',
  honey23: '#ffc34a',
  honey24: '#ffca52',
  honey25: '#ffc655',
  honey26: '#f9bd5c',
  honey27: '#ffcb59',
  honey28: '#ffc45c',
  honey29: '#cab698',
  honey30: '#ffce69',
  honey31: '#f3d198',
  honey32: '#efd3a1',
  honey33: '#ead3aa',
  honey34: '#ffe4af',
  honey35: '#ffe5bb',
  honey36: '#ffebbe',
  honey37: '#ffebc3',
  indigo1: '#eeeaff',
  jade1: '#178878',
  jade2: '#8fd5c7',
  jade3: '#b9f6eb',
  jade4: '#baf5d9',
  jade5: '#dbf7ec',
  lagoon1: '#315153',
  lagoon2: '#26716b',
  lagoon3: '#396066',
  lagoon4: '#407875',
  lagoon5: '#39b5b7',
  lagoon6: '#5bbec2',
  lagoon7: '#57ced5',
  lagoon8: '#67bdc7',
  lagoon9: '#a2dfdd',
  lagoon10: '#83ffff',
  lagoon11: '#85fcff',
  lagoon12: '#a2ffff',
  lagoon13: '#b3edee',
  lagoon14: '#d4ffff',
  leaf1: '#3c592a',
  leaf2: '#506732',
  leaf3: '#456c34',
  leaf4: '#57782d',
  leaf5: '#486f39',
  leaf6: '#547632',
  leaf7: '#507639',
  leaf8: '#587a35',
  leaf9: '#597838',
  leaf10: '#5c842e',
  leaf11: '#5c8435',
  leaf12: '#638245',
  leaf13: '#538542',
  leaf14: '#6c9139',
  leaf15: '#66913b',
  leaf16: '#7caa45',
  leaf17: '#85bf34',
  leaf18: '#78ae48',
  moss1: '#637e39',
  moss2: '#678832',
  moss3: '#718338',
  moss4: '#749333',
  moss5: '#81903d',
  moss6: '#74963a',
  moss7: '#73953d',
  moss8: '#78ac29',
  moss9: '#89a338',
  moss10: '#89a13d',
  moss11: '#809748',
  moss12: '#80a241',
  moss13: '#7caa3b',
  moss14: '#83ac39',
  moss15: '#9ab536',
  moss16: '#9bad3e',
  moss17: '#90ad42',
  moss18: '#99ad42',
  moss19: '#a5b937',
  moss20: '#91af42',
  moss21: '#89bf36',
  moss22: '#97bd39',
  moss23: '#96b349',
  moss24: '#a0ad51',
  moss25: '#aab94e',
  moss26: '#afc54d',
  moss27: '#afc94a',
  moss28: '#b3c94d',
  moss29: '#afc850',
  moss30: '#c0dd54',
  oak1: '#473729',
  oak2: '#47382c',
  oak3: '#563821',
  oak4: '#504032',
  oak5: '#584535',
  oak6: '#53473c',
  oak7: '#594739',
  oak8: '#635040',
  oak9: '#635041',
  oak10: '#645649',
  oak11: '#72533b',
  oak12: '#775b45',
  oak13: '#705e50',
  oak14: '#786049',
  oak15: '#746351',
  oak16: '#796759',
  oak17: '#806956',
  oak18: '#9e6d39',
  oak19: '#816b58',
  oak20: '#a56734',
  oak21: '#906f51',
  oak22: '#8a7058',
  oak23: '#87725c',
  oak24: '#96795a',
  oak25: '#9d7553',
  oak26: '#8f7963',
  oak27: '#b07942',
  oak28: '#b37443',
  oak29: '#b67741',
  oak30: '#927c66',
  oak31: '#b37b46',
  oak32: '#97806a',
  oak33: '#95806d',
  oak34: '#96806c',
  oak35: '#bc7b46',
  oak36: '#c27c40',
  oak37: '#ad8057',
  oak38: '#9c816b',
  oak39: '#c58242',
  oak40: '#a9815f',
  oak41: '#c08049',
  oak42: '#ae8560',
  oak43: '#af845f',
  oak44: '#c5894a',
  oak45: '#a2876e',
  oak46: '#ad8663',
  oak47: '#a8896d',
  oak48: '#ae8767',
  oak49: '#b18b6c',
  oak50: '#cc8b54',
  oak51: '#ab937a',
  oak52: '#c69665',
  oak53: '#b49778',
  oak54: '#d49258',
  oak55: '#ad9580',
  oak56: '#d7985a',
  oak57: '#c19672',
  oak58: '#d59b5e',
  oak59: '#ee9446',
  oak60: '#c09a77',
  oak61: '#b69c82',
  oak62: '#db9960',
  oak63: '#c89f75',
  oak64: '#d59969',
  oak65: '#cc9c73',
  oak66: '#c3a181',
  oak67: '#d3a079',
  oak68: '#d3a37b',
  oak69: '#c7a989',
  oak70: '#d3a67e',
  oak71: '#cca885',
  oak72: '#cfac87',
  oak73: '#d5ae86',
  oak74: '#e0af7e',
  oak75: '#dcb088',
  orchid1: '#733d83',
  orchid2: '#db9bf3',
  rose1: '#ff70b0',
  rose2: '#ff86a1',
  rose3: '#ff91a7',
  rose4: '#ffa1be',
  sand1: '#483f35',
  sand2: '#736554',
  sand3: '#80664a',
  sand4: '#937042',
  sand5: '#a46d31',
  sand6: '#a57b43',
  sand7: '#b78235',
  sand8: '#957858',
  sand9: '#8c7963',
  sand10: '#b67c39',
  sand11: '#8e7c65',
  sand12: '#b08a53',
  sand13: '#b58b51',
  sand14: '#ba8a4c',
  sand15: '#e38a23',
  sand16: '#b68856',
  sand17: '#c08e52',
  sand18: '#ae8b65',
  sand19: '#d69540',
  sand20: '#d9993e',
  sand21: '#b09267',
  sand22: '#d1974d',
  sand23: '#b5976a',
  sand24: '#d79648',
  sand25: '#b39776',
  sand26: '#b1987b',
  sand27: '#c19c6b',
  sand28: '#b99b79',
  sand29: '#b49e80',
  sand30: '#c7a374',
  sand31: '#c7ab88',
  sand32: '#d5ad7a',
  sand33: '#c8ad88',
  sand34: '#d2b78f',
  sand35: '#d9b68a',
  sand36: '#dfb585',
  sand37: '#e3b881',
  sand38: '#d5b694',
  sand39: '#d6b994',
  sand40: '#edc286',
  sand41: '#dabd9c',
  sand42: '#e9c28f',
  sand43: '#e9c9a2',
  sky1: '#34505b',
  sky2: '#325763',
  sky3: '#3655a2',
  sky4: '#4879a1',
  sky5: '#68cced',
  sky6: '#97dfff',
  sky7: '#b8d6ea',
  sky8: '#def1ff',
  slate1: '#352e31',
  slate2: '#413b38',
  slate3: '#453536',
  slate4: '#463a37',
  slate5: '#53483e',
  slate6: '#564642',
  slate7: '#524e48',
  slate8: '#49545d',
  slate9: '#63594e',
  slate10: '#656552',
  slate11: '#685a50',
  slate12: '#577572',
  slate13: '#76605b',
  slate14: '#75665e',
  slate15: '#79695e',
  slate16: '#807366',
  slate17: '#856e64',
  slate18: '#887666',
  slate19: '#897468',
  slate20: '#8a7867',
  slate21: '#958173',
  slate22: '#978f73',
  slate23: '#948278',
  slate24: '#85968a',
  slate25: '#9aadb0',
  slate26: '#ffffff',
  straw1: '#91923e',
  straw2: '#c7c94d',
  straw3: '#fff27c',
  straw4: '#fff998',
};

export const PALETTE = {
  islandTones,
  ...families,
  /** E23.7.1.3: night finds: a glowing plant's stems and buds, night salvage's scraps and its glint */
  /** #984: the maker's notes in the park (the fountain's tag, the workbench, the shed door): old paper, his ink, the string */
  makerNote: { paper: '#efe3c4', tag: '#d9b878', ink: '#3b352e', string: '#7a5a3a' },
  /**
   * #782: Bloombot's house, level by level (the patched Shed, the Cottage, the two-storey House, the Home) and its
   * inside: warm planks and plaster, a tin, tile or slate roof, painted doors and shutters, glass that glows at dusk.
   */
  house: {
    plank: '#b07c52', plankLight: '#c99a6c', plankDark: '#7d5a3e', patch: '#d2ad7e', beam: '#6a4c35',
    tin: '#8b949a', tinDark: '#6f777d', tile: '#c46a46', tileDark: '#a5573a', slate: '#6c7880', slateDark: '#58636a',
    plaster: '#efe6d4', plasterShade: '#ddd2bd', stone: '#bdb3a2', stoneDark: '#9d9384', brick: '#a8573c',
    door: '#5f8a6a', doorHome: '#3f6f8f', shutter: '#7aa287', trim: '#f6f0e2', glass: '#bfe0e8', glassGlow: '#ffd98a',
    step: '#b9b0a2', lamp: '#ffe2a0', fence: '#f2ede2', fencePost: '#d9d1c0', gardenSoil: '#6a5440',
    floor: ['#c79a6b', '#bd8f61', '#cfa476'], floorGap: '#8d6a4b', wallIn: '#f1e7d2', wallInShade: '#e2d5bb', skirting: '#a0784f',
    iron: '#4b4741', ironDark: '#33302d', copper: '#c9824a', fire: '#ffae5a', tileWhite: '#ece6da', cloth: '#d98a7a', veg: '#e8a13a',
    // #859: the Home's fireplace: its soot-dark firebox, the coals glowing under the logs, the flames (a deep orange-red
    // tongue round a gold core, saturated so their glow keeps its hue), the candles' little flames; the hearth's stone
    soot: '#2f2926', ember: '#b8321a', emberHot: '#e0561e', flameOuter: '#e2521a', flameCore: '#f5a623', flame: '#ffc04a', hearth: '#b4aa9a',
    rug: '#c86f5a', rugEdge: '#efd9a8', rugBlue: '#6f8fb0', rugGreen: '#8fae7a', doormat: '#b98a52', doormatDark: '#8a6238', blanket: '#7fa7c9', pillow: '#f6f1e6', bedWood: '#9c6d45', chestBand: '#6d6457',
    shelf: '#a7774c', desk: '#9a6a40', book: ['#c8574a', '#4f86a8', '#e1b54a', '#6f9a5a'], paper: '#f3ead2',
    apron: '#5e8f4a', apronEdge: '#4d7a3c', rail: '#e8dcc4',
  },
  /**
   * #842: decorations made for a room (rendering/DecorArt), in the room's own woods (PALETTE.house) plus soft
   * furnishings: a rust armchair with cream cushions, a sage coat, a brass knob.
   */
  furnish: {
    fabric: '#c7795e', fabricDark: '#a35f48', cushion: '#f3e6cc', seat: '#d9a35f', coat: '#6f9a7c', hat: '#5b4a3a',
    brass: '#c9a14a', cloth: '#efe4cc', clothEdge: '#c86f5a', plate: '#f6f1e6', iron: '#4b4741',
    // #851: rugs (a few colours), lamp shades, pots, cushions, the clock
    rugGreen: '#8fae7a', rugGreenEdge: '#e9dfc3', rugBlue: '#5f86a8', rugBlueEdge: '#e8d3a0', rugRed: '#b4533f', rugCream: '#efdfbd',
    rugGold: '#d9a648', rugTeal: '#3f8a86', shade: '#efe2c2', pot: '#c06b45', potRim: '#d98a5c', potWhite: '#e9e3d6', soil: '#5f4733',
    cushions: ['#c86f5a', '#7fa7c9', '#e1b54a', '#8fae7a'] as string[], clockWood: '#7d5a3e', clockFace: '#f6f0e2',
  },
  /** The Clock Tower's broken glass (MachineVisuals clockGlass): pale pieces in the rim, dark cracks, bits on the steps. */
  clockGlass: { pieces: '#bfe0e8', cracks: '#2f2926', fallen: '#cfe8ee' },
  /** #981: the Great Greenhouse's hinged side panes (GreenhouseVents): cream frames, pale glass, the lit inside through the gap */
  greenhouseVent: { frame: '#efe4c8', glass: '#a9d3d6', insideTop: '#1c3833', insideFoot: '#27492c', leaf: '#3f7a37', leafLight: '#79b052' },
  /** #981: the Heart Seed's tin (HeartSeedTin): old brass, a painted green band, a pale leaf on the lid */
  heartSeedTin: { brass: '#c9a35c', brassDark: '#8f6f37', band: '#4f7f5a', leaf: '#e9e0bd', seed: '#7a5232' },
  // #981: the Sky Observatory's telescope (rendering/ObservatoryDome): an old brass tube, dark bands, pale glass
  observatoryScope: { brass: '#c9a35c', dark: '#4a4038', glass: '#a8d4e0' },
  // #981: Vega's glow-worms in the grass on Observatory Hill (rendering/GlowWorms)
  glowWorm: '#c8ff6a',
  // #981: the Star Lens (rendering/StarLens): pale ground glass in a brass ring, wrapped in a cream cloth
  starLens: { glass: '#b9dde6', glint: '#f4fbff', brass: '#c9a35c', brassDark: '#8f6f37', cloth: '#ece2cc', clothFold: '#cdbf9f' },
  /**
   * #981: Spire Heights' towers (SpireTowers): weathered concrete floor bands and piers, dusty blue-grey glass (a few
   * panes gone dark), a steel lift shaft with a cream-and-brass car whose lamp lights once the lifts run; terracotta
   * planters on the balconies, dry earth and dead stalks until Atlas has the Clay, then green and in flower; swallows.
   */
  spireTower: {
    concrete: '#b9b2a6', concreteShade: '#948d82', grime: '#7d776d',
    glass: '#8aa6b4', glassDust: '#a3b1b3', glassDark: '#45535b', mullion: '#a49c90',
    steel: '#59606a', car: '#efe3c6', carShade: '#c9b68c', brass: '#c9a35c', lamp: '#ffd98a',
    planter: '#b86a45', planterShade: '#8e4f33', earth: '#6e5640', stalk: '#8c7a58',
    leaf: '#5f9a48', leafDark: '#467a37', bloom: ['#e8607a', '#f2c94c', '#f4f1e8', '#b98ad6'],
    swallow: '#24345a', swallowBelly: '#f1ece2', swallowThroat: '#b5473a',
  },
  /**
   * #981: Atlas's yard on the avenue (AtlasYard): a worn granite kerb, the fallen block (a squared stone off the
   * skybridge, its broken face lighter), an old bench of weathered slats on iron ends
   */
  atlasYard: { kerb: '#a8a39a', kerbShade: '#86817a', block: '#b5ad9e', blockShade: '#8e877a', blockBroken: '#d2cabb', slat: '#9a7a55', slatShade: '#7a5f41', iron: '#3f4347' },
  /**
   * #981: Fern's cold frame (ColdFrame): white-painted timber gone grey at the edges, misty glass with one cracked pane,
   * tomato plants inside (yellow flowers, then the fruit: green, ripening red)
   */
  coldFrame: { wood: '#a87a4e', woodShade: '#76543a', soil: '#5a4231', glass: '#e8f6f8', crack: '#2e2d2a', leaf: '#4f8a3c', leafLight: '#79ad52', stem: '#5f7d39', flower: '#f2d23e', fruitGreen: '#86ad45', fruitRed: '#d9442c' },
  /**
   * #843: the pieces hung on the house's walls (rendering/WallArt): wooden and brass frames, a cream mount, curtains and
   * pennant felt (their painted textures are tinted these), a trailing plant, warm bulbs.
   */
  walls: {
    frame: '#8a603f', frameDark: '#5f4330', mount: '#f4ecdc', brass: '#c9a14a', mirror: '#d9eef2', mirrorShine: '#ffffff',
    curtain: '#e6b7a3', curtainBand: '#c86f5a', felt: '#e9dfcf', stick: '#9a6b3f', shelf: '#a7774c', jar: '#bfe0e8', pot: '#c06b45',
    soil: '#5f4733', leaf: ['#5d8f4e', '#76a85c', '#4d7a43'] as string[], cord: '#d9c7a3', wire: '#3b3a37', bulb: '#ffe7a8',
    clockRim: '#7d5a3e', clockFace: '#f6f0e2', clockHand: '#33302d', book: ['#c8574a', '#4f86a8', '#e1b54a'] as string[],
  },
  /**
   * #830: the seasons (rendering/SeasonLook). `grass`: the colour green grass, lawns, shrubs and leaves drift toward in
   * each season (summer is the world's own green). `autumn`: deciduous leaves turning gold, orange and russet. `blossom`:
   * spring's soft pink and white blossom. `frost`: winter's frost and light snow; `snow`: falling snowflakes.
   */
  season: {
    grass: { spring: '#9ccf5a', summer: '#6fa84a', autumn: '#b5a24c', winter: '#9fae96' },
    autumn: ['#e0a93a', '#d9772e', '#b8452c'],
    /** the last brown leaves hanging on in winter */
    withered: '#8c6a45',
    blossom: ['#f6b9cf', '#fbeef2'],
    frost: '#e9f1f6',
    /** #830: the cool blue in the hollows between lumps of lying snow */
    snowShade: '#b9cce2',
    snow: '#f4f8fb',
  },
  /**
   * #787: a region's works (ChunkRenderer `works`): a cabinet, winch, power feed or dome motor (power), a drinking
   * fountain, inlet or watering channel (water), clockwork or a lift's winding gear (drones). Dark: dull metal, an
   * unlit lamp, a dry bed, rust and dust. Running: a warm lamp, clear water, bright brass, a mint status light.
   */
  works: { cabinet: '#5d6770', cabinetLit: '#6f8a8f', door: '#4c545b', lampOff: '#4a4640', lampOn: '#ffd56a', statusOff: '#7a3f36', statusOn: '#7cf7c8', cable: '#3f4246', rust: '#8a5a40', dust: '#a89f92', brass: '#c9a14a', steelClean: '#9aa4ad', bedDry: '#9a8a70', crack: '#6b5d4c', water: '#4cc3ea', waterHi: '#9fe3f5', moss: '#7fb35a', crystalOff: '#6e7a80', crystalOn: '#7cf7c8' },
  /** E23.7.2.2: the house's radio (the forecast) */
  radio: { crate: '#9a7652', body: '#c9a074', grille: '#4b4741', dial: '#f3e2b8', dialGlow: '#ffcf7a' },
  /** #783: the workbench beside the house, drawn by hand when its model isn't loaded (as the model: a warm top, cream legs) */
  workbench: { top: '#b4703f', edge: '#8e5530', leg: '#e2d6bc', foot: '#6b4a2c', rack: '#9a6238', iron: '#4b4741', handle: '#c9a14a' },
  /** #628: the little tools and things Bloombot holds while it works (BotProps) */
  botProps: { metal: '#8d949b', metalDark: '#5d646b', wood: '#9a6b3f', cloth: '#b89c72', basket: '#c99a55', can: '#5fa8a0', brass: '#c9a14a', paper: '#f3ead2', stem: '#5c9a4c', petal: '#f39ab4', core: '#ffd25a', shell: '#f2c6b0', fruit: '#e0573f', glow: '#94ff6e' },
  /** #627: Sun soak's solar panel on Bloombot's pack: dark blue glass */
  botSolar: { diffuse: '#1d2f5c', specular: '#9fb8ff', emissive: '#2a4a9a' },
  /** #629: the turntable: the part in focus glows warm, and the next level's ghost is pale mint */
  botGlowFocus: '#ffd27a',
  botGhost: '#bff5d8',
  nightFind: { stem: '#4f7d5a', bud: '#c8ffe6', budGlow: '#7dffd0', scrap: '#8a8f96', glint: '#fff2c8', glintGlow: '#ffd98a', dewStem: '#d9d2c2', dewCap: '#9fb7c9', dewDrop: '#e8f6ff', glass: '#bfe3ef', moth: '#e9e4d8', mothBody: '#c4b59a' },
  /**
   * P7-E30 (#743, #745, #758): relief and wasteland. Weathered boulders and moss for Saltwind's stepped walls; the
   * showcase fall's rill, lip and wet face; cracked dead earth, broken path pieces and derelict clean-energy debris
   * (a toppled panel, a snapped pole); the dead beach's wrack, rope ends and planks. All dull and desaturated.
   */
  terrain: {
    rock: ['#958a79', '#857b6c', '#a89d8a'],
    rockDark: '#6f6a61',
    moss: ['#6d8a4b', '#7e9956', '#5f7a43'],
    mossDry: '#8a8762',
    wetFace: '#615d55',
    rillBed: '#77725f',
    dryBed: '#a19480',
    lip: '#d2c9b6',
    crack: '#5e5650',
    crackDeep: '#45403b',
    pathPiece: ['#b8afa0', '#a69d8f', '#c2baab'],
    panelGlass: '#2e3b52',
    panelCracked: '#56657a',
    panelFrame: '#8e908c',
    pole: '#7c7e7b',
    poleRust: '#875b3e',
    wire: '#302d2a',
    wrack: ['#5f5b40', '#6b6447'],
    rope: '#9f8b63',
    plank: ['#8a7a63', '#7a6c58'],
  },
  // ───── legacy names (pre-Look 2), kept as aliases ─────
  concrete: ['#9a9286', '#8f877b', '#a39b8f', '#958d81'],
  concreteDark: '#6b6358',
  crack: '#4a433b',
  debris: '#7a7166',
  weed: lawn.weed,
  soil: soil.base,
  soilDark: soil.dark,
  moss: lawn.moss,
  grass: lawn.tones,
  grassTuft: lawn.tuft,
  flower: flowers.mix,
  flowerCore: flowers.core,
  stem: flowers.stem,
  shrub: leaf.shrub,
  trunk: wood.trunk,
  white: '#f4f1ea',
  whiteWarm: plastic.warm,
  shell: plastic.shell,
  shellLow: plastic.shellLow,
  panel: solar.panel,
  panelGlint: solar.glint,
  gold: trim.gold,
  glass: aqua.glass,
  water: aqua.water,
  darkFace: plastic.face,
  eyeCyan: glow.eye,
  /** Restoration effects stay green against grass. The charged visor shares this green. Echo rings use cyan. */
  botGlow: '#94ff6e',
  botLight: '#2df5ff',
  botPulse: '#e2ffb4',
  leafFin: '#a5d94d',
  leafVein: '#589d32',
  facadeGrey: building.facade,
  facadeDark: building.facadeDark,
  window: building.window,
  windowLit: building.windowLit,
  parapet: building.parapet,
  parapetClean: building.parapetClean,
  vent: metal.vent,
  rust: metal.rust,
  coreDormant: core.dormant,
  coreGlow: core.glow,
  cat: fauna.cat,
  catRed: fauna.catRed,
  pink: '#ff8fbf',
  bridge: sky.bridge,
  // Look 3 (#105) surfaces, foliage and props. Flat keys the Look 3 builders read; where a Look 2 swatch fits they point at it.
  /** E16 turf by stage (index 1 Restored … 4 Radiant), three shades each */
  stageGrass: lawn.stage,
  /** grass blades by stage (0 dead weeds … 4 Radiant): base and tip */
  bladeBase: ['#646a44', lawn.youngTuft[0], lawn.tuft[2], lawn.tuft[0], lawn.tuft[1]],
  bladeTip: [lawn.weedDry, lawn.youngTuftTip[0], lawn.tuftTip[0], lawn.tuftTip[1], lawn.dryTip],
  flowerDaisy: [flowers.white, flowers.pastelYellow, flowers.pastelPink],
  flowerCosmos: [flowers.pink, flowers.magenta, flowers.blush, flowers.orange],
  flowerLavender: [flowers.lavender, flowers.lavenderDeep, flowers.purple],
  flowerSunflower: [flowers.sunflower, flowers.yellow],
  flowerWild: [flowers.white, flowers.yellow, flowers.blue, flowers.rose],
  flowerCentre: flowers.core,
  /** P7-E28 (#714): shoreline reeds and rushes: blade base, tip, and the brown seed heads */
  reed: ['#3f6b2e', '#8fae5a'],
  reedHead: '#6e4a2a',
  /** P7-E28: restored beach sand (clean, pale and warmer than the greyed dead sand, so the change reads) and its wet band */
  beachSand: ['#fbe6ac', '#f8e1a2', '#fdeab8'],
  beachWet: '#bfa57a',
  /** P7-E28: rounded wet bank stones (darker than the dry rock) */
  wetStone: ['#7d7a70', '#8d8a7d'],
  sunflowerDisc: flowers.sunflowerCore,
  bud: '#5aa045',
  stemDark: '#2f6e2b',
  stemLeaf: leaf.stalk,
  stemLeafLight: leaf.light,
  /** leafy shrubs: base, lit, shade */
  shrubLeaf: [leaf.shrub[2], leaf.shrubTip, '#183f1c'],
  bougainvillea: ['#e0479e', '#ff7eb6', '#ff9fd0', '#f45d8a'],
  twig: ['#6b4a32', '#7d5a3c'],
  /** ivy: stem, leaf, leaf tip (dry: the same, dead) */
  vine: ['#4e7a34', '#468f2d', '#82ce3b'],
  vineDry: ['#6b5a45', '#8f7c4d', '#ac8053'],
  /** #hedge-line: the dead laid hedge round ground Bloombot can't enter yet (bare wood, no leaves) */
  hedge: { bark: '#6e5039', barkDark: '#3f2c20', stake: '#8a6b4d', whip: '#82644a', cane: '#6b4032' },
  /** #hedge-line: the locked forcefield at an entrance: its glow, rim, lock, and the brass posts' gems */
  forcefield: { field: '#3fe06a', rim: '#9dffb0', lock: '#e8ffe8', post: '#c9a14a', gem: '#5dff8a' },
  /** #925: the dig spots for Stone and Sand (rendering/DigSpots): a spoil heap's earth, the beach's soft sand, a spade or pick */
  dig: { earth: '#8a6a4c', earthDark: '#6e533b', sand: '#e3cf9a', sandDark: '#cdb57e', sandShell: '#efe2b8', handle: '#8a6440', blade: '#9aa4ad' },
  vineFlower: ['#ff7eb6', '#ffffff', '#ff9fd0', '#ffd23f'],
  banner: ['#f2b13a', '#f5c04a', '#eaa233'],
  bannerFaded: '#a89a80',
  bannerEmblem: '#fff3d0',
  bannerEmblemFaded: '#c8bea8',
  poleWood: ['#5d4a3a', '#6e5a48'],
  goldDull: '#8f8160',
  lampGlow: '#fff1b8',
  /** #982: Cistern Basin's fog until the basin fills (rendering/BasinFog): its lit top and its shaded foot */
  basinFog: { lit: '#d9d6cf', shade: '#9a9a98' },
  /** #982: the warm halo over a page post the story points at (rendering/PostGlow) */
  postGlow: '#ffd27a',
  brass: trim.brass,
  paveAlive: paving.slabs,
  paveDead: ground.dead.paving,
  paveSwept: ['#b4b1a8', '#aaa79e', '#bdbab1'],
  /** grout / dirt between slabs: restored, dead */
  grout: ['#c4b394', '#5f5b52'],
  stoneCream: stone.cream,
  stoneCreamTop: stone.bright,
  stoneDead: stone.dark,
  soilDry: '#9a8466',
  railJade: '#216566',
  railPatina: '#475656',
  railGold: '#efb84f',
  railAmber: '#ffab32',
  railRust: '#8f5434',
  railCopper: '#b97a4a',
  /** parapet wall: restored, dead, dead coping */
  parapetWall: ['#e6dcc8', '#8f8a80', '#a19c91'],
  woodPlank: wood.mid,
  woodDead: '#7d6a55',
  terracotta: '#c76b45',
  terracottaDead: '#9a6a52',
  acUnit: ['#e9e4d8', '#a7a49c'],
  grille: '#3a3f45',
  bricks: ['#a8573c', '#b5654a', '#93503a'],
  /** rubble shades, then light and dark */
  rubble: ['#8f8d86', '#7d7b74', '#9a9890', '#b4b1a8', '#5f5c55'],
  ventMetal: ['#c9c4b8', '#7d7a73'],
  stoneBlock: ['#d9d1c0', '#9a9890'],
  mossLight: '#a5c86a',
  mossDark: '#5a7f3f',
  lanternMetal: metal.dark,
  catShade: '#d9d6cf',
  catEar: '#ffc1dc',
  mural: ['#a5d94d', '#7fb35a', '#e8ba40', '#cfe6a0'],
  rock: '#a7a39a',
  rockMoss: '#7fb35a',
  radiantGlow: '#fff1b8',
  bee: '#f2b630',
  hoverfly: '#d98a2b',
  insectDark: '#2b2620',
  /** E23.2.2.2: the hummingbird hawk-moth rare plants draw */
  mothBody: '#9a6a3e',
  mothWing: '#e0a24a',
  /** E23.2.2.3: the reveal ripple's ring, and the warmer ring on a journal page it found */
  ripple: '#dcffc2',
  ripplePage: '#fff3c4',
  /** E23.2.2.3: a revealed buried find: freshly turned earth */
  turnedEarth: '#7b5134',
  turnedEarthDark: '#5d3b25',
  insectWing: '#eef6ff',
  leafDrift: ['#a8743c', '#8f9a3a', '#c98f3c'],
  petalFall: ['#ffd1e6', '#ffffff', '#ffb3d1'],
  birchEye: '#3f3831',
  /** cherry blossom clumps: base, light, dark */
  treeBlossom: ['#f3e8eb', '#f7f7f7', '#e0b8c7'],
  /** leaves that fall from each species' crown (Pollinators); pines drop nothing */
  treeLeafFall: {
    oak: ['#6ea83a', '#a8b83f', '#c98f3c'],
    birch: ['#b8cf4a', '#e0c24a', '#9cc23f'],
    willow: ['#8fbf4a', '#b5cf62', '#c7b85a'],
  } as Record<string, string[]>,
  // Look 3.12 machines
  orbLit: '#b6ffe0',
  orbDark: '#3f6b4a',
  panelBoostGlow: '#ffd56a',
  machineMetal: '#b7bcc3',
  panelGrid: '#d6dfeb',
  waterGlow: '#2aa6d6',
  gemSolar: '#ffd34d',
  gemWater: '#6fe3ff',
  gemGarden: '#ff9ccf',
  gemDrone: '#8ff0c2',
  bloomPink: '#ffb3d9',
  bloomCream: '#fff2a8',
  scaffold: wood.light,
  scaffoldRail: wood.pale,
  sunflowerGlow: '#ffcf4a',
  seedFace: metal.bronze,
  treeOrb: '#fff3b0',
  lanternGlow: '#ffe27a',
  waterSwirl: '#bff6ff',
  waterSwirlGlow: '#7fe8ff',
  waterBubble: '#e6fbff',
  relayGlow: '#9ff7ff',
  canopyTop: leaf.bright,
  coreCrystalDormant: metal.steel,
  emissiveOff: pure.black,
  fountainStone: '#8f8b82',
  gaugeDormant: metal.slate,
  basinDark: '#4a463f',
  cisternStone: '#8a8478',
  cisternBand: '#7a6553',
  cisternDark: metal.drain,
  elderBark: '#7d6a58',
  elderCrystal: '#55604f',
  elderGround: '#6b6156',
  gardenWaterGlow: '#1a6f8a',
  lilyPad: leaf.mid,
  bloomPale: '#fff6c2',
  mist: '#d8f4ff',
  /**
   * #785: fruit trees. Unripe fruit (pale and deep green), each tree's ripe colour (a red apple, an orange apricot, a
   * rosy plum: all far from the leaves, so a ripe tree shows from a distance), the blossom, the stalks, and the mulch
   * ring round the trunk.
   */
  orchard: {
    unripe: '#8fc24e',
    unripeDark: '#5f8f34',
    /** half way: the green warms to a golden blush before the ripe colour comes in (never a muddy brown) */
    turning: '#e6c443',
    /** each fruit's ripe colour (data/fruit), all far from the leaves */
    ripe: { apple: '#e2433a', pear: '#d6b33a', peach: '#f2814a', lemon: '#f7dd2e' } as Record<string, string>,
    /** a ripe pear's russet blush and a peach's red cheek, on the sunny side */
    blush: { apple: '#c9302f', pear: '#c98a3a', peach: '#e0513f', lemon: '#f2c21e' } as Record<string, string>,
    ripeLight: '#ffd0a8',
    /** spring blossom: pink petals (a few shades), paler where they meet the golden heart, and pink buds */
    blossom: ['#ffbfcf', '#ffcfdb', '#fbaec3'] as string[],
    blossomCentre: '#fff1f4',
    blossomHeart: '#f5bd3a',
    bud: '#f59fb8',
    /** the bright fresh green its leaves are lifted toward */
    leafLight: '#a8d95a',
    stalk: '#6b5a33',
    mulch: '#5a3e2b',
    /** the river stones round its bed: warm grey and beige */
    stone: ['#dcc9a6', '#cbb692', '#e5d6b8', '#c1ab88'] as string[],
  },
  /** Tide sketches: the pencil's graphite */
  sketchPencil: '#352f29',
};

// ───── colour helpers (pure) ─────

const hexCache = new Map<string, string>();
/** Mixes two #rrggbb colours in sRGB, k in 0–1 (quantised to 1/16 so vertex-colour caches stay small). */
export function mixHex(a: string, b: string, k: number): string {
  const q = Math.round(Math.max(0, Math.min(1, k)) * 16);
  if (q === 0) return a;
  if (q === 16) return b;
  const key = a + b + q;
  let out = hexCache.get(key);
  if (!out) {
    const A = parseInt(a.slice(1, 7), 16);
    const B = parseInt(b.slice(1, 7), 16);
    const ch = (sh: number) => Math.round(((A >> sh) & 255) + ((((B >> sh) & 255) - ((A >> sh) & 255)) * q) / 16);
    out = '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
    hexCache.set(key, out);
  }
  return out;
}

const hash2 = (x: number, z: number, salt: number) => {
  let h = Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 19349663) ^ Math.imul(salt, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};
/** Smooth value noise in 0–1 (bilinear over a hashed lattice, smoothstepped). */
export function valueNoise(x: number, z: number, salt = 0): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(xi, zi, salt);
  const b = hash2(xi + 1, zi, salt);
  const c = hash2(xi, zi + 1, salt);
  const d = hash2(xi + 1, zi + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** #919: a tone list's darkest and lightest colours, the two ends a lawn drifts between. */
const toneEnds = new Map<readonly string[], [string, string]>();
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
};
function stageEnds(tones: readonly string[]): [string, string] {
  let e = toneEnds.get(tones);
  if (!e) {
    const sorted = [...tones].sort((a, b) => lum(a) - lum(b));
    toneEnds.set(tones, (e = [sorted[0], sorted[sorted.length - 1]]));
  }
  return e;
}

/**
 * #919: a lawn's own colour at a world point, from a list of tones (a bloom stage's, or wilted grass): a smooth
 * drift between the list's darkest and lightest over a few squares. It depends on the point only, never on which
 * square it is in, so two squares meeting at a corner or an edge agree there.
 */
export function lawnDrift(tones: readonly string[], x: number, z: number): string {
  const [dark, light] = stageEnds(tones);
  return mixHex(dark, light, valueNoise(x / 3.5 + 0.37, z / 3.5 + 0.61, 11));
}

/** #919: a colour scaled toward black by `k` (0…1; 1 leaves it), unquantised. */
export function darkerHex(hex: string, k: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (sh: number) => Math.max(0, Math.min(255, Math.round(((n >> sh) & 255) * k)));
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

/**
 * #919: `lawnDrift` as linear rgb (0…1) without its 17 steps, for colours given per corner (a vertex colour mixes
 * smoothly between them, so quantising would bring back faint bands).
 */
export function lawnDriftLinear(tones: readonly string[], x: number, z: number): [number, number, number] {
  const [dark, light] = stageEnds(tones);
  const k = Math.max(0, Math.min(1, valueNoise(x / 3.5 + 0.37, z / 3.5 + 0.61, 11)));
  const A = parseInt(dark.slice(1, 7), 16);
  const B = parseInt(light.slice(1, 7), 16);
  const ch = (sh: number) => Math.pow((((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * k) / 255, 2.2);
  return [ch(16), ch(8), ch(0)];
}

/**
 * Look 2.2: the grass colour at a point (x, z) for a bloom stage (1–4). #919: it is a smooth function of world
 * position, so it never steps at a square's edge (a tone picked per square by hash made the lawn a chequerboard
 * seen from above). Three levels of variation, all continuous: the stage's tones drift from darkest to lightest
 * over a few squares, soft large patches (sunlit / shaded lawns, about 7 squares across), and a faint second octave.
 * Shade goes cool and dark (toward `lawn.shadow`), never grey. Called at a square's corner or middle alike.
 */
export function grassTone(stage: number, x: number, z: number): string {
  const base = lawnDrift(lawn.stage[Math.max(1, Math.min(4, stage | 0))], x, z);
  const patch = valueNoise(x / 7, z / 7, 23) * 0.75 + valueNoise(x / 2.5, z / 2.5, 29) * 0.25;
  // 0.5 is neutral; above leans sunlit, below leans into cool shade.
  return patch >= 0.5 ? mixHex(base, lawn.sunlit, (patch - 0.5) * 0.6) : mixHex(base, lawn.shadow, (0.5 - patch) * 0.55);
}

/** Look 2.4: the weighted flower mix: 40% pink (25 hot pink, 15 magenta), 20% white, 20% purple, 15% yellow, 5% orange. */
const FLOWER_WEIGHTS: [string, number][] = [
  [flowers.pink, 0.25],
  [flowers.magenta, 0.15],
  [flowers.white, 0.2],
  [flowers.lavender, 0.12],
  [flowers.purple, 0.08],
  [flowers.yellow, 0.15],
  [flowers.orange, 0.05],
];
/** A flower colour from the weighted mix for u in 0–1. */
export function flowerPick(u: number): string {
  let acc = 0;
  for (const [c, w] of FLOWER_WEIGHTS) {
    acc += w;
    if (u < acc) return c;
  }
  return flowers.pink;
}

/**
 * Look 2.4: the colour of flower clump `c` on the tile at (x, z). Beds read as drifts, not confetti: the main colour
 * comes from low-frequency noise (neighbouring tiles share it, drifts are about five tiles across), and only about one
 * clump in eight takes an accent colour instead.
 */
export function flowerAt(x: number, z: number, c = 0): string {
  if (hash2(x * 3 + c, z * 7 - c, 71) < 0.12) return flowerPick(hash2(x, z, 73 + c));
  // Rank-equalise the noise (value noise bunches around 0.5) so the drift mix keeps the weights.
  const n = valueNoise(x / 5, z / 5, 79);
  const u = n < 0.5 ? 2 * n * n : 1 - 2 * (1 - n) * (1 - n);
  return flowerPick(u);
}

/** The centre colour for a petal colour: yellow on white daisies, dark brown on sunflowers, warm gold otherwise. */
export function flowerCentre(petal: string): string {
  if (petal === flowers.white) return flowers.daisyCore;
  if (petal === flowers.yellow || petal === flowers.sunflower) return flowers.sunflowerCore;
  return flowers.core;
}
