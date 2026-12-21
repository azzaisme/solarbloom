import * as pc from 'playcanvas';
import type { MachineData } from '../core/types';
import { GROUND } from '../core/GameState';
import { CHUNK } from '../core/Hash';
import { chunkKey } from '../core/Grid';
import type { Sim } from '../gameplay/Sim';
import { inSurge } from '../gameplay/PowerEnv';
import { color, glow, mat, PALETTE, uniqueMat } from './Materials';
import { group, shape, type ShapeOpts } from './Shapes';
import { TUNING } from '../data/tuning';
import { POWER } from '../data/power';
import { holoMaterial } from './Hologram';
import { POLE_ARM } from './PowerLines';
import { SLAB_TOP } from './SceneBuilder';
import { ease, type Tweens } from './Tween';
import { foliageMaterial, FoliageBuilder, treeMesh } from './Foliage';
import { flowerGeo, leafyShrubGeo, type FlowerSpecies } from './Flora';
import { ISLAND_GEN } from '../core/OldCityLayout';
import { giantGeo, type GiantStage } from './GiantTreeGen';
import { treeGeo } from './TreeGen';
import { machineRunning } from './FaunaPlan';
import { arcPath, ball, bezier, dome, latheAuto, matOf, part, rbox, rcyl, ring, setMat, tube } from './MachineParts';
import { cultivatorDock } from './CultivatorVisuals';
import { batBoxBody, beehiveBody, birdBoxBody, butterflyGardenBody, compostBinBody, digesterBody, fishPondBody, hedgehogHouseBody, mushroomLogBody, orchardBody, wormBinBody } from './FarmBodies';
import { plantId, tankId } from '../gameplay/WaterPipes';
import { oldCityModel, MODELS } from './Models';
import { GreenhouseVents, VENT, type VentOpening } from './GreenhouseVents';
import { DOME, ObservatoryDome } from './ObservatoryDome';
import { brokenGlass, CLOCK_FACE, CLOCK_KEEPER, CLOCK_WAKE_SECONDS, clockGlassBroken, dialTime, fallenGlass, handTurn, LOCK_OPEN_SECONDS, lockLeafAngle, lockOpenFor, lockOpens } from './LandmarkPose';

/** The views that turn machines into holograms (one colour each). */
export type HoloView = 'power' | 'water';

interface MachineView {
  /** E21.6: how full the Old City fountain may get (a trickle at tier 1) */
  fountainCap?: number;
  m: MachineData;
  root: pc.Entity;
  body: pc.Entity;
  spin: pc.Entity[];
  bob: pc.Entity[];
  panel?: pc.Entity[];
  butterflies?: pc.Entity[];
  light?: pc.Entity;
  coreMat?: pc.StandardMaterial;
  coreBase?: pc.StandardMaterial;
  rings?: pc.Entity[];
  orbs?: pc.Entity[];
  /** E23.6.5: the Assembler's moving parts (its press head and gear), kept out of the batch */
  arm?: { head: pc.Entity; gear: pc.Entity; screen: pc.Entity };
  canopy?: pc.Entity;
  /** Mother Tree: the tree itself (the park's own tree geometry, swaying and see-through like every other tree) */
  tree?: pc.Entity;
  /** Reservoir: water surface inside the cistern / garden basin. */
  water?: pc.Entity;
  /** Elder Tree: the dormant bare branches (hidden once its canopy unfolds). */
  bare?: pc.Entity;
  /** Which Core model this is (decides how it wakes). */
  coreKind?: 'crystal' | 'cistern' | 'elder' | 'fountain';
  /** The fountain's dry / flowing parts (see `fountain`). */
  fountain?: FountainFx;
  level: number;
  /** the upgrade levels its extras were built for (Phase 4 E09.6) */
  vkey?: string;
  extras: pc.Entity;
  /** panels built with the model (not upgrade extras): the base panel, plus a Solar Array's two wings */
  basePanels?: number;
  /** Phase 5 E14: a superstructure (its own model, stages and animation; no tier-1 update logic) */
  super?: { stage: number; head?: pc.Entity; spin: pc.Entity[]; bob: pc.Entity[]; glow: pc.Entity[]; scaffold?: pc.Entity };
  /** Phase 5 E13: the floating crown gem of a tier-2 machine */
  crown?: pc.Entity;
  /** joined its region's dynamic batch (after its build animation) */
  batched?: boolean;
  /** Phase 5 E16: really working right now (refreshed twice a second), and when its next active wisp is due */
  running?: boolean;
  wispAt?: number;
  /** E23.3.2.3: a relay's power-pole crossarm (kept when the hand-built model replaces the procedural body) */
  poleArm?: pc.Entity;
  /** E23.3.2: a wind turbine's rotor angle (degrees), turned by its output */
  turn?: number;
  /** E23.3: the status light's own material (it goes dark while the machine has no power, or a pole is tripped) */
  lightOn?: pc.Material;
  /** Look 3.12 Core gazebo: the vines on its arch (dry while dormant), their leaf material, and the flowers */
  vines?: pc.Entity;
  vineMat?: pc.StandardMaterial;
  blooms?: pc.Entity;
  /** Look 3.19: the hand-built model standing in for the procedural body (when loaded) */
  model?: pc.Entity;
  elderStage?: (stage: GiantStage) => void;
  collectors?: pc.Entity[];
  dial?: { hand: pc.GraphNode; minute: boolean; nx: number; nz: number }[];
  /** the Clock Tower's hands while it wakes: 0 at twenty past four, 1 on the game clock (unset: by its state) */
  dialWake?: number;
  /** the Clock Tower's smashed glass (on its faces and on the ground round it), there until Tock's Glass mends it */
  glass?: pc.Entity;
  /** the Sea Lock's two doors (the model's hinged leaves) and its winding gear */
  lockLeaves?: { node: pc.GraphNode; side: 'left' | 'right' }[];
  lockGear?: pc.GraphNode;
  /** how open the Sea Lock's doors are while they swing (unset: by its state, open when awake) */
  lockOpen?: number;
  /** #981: the Great Greenhouse's hinged side panes (drawn over its model), and how open they are while they swing (unset: by its state) */
  vents?: GreenhouseVents;
  ventOpen?: number;
  /** #981: the Sky Observatory's dome and telescope (drawn apart from its model), and how far open while it wakes */
  dome?: ObservatoryDome;
  domeOpen?: number;
  /** Mother Tree: its procedural planter ring (the collar model replaces it), and how far the tree was raised to stand in the collar */
  planter?: pc.Entity;
  treeLift?: number;
}

/**
 * Look 3.19: which hand-built model draws each machine or landmark, and its scale (the models are full size; a
 * machine fits its footprint). Landmarks follow their area's landmark kind. No model: the procedural look stays
 * (solar panels, the Elder Tree and the authored landmarks).
 */
export const MACHINE_MODELS: Record<string, [string, number]> = {
  condenser: ['water-condenser', 0.85],
  pollinator: ['pollinator-garden', 0.55],
  droneHub: ['drone-hub', 1.0],
  reservoirGarden: ['reservoir-basin', 0.55],
  relay: ['bloom-relay', 0.72],
  // E21: the Storage Chest (data/oldcity MODEL_NAMES; a stand-in until the files land)
  chest: ['storage-chest', 1.0],
  // E23.5.2: the planter box (its crop is drawn by CropVisuals)
  planter: ['planter-bed', 0.9],
  // E23.6.4: the supply crate is the old city's crate (the Assembler is built from parts below until its own model)
  crate: ['crate', 0.85],
  // E23.8.3.2: the Grid Battery is drawn (gridBattery below) until E23.10.2's grid-battery model lands; its only
  // stand-in was the Storage Chest, which read as a chest. Add ['grid-battery', 2.0] here with the file.
  // E23.5.3: E23.10's hand-built bin (1 m cube, scaled to its tile) and digester; the procedural bodies stand in
  // until their files are in assets/raw/models/final (MODELS loads whatever is there)
  compostBin: ['compost-bin', 0.82],
  bioDigester: ['bio-digester', 0.8],
  // E23.5.4: E23.10's models, used once their files are in assets/raw/models/final (today they wait in pending/, so
  // the procedural bodies draw them)
  beehive: ['beehive', 0.8],
  mushroomLog: ['mushroom-log', 0.8],
  birdBox: ['bird-box', 0.9],
  batBox: ['bat-box', 0.9],
  hedgehogHouse: ['hedgehog-house', 0.8],
};
/** The Mother Tree's collar model: its scale (the planter fits the procedural ring, radius 0.85) and planter top (model metres). */
const MotherCollar = { scale: 1.12, top: 0.84 };
const LANDMARK_MODELS: Record<string, [string, number]> = {
  fountain: ['dry-fountain', 0.56],
  lock: ['lock-gate', 0.62],
  cistern: ['old-cistern', 0.66],
  crystal: ['rooftop-core', 0.95],
  mast: ['signal-mast', 0.6],
  clock: ['clock-tower', 0.62],
  hall: ['market-hall', 0.46],
  // E21.4: the Old City's own landmarks (data/oldcity MODEL_NAMES; a stand-in until the files land)
  sealock: ['lock-gate', 0.62],
  greenhouse: ['great-greenhouse', 0.5],
  observatory: ['sky-observatory', 0.5],
  // the Spire's own tower (15 m on a 6 x 6 footprint) stands with #352's terraces; the landmark core shows it at half size
  spire: ['solar-spire', 0.5],
};

const orbOn = () => mat(PALETTE.orbLit, { emissive: PALETTE.coreGlow, emissiveIntensity: 1.6 });
const orbOff = () => mat(PALETTE.orbDark, { gloss: 0.6 });
/** E23.4.2: a pump's lamp, running and idle. */
const pumpOn = () => mat(PALETTE.water, { emissive: PALETTE.waterGlow, emissiveIntensity: 1.4 });
const pumpOff = () => mat(PALETTE.orbDark, { gloss: 0.6 });
/** E23.4.2.1: a reservoir tank's heights: its floor, its rim, and its gauge's span. */
const TANK = { floor: 0.14, top: 0.72, gauge0: 0.16, gauge1: 0.66 };
/** E23.3.2: a battery's charge cells (lit mint when full, dark glass when empty). */
const cellOn = () => mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.3 });
const cellOff = () => mat(PALETTE.orbDark, { gloss: 0.6 });
// matte enough to read navy while tilted toward the sun (glossy, it mirrored the sky and read white)
const panelMat = () => mat(PALETTE.panel, { gloss: 0.45, metal: 0 });
// boosted: the cells keep their blue with a warm glow (at 0.6 the gold washed them out to near white inside the cream frame)
const panelBoost = () => mat(PALETTE.panelGlint, { gloss: 0.5, emissive: PALETTE.panelBoostGlow, emissiveIntensity: 0.28 });

/**
 * Look 3.12 machine materials: warm cream ceramic bodies, brushed metal frames, gold trim, dark seams and vents,
 * glowing water. All cached (`mat()`), so machines keep merging into their region batches.
 */
const cream = () => mat(PALETTE.shell, { gloss: 0.45 });
const creamSeam = () => mat(PALETTE.shellLow, { gloss: 0.3 });
const metal = () => mat(PALETTE.machineMetal, { metal: 0.7, gloss: 0.62 });
const darkMetal = () => mat(PALETTE.facadeDark, { metal: 0.6, gloss: 0.5 });
const gold = () => mat(PALETTE.gold, { metal: 0.6, gloss: 0.75 });
const vent = () => mat(PALETTE.darkFace, { gloss: 0.5 });
const cable = () => mat(PALETTE.grille, { gloss: 0.4 });
const gridLine = () => mat(PALETTE.panelGrid, { metal: 0.4, gloss: 0.7 });
const glassMat = () => mat(PALETTE.glass, { opacity: 0.3, gloss: 0.95 });
/** E23.3.2.3: a pole insulator's glaze (a pale celadon, like old ceramic insulators) */
const glazeMat = () => mat(PALETTE.water, { gloss: 0.9 });
const waterGlow = () => mat(PALETTE.water, { emissive: PALETTE.waterGlow, emissiveIntensity: 1.2, gloss: 0.9 });
const leafMat = (i = 0) => mat([PALETTE.shrub[1], PALETTE.leafFin, PALETTE.shrub[0]][i % 3], { gloss: 0.3 });
/** Unit stem / rod (diameter 1, height 1, centred): scale it like the 'cylinder' primitive. */
const rod = () => rcyl(0.5, -0.5, 0.5, 0, 0, 8);
/** Unit cone (diameter 1, height 1, base at -0.5). */
const coneMesh = () => latheAuto('cone', [[0, -0.5], [0.5, -0.5], [0.5, -0.5], [0, 0.5]], 12);

/** Little bolt heads (close-range detail). */
function bolts(parent: pc.Entity, pts: [number, number, number][], size = 0.03, m = darkMetal()) {
  for (const p of pts) part(parent, ball(3, 6), m, { pos: p, scale: [size, size * 0.6, size] });
}

/**
 * A solar panel in the reference's style: a chunky, rounded cream frame around a few large blue cells (the sheet is
 * returned: it swaps material when boosted), a silver cell grid, and small gold caps on the corners.
 */
function solarPanel(parent: pc.Entity, w: number, d: number, cols: number, rows: number, withCaps = true): pc.Entity {
  // the rim scales with the panel, so small upgrade panels keep the same chunky look
  const rim = Math.min(0.075, Math.min(w, d) * 0.11);
  part(parent, rbox(w, 0.06, d, rim * 0.6), cream(), { shadow: true });
  const iw = w - rim * 2, id = d - rim * 2;
  const cells = shape(parent, 'box', panelMat(), { pos: [0, 0.024, 0], scale: [iw, 0.02, id] });
  for (let i = 1; i < cols; i++) shape(parent, 'box', gridLine(), { pos: [-iw / 2 + (iw * i) / cols, 0.035, 0], scale: [0.012, 0.004, id] });
  for (let i = 1; i < rows; i++) shape(parent, 'box', gridLine(), { pos: [0, 0.035, -id / 2 + (id * i) / rows], scale: [iw, 0.004, 0.012] });
  if (withCaps) {
    const c = rim * 0.9;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      part(parent, rbox(c, 0.022, c, c * 0.3), gold(), { pos: [sx * (w / 2 - c / 2 - 0.004), 0.034, sz * (d / 2 - c / 2 - 0.004)] });
  }
  return cells;
}

/** The fountain's two looks: `dry` shows until it wakes, `wet` and `lush` after; `k` is how far it has woken (0–1). */
/** E21.6: the fountain's tier looks: how full a trickle is, and how much the lit and blooming looks glow and grow. */
const FOUNTAIN_LOOK = { trickle: 0.35, litHalo: 1.45, bloomHalo: 1.8, bloomBeds: 1.35, litGlow: 1.7, trimGlow: 0.35 };

interface FountainFx {
  k: number;
  trim: pc.StandardMaterial;
  dry: pc.Entity;
  wet: pc.Entity;
  lush: pc.Entity;
  apron: pc.Entity;
  falls: pc.Entity[];
  ripples: pc.Entity[];
  sparks: pc.Entity[];
  drops: pc.Entity[];
  halo: pc.Entity;
  /** with the hand-built dry model standing in: the procedural parts hidden until it wakes */
  hidden?: pc.Entity[];
}

// Fountain geometry (local units; the model sits on a 2×2 footprint, so radius 1 is the footprint's edge).
const FOUNTAIN = {
  /** basin water: its radius, and the surface height dry (hidden in the stone) and full. Fauna's koi pond matches. */
  waterR: 0.79,
  waterDry: 0.345,
  waterFull: 0.4,
  /** the two falls: from a bowl's rim (r0, y0) out and down to the water below (r1, y1) */
  falls: [
    { n: 10, r0: 0.5, y0: 0.87, r1: 0.6, y1: 0.4 },
    { n: 7, r0: 0.3, y0: 1.21, r1: 0.38, y1: 0.88 },
  ],
  sproutY: 1.4,
};

// Shared meshes the primitives can't give (thin rims, flared bowls, ribbons of falling water). Made once; the cache
// holds its own reference so the engine never frees one that a later fountain needs.
const fxMeshes = new Map<string, pc.Mesh>();
/** A fountain flower bed's planting: the park's own leafy shrubs and flowers, one mesh per corner variant. */
/**
 * The Mother Tree: a Radiant oak from the same generator as the park's trees (close-up detail: leaf clusters), larger
 * than any of them (two variants grown into one for a full crown), with flowers growing in its planter. `scale` is the oak's size, `crown` where its charge orbs
 * hang (height and radius, in the machine's space before the collar lift), `resonance` how much wider each level of
 * Mother Tree Resonance makes it.
 */
const MOTHER = { species: 'oak' as const, variant: 1, scale: 1.85, crown: [1.5, 1.05] as [number, number], resonance: 0.07 };

let motherMeshCache: pc.Mesh | undefined;
function motherMesh(device: pc.GraphicsDevice): pc.Mesh {
  if (motherMeshCache) return motherMeshCache;
  const fb = new FoliageBuilder();
  // Two oaks grown into one, turned apart: a fuller, rounder crown than any single park tree (the trunks overlap).
  fb.add(treeGeo(MOTHER.species, 4, MOTHER.variant, 2), 0, 0, 0, 0, 1);
  fb.add(treeGeo(MOTHER.species, 4, MOTHER.variant + 2, 2), 0, 0, 0, Math.PI * 0.9, 0.92);
  // A ring of flowers in the planter (scaled down with the tree: these sit at the soil, 0.2 up in tree space / scale).
  const kinds: FlowerSpecies[] = ['cosmos', 'daisy', 'lavender', 'wild', 'cosmos', 'daisy', 'wild', 'lavender'];
  const S = MOTHER.scale;
  kinds.forEach((k, i) => {
    const a = (i / kinds.length) * Math.PI * 2 + 0.2;
    const r = (0.5 + (i % 2) * 0.12) / S;
    fb.add(flowerGeo(k, i, true, i, 1), Math.cos(a) * r, 0.01 / S, Math.sin(a) * r, a * 2.3, 0.9 / S);
  });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.1;
    fb.add(leafyShrubGeo(i + 2, 1, i !== 1), (Math.cos(a) * 0.56) / S, 0, (Math.sin(a) * 0.56) / S, a, 0.5 / S);
  }
  motherMeshCache = fb.build(device)!;
  motherMeshCache.incRefCount(); // shared by every Mother Tree, kept for the session
  return motherMeshCache;
}

const bedMeshes = new Map<number, pc.Mesh>();
function bedMesh(device: pc.GraphicsDevice, c: number): pc.Mesh {
  let m = bedMeshes.get(c);
  if (!m) {
    const fb = new FoliageBuilder();
    fb.add(leafyShrubGeo(c + 1, 1, false), -.04, 0, 0, c + .6, .93);
    fb.add(leafyShrubGeo(c, 1, true), 0.01, 0, -0.2, c * 1.9, 0.88);
    fb.add(leafyShrubGeo(c + 2, 1, c % 2 === 0), 0, 0, 0.2, c * 2.7 + 1, 0.81);
    const kinds: FlowerSpecies[] = ['cosmos', 'daisy', 'lavender', 'wild'];
    const spots: [number, number][] = [[-0.14, -0.3], [-0.16, -0.06], [-0.13, 0.12], [-0.15, 0.32], [0.16, 0], [0.14, 0.36], [0.15, -0.38]];
    spots.forEach(([x, z], i) => fb.add(flowerGeo(kinds[(i + c) % kinds.length], i + c, true, i, 1), x * .68, 0, z, i * 1.7 + c, c % 2 ? .86 : .56));
    m = fb.build(device)!;
    m.incRefCount();
    bedMeshes.set(c, m);
  }
  return m;
}

function fxMesh(device: pc.GraphicsDevice, key: string, make: () => pc.Geometry): pc.Mesh {
  let m = fxMeshes.get(key);
  if (!m) {
    m = pc.Mesh.fromGeometry(device, make());
    m.incRefCount();
    fxMeshes.set(key, m);
  }
  return m;
}

/** Eight folded brass sprigs around the outer drum of the dry fountain, in one mesh.
 * The imported stone courses run from 0.095 to 0.337 at radius 0.91 in world units. */
function fountainInlay(): pc.Geometry {
  const g = new pc.Geometry();
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 8; i++) {
    const at = (x: number, y: number, lift: number) => {
      const a = i * Math.PI / 4 + x / 0.91;
      positions.push(Math.sin(a) * (0.912 + lift), y, Math.cos(a) * (0.912 + lift));
    };
    for (const side of [-1, 0, 1]) {
      const start = positions.length / 3;
      const h = side ? 0.093 : 0.164;
      const w = side ? 0.145 : 0;
      // Two gently curved halves meeting in a raised central vein.
      for (let j = 0; j <= 6; j++) {
        const t = j / 6;
        const arch = Math.sin(t * Math.PI);
        const x = side * (0.012 + w * t);
        const y = 0.132 + h * t;
        const half = arch * 0.036;
        at(x - half, y + side * half, 0);
        at(x, y, arch * 0.024);
        at(x + half, y - side * half, 0);
        if (j === 0) continue;
        for (let k = 0; k < 2; k++) {
          const a = start + 3 * (j - 1) + k;
          if (j > 1) indices.push(a, a + 1, a + 3);
          if (j < 6) indices.push(a + 3, a + 1, a + 4);
        }
      }
    }
  }
  g.positions = positions;
  g.indices = indices;
  g.calculateNormals();
  return g;
}

/** `n` ribbons of water arcing from a rim (radius r0, at y = 0) out to radius r1 and down by `drop`. */
function fallsGeometry(n: number, r0: number, r1: number, drop: number): pc.Geometry {
  const S = 5;
  const half = (Math.PI / n) * 0.55;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const base = positions.length / 3;
    for (let j = 0; j <= S; j++) {
      const u = j / S;
      const r = r0 + (r1 - r0) * Math.sqrt(u);
      // the ribbon narrows a little as it falls
      const w = half * (1 - 0.3 * u);
      for (const side of [-1, 1]) {
        positions.push(Math.cos(a + side * w) * r, -drop * u * u, Math.sin(a + side * w) * r);
        normals.push(Math.cos(a) * 0.9, 0.44, Math.sin(a) * 0.9);
      }
      if (j < S) indices.push(base + j * 2, base + j * 2 + 1, base + j * 2 + 2, base + j * 2 + 1, base + j * 2 + 3, base + j * 2 + 2);
    }
  }
  const g = new pc.Geometry();
  g.positions = positions;
  g.normals = normals;
  g.indices = indices;
  return g;
}

/** The clock-tower model's four faces: each one's outward normal (x, z) and its rightward direction (x, z). */
const CLOCK_FACES: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/**
 * The Clock Tower's smashed glass, in the model's own units, for all four faces in one mesh: `pieces` the jagged
 * bits still in the rims (LandmarkPose.brokenGlass), `cracks` the dark lines across them, `fallen` the bits on the
 * ground at the tower's foot (LandmarkPose.fallenGlass).
 */
function clockGlassGeometry(which: 'pieces' | 'cracks' | 'fallen'): pc.Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const tri = (pts: number[][], n: number[]) => {
    const base = positions.length / 3;
    for (const p of pts) positions.push(p[0], p[1], p[2]), normals.push(n[0], n[1], n[2]);
    indices.push(base, base + 1, base + 2);
  };
  if (which === 'fallen') {
    for (const t of fallenGlass()) tri(t.map(([x, z], j) => [x, 0.025 + j * 0.006, z]), [0, 1, 0]);
  } else {
    CLOCK_FACES.forEach(([nx, nz], face) => {
      const out = which === 'pieces' ? CLOCK_FACE.glassOut : CLOCK_FACE.crackOut;
      // a point on this face: `u` along its rightward direction (nz, -nx), `v` up
      const at = (u: number, v: number) => [nx * out + nz * u, CLOCK_FACE.centreY + v, nz * out - nx * u];
      const n = [nx, 0, nz];
      const glass = brokenGlass(face);
      if (which === 'pieces') {
        for (const t of glass.shards) tri(t.map(([u, v]) => at(u, v)), n);
        return;
      }
      const half = 0.007;
      for (const line of glass.cracks) {
        for (let k = 1; k < line.length; k++) {
          const [pu, pv] = line[k - 1], [qu, qv] = line[k];
          const len = Math.hypot(qu - pu, qv - pv) || 1;
          const du = (-(qv - pv) / len) * half, dv = ((qu - pu) / len) * half;
          const a = at(pu - du, pv - dv), b = at(qu - du, qv - dv), c = at(qu + du, qv + dv), d = at(pu + du, pv + dv);
          tri([a, b, c], n);
          tri([a, c, d], n);
        }
      }
    });
  }
  const g = new pc.Geometry();
  g.positions = positions;
  g.normals = normals;
  g.indices = indices;
  return g;
}

function meshShape(parent: pc.Entity, mesh: pc.Mesh, material: pc.Material, o: ShapeOpts = {}): pc.Entity {
  const e = new pc.Entity(o.name ?? 'mesh');
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: o.shadow ?? false, receiveShadows: o.receive ?? true });
  if (o.pos) e.setLocalPosition(o.pos[0], o.pos[1], o.pos[2]);
  if (o.scale !== undefined) {
    if (typeof o.scale === 'number') e.setLocalScale(o.scale, o.scale, o.scale);
    else e.setLocalScale(o.scale[0], o.scale[1], o.scale[2]);
  }
  if (o.rot) e.setLocalEulerAngles(o.rot[0], o.rot[1], o.rot[2]);
  parent.addChild(e);
  return e;
}

/** Procedural low-poly machine models. Visual upgrades (bigger arrays, antennas, flowers) follow upgrade levels. */
export class MachineVisuals {
  sunAt?: pc.Vec3;
  private readonly tracking = new pc.Quat();

  private faceSun(head: pc.Entity) {
    // Local +Y is the collector normal. Stow flat during the night.
    const sun = this.sunAt;
    if (sun) head.setRotation(this.tracking.setFromDirections(pc.Vec3.UP, sun.y > 0 ? sun : pc.Vec3.UP));
  }

  private views = new Map<string, MachineView>();
  private time = 0;
  reducedMotion = false;
  /**
   * Phase 5 E16: a running machine in view gives off a small wisp now and then (sun glints, mist, pollen).
   * Pooled particles (Vfx), at most `wispsPerSecond` across the view; nothing with reduced motion.
   */
  onWisp?: (m: MachineData, at: pc.Vec3) => void;
  wispsPerSecond = 5;
  private wispBudget = 0;
  private runCheck = 0;
  /** Called when a newly built machine "powers on" (for VFX + sound). */
  onActivated?: (m: MachineData, at: pc.Vec3) => void;

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    private tweens: Tweens,
    /** When given, city machines are merged into per-region dynamic batches (draw-call budget). */
    private batcher?: pc.BatchManager,
  ) {}

  /** Region size (tiles) of one machine batch group: a build or upgrade only re-batches its own region. */
  static readonly BATCH_REGION = 64;
  private batchGroups = new Map<string, number>();

  // ───── E23.3.4 / E23.4.5 the Power and Water views: machines become holograms ─────
  /** one channel per view: its shared hologram material, each part shown with it (and the material it had) */
  private holos: Record<HoloView, { mat?: pc.StandardMaterial; parts: Map<pc.MeshInstance, pc.Material>; sig: string; in: number }> = {
    power: { parts: new Map(), sig: '', in: 0 },
    water: { parts: new Map(), sig: '', in: 0 },
  };
  private holoBoost = 1;

  /** Keeps the holograms as bright while a view's dim lowers the exposure (DayNight.boost). */
  setHoloBoost(b: number): void {
    if (Math.abs(b - this.holoBoost) < 0.01) return;
    this.holoBoost = b;
    for (const ch of Object.values(this.holos)) {
      if (!ch.mat) continue;
      ch.mat.emissiveIntensity = POWER.view.holo.glow * b;
      ch.mat.update();
    }
  }

  /**
   * The Power view: the given machines (powered electrical ones) become holograms in pure yellow (the build
   * preview's hologram look, Hologram.ts; the owner's call). Every part's material is swapped for one shared
   * hologram material, so batches still merge; only regions that changed are re-batched. Pass undefined to put every
   * material back. Cheap to call every frame: it re-checks 4× a second, so parts rebuilt meanwhile (an upgrade, a
   * model arriving) pick it up.
   */
  powerHolo(ids: Set<string> | undefined, dt: number): void {
    this.holoView('power', ids, dt);
  }

  /** E23.4.5 the Water view: the given machines (water that runs or is held) become blue holograms, as `powerHolo`. */
  waterHolo(ids: Set<string> | undefined, dt: number): void {
    this.holoView('water', ids, dt);
  }

  /** A view's one hologram material (made on first use), for other parts to wear (the Water view's pipes). */
  holoMat(view: HoloView): pc.StandardMaterial {
    const ch = this.holos[view];
    const V = POWER.view.holo; // one hologram look for both views (the owner's numbers)
    const hex = view === 'power' ? PALETTE.signal.power.machineHolo : PALETTE.signal.water.machineHolo;
    return (ch.mat ??= holoMaterial(hex, V.opacity, V.glow * this.holoBoost, false));
  }

  private holoView(view: HoloView, ids: Set<string> | undefined, dt: number): void {
    const ch = this.holos[view];
    const dirty = new Set<number>();
    const mark = (mi: pc.MeshInstance) => {
      const g = (mi.node as pc.Entity | null)?.render?.batchGroupId;
      if (g !== undefined && g >= 0) dirty.add(g);
    };
    if (!ids) {
      if (!ch.parts.size) return;
      for (const [mi, orig] of ch.parts) {
        if (mi.material === ch.mat) mi.material = orig; // unless something swapped it since
        mark(mi);
      }
      ch.parts.clear();
      ch.sig = '';
    } else {
      const sig = [...ids].sort().join(',');
      ch.in -= dt;
      if (sig === ch.sig && ch.in > 0) return;
      ch.sig = sig;
      ch.in = 0.25;
      const hm = this.holoMat(view);
      const want = new Set<pc.MeshInstance>();
      for (const v of this.views.values()) {
        if (!ids.has(v.m.id)) continue;
        for (const r of v.root.findComponents('render') as pc.RenderComponent[]) {
          for (const mi of r.meshInstances) {
            const cur = mi.material;
            if (!cur) continue;
            want.add(mi);
            if (cur === hm) continue;
            ch.parts.set(mi, cur);
            mi.material = hm;
            mark(mi);
          }
        }
      }
      for (const [mi, orig] of ch.parts) {
        if (want.has(mi)) continue;
        if (mi.material === ch.mat) mi.material = orig;
        ch.parts.delete(mi);
        mark(mi);
      }
    }
    if (this.batcher) for (const g of dirty) this.batcher.markGroupDirty(g);
  }

  private batchGroupFor(m: MachineData): number | undefined {
    if (!this.batcher || m.roofId !== GROUND) return undefined;
    const R = MachineVisuals.BATCH_REGION;
    const key = `${Math.floor(m.x / R)}:${Math.floor(m.z / R)}`;
    let id = this.batchGroups.get(key);
    if (id === undefined) {
      id = this.batcher.addGroup(`machines:${key}`, true, R).id;
      this.batchGroups.set(key, id);
    }
    return id;
  }

  /**
   * Merges a machine's parts into its region's batch. Parts whose material swaps at runtime (solar panels,
   * Mother Tree orbs) and the status light (toggled during builds) stay separate.
   */
  private batch(v: MachineView) {
    const id = this.batchGroupFor(v.m);
    if (id === undefined) return;
    v.batched = true;
    const skip = new Set<pc.Entity>([...(v.panel ?? []), ...(v.orbs ?? []), ...(v.light ? [v.light] : []), ...(v.arm ? [v.arm.head, v.arm.gear, v.arm.screen] : [])]);
    if (v.elderStage && v.canopy) skip.add(v.canopy);
    if (v.vents) skip.add(v.vents.root);
    for (const collector of v.collectors ?? []) skip.add(collector);
    const walk = (e: pc.Entity) => {
      if (skip.has(e) || !e.enabled) return; // Look 3.19: procedural parts hidden under a model stay out
      if (e.render && e.render.batchGroupId !== id) e.render.batchGroupId = id;
      for (const c of e.children) walk(c as pc.Entity);
    };
    walk(v.root);
  }

  worldOf(m: MachineData): [number, number, number] {
    const r = this.sim.grid.roof(m.roofId)!;
    // E21.24: a machine stands on its terrace
    return [r.origin[0] + m.x + m.size / 2, r.origin[1] + r.height + SLAB_TOP + this.sim.grid.groundOffset(m.roofId, m.x, m.z), r.origin[2] + m.z + m.size / 2];
  }

  view(id: string) {
    return this.views.get(id);
  }

  buildAll() {
    if (this.streaming) return; // models are built when the view reaches them (see `stream`)
    for (const m of this.sim.state.machines) this.add(m, false);
  }

  /**
   * City 07 (#8): in the city, machines only have models near the view. A machine's model is about 50
   * entities, so a 1,000-area city (5,000 machines) held 250,000 entities, 2 GB of heap and every landmark's draw
   * calls for ground the player wasn't looking at. Models are built a chunk at a time as the view approaches
   * (nearest first, a few milliseconds per frame) and dropped once it has moved well away.
   */
  streaming = false;
  /** The look a landmark should have when its model streams in (the area's state lives in the simulation). */
  landmarkState?: (m: MachineData) => 'dormant' | 'ready' | 'awake';
  /** Tiles beyond the view where models are built, and the wider band where existing ones are kept. */
  static readonly STREAM_MARGIN = 20;
  static readonly STREAM_KEEP = 44;
  static readonly STREAM_MS = 3;
  private streamKey = '';
  private streamQueue: string[] = [];
  private streamed = false;

  get loadedCount() {
    return this.views.size;
  }

  /** Regions whose machines all have models and have joined their batch. */
  private regionsLoaded = new Set<string>();
  /** The region being built: its machines still to do, and the models built so far (not yet batched). */
  private regionJob?: { key: string; todo: MachineData[]; built: MachineView[] };
  private deferBatch = false;

  /**
   * Machines stream a whole batch region (64×64 tiles) at a time, and a region's models join its batch together,
   * once, when the last one is built. Adding them a chunk at a time made the engine regenerate the region's batches
   * (vertex data, a material clone and a shader per batch) on almost every frame of a pan: 28 ms a frame.
   */
  private stream(view: { x0: number; x1: number; z0: number; z1: number }) {
    const R = MachineVisuals.BATCH_REGION;
    const A = MachineVisuals.STREAM_MARGIN;
    const K = MachineVisuals.STREAM_KEEP;
    const span = (m: number) => [Math.floor((view.x0 - m) / R), Math.floor((view.x1 + m) / R), Math.floor((view.z0 - m) / R), Math.floor((view.z1 + m) / R)];
    const [ax0, ax1, az0, az1] = span(A);
    const [kx0, kx1, kz0, kz1] = span(K);
    const key = `${ax0}|${ax1}|${az0}|${az1}|${kx0}|${kx1}|${kz0}|${kz1}`;
    if (key !== this.streamKey) {
      this.streamKey = key;
      const kept = (rx: number, rz: number) => rx >= kx0 && rx <= kx1 && rz >= kz0 && rz <= kz1;
      // Drop whole regions the view has left well behind (their batch empties in one go).
      for (const [id, v] of this.views) {
        const m = v.m;
        let out: boolean;
        if (m.roofId === GROUND) out = !kept(Math.floor(m.x / R), Math.floor(m.z / R));
        else {
          const [x, , z] = this.worldOf(m);
          out = x < view.x0 - K || x > view.x1 + K || z < view.z0 - K || z > view.z1 + K;
        }
        if (out) {
          v.root.destroy();
          this.views.delete(id);
        }
      }
      for (const k of this.regionsLoaded) {
        const [rx, rz] = k.split(':').map(Number);
        if (!kept(rx, rz)) this.regionsLoaded.delete(k);
      }
      if (this.regionJob) {
        const [rx, rz] = this.regionJob.key.split(':').map(Number);
        if (!kept(rx, rz)) this.regionJob = undefined; // the camera left before it finished
      }
      // machines on rooftop clusters (few, never batched, and not in the ground's chunk index by world position)
      for (const m of this.sim.state.machines) {
        if (m.roofId === GROUND || this.views.has(m.id)) continue;
        const [x, , z] = this.worldOf(m);
        if (x >= view.x0 - A && x <= view.x1 + A && z >= view.z0 - A && z <= view.z1 + A) this.streamIn(m);
      }
      const mx = (view.x0 + view.x1) / 2 / R - 0.5;
      const mz = (view.z0 + view.z1) / 2 / R - 0.5;
      const todo: { key: string; d: number }[] = [];
      for (let rz = az0; rz <= az1; rz++)
        for (let rx = ax0; rx <= ax1; rx++) {
          const k = `${rx}:${rz}`;
          if (!this.regionsLoaded.has(k) && this.regionJob?.key !== k) todo.push({ key: k, d: Math.hypot(rx - mx, rz - mz) });
        }
      todo.sort((a, b) => a.d - b.d);
      this.streamQueue = todo.map((t) => t.key);
    }
    // The first pass (a load) builds everything in view at once; after that, within a small budget per frame.
    const t0 = performance.now();
    for (;;) {
      if (!this.regionJob) {
        const k = this.streamQueue.shift();
        if (k === undefined) break;
        this.regionJob = { key: k, todo: this.regionMachines(k), built: [] };
      }
      const job = this.regionJob;
      while (job.todo.length) {
        const m = job.todo.pop()!;
        if (this.views.has(m.id)) continue;
        this.deferBatch = true;
        this.streamIn(m);
        this.deferBatch = false;
        const v = this.views.get(m.id);
        if (v) job.built.push(v);
        if (this.streamed && performance.now() - t0 > MachineVisuals.STREAM_MS) break;
      }
      if (job.todo.length) break; // out of time: carries on next frame
      for (const v of job.built) if (this.views.get(v.m.id) === v) this.batch(v); // the region batches once
      this.regionsLoaded.add(job.key);
      this.regionJob = undefined;
      if (this.streamed && performance.now() - t0 > MachineVisuals.STREAM_MS) break;
    }
    this.streamed = true;
  }

  /** Ground machines standing in a batch region (by their origin tile, as `batchGroupFor` groups them). */
  private regionMachines(key: string): MachineData[] {
    const R = MachineVisuals.BATCH_REGION;
    const [rx, rz] = key.split(':').map(Number);
    const out: MachineData[] = [];
    const per = R / CHUNK;
    for (let cz = rz * per; cz < (rz + 1) * per; cz++)
      for (let cx = rx * per; cx < (rx + 1) * per; cx++)
        for (const m of this.sim.grid.machinesInChunk(chunkKey(GROUND, cx, cz)))
          if (Math.floor(m.x / R) === rx && Math.floor(m.z / R) === rz && !out.includes(m)) out.push(m);
    return out;
  }

  private streamIn(m: MachineData) {
    this.add(m, false);
    const v = this.views.get(m.id);
    if (!v || m.type !== 'core') return;
    const state = this.landmarkState?.(m) ?? 'dormant';
    if (state !== 'dormant') this.applyCoreState(v, state, true);
  }

  /** Look 3.19: rebuild every machine (the hand-built models have loaded). */
  rebuildAll(only?: ReadonlySet<string>) {
    // landmarks keep their state (a fountain that already flows must not come back as its dry model)
    const states = new Map<string, 'ready' | 'awake'>();
    const loaded: MachineData[] = [];
    for (const [id, v] of this.views) {
      if (only) {
        const model = v.m.type === 'core' ? LANDMARK_MODELS[this.landmarkKind(v.m)] : MACHINE_MODELS[v.m.type];
        if (!model || !only.has(model[0])) continue;
      }
      if (v.root.tags.has('awake')) states.set(id, 'awake');
      else if (v.root.tags.has('ready')) states.set(id, 'ready');
      loaded.push(v.m);
      v.root.destroy();
    }
    for (const m of loaded) this.views.delete(m.id);
    for (const m of loaded) this.add(m, false); // only the models that exist (in the city, those near the view)
    for (const [id, state] of states) this.setLandmarkState(id, state, true);
  }

  add(m: MachineData, animate: boolean, arrival = 0) {
    const delay = Math.max(0, arrival - 0.22);
    const root = group(this.parent, `machine-${m.id}`, this.worldOf(m));
    const body = group(root, 'body');
    const v: MachineView = { m, root, body, spin: [], bob: [], level: -1, extras: group(body, 'extras') };
    if ((m.tier ?? 1) >= 3) {
      this.superModel(v);
      this.views.set(m.id, v);
      if (animate) this.playBuild(v, delay);
      return;
    }
    switch (m.type) {
      case 'solar':
        this.solar(v);
        break;
      case 'condenser':
        this.condenser(v);
        break;
      case 'pollinator':
        this.pollinator(v);
        break;
      case 'droneHub':
        this.hub(v);
        break;
      case 'motherTree':
        this.motherTree(v);
        break;
      case 'core': {
        const lk = this.landmarkKind(m);
        const kind = lk === 'cistern' ? 'cistern' : lk === 'elder' ? 'elder' : lk === 'fountain' || lk === 'lock' ? 'fountain' : 'crystal';
        v.coreKind = kind;
        if (kind === 'cistern') this.cistern(v);
        else if (kind === 'elder') this.elderTree(v);
        else if (kind === 'fountain') lk === 'lock' ? this.basin(v) : this.fountain(v);
        else this.core(v);
        break;
      }
      case 'reservoirGarden':
        this.reservoirGarden(v);
        break;
      case 'relay':
        this.relay(v);
        break;
      case 'cultivator': // Look 6.9: the dock (its tillers are drawn by CultivatorVisuals)
        cultivatorDock(v.body);
        break;
      case 'compostBin': // E23.5.3 (its heap is drawn by CropVisuals)
        compostBinBody(v.body);
        break;
      case 'bioDigester': // E23.5.3 (its glow is drawn by CropVisuals)
        digesterBody(v.body);
        break;
      // E23.5.4 (what is ready, and the creatures, are drawn by CropVisuals)
      case 'beehive':
        beehiveBody(v.body);
        break;
      case 'fishPond':
        fishPondBody(v.body);
        break;
      case 'orchard':
        orchardBody(v.body);
        break;
      case 'mushroomLog':
        mushroomLogBody(v.body);
        break;
      case 'wormBin':
        wormBinBody(v.body);
        break;
      case 'birdBox':
        birdBoxBody(v.body);
        break;
      case 'batBox':
        batBoxBody(v.body);
        break;
      case 'hedgehogHouse':
        hedgehogHouseBody(v.body);
        break;
      case 'butterflyGarden':
        butterflyGardenBody(v.body);
        break;
      case 'reservoir': // E23.4.2.1
        this.waterTank(v);
        break;
      case 'pump': // E23.4.2.2
        this.pump(v);
        break;
      case 'desalination': // E23.4.3
        this.desalination(v);
        break;
      case 'battery':
        this.battery(v);
        break;
      case 'gridBattery':
        this.gridBattery(v);
        break;
      case 'windTurbine':
        this.windTurbine(v);
        break;
      case 'charger':
        this.charger(v);
        break;
      case 'assembler':
        this.assembler(v);
        break;
    }
    this.applyModel(v);
    if ((m.tier ?? 1) >= 2) this.tier2(v);
    this.views.set(m.id, v);
    this.applyUpgrades(v);
    if (animate) {
      this.playBuild(v, delay);
      this.tweens.add(1.4 + delay, () => {}, { done: () => this.views.get(m.id) === v && this.batch(v) });
    } else if (!this.deferBatch) this.batch(v);
  }

  /**
   * Phase 5 E13: a tier-2 machine reads bigger and richer: its body grows, a gold-trimmed cream plinth sits under
   * it and a gem in its family colour floats above (solar gold, water cyan, garden pink, drone mint).
   */
  private tier2(v: MachineView) {
    const s = v.m.size;
    v.body.setLocalScale(1.16, 1.16, 1.16);
    const gem = { solar: PALETTE.gemSolar, condenser: PALETTE.gemWater, pollinator: PALETTE.gemGarden, droneHub: PALETTE.gemDrone }[v.m.type as string] ?? PALETTE.gemSolar;
    part(v.root, rcyl(s * 0.49, 0, 0.06, 0.02, 0.005, 24), cream(), { shadow: true });
    part(v.root, ring(32, 6), gold(), { pos: [0, 0.06, 0], scale: [s * 1.0, 0.06, s * 1.0] });
    // Family touches that make the three-in-one readable.
    const tilt = v.spin[0];
    if (v.m.type === 'solar' && tilt) {
      for (const side of [-1, 1]) {
        const wing = group(tilt, 'wing', [side * 0.68, 0.02, 0]);
        wing.setLocalEulerAngles(0, 0, side * 14);
        part(wing, rbox(0.06, 0.03, 0.2, 0.01), darkMetal(), { pos: [-side * 0.25, -0.01, 0] });
        v.panel?.push(solarPanel(wing, 0.46, 0.62, 3, 4, false));
      }
      v.basePanels = v.panel?.length;
    } else if (v.m.type === 'condenser') {
      // twin glass columns of water, piped into the lid (right and back of the tank)
      for (const a of [-Math.PI / 4, (5 * Math.PI) / 4]) {
        const col = group(v.body, 'column', [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42]);
        col.setLocalEulerAngles(0, (-a * 180) / Math.PI, 0);
        part(col, rcyl(0.1, 0, 0.1, 0.02, 0.005, 14), cream(), { shadow: true });
        part(col, rcyl(0.06, 0.1, 0.62, 0.02, 0, 12), waterGlow(), {});
        part(col, rcyl(0.075, 0.1, 0.64, 0, 0, 14), glassMat(), {});
        part(col, rcyl(0.09, 0.62, 0.7, 0.02, 0.01, 14), metal(), { shadow: true });
        part(col, tube('t2pipe', bezier([0, 0.7, 0], [0, 0.98, 0], [-0.3, 0.93, 0], 6), 0.02, { sides: 6 }), metal(), {});
      }
    } else if (v.m.type === 'pollinator') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        part(v.body, ball(5, 8), mat(i % 2 ? PALETTE.bloomPink : PALETTE.bloomCream), { pos: [Math.cos(a) * 0.42, 0.16, Math.sin(a) * 0.42], scale: [0.16, 0.1, 0.16] });
      }
    } else if (v.m.type === 'droneHub') {
      part(v.body, rcyl(0.13, 0.15, 0.85, 0.04, 0.01, 16), cream(), { pos: [0.6, 0, 0.6], shadow: true });
      part(v.body, rcyl(0.135, 0.5, 0.515, 0.004, 0.004, 16), creamSeam(), { pos: [0.6, 0, 0.6] });
      part(v.body, ring(20, 5), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.2 }), { pos: [0.6, 0.86, 0.6], scale: [0.4, 0.08, 0.4] });
    }
    const crown = group(v.root, 'crown', [0, 1.15 + (s - 1) * 0.3, 0]);
    part(crown, ball(6, 8), mat(gem, { emissive: gem, emissiveIntensity: 1.3, gloss: 0.9 }), { pos: [0, 0, 0], scale: [0.16, 0.22, 0.16] });
    part(crown, ring(20, 5), gold(), { pos: [0, 0, 0], scale: [0.3, 0.05, 0.3] });
    v.crown = crown;
  }

  /**
   * Phase 5 E14: superstructure models. Cream rounded shells, solar gold and water cyan accents, foliage. While
   * under construction: a foundation slab with scaffold poles (stage 1), then the structure half-raised inside its
   * scaffold (stage 2); built, the full model.
   */
  private superModel(v: MachineView) {
    const m = v.m;
    const s = m.size;
    const stage = m.project ? m.project.stage : 3;
    const sv: NonNullable<MachineView['super']> = { stage, spin: [], bob: [], glow: [] };
    v.super = sv;
    const b = v.body;
    // Foundation: a rounded cream plinth with a gold rim (every stage).
    part(v.root, rcyl(s * 0.48, 0, 0.12, 0.035, 0.01, 32), cream(), { shadow: true });
    part(v.root, rcyl(s * 0.482, 0.05, 0.064, 0.005, 0.005, 32), creamSeam(), {});
    part(v.root, ring(36, 6), gold(), { pos: [0, 0.12, 0], scale: [s * 0.97, 0.08, s * 0.97] });
    if (stage < 3) {
      const sc = group(v.root, 'scaffold');
      const h = stage === 1 ? 0.9 : 1.8;
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) shape(sc, 'box', mat(PALETTE.scaffold), { pos: [x * s * 0.42, h / 2, z * s * 0.42], scale: [0.06, h, 0.06], shadow: true });
      for (const y of stage === 1 ? [0.5] : [0.6, 1.4]) for (const [x, z, rx] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) shape(sc, 'box', mat(PALETTE.scaffoldRail), { pos: [x * s * 0.42, y, z * s * 0.42], scale: [s * 0.84, 0.05, 0.05], rot: [0, rx, 0] });
      sv.scaffold = sc;
      if (stage === 1) return; // just the foundation
      b.setLocalScale(0.62, 0.62, 0.62);
    }
    if (m.type === 'solar') {
      // Solar Megaflower: a giant sunflower whose petals are solar panels, its gold face tracking the sun.
      part(b, latheAuto('megaStem', [[0.13, 0.1], [0.1, 0.3], [0.085, 1.0], [0.07, 1.6]], 12), cream(), { shadow: true });
      for (const y of [0.45, 1.1]) part(b, rcyl(0.11, y, y + 0.04, 0.012, 0.012, 12), gold(), {});
      for (const side of [-1, 1]) part(b, ball(5, 10), mat(PALETTE.leafFin), { pos: [side * 0.32, 0.7, 0], scale: [0.5, 0.08, 0.24], rot: [0, 0, side * -25], shadow: true });
      const head = group(b, 'head', [0, 1.65, 0]);
      head.setLocalEulerAngles(35, 45, 0);
      part(head, rcyl(0.36, -0.07, 0.07, 0.03, 0.03, 24), mat(PALETTE.gold, { metal: 0.5, gloss: 0.8, emissive: PALETTE.sunflowerGlow, emissiveIntensity: 0.25 }), { shadow: true });
      part(head, dome(0.25, 0.05, 0.07, 20), mat(PALETTE.seedFace), {});
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 360;
        const pet = group(head, 'petal');
        pet.setLocalEulerAngles(0, a, 0);
        const tilt = group(pet, 'tilt', [0.67, 0.0, 0]);
        tilt.setLocalEulerAngles(0, 0, -8);
        sv.glow.push(solarPanel(tilt, 0.62, 0.3, 3, 1, false));
      }
      sv.head = head;
    } else if (m.type === 'condenser') {
      // Water Nexus: a cream tower under a glass dome full of swirling water, rings of cyan around it.
      part(b, rcyl(0.5, 0.1, 1.0, 0.06, 0.01, 28), cream(), { shadow: true });
      part(b, rcyl(0.505, 0.5, 0.515, 0.004, 0.004, 28), creamSeam(), {});
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.26;
        part(b, rbox(0.03, 0.22, 0.08, 0.012), vent(), { pos: [Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5], rot: [0, (-a * 180) / Math.PI, 0] });
      }
      part(b, ring(32, 6), gold(), { pos: [0, 1.0, 0], scale: [1.08, 0.18, 1.08] });
      part(b, ball(12, 16), glassMat(), { pos: [0, 1.45, 0], scale: 1.0 });
      const water = part(b, ball(9, 12), waterGlow(), { pos: [0, 1.4, 0], scale: 0.62 });
      sv.bob.push(water);
      part(b, dome(0.14, 0.08, 1.93, 14), metal(), {});
      for (let i = 0; i < 3; i++) {
        const r = part(b, ring(32, 5, 0.12), mat(PALETTE.water, { emissive: PALETTE.water, emissiveIntensity: 1.1 }), { pos: [0, 0.4 + i * 0.32, 0], scale: [1.35 + i * 0.1, 0.05, 1.35 + i * 0.1] });
        sv.spin.push(r);
      }
      for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) {
        part(b, rcyl(0.09, 0.1, 0.6, 0.03, 0.01, 12), cream(), { pos: [x, 0, z], shadow: true });
        part(b, ball(5, 8), waterGlow(), { pos: [x, 0.64, z], scale: 0.1 });
      }
    } else if (m.type === 'pollinator') {
      // Tree of Life: a towering radiant tree (real foliage: it sways and turns see-through over the cursor).
      part(b, rcyl(s * 0.41, 0.13, 0.17, 0.01, 0, 28), mat(PALETTE.soil), {});
      const tree = new pc.Entity('treeOfLife');
      tree.addComponent('render', { meshInstances: [new pc.MeshInstance(treeMesh(this.device(), treeGeo('oak', 4, 1, 1)), foliageMaterial())], castShadows: true, receiveShadows: true });
      tree.setLocalPosition(0, 0.12, 0);
      tree.setLocalScale(2.5, 2.5, 2.5);
      b.addChild(tree);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const orb = part(b, ball(5, 8), mat(PALETTE.treeOrb, { emissive: PALETTE.lanternGlow, emissiveIntensity: 1.4 }), { pos: [Math.cos(a) * 1.2, 1.6 + (i % 3) * 0.5, Math.sin(a) * 1.2], scale: 0.1 });
        sv.bob.push(orb);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        part(b, ball(4, 8), mat(i % 2 ? PALETTE.bloomPink : PALETTE.bloomCream), { pos: [Math.cos(a) * 1.25, 0.2, Math.sin(a) * 1.25], scale: [0.16, 0.1, 0.16] });
      }
    } else if (m.type === 'droneHub') {
      // Drone Megahub: a cream dome hangar with a cyan landing ring, a gold mast and drones parked on the rim.
      part(b, dome(0.85, 0.55, 0.12, 28), cream(), { shadow: true });
      part(b, rcyl(0.86, 0.12, 0.2, 0.02, 0.01, 28), creamSeam(), {});
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        part(b, rbox(0.02, 0.05, 0.18, 0.006), creamSeam(), { pos: [Math.cos(a) * 0.84, 0.26, Math.sin(a) * 0.84], rot: [0, (-a * 180) / Math.PI, -25] });
      }
      part(b, rcyl(0.35, 0.66, 0.71, 0.01, 0, 24), mat(PALETTE.darkFace, { gloss: 0.6 }), {});
      const pad = part(b, ring(28, 6), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.3 }), { pos: [0, 0.72, 0], scale: [0.9, 0.08, 0.9] });
      sv.spin.push(pad);
      part(b, rod(), gold(), { pos: [0.55, 1.2, -0.55], scale: [0.05, 1.2, 0.05] });
      const dish = group(b, 'dish', [0.55, 1.85, -0.55]);
      dish.setLocalEulerAngles(-35, 45, 0);
      part(dish, latheAuto('megaDish', [[0, -0.04], [0.1, -0.02], [0.2, 0.02], [0.24, 0.05], [0.24, 0.05], [0.21, 0.04], [0.1, 0.0], [0, -0.01]], 16), mat(PALETTE.white, { gloss: 0.7 }), {});
      part(dish, rod(), metal(), { pos: [0, 0.1, 0], scale: [0.015, 0.2, 0.015] });
      sv.head = dish;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const d = part(b, ball(5, 8), mat(PALETTE.white), { pos: [Math.cos(a) * 0.95, 0.55, Math.sin(a) * 0.95], scale: [0.18, 0.1, 0.18] });
        sv.bob.push(d);
      }
    }
  }

  private device(): pc.GraphicsDevice {
    return pc.AppBase.getApplication()!.graphicsDevice;
  }

  /** Phase 5 E14: a superstructure's stage changed: rebuild its model; on completion it unfolds. */
  superStage(m: MachineData, stage: number) {
    const old = this.views.get(m.id);
    old?.root.destroy();
    this.views.delete(m.id);
    this.add(m, false);
    const v = this.views.get(m.id)!;
    if (this.reducedMotion) return;
    if (stage >= 3) {
      v.body.setLocalScale(0.3, 0.05, 0.3);
      this.tweens.add(1.1, (k) => v.body.setLocalScale(0.3 + 0.7 * k, 0.05 + 0.95 * k, 0.3 + 0.7 * k), { ease: ease.outElastic });
    } else {
      v.root.setLocalScale(0.9, 0.9, 0.9);
      this.tweens.add(0.5, (k) => v.root.setLocalScale(0.9 + 0.1 * k, 0.9 + 0.1 * k, 0.9 + 0.1 * k), { ease: ease.outBack });
    }
  }

  /** Phase 5 E14: the ability fired: the model pulses (presentation only). */
  superPulse(id: string) {
    const v = this.views.get(id);
    if (!v || this.reducedMotion) return;
    this.tweens.add(0.6, (k) => {
      const p = 1 + 0.12 * Math.sin(k * Math.PI);
      v.body.setLocalScale(p, p, p);
    });
  }

  /** Removes a machine's model (merged away). With `to`, it flies into that point and shrinks first. */
  remove(id: string, to?: [number, number, number], delay = 0) {
    const v = this.views.get(id);
    if (!v) return;
    this.views.delete(id);
    if (!to || this.reducedMotion) return void v.root.destroy();
    const from = v.root.getPosition().clone();
    this.tweens.add(
      0.42,
      (k) => {
        const h = Math.sin(k * Math.PI) * 0.8;
        v.root.setPosition(from.x + (to[0] - from.x) * k, from.y + (to[1] - from.y) * k + h, from.z + (to[2] - from.z) * k);
        const sc = 1 - k * 0.85;
        v.root.setLocalScale(sc, sc, sc);
      },
      { delay, ease: ease.inOutCubic, done: () => v.root.destroy() },
    );
  }

  /**
   * Phase 5 E13: the partners fly into the anchor, then the anchor is rebuilt as its new tier and bounces up
   * bigger. Returns the seconds until the new machine lands (for the sound and sparkles).
   */
  merged(anchor: MachineData, consumed: MachineData[]): number {
    const at = this.worldOf(anchor);
    consumed.forEach((c, i) => this.remove(c.id, at, i * 0.06));
    const old = this.views.get(anchor.id);
    const land = this.reducedMotion ? 0 : 0.5;
    const rebuild = () => {
      old?.root.destroy();
      this.views.delete(anchor.id);
      const m = this.sim.machine(anchor.id);
      if (!m) return;
      this.add(m, false);
      const v = this.views.get(anchor.id)!;
      if (this.reducedMotion) return;
      v.root.setLocalScale(0.4, 0.4, 0.4);
      this.tweens.add(0.7, (k) => {
        const sc = 0.4 + 0.6 * k;
        v.root.setLocalScale(sc, sc, sc);
      }, { ease: ease.outElastic ?? ease.outBack });
    };
    if (land) {
      old?.root && this.tweens.add(land, (k) => old.root.setLocalScale(1 + 0.25 * Math.sin(k * Math.PI * 3) * k, 1 - 0.2 * k, 1 + 0.25 * Math.sin(k * Math.PI * 3) * k), { done: rebuild });
      if (!old) rebuild();
    } else rebuild();
    return land;
  }

  /** Three beats: foundation pops up, the white shell unfolds, the light switches on. */
  private playBuild(v: MachineView, delay: number) {
    const { root, body, m } = v;
    const s = m.size;
    const pad = shape(root, 'box', mat(PALETTE.shell), { pos: [0, 0.02, 0], scale: [0.01, 0.04, 0.01] });
    const tw = this.tweens;
    // 1. Foundation
    tw.add(0.28, (k) => pad.setLocalScale(s * 0.94 * k, 0.04 + 0.08 * Math.sin(k * Math.PI), s * 0.94 * k), { ease: ease.outBack });
    // 2. Shell unfolds: rises flat, widens, then stands up with a quarter twist
    body.setLocalScale(0.01, 0.01, 0.01);
    tw.add(0.5, (k) => {
      const xz = Math.min(1, k * 1.6);
      body.setLocalScale(xz, Math.max(0.01, k), xz);
      body.setLocalEulerAngles(0, (1 - k) * -90, 0);
    }, { delay: delay + 0.22, ease: ease.outBack });
    tw.add(0.35, (k) => body.setLocalPosition(0, Math.sin(k * Math.PI) * 0.25, 0), { delay: delay + 0.25 });
    // 3. Light activates
    const lamp = v.light;
    const orig = lamp ? lamp.getLocalScale().clone() : undefined;
    if (lamp) lamp.enabled = false;
    tw.add(0.4, (k) => {
      if (lamp && orig) {
        lamp.enabled = true;
        const f = 1 + Math.sin(k * Math.PI) * 2.5;
        lamp.setLocalScale(orig.x * f, orig.y * f, orig.z * f);
      }
    }, {
      delay: delay + 0.75,
      done: () => {
        if (lamp && orig) lamp.setLocalScale(orig);
        tw.add(0.3, (k) => pad.setLocalScale(s * 0.94 * (1 - k), 0.04, s * 0.94 * (1 - k)), { done: () => pad.destroy() });
        this.onActivated?.(m, root.getPosition().clone());
      },
    });
  }

  /**
   * Solar Panel, in the reference's style (target-look.png): a chunky cream base box with a seam and a gold band, a
   * short thick cream pedestal with a collar, a cream hinge block, and an angled panel with a thick rounded cream
   * frame around 4×2 large cells. The pedestal is a middle height, so the tilted panel's low edge (~0.4) still
   * clears the edge balustrades and railings (~0.35). The panel faces the sun (from the camera side) and tracks it.
   */
  private solar(v: MachineView) {
    const b = v.body;
    // base box: a solid cream block (the reference's cabinet), a darker seam low down and a thin gold trim near the top
    part(b, rbox(0.56, 0.2, 0.56, 0.05), cream(), { pos: [0, 0.1, 0], shadow: true });
    part(b, rbox(0.565, 0.014, 0.565, 0.006), creamSeam(), { pos: [0, 0.05, 0] });
    part(b, rbox(0.566, 0.012, 0.566, 0.04), gold(), { pos: [0, 0.172, 0] });
    // short, thick pedestal with a collar at its foot and a cap under the hinge
    part(b, rbox(0.24, 0.07, 0.24, 0.03), cream(), { pos: [0, 0.245, 0], shadow: true });
    part(b, rbox(0.18, 0.24, 0.18, 0.04), cream(), { pos: [0, 0.38, 0], shadow: true });
    part(b, rbox(0.22, 0.04, 0.22, 0.015), creamSeam(), { pos: [0, 0.5, 0] });
    // cable from the base box to a little junction box (which carries the status light)
    part(b, tube('solarCable', bezier([0.1, 0.22, 0.08], [0.26, 0.2, 0.1], [0.25, 0.12, 0.24], 7), 0.014, { sides: 6 }), cable(), {});
    part(b, rbox(0.1, 0.05, 0.08, 0.015), creamSeam(), { pos: [0.25, 0.12, 0.25] });
    const tilt = group(b, 'tilt', [0, 0.6, 0]);
    tilt.setLocalEulerAngles(28, 45, 0);
    // hinge: a cream block on a short metal axle
    part(tilt, rcyl(0.03, -0.12, 0.12, 0.01, 0.01, 10), metal(), { pos: [0, -0.06, 0], rot: [0, 0, 90] });
    part(tilt, rbox(0.2, 0.05, 0.12, 0.02), cream(), { pos: [0, -0.04, 0] });
    const cells = solarPanel(tilt, 0.92, 0.66, 4, 2);
    v.panel = [cells];
    v.spin.push(tilt); // Phase 4 E09.3: the panel slowly tracks the sun
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1 }), { pos: [0.22, 0.14, 0.22], scale: 0.05 });
    if (v.m.starter) shape(b, 'box', mat(PALETTE.rust), { pos: [-0.18, 0.085, 0.16], scale: [0.12, 0.02, 0.1], rot: [0, 30, 0] });
  }

  /**
   * Look 3.12 Water Condenser: a cream body on a bevelled plinth with a cloud-icon panel facing the viewer, a glass
   * tank of glowing water (its level shows the watering charge; a swirl and bubbles move in it), a metal lid with a
   * handle, and a pipe down the side with a gold valve wheel.
   * Meshy hook: assets/raw/condenser/water-condenser.glb, loaded like the drone (DroneVisuals MODEL_URL).
   */
  private condenser(v: MachineView) {
    const b = v.body;
    part(b, rcyl(0.4, 0, 0.1, 0.03, 0.01, 20), cream(), { shadow: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      bolts(b, [[Math.cos(a) * 0.36, 0.1, Math.sin(a) * 0.36]], 0.03);
    }
    part(b, rcyl(0.32, 0.1, 0.42, 0.04, 0, 18), cream(), { shadow: true });
    part(b, rcyl(0.325, 0.2, 0.212, 0, 0, 18), creamSeam(), {});
    // front: the cloud panel and the status light (turned to face the camera, which looks from +x +z)
    const face = group(b, 'face');
    face.setLocalEulerAngles(0, 45, 0);
    part(face, rbox(0.22, 0.17, 0.05, 0.02), vent(), { pos: [0, 0.27, 0.305] });
    const cloud = mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.3 });
    for (const [x, y, s] of [[-0.04, 0.255, 0.065], [0.035, 0.255, 0.07], [-0.005, 0.28, 0.08]] as const) part(face, ball(5, 8), cloud, { pos: [x, y, 0.33], scale: [s, s, 0.02] });
    part(face, rbox(0.12, 0.03, 0.015, 0.006), cloud, { pos: [0, 0.24, 0.333] });
    v.light = part(face, ball(5, 8), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.5 }), { pos: [0.085, 0.33, 0.335], scale: 0.03 });
    // vents on the back
    const back = group(b, 'vents');
    back.setLocalEulerAngles(0, 225, 0);
    for (let i = 0; i < 3; i++) part(back, rbox(0.16, 0.018, 0.03, 0.008), vent(), { pos: [0, 0.22 + i * 0.045, 0.31] });
    // the tank: metal bands, glass, glowing water (scaled by the charge), a swirl and bubbles
    part(b, rcyl(0.285, 0.42, 0.47, 0.015, 0.015, 16), metal(), {});
    const water = group(b, 'water', [0, 0.47, 0]);
    part(water, rcyl(0.22, 0, 0.36, 0.025, 0.01, 16), waterGlow(), {});
    v.water = water;
    const swirl = part(b, ring(16, 4, 0.12), mat(PALETTE.waterSwirl, { emissive: PALETTE.waterSwirlGlow, emissiveIntensity: 1.4 }), { pos: [0, 0.6, 0], scale: [0.4, 0.12, 0.4], rot: [8, 0, 0] });
    v.bob.push(swirl);
    for (let i = 0; i < 3; i++) v.bob.push(part(b, ball(3, 6), mat(PALETTE.waterBubble, { emissive: PALETTE.relayGlow, emissiveIntensity: 1 }), { pos: [0.08 - i * 0.07, 0.55 + i * 0.08, 0.05 * i], scale: 0.035 }));
    part(b, rcyl(0.25, 0.47, 0.86, 0, 0, 16), glassMat(), {});
    part(b, rcyl(0.285, 0.85, 0.9, 0.015, 0.015, 16), metal(), {});
    part(b, dome(0.27, 0.09, 0.9, 16), metal(), { shadow: true });
    part(b, tube('condHandle', arcPath(0.07, 0, 6), 0.012, { sides: 6 }), darkMetal(), { pos: [0, 0.975, 0], rot: [0, 45, 0] });
    bolts(b, [0, 1, 2, 3].map((i) => [Math.cos(i * 1.571 + 0.785) * 0.27, 0.88, Math.sin(i * 1.571 + 0.785) * 0.27] as [number, number, number]), 0.028, gold());
    // side pipe with a valve (on the viewer's left, like the reference)
    const pipes = group(b, 'pipes');
    pipes.setLocalEulerAngles(0, -135, 0);
    const pipe = [...bezier([0.25, 0.78, 0], [0.4, 0.78, 0], [0.4, 0.62, 0], 5), ...bezier([0.4, 0.55, 0], [0.4, 0.3, 0], [0.4, 0.1, 0], 2).slice(0, 3)] as [number, number, number][];
    part(pipes, tube('condPipe', pipe, 0.026, { sides: 8 }), metal(), { shadow: true });
    for (const y of [0.3, 0.68]) part(pipes, rcyl(0.036, y, y + 0.03, 0.008, 0.008, 10), darkMetal(), { pos: [0.4, 0, 0] });
    part(pipes, rod(), darkMetal(), { pos: [0.44, 0.47, 0], scale: [0.015, 0.06, 0.015], rot: [0, 0, 90] });
    part(pipes, ring(14, 4, 0.12), gold(), { pos: [0.475, 0.47, 0], scale: [0.11, 0.11, 0.11], rot: [0, 0, 90] });
    part(pipes, tube('condPipe2', bezier([0.3, 0.2, 0.12], [0.42, 0.2, 0.12], [0.44, 0.1, 0.16], 4), 0.02, { sides: 6 }), metal(), {});
  }

  private pollinator(v: MachineView) {
    const b = v.body;
    // a bevelled cream planter with a seam, a lip and corner bolts
    part(b, rbox(0.84, 0.24, 0.84, 0.05), cream(), { pos: [0, 0.12, 0], shadow: true });
    part(b, rbox(0.845, 0.014, 0.845, 0.006), creamSeam(), { pos: [0, 0.1, 0] });
    part(b, rbox(0.88, 0.05, 0.88, 0.022), cream(), { pos: [0, 0.245, 0] });
    bolts(b, [[-0.4, 0.272, -0.4], [0.4, 0.272, -0.4], [-0.4, 0.272, 0.4], [0.4, 0.272, 0.4]], 0.028, gold());
    part(b, rbox(0.76, 0.02, 0.76, 0.008), mat(PALETTE.soil), { pos: [0, 0.265, 0] });
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) - 1) * 0.24;
      const z = (Math.floor(i / 3) - 1) * 0.24;
      const h = 0.18 + ((i * 37) % 10) / 60;
      const f = group(b, 'f', [x, 0.27, z]);
      part(f, rod(), mat(PALETTE.stem), { pos: [0, h / 2, 0], scale: [0.025, h, 0.025] });
      part(f, ball(3, 6), leafMat(i), { pos: [0.03, h * 0.45, 0], scale: [0.08, 0.02, 0.04], rot: [0, i * 40, 20] });
      part(f, ball(4, 8), mat(PALETTE.flower[i % PALETTE.flower.length], { gloss: 0.5 }), { pos: [0, h, 0], scale: [0.15, 0.08, 0.15], shadow: true });
      part(f, ball(3, 6), mat(PALETTE.flowerCore), { pos: [0, h + 0.035, 0], scale: [0.05, 0.03, 0.05] });
      v.bob.push(f);
    }
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1.2 }), { pos: [0.34, 0.46, -0.27], scale: 0.04 });
    // Bee house: a little gold box on a post, with a roof and a dark entrance
    part(b, rod(), metal(), { pos: [0.34, 0.31, -0.34], scale: [0.025, 0.1, 0.025] });
    part(b, rbox(0.13, 0.15, 0.13, 0.025), gold(), { pos: [0.34, 0.43, -0.34], shadow: true });
    part(b, ball(4, 6), vent(), { pos: [0.34, 0.43, -0.27], scale: [0.04, 0.04, 0.01] });
    part(b, coneMesh(), mat(PALETTE.trunk), { pos: [0.34, 0.55, -0.34], scale: [0.19, 0.1, 0.19] });
    v.butterflies = [];
    for (let i = 0; i < 2; i++) {
      const bf = group(v.root, 'butterfly');
      const col = i ? PALETTE.flower[1] : PALETTE.pink;
      for (const s of [-1, 1]) {
        const wing = group(bf, 'wing');
        shape(wing, 'box', mat(col, { doubleSided: true }), { pos: [s * 0.05, 0, 0], scale: [0.09, 0.005, 0.07] });
        wing.tags.add(s < 0 ? 'L' : 'R');
      }
      v.butterflies.push(bf);
    }
  }

  private hub(v: MachineView) {
    const b = v.body;
    // bevelled pad with rounded corner posts, a seam and vent slats along the front edges
    part(b, rbox(1.7, 0.18, 1.7, 0.06), cream(), { pos: [0, 0.09, 0], shadow: true });
    part(b, rbox(1.705, 0.014, 1.705, 0.006), creamSeam(), { pos: [0, 0.07, 0] });
    for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
      part(b, rcyl(0.15, 0, 0.22, 0.04, 0.01, 14), cream(), { pos: [x, 0, z], shadow: true });
      bolts(b, [[x, 0.222, z]], 0.05, gold());
    }
    for (let i = 0; i < 4; i++) {
      part(b, rbox(0.2, 0.025, 0.02, 0.008), vent(), { pos: [-0.3 + i * 0.25, 0.1, 0.851] });
      part(b, rbox(0.02, 0.025, 0.2, 0.008), vent(), { pos: [0.851, 0.1, -0.3 + i * 0.25] });
    }
    part(b, rcyl(0.56, 0.17, 0.2, 0.01, 0, 28), mat(PALETTE.darkFace, { gloss: 0.6 }), { pos: [0.1, 0, 0.1] });
    const pad = part(b, ring(32, 6), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.2 }), { pos: [0.1, 0.2, 0.1], scale: [1.55, 0.12, 1.55] });
    v.rings = [pad];
    // control tower: bevelled, a screen, vents, a metal cap and antenna
    part(b, rbox(0.38, 0.62, 0.38, 0.05), cream(), { pos: [-0.6, 0.45, -0.6], shadow: true });
    part(b, rbox(0.24, 0.14, 0.03, 0.012), vent(), { pos: [-0.6, 0.55, -0.41] });
    part(b, rbox(0.16, 0.012, 0.01, 0.004), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.2 }), { pos: [-0.6, 0.56, -0.393] });
    for (let i = 0; i < 3; i++) part(b, rbox(0.03, 0.02, 0.2, 0.008), vent(), { pos: [-0.41, 0.36 + i * 0.05, -0.6] });
    part(b, rbox(0.42, 0.05, 0.42, 0.02), metal(), { pos: [-0.6, 0.78, -0.6], shadow: true });
    part(b, rod(), metal(), { pos: [-0.6, 0.97, -0.6], scale: [0.03, 0.36, 0.03] });
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1.5 }), { pos: [-0.6, 1.17, -0.6], scale: 0.08 });
    for (const [x, z] of [[0.7, -0.62], [-0.62, 0.72]]) part(b, ball(5, 8), mat(PALETTE.leafFin), { pos: [x, 0.26, z], scale: [0.32, 0.14, 0.2] });
  }

  private motherTree(v: MachineView) {
    const b = v.body;
    // Round white planter ring, a twisting trunk, layered canopy and charge orbs.
    const pl = group(b, 'planter');
    part(pl, rcyl(0.85, 0, 0.2, 0.05, 0.01, 28), cream(), { shadow: true });
    part(pl, rcyl(0.855, 0.08, 0.094, 0.005, 0.005, 28), creamSeam(), {});
    part(pl, rcyl(0.76, 0.19, 0.215, 0.01, 0, 24), mat(PALETTE.soil), {});
    v.planter = pl;
    // The tree: the park's own oak (same generator, wind and see-through-over-the-cursor as every other tree), larger.
    const tree = new pc.Entity('motherTree');
    tree.addComponent('render', { meshInstances: [new pc.MeshInstance(motherMesh(this.device()), foliageMaterial())], castShadows: true, receiveShadows: true });
    tree.setLocalPosition(0, 0.2, 0);
    tree.setLocalScale(MOTHER.scale, MOTHER.scale, MOTHER.scale);
    b.addChild(tree);
    v.tree = tree;
    // Charge orbs hang from the crown's edge, where they can be seen; they light up as the tree charges.
    const [cy, cr] = MOTHER.crown;
    const canopy = group(b, 'canopy', [0, cy, 0]);
    v.canopy = canopy;
    v.orbs = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const o = part(canopy, ball(5, 7), orbOff(), { pos: [Math.cos(a) * cr * (0.92 + (i % 2) * 0.08), -0.12 + (i % 3) * 0.08, Math.sin(a) * cr * (0.92 + (i % 2) * 0.08)], scale: 0.12 });
      v.orbs.push(o);
    }
    v.light = part(b, ball(5, 8), mat(PALETTE.coreGlow, { emissive: PALETTE.coreGlow, emissiveIntensity: 1.2 }), { pos: [0, 0.24, 0.72], scale: 0.07 });
  }

  /** Bloom Pulse: the tree and its ring of orbs swell, then settle. */
  pulseTree(id: string) {
    const v = this.views.get(id);
    if (!v?.canopy) return;
    const c = v.canopy;
    const tree = v.tree;
    const base = tree?.getLocalScale().clone();
    this.tweens.cancel(c);
    this.tweens.add(0.9, (k) => {
      const s = 1 + Math.sin(k * Math.PI) * 0.25 * (1 - k * 0.5);
      c.setLocalScale(s, s, s);
      if (tree && base) tree.setLocalScale(base.x * (1 + (s - 1) * 0.5), base.y * (1 + (s - 1) * 0.35), base.z * (1 + (s - 1) * 0.5));
    }, {
      owner: c,
      ease: ease.linear,
      done: () => {
        c.setLocalScale(1, 1, 1);
        if (tree && base) tree.setLocalScale(base.x, base.y, base.z);
      },
    });
  }

  private core(v: MachineView) {
    const b = v.body;
    // Look 3.12: a stone arch gazebo on a stepped round dais, a leaf emblem on a pedestal under the arch, vines and
    // flowers on the arch. Dormant: grey stone, dull emblem, dry sparse vines, no flowers; awake: cream stone, the
    // emblem glows, the vines green up and flower.
    // Meshy hook: assets/raw/core/core-gazebo.glb, loaded like the drone (DroneVisuals MODEL_URL + loadFromUrl).
    v.coreBase = uniqueMat(PALETTE.coreDormant, { gloss: 0.3 });
    v.coreMat = uniqueMat(PALETTE.coreCrystalDormant, { gloss: 0.8, emissive: PALETTE.emissiveOff, emissiveIntensity: 1 });
    const stone = v.coreBase;
    // stepped dais
    part(b, rcyl(0.96, 0, 0.1, 0.03, 0.01, 28), stone, { shadow: true });
    part(b, rcyl(0.8, 0.1, 0.2, 0.03, 0, 24), stone, { shadow: true });
    part(b, rcyl(0.64, 0.2, 0.28, 0.025, 0, 24), stone, { shadow: true });
    part(b, rcyl(0.645, 0.25, 0.258, 0.003, 0.003, 24), gold(), {});
    // the gazebo turns its arch to the viewer (camera looks from +x +z)
    const gz = group(b, 'gazebo');
    gz.setLocalEulerAngles(0, 45, 0);
    // front steps
    for (let i = 0; i < 2; i++) part(gz, rbox(0.42, 0.1, 0.12, 0.02), stone, { pos: [0, 0.05 + i * 0.1, 0.9 - i * 0.12], shadow: true });
    // four pillars with bases and capitals, two arches and a keystone beam
    for (const x of [-0.48, 0.48])
      for (const z of [-0.26, 0.26]) {
        part(gz, rbox(0.13, 0.84, 0.13, 0.03), stone, { pos: [x, 0.7, z], shadow: true });
        part(gz, rbox(0.19, 0.06, 0.19, 0.008), stone, { pos: [x, 0.31, z] });
        part(gz, rbox(0.19, 0.06, 0.19, 0.008), stone, { pos: [x, 1.12, z] });
      }
    const arch = tube('coreArch', arcPath(0.48, 1.15, 12), 0.07, { b: 0.075, rc: 0.025, up0: [1, 0, 0] });
    for (const z of [-0.26, 0.26]) part(gz, arch, stone, { pos: [0, 0, z], shadow: true });
    part(gz, rbox(0.14, 0.12, 0.66, 0.03), stone, { pos: [0, 1.63, 0], shadow: true });
    for (const s of [-1, 1]) part(gz, rbox(0.1, 0.08, 0.6, 0.025), stone, { pos: [s * 0.34, 1.49, 0], rot: [0, 0, s * 45] });
    // cracks (dormant stone)
    part(gz, rbox(0.012, 0.3, 0.012, 0.004), mat(PALETTE.crack), { pos: [0.48, 0.8, 0.327], rot: [0, 0, 12] });
    part(gz, rbox(0.012, 0.18, 0.012, 0.004), mat(PALETTE.crack), { pos: [-0.3, 1.5, 0.3], rot: [0, 0, -30] });
    // the emblem: a pedestal with a glow disc and a fan of five leaves
    part(gz, rcyl(0.2, 0.28, 0.36, 0.02, 0.005, 20), stone, { shadow: true });
    part(gz, rcyl(0.16, 0.36, 0.375, 0.006, 0, 20), v.coreMat, {});
    const crystal = group(gz, 'crystal', [0, 0.8, 0]);
    for (const [a, len] of [[-66, 0.27], [-33, 0.36], [0, 0.44], [33, 0.36], [66, 0.27]] as const) {
      const leaf = group(crystal, 'leaf', [0, -0.2, 0]);
      leaf.setLocalEulerAngles(0, 0, a);
      part(leaf, ball(5, 8), v.coreMat, { pos: [0, len * 0.55, 0], scale: [len * 0.42, len, 0.04], shadow: true });
    }
    part(crystal, rod(), v.coreMat, { pos: [0, -0.3, 0], scale: [0.035, 0.2, 0.035] });
    v.spin.push(crystal);
    v.rings = [];
    const glow = mat(PALETTE.coreGlow, { emissive: PALETTE.coreGlow, emissiveIntensity: 1.5 });
    const floor = part(gz, ring(28, 5, 0.12), glow, { pos: [0, 0.29, 0], scale: [1.18, 0.05, 1.18] });
    const halo = part(gz, ring(24, 4, 0.05), glow, { pos: [0, 0.8, 0], scale: [0.72, 0.08, 0.72], rot: [90, 0, 0] });
    for (const r of [floor, halo]) {
      r.enabled = false;
      v.rings.push(r);
    }
    // vines up the front pillars and over the arches; flowers only once awake
    v.vineMat = uniqueMat(PALETTE.vineDry[1], { gloss: 0.25 });
    const vines = group(gz, 'vines');
    const blooms = group(gz, 'blooms');
    let k = 0;
    for (const z of [-0.26, 0.26])
      for (let i = 0; i <= 12; i += 1.5) {
        const a = (i / 12) * Math.PI;
        const r = 0.55 + ((i * 7) % 3) * 0.015;
        const p: [number, number, number] = [Math.cos(a) * r, 1.15 + Math.sin(a) * r, z + (z > 0 ? 0.05 : -0.05)];
        const sz = 0.14 + ((k * 5) % 4) * 0.025;
        part(vines, ball(4, 6), v.vineMat, { pos: p, scale: [sz, sz * 0.7, sz], rot: [k * 37, k * 53, 0] });
        if (z > 0 && k % 2 === 0) part(blooms, ball(4, 6), mat(PALETTE.flower[(k >> 1) % 5]), { pos: [p[0], p[1] + 0.04, p[2] + 0.06], scale: [0.11, 0.07, 0.11] });
        k++;
      }
    for (const x of [-0.48, 0.48])
      for (let i = 0; i < 4; i++) {
        const p: [number, number, number] = [x + (i % 2 ? 0.07 : -0.05), 0.42 + i * 0.2, 0.34];
        part(vines, ball(4, 6), v.vineMat, { pos: p, scale: [0.11, 0.08, 0.06], rot: [0, 0, i * 40] });
        if (i % 2) part(blooms, ball(4, 6), mat(PALETTE.flower[(i + (x > 0 ? 1 : 3)) % 5]), { pos: [p[0], p[1] + 0.04, p[2] + 0.04], scale: [0.07, 0.05, 0.07] });
      }
    blooms.enabled = false;
    v.vines = vines;
    v.blooms = blooms;
  }

  /**
   * Look 3.19: swap the procedural body for the hand-built model. The procedural parts stay (disabled), so state
   * code that drives them keeps working; what shows the machine's state stays visible: upgrade extras, water, and
   * a Core's crystal, lifted to float above the model (it still glows when the area wakes).
   */
  private applyModel(v: MachineView) {
    if (!MODELS) return;
    if (v.m.type === 'motherTree') return this.motherCollar(v);
    const pick = v.m.type === 'core' ? LANDMARK_MODELS[this.landmarkKind(v.m)] : MACHINE_MODELS[v.m.type];
    if (!pick) return;
    const name = oldCityModel(pick[0]) ?? pick[0];
    // the Sea Lock's doors and the clock's hands move, so those models keep their named parts
    const seaLock = name === 'lock-gate' && v.m.type === 'core' && lockOpens(this.landmarkKind(v.m));
    // (#981: and the Sky Observatory's dome rolls open, so its model is drawn apart: not merged into one)
    const observatory = name === 'sky-observatory' && v.m.type === 'core';
    const e = name === 'clock-tower' || seaLock || observatory ? MODELS.instantiate(name) : MODELS.instantiateMerged(name); // E21: a new model, or its stand-in
    if (!e) return;
    if (name === 'solar-spire' || name === 'signal-mast') {
      v.collectors = [];
      for (const side of [-1,1]) {
        const bracket = group(v.root, 'outrigger', [side * 0.86, 0, 0.84]);
        part(bracket, rcyl(0.048, 0, 0.69, 0.01, 0.01, 10), gold(), {});
        const pivot = group(bracket, 'collector', [0, 0.7, 0]);
        solarPanel(pivot, 0.64, 0.43, 3, 2);
        v.collectors.push(pivot);
      }
    }
    if (name === 'clock-tower') {
      v.dial = [];
      for (const [side, nx, nz] of [['front',0,1],['right',1,0],['back',0,-1],['left',-1,0]] as const) {
        for (const kind of ['hour', 'minute']) {
          const hand = e.findByName(kind + '_' + side);
          if (hand) v.dial.push({ hand, minute: kind === 'minute', nx, nz });
        }
      }
      this.poseDial(v); // asleep, every face reads twenty past four from the first frame
      v.glass = this.clockGlass(e);
      this.poseGlass(v); // smashed until Tock has the Glass to mend it (an old save shows whichever is true for it)
    }
    if (seaLock) {
      v.lockLeaves = [];
      for (const side of ['left', 'right'] as const) {
        const node = e.findByName('leaf_' + side);
        if (node) v.lockLeaves.push({ node, side });
      }
      v.lockGear = e.findByName('gear') ?? undefined;
      this.poseLock(v); // a lock that is already awake (a loaded save, or its model arriving late) stands open
    }
    if (observatory) {
      // #981: the dome's halves and the telescope, turned toward the island's middle (the park), in the model's units
      const inv = v.root.getRotation().clone().invert();
      const way = inv.transformVector(new pc.Vec3(-v.m.x, 0, -v.m.z));
      v.dome = new ObservatoryDome(e, { x: way.x, z: way.z });
      this.domeView = v;
      this.poseDome(v); // an observatory already awake stands open, its telescope on the island
    }
    if (name === 'great-greenhouse' && v.m.type === 'core') {
      v.vents = new GreenhouseVents(e);
      this.ventView = v;
      this.poseVents(v); // a greenhouse already awake stands with its panes open
    }
    if (v.fountain) {
      // The park fountain: the hand-built model is its dry look; the flowing three-tier fountain replaces it on waking.
      // The withered sprout stays, on top of the model: it pulses gold when the fountain is ready.
      const sprout = v.spin[0];
      v.fountain.hidden = (v.body.children as pc.Entity[]).filter((c) => c !== v.extras && c !== v.fountain!.apron && c !== sprout && c.enabled);
      for (const c of v.fountain.hidden) c.enabled = false;
      const p = sprout.getLocalPosition();
      sprout.setLocalPosition(p.x, this.modelTop(e) * pick[1] - 0.03, p.z);
      e.setLocalScale(pick[1], pick[1], pick[1]);
      if (pick[0] === 'dry-fountain') {
        meshShape(e, fxMesh(this.device(), 'fountain-inlay', fountainInlay),
          mat(PALETTE.brass, { gloss: 0.68, emissive: PALETTE.trim.amber, emissiveIntensity: 0.52 }),
          { name: 'sun-leaf-inlay', scale: 1 / pick[1] });
      }
      v.body.addChild(e);
      v.model = e;
      return;
    }
    const keep = new Set<pc.Entity>([v.extras, ...(v.poleArm ? [v.poleArm] : [])]);
    if (v.water) {
      keep.add(v.water);
      if (v.water.parent !== v.body) v.water.reparent(v.body);
    }
    const top = this.modelTop(e) * pick[1];
    if (v.m.type === 'core')
      for (const c of v.spin) {
        keep.add(c);
        if (c.parent !== v.body) c.reparent(v.body);
        c.setLocalPosition(0, top + 0.45, 0);
      }
    for (const c of [...v.body.children] as pc.Entity[]) if (!keep.has(c)) c.enabled = false;
    e.setLocalScale(pick[1], pick[1], pick[1]);
    v.body.addChild(e);
    v.model = e;
  }

  /** The landmark's state, as its tags say. */
  private coreStateOf(v: MachineView): 'dormant' | 'ready' | 'awake' {
    return v.root.tags.has('awake') ? 'awake' : v.root.tags.has('ready') ? 'ready' : 'dormant';
  }

  /**
   * The Clock Tower's hands, on all four faces: twenty past four while it sleeps, the game clock once awake (and
   * running forward from one to the other as it wakes).
   */
  private poseDial(v: MachineView) {
    if (!v.dial) return;
    const wake = v.dialWake ?? (this.coreStateOf(v) === 'awake' ? 1 : 0);
    const time = dialTime(wake, this.sim.clock.hour(), this.sim.clock.minute());
    for (const { hand, minute, nx, nz } of v.dial) {
      // the model's hands are built at ten past ten; turn from there about each face's outward normal
      const turn = handTurn(minute, time);
      hand.setLocalEulerAngles(turn * nx, 0, turn * nz);
    }
  }

  /**
   * The Clock Tower's broken glass, in the model's own units under the model: jagged pieces left in each face's rim
   * round a hole, dark cracks across them, and bits of glass on the ground at its foot. Tock's "The clock face is
   * shattered" is true of what the player sees.
   */
  private clockGlass(model: pc.Entity): pc.Entity {
    const dev = this.device();
    const root = new pc.Entity('broken-glass');
    meshShape(root, fxMesh(dev, 'clock-glass-pieces', () => clockGlassGeometry('pieces')),
      mat(PALETTE.clockGlass.pieces, { gloss: 0.92, metal: 0.25, opacity: 0.72, doubleSided: true }), { name: 'glass-pieces' });
    meshShape(root, fxMesh(dev, 'clock-glass-cracks', () => clockGlassGeometry('cracks')),
      mat(PALETTE.clockGlass.cracks, { gloss: 0.3, doubleSided: true }), { name: 'glass-cracks' });
    meshShape(root, fxMesh(dev, 'clock-glass-fallen', () => clockGlassGeometry('fallen')),
      mat(PALETTE.clockGlass.fallen, { gloss: 0.95, metal: 0.4, doubleSided: true }), { name: 'glass-fallen' });
    model.addChild(root);
    return root;
  }

  /** The broken glass shows until Tock has been given the Glass to mend it, and never once the tower is awake. */
  private poseGlass(v: MachineView) {
    if (!v.glass) return;
    const step = CLOCK_KEEPER ? this.sim.state.salvage?.keepers[CLOCK_KEEPER]?.step : undefined;
    const broken = clockGlassBroken(step, this.coreStateOf(v));
    if (v.glass.enabled !== broken) v.glass.enabled = broken;
  }

  /** #981: the Great Greenhouse's side panes: shut while it sleeps, swung open once awake (one after another as it wakes). */
  private poseVents(v: MachineView) {
    if (!v.vents) return;
    v.vents.pose(v.ventOpen ?? (this.coreStateOf(v) === 'awake' ? 1 : 0));
  }

  /** #981: where the Great Greenhouse's open panes are (world), for the bees that fly in; none while they are shut. */
  greenhouseOpenings(): VentOpening[] {
    const v = this.ventView;
    if (!v?.vents || v.root.parent === null || this.views.get(v.m.id) !== v || !v.model?.enabled) return [];
    return v.vents.openings();
  }

  /** #981: the Sky Observatory's dome: shut while it sleeps, rolled open with the telescope on the island once awake. */
  private poseDome(v: MachineView) {
    if (!v.dome) return;
    v.dome.pose(v.domeOpen ?? (this.coreStateOf(v) === 'awake' ? 1 : 0));
  }

  /** #981: the Sky Observatory's dome and telescope, once drawn (for tests) */
  get observatoryDome(): ObservatoryDome | undefined {
    const v = this.domeView;
    return v && this.views.get(v.m.id) === v ? v.dome : undefined;
  }

  private domeView?: MachineView;

  /** #981: the Great Greenhouse's view once its panes are drawn (the bees look up its open panes) */
  private ventView?: MachineView;

  /** The Sea Lock's doors: shut while it sleeps, swung open once awake (the winding gear turns as they move). */
  private poseLock(v: MachineView) {
    if (!v.lockLeaves) return;
    const open = v.lockOpen ?? lockOpenFor(this.coreStateOf(v));
    for (const { node, side } of v.lockLeaves) node.setLocalEulerAngles(0, lockLeafAngle(side, open), 0);
    v.lockGear?.setLocalEulerAngles(-720 * open, 0, 0);
  }

  /**
   * Look 3.19: the Mother Tree's sandstone planter with its brass collar (the spec's "planter base and collar only";
   * the tree stays procedural). The planter is taller than the procedural ring, so the tree, its orbs and its
   * resonance canopy are raised to grow out of the collar, and the charge light moves to the planter's front.
   */
  private motherCollar(v: MachineView) {
    const e = v.planter && MODELS!.instantiateMerged('mother-tree-collar');
    if (!e || !v.planter) return;
    const S = MotherCollar.scale;
    v.planter.enabled = false;
    e.setLocalScale(S, S, S);
    v.body.addChild(e);
    v.model = e;
    const lift = MotherCollar.top * S - 0.2;
    v.treeLift = lift;
    for (const c of v.body.children as pc.Entity[]) {
      if (c === v.planter || c === e || c === v.extras || c === v.light) continue;
      const p = c.getLocalPosition();
      c.setLocalPosition(p.x, p.y + lift, p.z);
    }
    v.light?.setLocalPosition(0, 0.46 * S, 0.76 * S);
  }

  /** Height of a model entity's meshes (local space, unscaled). */
  private modelTop(e: pc.Entity): number {
    let top = 0;
    e.syncHierarchy();
    for (const r of e.findComponents('render') as pc.RenderComponent[]) for (const mi of r.meshInstances) top = Math.max(top, mi.aabb.getMax().y - e.getPosition().y);
    return top;
  }

  private landmarkKind(m: MachineData): string {
    const id = this.sim.areas.areaOf({ roofId: m.roofId, x: m.x, z: m.z });
    return id ? this.sim.areas.info(id).landmarkKind : '';
  }

  /**
   * The park's fountain. Dry: grey cracked stone, a dusty empty basin, dead vines and a wilted sprout. Awake: cream
   * stone with gold rims, three tiers of glowing water spilling into each other, the leaf emblem glowing on top and
   * flower beds at the four corners of its footprint (steps face the paths between them).
   */
  private fountain(v: MachineView) {
    const b = v.body;
    const F = FOUNTAIN;
    const dev = this.device();
    v.coreBase = uniqueMat(PALETTE.fountainStone, { gloss: 0.25 });
    // the leaf sprout: withered until the fountain wakes (pulses gold when it is ready)
    v.coreMat = uniqueMat(PALETTE.plastic.agedVein, { gloss: 0.5, emissive: PALETTE.emissiveOff, emissiveIntensity: 1 });
    const trim = uniqueMat(PALETTE.stone.shadow, { gloss: 0.3 });
    const stone = v.coreBase;
    const rim = (ringRadius: number, tubeRadius: number) => fxMesh(dev, `ring:${ringRadius}:${tubeRadius}`, () => new pc.TorusGeometry({ ringRadius, tubeRadius, segments: 24, sides: 6 }));
    const flare = (baseRadius: number, peakRadius: number, height: number) => fxMesh(dev, `flare:${baseRadius}:${peakRadius}:${height}`, () => new pc.ConeGeometry({ baseRadius, peakRadius, height, heightSegments: 1, capSegments: 18 }));

    // Span the diagonal of the four foundation tiles, with a low rolled lip against the paving.
    // This stays in place through the dry GLB / flowing model swap.
    const apron = group(b, 'fountain-apron');
    part(apron, latheAuto('park-apron', [
      [1.45, -.025], [1.45, .033], [1.436, .052], [1.41, .062], [.78, .062],
    ], 96), mat(PALETTE.paveAlive[1]));
    part(apron, latheAuto('park-coping', [
      [1.33, .058], [1.32, .104], [1.305, .117], [1.24, .117], [1.225, .102], [1.225, .06],
    ], 96), mat(PALETTE.paveAlive[2]));
    part(apron, latheAuto('park-fillet', [[1.37, .063], [1.36, .065], [1.35, .063]], 96),
      mat(PALETTE.brass, { gloss: .35 }));
    part(apron, latheAuto('park-sill', [[.984, .06], [.98, .09], [.96, .103], [.82, .103]], 80),
      mat(PALETTE.paveAlive[0]));
    shape(b, 'cylinder', stone, { pos: [0, 0.1, 0], scale: [1.78, 0.06, 1.78], shadow: true });
    // #984: the maker's tag, tied over the bowl's rim on the side facing the beach steps (script section 4, V30;
    // its back is V31, once the fountain wakes). On the apron, which stays through the dry and flowing models (the
    // extras are rebuilt with every level, which took the tag with them).
    // (south-west of the middle, clear of the Scrap pile on the path, facing out where its prompt is)
    const tag = group(apron, 'maker-tag', [-0.45, 0, 0.745]);
    tag.setLocalEulerAngles(0, -31, 0);
    // a manila luggage tag (the stone is cream, so a paper note would vanish against it), on a string over the rim
    const paper = mat(PALETTE.makerNote.tag, { gloss: 0.1 });
    const ink = mat(PALETTE.makerNote.ink);
    shape(tag, 'box', mat(PALETTE.makerNote.string), { pos: [0, 0.39, -0.02], scale: [0.014, 0.014, 0.12] });
    shape(tag, 'box', mat(PALETTE.makerNote.string), { pos: [0, 0.35, 0.04], scale: [0.012, 0.08, 0.012] });
    const card = group(tag, 'card', [0, 0.2, 0.05]);
    card.setLocalEulerAngles(-8, 0, 7);
    shape(card, 'box', paper, { scale: [0.24, 0.28, 0.012], shadow: true });
    shape(card, 'cylinder', ink, { pos: [0, 0.105, 0.007], scale: [0.03, 0.003, 0.03], rot: [90, 0, 0] }); // its eyelet
    for (const [y, w] of [[0.05, 0.17], [0.01, 0.14], [-0.03, 0.17], [-0.07, 0.1]]) shape(card, 'box', ink, { pos: [(w - 0.17) / 2, y, 0.007], scale: [w, 0.011, 0.002] });
    // An open basin, with room below the surface for the koi and a foot for the central column.
    part(b, latheAuto('park-bowl', [
      [.82, .12], [.9, .35], [.88, .37], [.81, .37], [.795, .35], [.74, .18], [.7, .15],
      [.24, .15], [.19, .18], [.15, .38],
    ], 64), stone, { shadow: true });
    meshShape(b, rim(0.845, 0.05), trim, { pos: [0, 0.37, 0] });
    // Stem and two bowls, each with its rim.
    shape(b, 'cylinder', stone, { pos: [0, 0.42, 0], scale: [0.42, 0.12, 0.42] });
    shape(b, 'cylinder', stone, { pos: [0, 0.6, 0], scale: [0.24, 0.36, 0.24], shadow: true });
    meshShape(b, flare(0.13, 0.5, 0.15), stone, { pos: [0, 0.795, 0], shadow: true });
    meshShape(b, rim(0.48, 0.03), trim, { pos: [0, 0.87, 0] });
    shape(b, 'cylinder', stone, { pos: [0, 0.99, 0], scale: [0.16, 0.26, 0.16], shadow: true });
    meshShape(b, flare(0.09, 0.3, 0.11), stone, { pos: [0, 1.155, 0], shadow: true });
    meshShape(b, rim(0.285, 0.024), trim, { pos: [0, 1.21, 0] });
    shape(b, 'cylinder', stone, { pos: [0, 1.26, 0], scale: [0.1, 0.12, 0.1] });
    shape(b, 'sphere', trim, { pos: [0, 1.34, 0], scale: [0.17, 0.12, 0.17] });

    // The leaf sprout (the game's emblem): three leaves on the finial.
    const sprout = group(b, 'crystal', [0, F.sproutY, 0]);
    shape(sprout, 'sphere', v.coreMat, { pos: [0, 0.2, 0], scale: [0.17, 0.4, 0.06], shadow: true });
    for (const side of [-1, 1]) shape(sprout, 'sphere', v.coreMat, { pos: [side * 0.13, 0.1, 0], scale: [0.14, 0.3, 0.05], rot: [0, 0, side * -48], shadow: true });
    v.spin.push(sprout);
    v.rings = [];

    // Dry look: a dusty basin floor, cracks, rubble, dead leaves, vines hanging dead from the bowl, bare twigs.
    const dry = group(b, 'dry');
    const dust = mat(PALETTE.basinDark);
    const dead = mat(PALETTE.wood.dark);
    shape(dry, 'cylinder', dust, { pos: [0, 0.362, 0], scale: [F.waterR * 2, 0.006, F.waterR * 2] });
    shape(dry, 'box', mat(PALETTE.crack), { pos: [0.42, 0.367, 0.3], scale: [0.5, 0.004, 0.03], rot: [0, 35, 0] });
    shape(dry, 'box', mat(PALETTE.crack), { pos: [0.52, 0.367, 0.12], scale: [0.26, 0.004, 0.025], rot: [0, -40, 0] });
    shape(dry, 'box', mat(PALETTE.crack), { pos: [-0.35, 0.367, -0.45], scale: [0.4, 0.004, 0.03], rot: [0, 70, 0] });
    shape(dry, 'box', mat(PALETTE.crack), { pos: [0.6, 0.24, 0.63], scale: [0.03, 0.24, 0.03], rot: [0, 45, 14] });
    shape(dry, 'box', mat(PALETTE.crack), { pos: [-0.86, 0.22, 0.2], scale: [0.03, 0.2, 0.03], rot: [0, -13, -16] });
    shape(dry, 'box', mat(PALETTE.debris), { pos: [-0.45, 0.39, 0.38], scale: [0.14, 0.07, 0.11], rot: [0, 25, 8], shadow: true });
    shape(dry, 'box', mat(PALETTE.debris), { pos: [-0.3, 0.38, 0.5], scale: [0.08, 0.05, 0.07], rot: [10, 60, 0] });
    shape(dry, 'box', mat(PALETTE.debris), { pos: [0.95, 0.1, -0.3], scale: [0.12, 0.08, 0.1], rot: [0, 30, 12], shadow: true });
    for (const [x, z, s] of [[0.3, -0.5, 0.12], [-0.55, -0.1, 0.1], [0.1, 0.62, 0.11]]) shape(dry, 'sphere', dead, { pos: [x, 0.368, z], scale: [s, 0.012, s * 0.7], rot: [0, x * 200, 0] });
    for (const [a, len] of [[0.6, 0.3], [2.5, 0.22], [4.1, 0.34], [5.3, 0.18]]) shape(dry, 'cylinder', dead, { pos: [Math.cos(a) * 0.5, 0.86 - len / 2, Math.sin(a) * 0.5], scale: [0.022, len, 0.022], rot: [Math.sin(a) * 5, 0, -Math.cos(a) * 5] });

    // Flowing look: water in every tier, ribbons falling between them, ripples, foam, sparkles, a halo on the sprout.
    const wet = group(b, 'wet');
    const waterMat = mat(PALETTE.aqua.teal, { gloss: 0.9, emissive: PALETTE.aqua.deep, emissiveIntensity: 0.5, opacity: 0.52 });
    const fallMat = mat(PALETTE.aqua.foam, { emissive: PALETTE.glow.eyeSoft, emissiveIntensity: 0.9, opacity: 0.72, doubleSided: true });
    const foamMat = mat(PALETTE.glow.beam, { emissive: PALETTE.glow.cyanSoft, emissiveIntensity: 0.9 });
    v.water = shape(wet, 'cylinder', waterMat, { pos: [0, F.waterDry, 0], scale: [F.waterR * 2, 0.01, F.waterR * 2] });
    shape(wet, 'cylinder', waterMat, { pos: [0, 0.872, 0], scale: [0.92, 0.008, 0.92] });
    shape(wet, 'cylinder', waterMat, { pos: [0, 1.212, 0], scale: [0.54, 0.008, 0.54] });
    const fx: FountainFx = { k: 0, trim, dry, wet, apron, lush: group(b, 'lush', [0, .062, 0]), falls: [], ripples: [], sparks: [], drops: [], halo: wet };
    F.falls.forEach((f, i) => {
      const fall = meshShape(wet, fxMesh(dev, `falls:${i}`, () => fallsGeometry(f.n, f.r0, f.r1, f.y0 - f.y1)), fallMat, { pos: [0, f.y0, 0], receive: false });
      fx.falls.push(fall);
    });
    meshShape(wet, rim(F.falls[0].r1, 0.022), foamMat, { pos: [0, F.waterFull + 0.004, 0], scale: [1, 0.3, 1] });
    for (let i = 0; i < 3; i++) fx.ripples.push(meshShape(wet, rim(0.5, 0.008), foamMat, { scale: [1, 0.4, 1], receive: false }));
    for (let i = 0; i < 5; i++) fx.sparks.push(shape(wet, 'sphere', foamMat, { scale: 0.03, receive: false }));
    for (let i = 0; i < 4; i++) fx.drops.push(shape(wet, 'sphere', fallMat, { scale: [0.035, 0.06, 0.035], receive: false }));
    fx.halo = shape(wet, 'sphere', mat(PALETTE.glow.sun, { emissive: PALETTE.glow.lamp, emissiveIntensity: 0.5, opacity: 0.12 }), { pos: [0, F.sproutY + 0.2, 0], scale: 0.62, receive: false });
    wet.enabled = false;

    // A low evergreen collar with taller flowers at the diagonals. Grow upwards in place
    // so the roots never sweep through the basin or out across the paving.
    for (let c = 0; c < 8; c++) {
      const a = c * Math.PI / 4;
      const bed = group(fx.lush, 'bed', [Math.cos(a) * 1.09, 0, Math.sin(a) * 1.09]);
      bed.setLocalEulerAngles(0, -45 * c, 0);
      bed.addComponent('render', { meshInstances: [new pc.MeshInstance(bedMesh(dev, c % 4), foliageMaterial())],
        castShadows: true, receiveShadows: true });
    }
    fx.lush.enabled = false;
    v.fountain = fx;
    this.fountainWake(v, 0);
    this.fountainPose(fx, 0);
  }

  /** How far the fountain has woken (0 dry, 1 flowing): water level, the falls unrolling, beds growing, the sprout lifting. */
  private fountainWake(v: MachineView, k: number) {
    const f = v.fountain!;
    f.k = k;
    v.water!.setLocalPosition(0, FOUNTAIN.waterDry + (FOUNTAIN.waterFull - FOUNTAIN.waterDry) * k, 0);
    const g = Math.max(0.0001, k);
    f.lush.setLocalScale(1, g, 1);
    f.falls.forEach((e) => e.setLocalScale(1, g, 1));
    f.halo.setLocalScale(0.62 * g, 0.62 * g, 0.62 * g);
    // wilted: small and hanging to one side
    const s = 0.7 + 0.3 * k;
    v.spin[0].setLocalScale(s, s, s);
    v.spin[0].setLocalEulerAngles(0, 30, 62 * (1 - k));
    v.spin[0].setLocalPosition(0.05 * (1 - k), FOUNTAIN.sproutY - 0.04 * (1 - k), 0);
  }

  /** The flowing fountain's moving parts at time `t` (also their resting pose, with reduced motion). */
  private fountainPose(f: FountainFx, t: number) {
    const F = FOUNTAIN;
    const g = Math.max(0.0001, f.k);
    f.falls.forEach((e, i) => {
      e.setLocalEulerAngles(0, Math.sin(t * 0.9 + i * 2) * 5, 0);
      e.setLocalScale(1, g * (1 + Math.sin(t * 5 + i * 2) * 0.03), 1);
    });
    // Ripples widen from the foot of the falls to the rim, rising out of the water and sinking back into it.
    f.ripples.forEach((e, i) => {
      const u = (t * 0.28 + i / f.ripples.length) % 1;
      const r = F.falls[0].r1 + 0.02 + (F.waterR - 0.03 - F.falls[0].r1) * u;
      e.setLocalScale(r / 0.5, 0.4, r / 0.5);
      e.setLocalPosition(0, F.waterFull + 0.004 + 0.008 * (Math.sin(u * Math.PI) - 1), 0);
    });
    f.sparks.forEach((e, i) => {
      const a = i * 2.4 + t * 0.25;
      const r = 0.45 + (i % 3) * 0.16;
      e.setLocalPosition(Math.cos(a) * r, 0.6 + ((i * 0.29) % 1) * 0.75 + Math.sin(t * 1.3 + i) * 0.05, Math.sin(a) * r);
      const s = 0.012 + 0.03 * Math.max(0, Math.sin(t * 3.1 + i * 1.9));
      e.setLocalScale(s, s, s);
    });
    // Drops run down the lower falls (same curve as the ribbons).
    const low = F.falls[0];
    f.drops.forEach((e, i) => {
      const u = (t * 0.8 + i * 0.37) % 1;
      const a = ((i * 3 + 0.5) / low.n) * Math.PI * 2;
      const r = low.r0 + (low.r1 - low.r0) * Math.sqrt(u) + 0.012;
      e.setLocalPosition(Math.cos(a) * r, low.y0 - (low.y0 - low.y1) * u * u, Math.sin(a) * r);
    });
    const h = 0.62 * g * (1 + Math.sin(t * 2.2) * 0.08);
    f.halo.setLocalScale(h, h, h);
  }

  /** The canal lock's basin (the plain fountain look: a cracked stone basin that fills when it wakes). */
  private basin(v: MachineView) {
    const b = v.body;
    v.coreBase = uniqueMat(PALETTE.fountainStone, { gloss: 0.25 });
    v.coreMat = uniqueMat(PALETTE.gaugeDormant, { gloss: 0.8, emissive: PALETTE.emissiveOff, emissiveIntensity: 1 });
    part(b, latheAuto('fountainBasin', [[0, 0.02], [0.86, 0.02], [0.9, 0.06], [0.9, 0.3], [0.88, 0.35], [0.84, 0.36], [0.8, 0.34], [0.79, 0.3], [0.79, 0.13], [0.79, 0.13], [0, 0.13]], 28), v.coreBase, { shadow: true });
    part(b, rcyl(0.905, 0.14, 0.155, 0.005, 0.005, 28), creamSeam(), {});
    part(b, rcyl(0.79, 0.13, 0.145, 0, 0, 24), mat(PALETTE.basinDark), {});
    const water = part(b, rcyl(0.79, -0.01, 0.01, 0, 0, 24), mat(PALETTE.water, { gloss: 0.9, opacity: 0.85 }), { pos: [0, 0.2, 0] });
    water.enabled = false;
    v.water = water;
    part(b, latheAuto('fountainColumn', [[0.16, 0.3], [0.12, 0.36], [0.1, 0.5], [0.1, 0.9], [0.13, 0.97], [0.13, 0.97], [0.35, 0.97], [0.35, 1.07], [0.35, 1.07], [0, 1.07]], 16), v.coreBase, { shadow: true });
    const crystal = group(b, 'crystal', [0, 1.22, 0]);
    part(crystal, ball(7, 10), v.coreMat, { scale: [0.22, 0.3, 0.22], shadow: true });
    v.spin.push(crystal);
    v.rings = [];
    for (let i = 0; i < 2; i++) {
      const r = part(b, ring(24, 5), mat(PALETTE.water, { emissive: PALETTE.water, emissiveIntensity: 1.2 }), { pos: [0, 1.1 + i * 0.3, 0], scale: [0.8 - i * 0.25, 0.06, 0.8 - i * 0.25] });
      r.enabled = false;
      v.rings.push(r);
    }
    shape(b, 'box', mat(PALETTE.crack), { pos: [0.55, 0.2, 0.6], scale: [0.03, 0.3, 0.03], rot: [0, 45, 14] });
  }

  /** The Reservoir's Old Cistern: a big round tank, dry and rusty until it wakes. */
  private cistern(v: MachineView) {
    const b = v.body;
    v.coreBase = uniqueMat(PALETTE.cisternStone, { gloss: 0.25 });
    v.coreMat = uniqueMat(PALETTE.gaugeDormant, { gloss: 0.8, emissive: PALETTE.emissiveOff, emissiveIntensity: 1 });
    part(b, latheAuto('cisternTank', [[0, 0], [0.82, 0], [0.85, 0.04], [0.85, 0.86], [0.87, 0.9], [0.85, 0.93], [0.78, 0.93], [0.76, 0.9], [0.76, 0.9], [0, 0.9]], 28), v.coreBase, { shadow: true });
    for (let i = 0; i < 3; i++) part(b, rcyl(0.865, 0.18 + i * 0.25, 0.22 + i * 0.25, 0.01, 0.01, 28), mat(PALETTE.cisternBand, { metal: 0.4, gloss: 0.4 }), {});
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      bolts(b, [[Math.cos(a) * 0.875, 0.45, Math.sin(a) * 0.875]], 0.035, mat(PALETTE.cisternBand, { metal: 0.4, gloss: 0.4 }));
    }
    part(b, rcyl(0.76, 0.875, 0.89, 0, 0, 24), mat(PALETTE.cisternDark), {});
    const water = part(b, rcyl(0.75, -0.01, 0.01, 0, 0, 24), mat(PALETTE.water, { gloss: 0.9, opacity: 0.85 }), { pos: [0, 0.3, 0] });
    water.enabled = false;
    v.water = water;
    // spout + pipe down to the roof
    part(b, tube('cisternPipe', bezier([0.8, 0.62, 0], [1.02, 0.62, 0], [1.02, 0.4, 0], 6).concat([[1.02, 0, 0]]), 0.055, { sides: 8 }), metal(), { shadow: true });
    part(b, ring(14, 4, 0.12), gold(), { pos: [1.09, 0.3, 0], scale: [0.16, 0.16, 0.16], rot: [0, 0, 90] });
    // gauge crystal: lights up when the cistern wakes
    const crystal = group(b, 'crystal', [0, 1.35, 0]);
    part(crystal, ball(7, 10), v.coreMat, { scale: [0.3, 0.42, 0.3], shadow: true });
    v.spin.push(crystal);
    v.rings = [];
    for (let i = 0; i < 2; i++) {
      const r = part(b, ring(24, 5), mat(PALETTE.water, { emissive: PALETTE.water, emissiveIntensity: 1.2 }), { pos: [0, 1.2 + i * 0.4, 0], scale: [1.0 - i * 0.3, 0.08, 1.0 - i * 0.3] });
      r.enabled = false;
      v.rings.push(r);
    }
    shape(b, 'box', mat(PALETTE.crack), { pos: [0.6, 0.5, 0.62], scale: [0.03, 0.5, 0.03], rot: [0, 45, 14] });
  }

  /** The Canopy's Elder Tree: bare and dormant, with a charge ring of seed-lights around its roots. */
  private elderTree(v: MachineView) {
    const b = v.body;
    v.coreBase = uniqueMat(PALETTE.elderBark, { gloss: 0.2 });
    v.coreMat = uniqueMat(PALETTE.elderCrystal, { gloss: 0.5, emissive: PALETTE.emissiveOff, emissiveIntensity: 1 });
    part(b, rcyl(0.5, -0.5, 0.5, 0.04, 0.02, 14), mat(PALETTE.elderGround), { pos: [0, 0.08, 0], scale: [1.85, 0.16, 1.85], shadow: true });
    if (this.sim.areas.map.gen === ISLAND_GEN) {
      // Use the same branch skeleton throughout. The giant generator adds
      // leaf sprays progressively, with lanterns on the final stage.
      const tree = group(b, 'elder-crown', [0, 0.14, 0]);
      tree.setLocalScale(0.76, 0.83, 0.76);
      const mesh = (stage: GiantStage) => treeMesh(this.device(), giantGeo(stage, 2, 2));
      const instance = new pc.MeshInstance(mesh(0), foliageMaterial());
      tree.addComponent('render', { meshInstances: [instance], castShadows: true, receiveShadows: true });
      let current: GiantStage = 0;
      v.elderStage = (stage) => {
        if (stage === current || !tree.render) return;
        instance.mesh = mesh(stage);
        current = stage;
      };
      v.canopy = tree;
    } else {
      for (let i = 0; i < 4; i++)
        part(b, rcyl(0.5, -0.5, 0.5, 0.04, 0.02, 14), v.coreBase, { pos: [Math.sin(i * 1.3) * 0.08, 0.45 + i * 0.5, Math.cos(i * 1.3) * 0.08], scale: [0.62 - i * 0.1, 0.56, 0.62 - i * 0.1], rot: [5 - i * 3, i * 25, 6 - i * 4], shadow: true });
      for (let r = 0; r < 5; r++) {
        const a = r * 1.25;
        part(b, ball(5, 8), v.coreBase, { pos: [Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5], scale: [0.14, 0.5, 0.14], rot: [Math.sin(a) * 75, 0, Math.cos(a) * 75] });
      }
      const bare = group(b, 'bare', [0, 2.2, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 360;
        const br = group(bare, 'branch');
        br.setLocalEulerAngles(0, a, 0);
        part(br, rod(), v.coreBase, { pos: [0.35, 0.25, 0], scale: [0.08, 0.8, 0.08], rot: [0, 0, -50], shadow: true });
        part(br, rod(), v.coreBase, { pos: [0.62, 0.62, 0], scale: [0.05, 0.4, 0.05], rot: [0, 0, -15] });
      }
      v.bare = bare;
      const canopy = group(b, 'canopy', [0, 2.45, 0]);
      const leaves: [number, number, number, number, string][] = [
        [0, 0.4, 0, 2.3, PALETTE.shrub[0]],
        [0.8, 0.0, 0.35, 1.5, PALETTE.shrub[1]],
        [-0.75, 0.1, -0.3, 1.6, PALETTE.shrub[2]],
        [0.2, 0.05, -0.85, 1.4, PALETTE.shrub[1]],
        [-0.35, 0.0, 0.8, 1.4, PALETTE.shrub[0]],
        [0, 1.1, 0, 1.3, PALETTE.canopyTop],
      ];
      for (const [x, y, z, sz, c] of leaves) part(canopy, ball(7, 10), mat(c), { pos: [x, y, z], scale: [sz, sz * 0.75, sz], shadow: true });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        part(canopy, ball(4, 6), mat(PALETTE.flower[i % 5]), { pos: [Math.cos(a) * 1.1, 0.2 + (i % 3) * 0.3, Math.sin(a) * 1.1], scale: 0.16 });
      }
      canopy.setLocalScale(0.0001, 0.0001, 0.0001);
      canopy.enabled = false;
      v.canopy = canopy;
    }
    // Charge ring: one seed-light per point of charge, around the roots (readable from any zoom).
    v.orbs = [];
    const n = TUNING.neighbourhood.canopy.threshold;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      v.orbs.push(part(b, ball(5, 7), orbOff(), { pos: [Math.cos(a) * 0.86, 0.2, Math.sin(a) * 0.86], scale: 0.12 }));
    }
    v.rings = [];
    const crystal = group(b, 'crystal', [0, 1.4, 0]);
    part(crystal, ball(5, 8), v.coreMat, { pos: [0, 0, 0.3], scale: [0.16, 0.2, 0.1] });
    v.spin.push(crystal);
  }

  /** Reservoir Garden: a white basin with a lily pad garden; its water level shows the Overflow fill. */
  private reservoirGarden(v: MachineView) {
    const b = v.body;
    // a bevelled cream basin (an open lathe: outer wall, rounded lip, inner wall) with a seam and bolts
    part(b, latheAuto('gardenBasin', [[0, 0.02], [0.4, 0.02], [0.43, 0.05], [0.43, 0.25], [0.42, 0.29], [0.4, 0.3], [0.38, 0.29], [0.37, 0.26], [0.37, 0.04], [0, 0.04]], 24), cream(), { shadow: true });
    part(b, rcyl(0.435, 0.12, 0.134, 0.005, 0.005, 24), creamSeam(), {});
    v.water = part(b, rcyl(0.37, -0.01, 0.01, 0, 0, 20), mat(PALETTE.water, { gloss: 0.9, emissive: PALETTE.gardenWaterGlow, emissiveIntensity: 0.3 }), { pos: [0, 0.12, 0] });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      v.bob.push(part(b, rcyl(0.09, 0, 0.015, 0.005, 0, 10), mat(PALETTE.lilyPad), { pos: [Math.cos(a) * 0.2, 0.26, Math.sin(a) * 0.2] }));
    }
    part(b, ball(4, 8), mat(PALETTE.bougainvillea[2]), { pos: [0.18, 0.3, 0.05], scale: [0.08, 0.05, 0.08] });
    // little fountain spout with a metal collar
    part(b, rcyl(0.04, 0.04, 0.53, 0.015, 0, 10), cream(), { shadow: true });
    part(b, rcyl(0.05, 0.4, 0.43, 0.008, 0.008, 10), metal(), {});
    v.light = part(b, ball(5, 8), mat(PALETTE.water, { emissive: PALETTE.water, emissiveIntensity: 1.4 }), { pos: [0, 0.56, 0], scale: 0.07 });
  }

  /** Bloom Relay: a slim white mast with a leafy dish and a glowing tip. */
  private relay(v: MachineView) {
    const b = v.body;
    part(b, rcyl(0.3, 0, 0.12, 0.035, 0.01, 18), cream(), { shadow: true });
    part(b, rcyl(0.305, 0.05, 0.062, 0.004, 0.004, 18), creamSeam(), {});
    bolts(b, [0, 1, 2, 3].map((i) => [Math.cos(i * 1.571 + 0.4) * 0.24, 0.12, Math.sin(i * 1.571 + 0.4) * 0.24] as [number, number, number]), 0.03, gold());
    part(b, latheAuto('relayMast', [[0.07, 0.1], [0.07, 0.16], [0.05, 0.22], [0.042, 1.08], [0.042, 1.08], [0, 1.08]], 10), cream(), { shadow: true });
    for (const y of [0.4, 0.7]) part(b, rcyl(0.055, y, y + 0.03, 0.01, 0.01, 10), metal(), {});
    part(b, ring(20, 6), mat(PALETTE.lilyPad), { pos: [0, 0.95, 0], scale: [0.42, 0.08, 0.42] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(b, ball(3, 6), leafMat(i), { pos: [Math.cos(a) * 0.2, 0.96, Math.sin(a) * 0.2], scale: [0.12, 0.03, 0.06], rot: [0, (-a * 180) / Math.PI, 15] });
    }
    // the dish: a shallow cream bowl with a metal rim
    part(b, latheAuto('relayDish', [[0, 1.02], [0.06, 1.04], [0.14, 1.12], [0.16, 1.17], [0.16, 1.17], [0.13, 1.15], [0.05, 1.1], [0, 1.09]], 14), cream(), { shadow: true });
    part(b, ring(18, 4, 0.12), metal(), { pos: [0, 1.17, 0], scale: [0.33, 0.06, 0.33] });
    v.light = part(b, ball(5, 8), mat(PALETTE.relayGlow, { emissive: PALETTE.relayGlow, emissiveIntensity: 1.6 }), { pos: [0, 1.28, 0], scale: 0.1 });
    this.poleArm(v);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      v.bob.push(part(b, ball(4, 6), mat(PALETTE.flower[i % PALETTE.flower.length]), { pos: [Math.cos(a) * 0.22, 0.16, Math.sin(a) * 0.22], scale: [0.08, 0.05, 0.08] }));
    }
  }

  /**
   * E23.4.2.1 Reservoir: a round cream tank on a stone footing filling its 2×2 plot, with a gold rim and a dark
   * inner wall. Its water (a gently turning glowing disc) sits as high as its level; a glass gauge up its side fills
   * blue to match, and a ladder climbs to the rim. Empty, it shows its dry floor.
   */
  private waterTank(v: MachineView) {
    const b = v.body;
    part(b, rcyl(0.92, 0, 0.1, 0.03, 0.01, 28), creamSeam(), { shadow: true });
    // an open cup: up the outside, over the lip, down the inside to the floor (so the water inside shows)
    const cup: [number, number][] = [[0.84, 0.1], [0.84, TANK.top], [0.81, TANK.top + 0.045], [0.78, TANK.top], [0.78, TANK.floor], [0, TANK.floor]];
    part(b, latheAuto('waterTankCup', cup, 28), cream(), { shadow: true });
    part(b, rcyl(0.77, TANK.floor, TANK.floor + 0.004, 0, 0, 28), darkMetal(), {}); // the damp floor, seen when it runs dry
    // (ring() lies flat with an outer diameter of 1: scale is the diameter)
    part(b, ring(28, 6, 0.025), gold(), { pos: [0, TANK.top + 0.04, 0], scale: 1.7 });
    for (const y of [0.32, 0.56]) part(b, ring(28, 4, 0.012), creamSeam(), { pos: [0, y, 0], scale: [1.71, 1.2, 1.71] });
    v.water = part(b, rcyl(0.76, -0.015, 0.015, 0.005, 0.005, 28), waterGlow(), { pos: [0, TANK.floor, 0] });
    // the gauge: a glass tube with a blue column, on the side facing the camera (+x +z)
    const gauge = group(b, 'gauge');
    gauge.setLocalEulerAngles(0, 45, 0);
    const side = group(gauge, 'side', [0, 0, 0.86]);
    part(side, rbox(0.08, TANK.gauge1 - TANK.gauge0 + 0.06, 0.05, 0.02), cream(), { pos: [0, (TANK.gauge0 + TANK.gauge1) / 2, -0.02] });
    v.rings = [part(side, rbox(0.04, TANK.gauge1 - TANK.gauge0, 0.03, 0.01), waterGlow(), { pos: [0, TANK.gauge0, 0.02] })];
    part(side, rbox(0.06, TANK.gauge1 - TANK.gauge0 + 0.02, 0.035, 0.015), glassMat(), { pos: [0, (TANK.gauge0 + TANK.gauge1) / 2, 0.02] });
    // a ladder up the back
    const ladder = group(b, 'ladder');
    ladder.setLocalEulerAngles(0, -135, 0);
    for (const x of [-0.08, 0.08]) part(ladder, rbox(0.02, TANK.top + 0.1, 0.02, 0.005), metal(), { pos: [x, (TANK.top + 0.1) / 2, 0.86] });
    for (let i = 1; i <= 4; i++) part(ladder, rbox(0.16, 0.015, 0.015, 0.004), metal(), { pos: [0, (i * TANK.top) / 4.5, 0.86] });
    bolts(b, [0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * 1.047) * 0.88, 0.1, Math.sin(i * 1.047) * 0.88] as [number, number, number]), 0.028, gold());
  }

  /**
   * E23.4.2.2 Pump: a cream pump house on a stone plinth with a gold-hubbed flywheel on its side that turns while it
   * pushes water, a pipe stub down into the water beside it, an outlet collar for the pipes, and a small lamp: aqua
   * while running, dark when idle or without power.
   */
  private pump(v: MachineView) {
    const b = v.body;
    part(b, rbox(0.8, 0.1, 0.8, 0.03), creamSeam(), { pos: [0, 0.05, 0], shadow: true });
    part(b, rbox(0.46, 0.44, 0.5, 0.08), cream(), { pos: [0, 0.32, 0], shadow: true });
    part(b, rbox(0.48, 0.03, 0.52, 0.012), gold(), { pos: [0, 0.55, 0] });
    part(b, dome(0.2, 0.12, 0, 10), cream(), { pos: [0, 0.56, 0], shadow: true });
    // the flywheel (turns), facing +x +z
    const side = group(b, 'side');
    side.setLocalEulerAngles(0, 45, 0);
    const wheel = group(side, 'wheel', [0, 0.34, 0.3]);
    part(wheel, ring(18, 6, 0.08), darkMetal(), { rot: [90, 0, 0], scale: 0.4 }); // stood up to face out
    for (let i = 0; i < 4; i++) part(wheel, rbox(0.03, 0.36, 0.02, 0.008), metal(), { rot: [0, 0, i * 45] });
    part(wheel, ball(6, 8), gold(), { scale: [0.06, 0.06, 0.05] });
    v.spin.push(wheel);
    v.turn = 0;
    // a pipe stub dropping into the water, and the outlet collar on top
    part(b, rcyl(0.06, 0.05, 0.42, 0.01, 0.01, 10), mat(PALETTE.aqua.pipe, { gloss: 0.6, metal: 0.2 }), { pos: [-0.3, 0, -0.3] });
    part(b, rcyl(0.075, 0.4, 0.46, 0.01, 0.01, 10), cream(), { pos: [-0.3, 0, -0.3] });
    part(b, rcyl(0.09, 0.66, 0.72, 0.01, 0.01, 10), gold(), {});
    v.light = part(b, ball(5, 8), pumpOff(), { pos: [0.2, 0.5, 0.2], scale: 0.05 });
    bolts(b, [[-0.33, 0.1, 0.33], [0.33, 0.1, 0.33], [-0.33, 0.1, -0.33], [0.33, 0.1, -0.33]], 0.025, gold());
  }

  /**
   * E23.4.3 Desalination Plant: a cream plant house with a pitched roof on a stone footing filling its 2×2 plot. Two
   * tall glass columns beside it hold its fresh water (blue, as high as its tank is full); a slatted fan on the roof
   * turns while it runs on grid power; a pale-blue intake pipe drops toward the sea at the back; gold trim and a lamp
   * (aqua while running, dark without power).
   */
  private desalination(v: MachineView) {
    const b = v.body;
    part(b, rbox(1.8, 0.1, 1.8, 0.04), creamSeam(), { pos: [0, 0.05, 0], shadow: true });
    // the house (toward the back), its roof and trim
    const house = group(b, 'house', [-0.25, 0, -0.25]);
    house.setLocalEulerAngles(0, 45, 0);
    part(house, rbox(0.9, 0.62, 0.7, 0.07), cream(), { pos: [0, 0.41, 0], shadow: true });
    part(house, rbox(0.92, 0.03, 0.72, 0.012), gold(), { pos: [0, 0.73, 0] });
    for (const sx of [-1, 1]) part(house, rbox(0.98, 0.04, 0.42, 0.015), cream(), { pos: [0, 0.86, sx * 0.17], rot: [sx * 32, 0, 0], shadow: true });
    part(house, rbox(0.26, 0.36, 0.02, 0.03), darkMetal(), { pos: [0, 0.3, 0.36] }); // the door
    // the roof fan (turns while running)
    const fan = group(house, 'fan', [0, 1.02, 0]);
    part(house, rcyl(0.07, 0.9, 1.0, 0.01, 0.01, 10), metal(), {});
    for (let i = 0; i < 4; i++) part(fan, rbox(0.34, 0.012, 0.07, 0.006), metal(), { rot: [0, i * 45, 0] });
    part(fan, ball(6, 8), gold(), { scale: [0.06, 0.04, 0.06] });
    v.spin.push(fan);
    v.turn = 0;
    // two glass columns of fresh water (toward the front, where the camera looks from)
    v.rings = [];
    for (const [x, z] of [
      [0.55, 0.1],
      [0.1, 0.55],
    ] as const) {
      part(b, rcyl(0.17, 0.1, 0.16, 0.02, 0.01, 14), cream(), { pos: [x, 0, z] });
      v.rings.push(part(b, rcyl(0.13, 0, 0.78, 0.01, 0.01, 14), waterGlow(), { pos: [x, 0.16, z] }));
      part(b, rcyl(0.15, 0.16, 0.96, 0.02, 0.02, 14), glassMat(), { pos: [x, 0, z] });
      part(b, rcyl(0.17, 0.96, 1.02, 0.02, 0.01, 14), gold(), { pos: [x, 0, z] });
    }
    // the intake pipe at the back, dropping to the ground toward the sea
    part(b, rcyl(0.07, 0.05, 0.7, 0.01, 0.01, 10), mat(PALETTE.aqua.pipe, { gloss: 0.6, metal: 0.2 }), { pos: [-0.72, 0, -0.72] });
    part(b, rcyl(0.09, 0.66, 0.74, 0.01, 0.01, 10), cream(), { pos: [-0.72, 0, -0.72] });
    v.light = part(b, ball(5, 8), pumpOff(), { pos: [0.32, 0.62, 0.32], scale: 0.06 });
    bolts(b, [[-0.82, 0.1, 0.82], [0.82, 0.1, 0.82], [0.82, 0.1, -0.82], [-0.82, 0.1, -0.82]], 0.03, gold());
  }

  /**
   * E23.3.2.1 Battery: a squat cream cabinet on a bevelled plinth with a glass front. Behind the glass a stack of
   * four cells lights up mint from the bottom as it fills (the stored share, read from the grid); terminals and a
   * cable on top, a gold trim band.
   */
  private battery(v: MachineView) {
    // turned so the window faces the camera (which looks from +x +z)
    const b = group(v.body, 'cabinet');
    b.setLocalEulerAngles(0, 45, 0);
    part(b, rbox(0.66, 0.08, 0.5, 0.03), creamSeam(), { pos: [0, 0.04, 0], shadow: true });
    part(b, rbox(0.56, 0.74, 0.42, 0.07), cream(), { pos: [0, 0.45, 0], shadow: true });
    part(b, rbox(0.565, 0.02, 0.425, 0.008), gold(), { pos: [0, 0.76, 0] });
    part(b, rbox(0.565, 0.014, 0.425, 0.006), creamSeam(), { pos: [0, 0.18, 0] });
    // cells sit behind a glass pane on the front face
    const face = group(b, 'face', [0, 0, 0.21]);
    part(face, rbox(0.34, 0.52, 0.02, 0.02), darkMetal(), { pos: [0, 0.46, 0] });
    v.orbs = [];
    for (let i = 0; i < 4; i++) v.orbs.push(part(face, rbox(0.26, 0.09, 0.03, 0.02), cellOff(), { pos: [0, 0.27 + i * 0.125, 0.01] }));
    part(face, rbox(0.34, 0.52, 0.01, 0.02), glassMat(), { pos: [0, 0.46, 0.03] });
    // terminals: one gold, one dark, with a cable looping down the back
    part(b, rcyl(0.045, 0.82, 0.9, 0.01, 0.005, 10), gold(), { pos: [-0.14, 0, 0] });
    part(b, rcyl(0.045, 0.82, 0.9, 0.01, 0.005, 10), darkMetal(), { pos: [0.14, 0, 0] });
    part(b, tube('battCable', bezier([0.14, 0.88, 0], [0.24, 1.0, -0.12], [0.3, 0.3, -0.26], 7), 0.016, { sides: 6 }), cable(), {});
    bolts(b, [[-0.24, 0.7, 0.215], [0.24, 0.7, 0.215], [-0.24, 0.22, 0.215], [0.24, 0.22, 0.215]], 0.025, gold());
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1 }), { pos: [0.22, 0.82, 0.12], scale: 0.05 });
  }

  /**
   * E23.8.3.2 Grid Battery (2 × 2, mainland only): the island battery grown to a bank. Four tall cream cabinets on
   * one bevelled plinth, each with a glass front over a column of cells; the cells light mint along the whole bank as
   * it fills (read from the grid, like the battery). A gold-trimmed busbar joins their terminals over the top, a
   * steel walkway rail runs along the front and a status light sits on the end.
   */
  private gridBattery(v: MachineView) {
    const b = group(v.body, 'bank');
    b.setLocalEulerAngles(0, 45, 0); // its glass faces the camera
    part(b, rbox(1.82, 0.1, 1.3, 0.04), creamSeam(), { pos: [0, 0.05, 0], shadow: true });
    part(b, rbox(1.7, 0.03, 1.18, 0.01), darkMetal(), { pos: [0, 0.11, 0] });
    v.orbs = [];
    const cells = 5;
    for (let c = 0; c < 4; c++) {
      const cab = group(b, 'cabinet', [-0.63 + c * 0.42, 0.12, -0.05]);
      part(cab, rbox(0.38, 1.1, 0.78, 0.05), cream(), { pos: [0, 0.55, 0], shadow: true });
      part(cab, rbox(0.385, 0.025, 0.785, 0.008), gold(), { pos: [0, 1.06, 0] });
      part(cab, rbox(0.385, 0.016, 0.785, 0.006), creamSeam(), { pos: [0, 0.2, 0] });
      const face = group(cab, 'face', [0, 0, 0.395]);
      part(face, rbox(0.26, 0.78, 0.02, 0.02), darkMetal(), { pos: [0, 0.6, 0] });
      for (let i = 0; i < cells; i++) v.orbs.push(part(face, rbox(0.2, 0.11, 0.03, 0.02), cellOff(), { pos: [0, 0.3 + i * 0.145, 0.01] }));
      part(face, rbox(0.26, 0.78, 0.01, 0.02), glassMat(), { pos: [0, 0.6, 0.03] });
      // a terminal on top of each cabinet
      part(cab, rcyl(0.04, 1.1, 1.18, 0.01, 0.005, 10), c % 2 ? darkMetal() : gold(), { pos: [0, 0, -0.2] });
    }
    // cells fill along the bank bottom row first, so a half-full bank reads level across its four cabinets
    v.orbs = Array.from({ length: cells * 4 }, (_, i) => v.orbs![(i % 4) * cells + Math.floor(i / 4)]);
    // the busbar over the terminals, and a walkway rail along the front
    part(b, rbox(1.36, 0.05, 0.07, 0.02), gold(), { pos: [0, 1.3, -0.25] });
    for (const x of [-0.84, 0.84]) part(b, rbox(0.04, 0.42, 0.04, 0.01), metal(), { pos: [x, 0.33, 0.55] });
    part(b, rbox(1.72, 0.035, 0.035, 0.01), metal(), { pos: [0, 0.54, 0.55] });
    bolts(b, [[-0.8, 0.12, 0.6], [0.8, 0.12, 0.6], [-0.8, 0.12, -0.6], [0.8, 0.12, -0.6]], 0.035, gold());
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1 }), { pos: [0.86, 1.0, 0.3], scale: 0.05 });
  }

  /**
   * E23.3.2.2 Wind Turbine: a slender cream mast on a round base, a rounded nacelle with a gold band and three
   * long cream blades on a hub that turn with the turbine's output (still when there is no wind).
   */
  private windTurbine(v: MachineView) {
    const b = v.body;
    part(b, rcyl(0.3, 0, 0.12, 0.035, 0.01, 18), cream(), { shadow: true });
    part(b, rcyl(0.305, 0.05, 0.062, 0.004, 0.004, 18), creamSeam(), {});
    bolts(b, [0, 1, 2, 3].map((i) => [Math.cos(i * 1.571 + 0.4) * 0.24, 0.12, Math.sin(i * 1.571 + 0.4) * 0.24] as [number, number, number]), 0.03, gold());
    part(b, latheAuto('windMast', [[0.09, 0.1], [0.09, 0.16], [0.07, 0.24], [0.04, 2.1], [0.04, 2.1], [0, 2.1]], 10), cream(), { shadow: true });
    for (const y of [0.6, 1.2]) part(b, rcyl(0.06, y, y + 0.03, 0.01, 0.01, 10), metal(), {});
    // the head faces +x +z (towards the camera, so the blades read)
    const head = group(b, 'head', [0, 2.12, 0]);
    head.setLocalEulerAngles(0, 45, 0);
    part(head, latheAuto('windNacelle', [[0, -0.28], [0.08, -0.26], [0.1, -0.1], [0.1, 0.14], [0.07, 0.24], [0, 0.27]], 12), cream(), { rot: [90, 0, 0], shadow: true });
    part(head, ring(16, 5), gold(), { pos: [0, 0, 0.05], rot: [90, 0, 0], scale: [0.21, 0.05, 0.21] });
    part(head, rbox(0.02, 0.16, 0.14, 0.01), creamSeam(), { pos: [0, 0.06, -0.33] }); // tail fin
    const rotor = group(head, 'rotor', [0, 0, 0.29]);
    part(rotor, ball(6, 8), gold(), { scale: [0.12, 0.12, 0.14] });
    for (let i = 0; i < 3; i++) {
      const arm = group(rotor, 'blade', [0, 0, 0.02]);
      arm.setLocalEulerAngles(0, 0, i * 120);
      part(arm, latheAuto('windBlade', [[0, 0.04], [0.035, 0.08], [0.05, 0.3], [0.035, 0.7], [0.012, 0.86], [0, 0.88]], 6), cream(), { scale: [1, 1, 0.35], shadow: true });
    }
    v.spin.push(rotor);
    v.turn = 0;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      v.bob.push(part(b, ball(4, 6), mat(PALETTE.flower[i % PALETTE.flower.length]), { pos: [Math.cos(a) * 0.22, 0.16, Math.sin(a) * 0.22], scale: [0.08, 0.05, 0.08] }));
    }
  }

  /**
   * E23.3.3 Charger: a low round cream pad bloombot sits on, with a gold rim and an inlaid glow ring that lights
   * when the pad has power and breathes while it charges. A short mast at the back carries a leaf and a status light.
   */
  private charger(v: MachineView) {
    const b = v.body;
    part(b, rcyl(0.44, 0, 0.08, 0.03, 0.01, 24), cream(), { shadow: true });
    part(b, rcyl(0.445, 0.03, 0.04, 0.004, 0.004, 24), creamSeam(), {});
    part(b, ring(28, 6), gold(), { pos: [0, 0.08, 0], scale: [0.86, 0.06, 0.86] });
    part(b, rcyl(0.3, 0.08, 0.1, 0.01, 0.005, 20), creamSeam(), {});
    v.orbs = [part(b, ring(28, 5, 0.12), cellOff(), { pos: [0, 0.1, 0], scale: [0.5, 0.04, 0.5] })];
    // the mast at the back (away from the camera), with a curled leaf and the status light
    const mast = group(b, 'mast', [-0.3, 0, -0.3]);
    part(mast, latheAuto('chargerMast', [[0.05, 0.06], [0.05, 0.12], [0.035, 0.18], [0.03, 0.62], [0.03, 0.62], [0, 0.62]], 10), cream(), { shadow: true });
    part(mast, rcyl(0.045, 0.34, 0.37, 0.01, 0.01, 10), metal(), {});
    part(mast, ball(3, 6), leafMat(0), { pos: [0.07, 0.58, 0.02], scale: [0.16, 0.035, 0.07], rot: [0, -40, 20] });
    v.light = part(mast, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1.2 }), { pos: [0, 0.68, 0], scale: 0.07 });
    part(b, tube('chargerCable', bezier([-0.3, 0.1, -0.3], [-0.15, 0.04, -0.2], [-0.05, 0.08, -0.1], 6), 0.014, { sides: 6 }), cable(), {});
  }

  /**
   * E23.6.5: the Assembler, kit-bashed from the machines' own parts until its model lands (batch B3): a powered press
   * on a bevelled 2 × 2 pad. A hopper takes in on the left, a tray gives out on the right; between them a cream
   * chassis with vents, a screen and a status light carries a metal gantry whose press head works up and down, and a
   * gold gear turns at its side, while it crafts. Its power cable runs to the pad's edge.
   */
  private assembler(v: MachineView) {
    const b = v.body;
    part(b, rbox(1.7, 0.16, 1.7, 0.06), cream(), { pos: [0, 0.08, 0], shadow: true });
    part(b, rbox(1.705, 0.014, 1.705, 0.006), creamSeam(), { pos: [0, 0.06, 0] });
    for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
      part(b, rcyl(0.13, 0, 0.2, 0.04, 0.01, 14), cream(), { pos: [x, 0, z], shadow: true });
      bolts(b, [[x, 0.202, z]], 0.045, gold());
    }
    // the chassis at the back: vents along its front, a screen and the status light on top
    part(b, rbox(1.1, 0.62, 0.62, 0.06), cream(), { pos: [0, 0.47, -0.42], shadow: true });
    part(b, rbox(1.105, 0.014, 0.625, 0.006), creamSeam(), { pos: [0, 0.3, -0.42] });
    for (let i = 0; i < 4; i++) part(b, rbox(0.16, 0.025, 0.02, 0.008), vent(), { pos: [-0.33 + i * 0.22, 0.24, -0.105] });
    part(b, rbox(0.4, 0.2, 0.03, 0.015), vent(), { pos: [0, 0.6, -0.1] });
    const screen = part(b, rbox(0.32, 0.12, 0.01, 0.004), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1.2 }), { pos: [0, 0.6, -0.083] });
    part(b, rbox(1.14, 0.05, 0.66, 0.02), metal(), { pos: [0, 0.8, -0.42], shadow: true });
    v.light = part(b, ball(5, 8), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1.5 }), { pos: [0.42, 0.87, -0.42], scale: 0.07 });
    // the gantry over the work bed, and its press head
    part(b, rbox(0.7, 0.05, 0.5, 0.02), darkMetal(), { pos: [0, 0.19, 0.25] });
    for (const s of [-1, 1]) part(b, rod(), metal(), { pos: [s * 0.4, 0.55, 0.25], scale: [0.045, 0.74, 0.045] });
    part(b, rbox(0.9, 0.07, 0.1, 0.02), metal(), { pos: [0, 0.95, 0.25], shadow: true });
    const head = group(b, 'pressHead', [0, 0.72, 0.25]);
    part(head, rod(), metal(), { pos: [0, 0.12, 0], scale: [0.04, 0.24, 0.04] });
    part(head, rbox(0.26, 0.1, 0.22, 0.03), gold(), { shadow: true });
    part(head, rbox(0.2, 0.03, 0.16, 0.01), darkMetal(), { pos: [0, -0.06, 0] });
    // in: a hopper on the left; out: a tray on the right, a finished part on it
    part(b, rcyl(0.18, 0.16, 0.5, 0.03, 0.01, 12), metal(), { pos: [-0.62, 0, 0.3], shadow: true });
    part(b, rcyl(0.24, 0.5, 0.56, 0.02, 0.01, 12), gold(), { pos: [-0.62, 0, 0.3] });
    part(b, rcyl(0.17, 0.53, 0.565, 0.005, 0, 12), vent(), { pos: [-0.62, 0, 0.3] });
    part(b, rbox(0.38, 0.06, 0.4, 0.02), metal(), { pos: [0.62, 0.22, 0.3], shadow: true });
    part(b, rbox(0.12, 0.08, 0.12, 0.02), mat(PALETTE.railCopper, { metal: 0.6, gloss: 0.6 }), { pos: [0.6, 0.29, 0.3] });
    // the gear at its side
    const gear = group(b, 'gear', [0.57, 0.5, -0.42]);
    part(gear, ring(18, 6), gold(), { rot: [0, 0, 90], scale: [0.36, 0.08, 0.36] });
    for (let i = 0; i < 6; i++) part(gear, rbox(0.03, 0.06, 0.07, 0.008), gold(), { pos: [0, Math.cos((i * Math.PI) / 3) * 0.19, Math.sin((i * Math.PI) / 3) * 0.19] });
    part(b, tube('assemblerCable', bezier([-0.5, 0.2, -0.75], [-0.6, 0.06, -0.85], [-0.75, 0.1, -0.84], 6), 0.016, { sides: 6 }), cable(), {});
    v.arm = { head, gear, screen };
  }

  /**
   * E23.3.2.3: Bloom Relays are the grid's power poles. A cream crossarm with a gold band crosses the column under the
   * crystal, braced from below, with a glazed insulator at each end where the lines meet (PowerLines POLE_ARM).
   */
  private poleArm(v: MachineView) {
    const A = POLE_ARM;
    const arm = group(v.body, 'poleArm', [0, A.y, 0]);
    part(arm, rbox(A.half * 2 + 0.12, 0.06, 0.08, 0.02), cream(), { shadow: true });
    part(arm, rbox(0.12, 0.075, 0.095, 0.01), gold(), {});
    for (const s of [-1, 1]) {
      // a diagonal brace down to the column, and the insulator: two glazed bells on a short pin
      part(arm, rbox(0.03, 0.2, 0.03, 0.01), creamSeam(), { pos: [s * 0.13, -0.08, 0], rot: [0, 0, s * 50] });
      part(arm, rcyl(0.012, 0.03, 0.06, 0, 0, 6), metal(), { pos: [s * A.half, 0, 0] });
      part(arm, rcyl(0.04, 0.05, 0.08, 0.012, 0.005, 10), glazeMat(), { pos: [s * A.half, 0, 0] });
      part(arm, rcyl(0.032, 0.085, 0.11, 0.01, 0.005, 10), glazeMat(), { pos: [s * A.half, 0, 0] });
    }
    v.poleArm = arm;
  }

  /** Reservoir Overflow: the basin spills over with a splash. */
  splash(id: string) {
    const v = this.views.get(id);
    if (!v) return;
    this.tweens.cancel(v.body);
    this.tweens.add(0.6, (k) => {
      const s = 1 + Math.sin(k * Math.PI) * 0.18;
      v.body.setLocalScale(s, 1 / s, s);
    }, { owner: v.body, ease: ease.linear, done: () => v.body.setLocalScale(1, 1, 1) });
  }

  /** Canopy Burst: the Elder Tree swells. */
  burstTree(id: string) {
    const v = this.views.get(id);
    if (!v) return;
    const target = v.canopy?.enabled ? v.canopy : v.bare;
    if (!target) return;
    const base = target.getLocalScale().clone();
    this.tweens.add(0.9, (k) => {
      const s = 1 + Math.sin(k * Math.PI) * 0.2;
      target.setLocalScale(base.x * s, base.y * s, base.z * s);
    }, { ease: ease.linear, done: () => target.setLocalScale(base) });
  }

  /**
   * "World-as-upgrade-tree": upgrades visibly change machines' silhouettes (Phase 4 E09.6: every machine type).
   * Solar Array adds wing panels; Water Bloom adds tanks and a mist ring; Drone Dash antennas, Drone Squad
   * landing pads, Drone Sweep sweeper arms and Work Radius a taller mast and dish; Pollinator Reach and Rich Soil
   * more flowers; Mother Tree Resonance a wider canopy with gold lanterns; Relay Lens a lens ring on the mast.
   */
  applyUpgrades(v: MachineView) {
    const u = this.sim.upgrades;
    // Phase 5 E12: machine upgrades are per machine, so each machine shows its own levels (Rich Soil stays global).
    // Silhouette extras are capped so long-tail levels never pile up meshes.
    // Superstructures carry their own model: no tier-1 extras (a placed Core keeps its machines' upgrade levels, and
    // a Megaflower has no base panel list, so refreshing one used to crash here).
    if (v.super) return;
    const L = (id: string) => Math.min(6, u.levelOf(v.m, id));
    const key =
      v.m.type === 'solar' ? `${L('solarArray')}`
      : v.m.type === 'droneHub' ? `${L('droneSpeed')}|${L('secondDrone')}|${L('droneSweep')}|${L('droneRadius')}`
      : v.m.type === 'pollinator' ? `${L('pollinatorReach')}`
      : v.m.type === 'condenser' ? `${L('waterBloom')}`
      : v.m.type === 'motherTree' ? `${L('treeResonance')}`
      : v.m.type === 'relay' ? `${L('relayLens')}|${v.m.golden ? 1 : 0}`
      : '';
    if (key === v.vkey) return;
    v.vkey = key;
    v.level = Number(key.split('|')[0]) || 0;
    v.extras.destroy();
    v.extras = group(v.body, 'extras');
    // The old wing panels were just destroyed: keep only the base panel (Phase 4 E11: a second Solar Array level
    // used to leave destroyed panels in this list, and the next frame crashed on them).
    if (v.panel) v.panel = v.panel.slice(0, v.basePanels ?? 1);
    if (v.batched) this.tweens.add(0.01, () => {}, { done: () => this.views.get(v.m.id) === v && this.batch(v) }); // once the new extras exist
    const ex = v.extras;
    if (v.m.type === 'solar') {
      // Extra panels per Solar Array level: small framed panels on their own posts, fanning out either side of the
      // main panel and stepping back in rows (a wider array).
      const lvl = L('solarArray');
      v.spin.length = 1; // drop the previous upgrade pivots
      const A: [number, number] = [0.707, -0.707]; // along the main panel's long edge
      const K: [number, number] = [-0.707, -0.707]; // away from the viewer
      for (let i = 0; i < lvl; i++) {
        const side = i % 2 ? -1 : 1;
        const row = Math.floor(i / 2);
        const along = side * (0.4 + row * 0.05), back = 0.12 + row * 0.17;
        const x = A[0] * along + K[0] * back, z = A[1] * along + K[1] * back;
        const y = 0.34 - row * 0.03;
        part(ex, rod(), metal(), { pos: [x, (y + 0.08) / 2, z], scale: [0.025, y - 0.08, 0.025] });
        const w = group(ex, 'wing', [x, y, z]);
        v.spin.push(w);
        w.setLocalEulerAngles(28, 45, side * 8);
        v.panel!.push(solarPanel(w, 0.34, 0.42, 2, 3, false));
      }
      if (lvl >= 4) part(ex, rcyl(0.3, 0.08, 0.1, 0.008, 0, 24), gold(), {});
    } else if (v.m.type === 'droneHub') {
      const dash = L('droneSpeed');
      for (let i = 0; i < dash; i++) {
        part(ex, rod(), metal(), { pos: [-0.6 + 0.12 * (i + 1), 0.95 + i * 0.1, -0.6], scale: [0.02, 0.5 + i * 0.15, 0.02] });
        part(ex, ball(3, 6), mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 1 }), { pos: [-0.6 + 0.12 * (i + 1), 1.2 + i * 0.175, -0.6], scale: 0.035 });
        part(ex, ball(4, 8), mat(PALETTE.leafFin), { pos: [-0.6, 0.8, -0.6 + 0.2 * (i + 1)], scale: [0.25, 0.06, 0.12], rot: [0, 30 * i, 20] });
      }
      // Drone Squad: a glowing landing pad per extra drone.
      // Phase 5 E12 raised Drone Squad to 4 levels (5 drones): a pad for each (the third level used to crash here).
      const pads: [number, number][] = [[0.62, 0.62], [0.62, -0.25], [-0.25, 0.62], [0.05, 0.05]];
      for (let i = 0; i < Math.min(pads.length, L('secondDrone')); i++) {
        const [x, z] = pads[i];
        part(ex, rcyl(0.21, 0.18, 0.25, 0.02, 0.005, 14), cream(), { pos: [x, 0, z], shadow: true });
        part(ex, rcyl(0.14, 0.25, 0.26, 0, 0, 12), vent(), { pos: [x, 0, z] });
        part(ex, ring(16, 4), mat(PALETTE.eyeCyan, { emissive: PALETTE.eyeCyan, emissiveIntensity: 1 }), { pos: [x, 0.26, z], scale: [0.36, 0.08, 0.36] });
      }
      // Drone Sweep: little sweeper arms with leafy brushes either side of the tower.
      for (let i = 0; i < L('droneSweep'); i++) {
        const arm = group(ex, 'sweep', [-0.6, 0.35 + i * 0.12, -0.6]);
        arm.setLocalEulerAngles(0, 45 + i * 90, 0);
        part(arm, rbox(0.5, 0.04, 0.05, 0.015), cream(), { pos: [0.32, 0, 0] });
        part(arm, rcyl(0.03, -0.03, 0.03, 0.01, 0.01, 8), metal(), { pos: [0.08, 0, 0] });
        part(arm, ball(4, 8), mat(PALETTE.shrub[1]), { pos: [0.6, -0.04, 0], scale: [0.16, 0.1, 0.16] });
      }
      // Work Radius: a taller mast and a dish.
      const rad = L('droneRadius');
      if (rad > 0) {
        part(ex, rod(), metal(), { pos: [-0.6, 1.2 + rad * 0.12, -0.6], scale: [0.025, 0.3 + rad * 0.25, 0.025] });
        const dish = group(ex, 'dish', [-0.6, 1.3 + rad * 0.25, -0.6]);
        dish.setLocalEulerAngles(-35, 45, 0);
        const r = 0.2 + rad * 0.06;
        part(dish, latheAuto('hubDish', [[0, -0.02], [0.2, 0.0], [0.42, 0.06], [0.5, 0.1], [0.5, 0.1], [0.44, 0.09], [0.2, 0.03], [0, 0.01]], 14), mat(PALETTE.white, { gloss: 0.7 }), { scale: [r, r, r] });
      }
    } else if (v.m.type === 'pollinator') {
      const lvl = L('pollinatorReach');
      for (let i = 0; i < lvl * 4; i++) {
        const a = (i / (lvl * 4)) * Math.PI * 2;
        part(ex, ball(4, 8), mat(PALETTE.flower[i % 5]), { pos: [Math.cos(a) * 0.46, 0.3, Math.sin(a) * 0.46], scale: [0.11, 0.07, 0.11] });
      }
    } else if (v.m.type === 'condenser') {
      // Water Bloom: an extra little tank per level around the plinth and a ring of mist beads.
      const lvl = L('waterBloom');
      const at = [0, Math.PI / 2, (3 * Math.PI) / 2, Math.PI, Math.PI * 1.15, Math.PI * 1.85];
      for (let i = 0; i < lvl; i++) {
        const a = at[i % at.length];
        const g = group(ex, 'tank', [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42]);
        part(g, rcyl(0.075, 0.02, 0.24, 0.025, 0.01, 12), cream(), { shadow: true });
        part(g, rcyl(0.078, 0.12, 0.13, 0.004, 0.004, 12), creamSeam(), {});
        part(g, dome(0.065, 0.07, 0.24, 12), waterGlow(), {});
        part(g, ring(12, 4), metal(), { pos: [0, 0.245, 0], scale: [0.15, 0.04, 0.15] });
      }
      if (lvl > 0)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          part(ex, ball(4, 6), mat(PALETTE.mist, { opacity: 0.7 }), { pos: [Math.cos(a) * 0.42, 1.06, Math.sin(a) * 0.42], scale: 0.05 });
        }
    } else if (v.m.type === 'motherTree') {
      // Resonance: the tree spreads wider and glowing gold lanterns hang under its crown (counts capped: each level still adds).
      const lvl = L('treeResonance');
      const wide = 1 + Math.min(lvl, 5) * MOTHER.resonance;
      if (v.tree && !this.tweens.has(v.canopy!)) v.tree.setLocalScale(MOTHER.scale * wide, MOTHER.scale * (1 + (wide - 1) * 0.5), MOTHER.scale * wide);
      if (lvl > 0 && v.canopy) {
        const [cy, cr] = MOTHER.crown;
        const c = group(ex, 'canopyPlus', [0, cy + (v.treeLift ?? 0), 0]);
        const lanterns = Math.min(3 * lvl, 2 + 2 * lvl);
        for (let i = 0; i < lanterns; i++) {
          const a = (i / lanterns) * Math.PI * 2 + 0.5;
          part(c, ball(4, 6), mat(PALETTE.lanternGlow, { emissive: PALETTE.gemSolar, emissiveIntensity: 1.2 }), { pos: [Math.cos(a) * cr * wide * 0.85, -0.3, Math.sin(a) * cr * wide * 0.85], scale: 0.09 });
        }
      }
    } else if (v.m.type === 'relay') {
      const lvl = L('relayLens');
      for (let i = 0; i < lvl; i++) part(ex, ring(24, 5), mat(PALETTE.relayGlow, { emissive: PALETTE.relayGlow, emissiveIntensity: 0.8, opacity: 0.8 }), { pos: [0, 1.02 + i * 0.12, 0], scale: [0.5 + i * 0.1, 0.05, 0.5 + i * 0.1] });
      // E23.12 (#528): a Lucky Cat's Golden Relay wears a gold crown and a gold lamp (it carries power further)
      if (v.m.golden) {
        // metal gold with a low warm glow (the golden cat's gold): a bright gold emissive washes out to cream
        const crownGold = mat(PALETTE.gold, { metal: 0.8, gloss: 0.9, emissive: PALETTE.trim.goldGlow, emissiveIntensity: 0.35 });
        part(ex, ring(24, 5), crownGold, { pos: [0, 1.2, 0], scale: [0.42, 0.1, 0.42] });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          part(ex, ball(4, 6), crownGold, { pos: [Math.cos(a) * 0.4, 1.3, Math.sin(a) * 0.4], scale: [0.06, 0.12, 0.06] });
        }
        part(ex, ball(5, 8), mat(PALETTE.trim.amber, { emissive: PALETTE.trim.amber, emissiveIntensity: 0.9 }), { pos: [0, 1.42, 0], scale: 0.12 });
      }
    }
  }

  refreshUpgrades() {
    for (const v of this.views.values()) this.applyUpgrades(v);
  }

  /** Core look: dormant / ready (pulsing gold) / awakened. */
  /**
   * E21.6: the Old City fountain's five looks, one per tier: dry (0), a trickle (1), flowing (2), lit (3, 4: the
   * sprout and rims glow), in bloom (5: the beds overflow). Each later look eases in from the one before.
   */
  setFountainLook(machineId: string, look: 'dry' | 'trickle' | 'flowing' | 'lit' | 'bloom', instant = false) {
    const v = this.views.get(machineId);
    if (!v?.fountain || look === 'dry') return;
    const cap = look === 'trickle' ? FOUNTAIN_LOOK.trickle : 1;
    v.fountainCap = cap;
    if (!v.root.tags.has('awake')) {
      this.applyCoreState(v, 'awake', instant);
    } else {
      const f = v.fountain;
      const k0 = f.k;
      this.tweens.add(instant ? 0.01 : 1.6, (k) => this.fountainWake(v, k0 + (cap - k0) * k));
    }
    const lit = look === 'lit' || look === 'bloom';
    const halo = look === 'bloom' ? FOUNTAIN_LOOK.bloomHalo : lit ? FOUNTAIN_LOOK.litHalo : 1;
    const lush = look === 'bloom' ? FOUNTAIN_LOOK.bloomBeds : 1;
    this.tweens.add(instant ? 0.01 : 1.8, (k) => {
      const f = v.fountain!;
      const h = 0.62 * Math.max(0.0001, f.k) * (1 + (halo - 1) * k);
      f.halo.setLocalScale(h, h, h);
      const b = Math.max(0.0001, f.k) * (1 + (lush - 1) * k);
      f.lush.setLocalScale(1, b, 1);
      if (lit && v.coreMat) {
        v.coreMat.emissiveIntensity = 0.85 + (FOUNTAIN_LOOK.litGlow - 0.85) * k;
        v.coreMat.update();
        f.trim.emissive = new pc.Color().lerp(new pc.Color(0, 0, 0), color(PALETTE.gold), FOUNTAIN_LOOK.trimGlow * k);
        f.trim.update();
      }
    });
    if (v.batched) this.batch(v);
  }

  setCoreState(state: 'dormant' | 'ready' | 'awake', instant = false, roofId = GROUND) {
    const v = this.coreView(roofId);
    if (v) this.applyCoreState(v, state, instant);
  }

  /** A specific landmark (city areas have many Cores on one layer). */
  setLandmarkState(machineId: string, state: 'dormant' | 'ready' | 'awake', instant = false) {
    const v = this.views.get(machineId);
    if (v) this.applyCoreState(v, state, instant);
  }

  private applyCoreState(v: MachineView, state: 'dormant' | 'ready' | 'awake', instant: boolean) {
    this.coreLook(v, state, instant);
    if (v.batched) this.batch(v); // parts the new state switched on join the region's batch
  }

  private coreLook(v: MachineView, state: 'dormant' | 'ready' | 'awake', instant: boolean) {
    if (!v.coreMat || !v.coreBase) return;
    if (v.root.tags.has('awake') && state !== 'awake') return;
    const was = this.coreStateOf(v);
    v.root.tags.remove('ready', 'awake', 'dormant');
    v.root.tags.add(state);
    if (state === 'awake' && was !== 'awake') {
      const still = instant || this.reducedMotion;
      if (v.lockLeaves) {
        // the Sea Lock's doors swing open as it wakes, and stay open
        v.lockOpen = still ? undefined : 0;
        if (!still) this.tweens.add(LOCK_OPEN_SECONDS, (k) => ((v.lockOpen = k), this.poseLock(v)), { ease: ease.inOutCubic, delay: 0.3 });
        this.poseLock(v);
      }
      if (v.vents) {
        // #981: the Great Greenhouse's side panes swing open as it wakes, one after another, and stay open
        v.ventOpen = still ? undefined : 0;
        if (!still) this.tweens.add(VENT.seconds, (k) => ((v.ventOpen = k), this.poseVents(v)), { delay: 0.4, ease: (k) => k, done: () => ((v.ventOpen = undefined), this.poseVents(v)) });
        this.poseVents(v);
      }
      if (v.dome) {
        // #981: the Sky Observatory's dome rolls open and its telescope swings down onto the island, and stays so
        v.domeOpen = still ? undefined : 0;
        if (!still) this.tweens.add(DOME.seconds, (k) => ((v.domeOpen = k), this.poseDome(v)), { delay: 0.4, ease: (k) => k, done: () => ((v.domeOpen = undefined), this.poseDome(v)) });
        this.poseDome(v);
      }
      // the Clock Tower's hands run on from twenty past four to the time (update poses them every frame)
      if (v.dial && !still) this.tweens.add(CLOCK_WAKE_SECONDS, (k) => (v.dialWake = k), { ease: ease.inOutCubic });
    }
    if (state === 'awake' && v.fountain) {
      // Stone washes clean to cream, the rims turn gold, water rises and spills, the sprout lifts and glows, beds bloom.
      const f = v.fountain;
      const k0 = f.k;
      const stone = v.coreBase.diffuse.clone();
      const trim = f.trim.diffuse.clone();
      const leaf = v.coreMat.diffuse.clone();
      const lit = v.coreMat.emissive.clone();
      if (v.model?.enabled) {
        v.model.enabled = false;
        for (const c of f.hidden ?? []) c.enabled = true;
        f.dry.enabled = false;
      }
      f.wet.enabled = true;
      f.lush.enabled = true;
      this.tweens.add(instant ? 0.01 : 1.8, (k) => {
        v.coreBase!.diffuse = new pc.Color().lerp(stone, color(PALETTE.whiteWarm), k);
        v.coreBase!.update();
        f.trim.diffuse = new pc.Color().lerp(trim, color(PALETTE.gold), k);
        f.trim.metalness = 0.6 * k;
        f.trim.gloss = 0.3 + 0.45 * k;
        f.trim.update();
        v.coreMat!.diffuse = new pc.Color().lerp(leaf, color(PALETTE.leafFin), k);
        v.coreMat!.emissive = new pc.Color().lerp(lit, color(PALETTE.leafFin), k);
        v.coreMat!.emissiveIntensity = 0.85;
        v.coreMat!.update();
        this.fountainWake(v, (k0 + (1 - k0) * k) * (v.fountainCap ?? 1));
      }, { done: () => (f.dry.enabled = false) });
      return;
    }
    if (state === 'awake' && (v.coreKind === 'cistern' || v.coreKind === 'fountain')) {
      const from = v.coreBase.diffuse.clone();
      this.tweens.add(instant ? 0.01 : 1.4, (k) => {
        v.coreBase!.diffuse = new pc.Color().lerp(from, color(PALETTE.surfaces.shell.hex), k);
        v.coreBase!.update();
        v.coreMat!.emissive = new pc.Color().lerp(new pc.Color(0, 0, 0), color(PALETTE.water), k);
        v.coreMat!.update();
        if (v.water) {
          v.water.enabled = true;
          v.water.setLocalPosition(0, v.coreKind === 'fountain' ? 0.2 + 0.1 * k : 0.3 + 0.55 * k, 0);
        }
      });
      v.rings!.forEach((r) => (r.enabled = true));
      return;
    }
    if (state === 'awake' && v.elderStage) {
      const show = v.elderStage;
      if (instant || this.reducedMotion) show(4);
      else this.tweens.add(2.2, k => show(Math.min(4, 1 + Math.floor(k * 4)) as GiantStage), { owner: v.canopy });
      return;
    }
    if (state === 'awake' && v.coreKind === 'elder') {
      const from = v.coreBase.diffuse.clone();
      this.tweens.add(instant ? 0.01 : 1.6, (k) => {
        v.coreBase!.diffuse = new pc.Color().lerp(from, color(PALETTE.trunk), k);
        v.coreBase!.update();
      });
      const c = v.canopy!;
      c.enabled = true;
      this.tweens.add(instant ? 0.01 : 2.2, (k) => c.setLocalScale(Math.max(0.0001, k), Math.max(0.0001, k), Math.max(0.0001, k)), {
        delay: instant ? 0 : 0.4,
        ease: ease.outBack,
        done: () => {
          if (v.bare) v.bare.enabled = false;
        },
      });
      return;
    }
    if (state === 'awake') {
      const from = v.coreBase.diffuse.clone();
      const to = color(PALETTE.surfaces.shell.hex);
      this.tweens.add(instant ? 0.01 : 1.2, (k) => {
        v.coreBase!.diffuse = new pc.Color().lerp(from, to, k);
        v.coreBase!.update();
        v.coreMat!.diffuse = new pc.Color().lerp(color(PALETTE.coreCrystalDormant), color(PALETTE.coreGlow), k);
        v.coreMat!.emissive = new pc.Color().lerp(new pc.Color(0, 0, 0), color(PALETTE.coreGlow), k);
        v.coreMat!.emissiveIntensity = glow(1.2); // Look 1.9: the awake core blooms
        v.coreMat!.update();
        if (v.vineMat) {
          v.vineMat.diffuse = new pc.Color().lerp(color(PALETTE.vineDry[1]), color(PALETTE.vine[1]), k);
          v.vineMat.update();
        }
      });
      v.rings!.forEach((r) => (r.enabled = true));
      const bl = v.blooms;
      if (bl && !bl.enabled) {
        bl.enabled = true;
        if (instant || this.reducedMotion) bl.setLocalScale(1, 1, 1);
        else {
          bl.setLocalScale(0.001, 0.001, 0.001);
          this.tweens.add(0.9, (k) => bl.setLocalScale(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k)), { delay: 0.6, ease: ease.outBack });
        }
      }
    }
  }

  private coreView(roofId: string) {
    return [...this.views.values()].find((x) => x.m.type === 'core' && x.m.roofId === roofId);
  }

  /** World point above a Core (by roof, or a specific landmark machine id). */
  coreWorld(roofId = GROUND, machineId?: string): [number, number, number] | undefined {
    const v = machineId ? this.views.get(machineId) : this.coreView(roofId);
    if (!v) {
      // no model here right now (streamed out): the same point, from the machine itself
      const m = machineId ? this.sim.machine(machineId) : this.sim.state.machines.find((x) => x.type === 'core' && x.roofId === roofId);
      if (!m) return undefined;
      const w = this.worldOf(m);
      return [w[0], w[1] + 1.8, w[2]];
    }
    const p = v.root.getPosition();
    return [p.x, p.y + 1.8, p.z];
  }

  /**
   * Animates the machines. With `view` (the visible ground rectangle), ground machines outside it are skipped:
   * a big city has thousands of machines and only a few hundred are ever on screen.
   */
  update(dt: number, view?: { x0: number; x1: number; z0: number; z1: number }) {
    this.time += dt;
    if (this.streaming && view) this.stream(view);
    const t = this.time;
    const now = this.sim.time;
    const rm = this.reducedMotion;
    const M = 3;
    // Phase 5 E16: which machines really run (twice a second), and a shared budget of active wisps.
    this.runCheck -= dt;
    const recheck = this.runCheck <= 0;
    if (recheck) this.runCheck = 0.5;
    this.wispBudget = Math.min(this.wispsPerSecond, this.wispBudget + dt * this.wispsPerSecond);
    for (const v of this.views.values()) {
      if (view && v.m.roofId === GROUND && (v.m.x + v.m.size < view.x0 - M || v.m.x > view.x1 + M || v.m.z + v.m.size < view.z0 - M || v.m.z > view.z1 + M)) continue;
      if (recheck || v.running === undefined) v.running = machineRunning(this.sim, v.m);
      if (v.running && !rm && this.onWisp && !v.super && (v.wispAt ?? 0) <= t && this.wispBudget >= 1) {
        // seeded spacing per machine (2–4 s), so a field of panels doesn't sparkle in step
        v.wispAt = t + 2 + ((v.m.x * 31 + v.m.z * 17) % 20) / 10;
        if (v.m.type === 'solar' || v.m.type === 'condenser' || v.m.type === 'pollinator' || v.m.type === 'droneHub') {
          this.wispBudget -= 1;
          const p = v.root.getPosition();
          this.onWisp(v.m, new pc.Vec3(p.x, p.y + (v.m.type === 'condenser' ? 1.0 : 0.7) * ((v.m.tier ?? 1) > 1 ? 1.3 : 1), p.z));
        }
      }
      if (v.super) {
        const sv = v.super;
        // Daylight sets the collector's working angle even when idle animations are off.
        if (sv.head && v.m.type === 'solar') this.faceSun(sv.head);
        if (!rm) {
          if (sv.head && v.m.type === 'droneHub') sv.head.setLocalEulerAngles(-35, t * 25, 0);
          sv.spin.forEach((e, i) => e.setLocalEulerAngles(0, t * (30 + i * 15) * (i % 2 ? -1 : 1), 0));
          sv.bob.forEach((e, i) => {
            const p = e.getLocalPosition();
            e.setLocalPosition(p.x, p.y + Math.sin(t * 1.7 + i) * 0.002, p.z);
          });
        }
        continue;
      }
      if (v.crown && !rm) {
        v.crown.setLocalEulerAngles(0, t * 60, 0);
        v.crown.setLocalPosition(0, 1.15 + (v.m.size - 1) * 0.3 + Math.sin(t * 1.6 + v.m.x) * 0.06, 0);
      }
      switch (v.m.type) {
        case 'solar': {
          const boosted = v.m.boostUntil > now || inSurge(this.sim, v.m);
          const m = boosted ? panelBoost() : panelMat();
          for (const p of v.panel!) if (p.render && p.render.material !== m) p.render.material = m;
          for (const panel of v.spin) this.faceSun(panel);
          const s = (v.running ? 0.05 : 0.04) + (boosted ? 0.025 * (1 + Math.sin(t * 10)) : v.running ? 0.01 * Math.sin(t * 2) : 0);
          v.light!.setLocalScale(s, s, s);
          break;
        }
        case 'condenser': {
          // Water level shows the watering charge; while it runs, the swirl turns and bubbles rise (not with reduced motion).
          const f = 0.35 + 0.65 * Math.min(1, (v.m.charge ?? 0) / TUNING.condenser.threshold);
          const top = 0.47 + 0.36 * f;
          v.water?.setLocalScale(1, f, 1);
          const [swirl, ...bubbles] = v.bob;
          const moving = !rm && v.running;
          const ph = v.m.x * 0.7 + v.m.z * 0.3;
          if (swirl) {
            swirl.setLocalPosition(0, Math.min(top - 0.04, 0.5 + 0.12 * f + (moving ? Math.sin(t * 1.3 + ph) * 0.03 : 0)), 0);
            if (moving) swirl.setLocalEulerAngles(8 * Math.sin(t * 0.9 + ph), t * 70, 8 * Math.cos(t * 0.9 + ph));
          }
          bubbles.forEach((e, i) => {
            const k = moving ? (t * 0.45 + i / bubbles.length + ph) % 1 : 0.3 + i * 0.25;
            const a = i * 2.1 + (moving ? t * 0.8 : 0);
            e.setLocalPosition(Math.cos(a) * 0.1, 0.49 + (top - 0.53) * k, Math.sin(a) * 0.1);
          });
          break;
        }
        case 'motherTree': {
          const lit = Math.round(((v.m.charge ?? 0) / TUNING.motherTree.threshold) * v.orbs!.length);
          v.orbs!.forEach((o, i) => {
            const on = i < lit;
            const want = on ? orbOn() : orbOff();
            if (matOf(o) !== want) setMat(o, want);
            const sc = on ? 0.12 + (rm ? 0 : Math.sin(t * 4 + i) * 0.015) : 0.1;
            o.setLocalScale(sc, sc, sc);
          });
          if (!rm && v.canopy && !this.tweens.has(v.canopy)) v.canopy.setLocalEulerAngles(Math.sin(t * 0.8) * 1.5, 0, Math.cos(t * 0.6) * 1.5);
          break;
        }
        case 'pollinator': {
          if (rm) break;
          v.bob.forEach((f, i) => f.setLocalEulerAngles(Math.sin(t * 1.8 + i) * 6, 0, Math.cos(t * 1.4 + i) * 6));
          v.butterflies!.forEach((bf, i) => {
            const a = t * (0.9 + i * 0.3) + i * 3;
            const r = 0.55 + Math.sin(t * 0.7 + i) * 0.25 + this.sim.upgrades.pollinatorReach(v.m) * 0.15;
            bf.setLocalPosition(Math.cos(a) * r, 0.65 + Math.sin(t * 2.3 + i) * 0.15, Math.sin(a) * r);
            bf.setLocalEulerAngles(0, (-a * 180) / Math.PI, 0);
            const flap = Math.sin(t * 22 + i) * 55;
            for (const w of bf.children as pc.Entity[]) w.setLocalEulerAngles(0, 0, w.tags.has('L') ? flap : -flap);
          });
          break;
        }
        case 'droneHub': {
          // Phase 5 E16: the beacon blinks and the pad ring turns only while its drones are out working.
          const s = v.running ? 0.07 + 0.03 * Math.max(0, Math.sin(t * 4)) : 0.065 + 0.005 * Math.sin(t * 1.2);
          v.light!.setLocalScale(s, s, s);
          if (!rm && v.running) v.rings![0].setLocalEulerAngles(0, t * 30, 0);
          break;
        }
        case 'reservoir': {
          // E23.4.2.1: the water inside rises and falls with the level; the side gauge shows it too
          const lv = this.sim.water.levelOf(tankId(v.m));
          v.water!.enabled = lv > 0.01;
          v.water!.setLocalPosition(0, TANK.floor + (TANK.top - TANK.floor) * lv, 0);
          const g = v.rings![0];
          g.enabled = lv > 0.01;
          g.setLocalScale(1, Math.max(0.001, lv), 1);
          g.setLocalPosition(0, TANK.gauge0 + (TANK.gauge1 - TANK.gauge0) * lv * 0.5, 0);
          if (!rm && lv > 0.01) v.water!.setLocalEulerAngles(0, t * 4, 0);
          break;
        }
        case 'desalination': {
          // E23.4.3: the columns show its fresh-water tank; the roof fan turns while it runs on power
          const lv = this.sim.water.levelOf(plantId(v.m));
          for (const c of v.rings ?? []) {
            c.enabled = lv > 0.01;
            c.setLocalScale(1, Math.max(0.001, lv), 1);
          }
          const on = this.sim.water.desalinating.has(v.m.id) && this.sim.water.pipes.powered(v.m);
          if (on && !rm) {
            v.turn = ((v.turn ?? 0) + dt * 300) % 360;
            v.spin[0]?.setLocalEulerAngles(0, v.turn, 0);
          }
          const want = on ? pumpOn() : pumpOff();
          if (matOf(v.light!) !== want) setMat(v.light!, want);
          break;
        }
        case 'pump': {
          // E23.4.2.2: the wheel turns while it pushes water (powered, on a bank with water, on a line)
          const on = this.sim.water.pipes.pumping.has(v.m.id) && this.sim.water.pipes.powered(v.m);
          if (on && !rm) {
            v.turn = ((v.turn ?? 0) + dt * 220) % 360;
            v.spin[0]?.setLocalEulerAngles(0, 0, v.turn);
          }
          const want = on ? pumpOn() : pumpOff();
          if (matOf(v.light!) !== want) setMat(v.light!, want);
          break;
        }
        case 'battery':
        case 'gridBattery': {
          // The cells fill from the bottom with the stored share.
          const { stored, capacity } = this.sim.power.stored(v.m);
          const lit = capacity > 0 ? Math.ceil((stored / capacity) * v.orbs!.length - 0.05) : 0;
          v.orbs!.forEach((o, i) => {
            const want = i < lit ? cellOn() : cellOff();
            if (matOf(o) !== want) setMat(o, want);
          });
          const flow = this.sim.power.networkOf(v.m)?.batteryFlow ?? 0;
          const s = 0.05 + (flow > 1e-6 && !rm ? 0.012 * (1 + Math.sin(t * 3)) : 0);
          v.light!.setLocalScale(s, s, s);
          break;
        }
        case 'assembler': {
          // E23.6.5: while it crafts, the press head works and the gear turns; idle, both rest
          const a = v.arm;
          if (!a) break;
          const on = this.sim.automation.working(v.m) && !rm;
          a.head.setLocalPosition(0, 0.72 - (on ? 0.14 * Math.max(0, Math.sin(t * 5)) : 0), 0.25);
          if (on) a.gear.setLocalEulerAngles(t * 90, 0, 0);
          a.screen.enabled = this.sim.power.level(v.m) > 0.5 || this.sim.automation.working(v.m);
          break;
        }
        case 'charger': {
          // The ring lights when the pad has power, and breathes while bloombot charges on it.
          const on = this.sim.power.isPowered(v.m);
          const ring = v.orbs![0];
          const want = on ? cellOn() : cellOff();
          if (matOf(ring) !== want) setMat(ring, want);
          const charging = on && this.sim.chargers.charging(v.m);
          const s = 0.07 + (charging && !rm ? 0.025 * (1 + Math.sin(t * 4)) : 0);
          v.light!.setLocalScale(s, s, s);
          break;
        }
        case 'relay': {
          // E23.3: a pole lightning tripped goes dark and gives the odd spark until bloombot resets it.
          if (!v.light) break;
          if (!v.lightOn) v.lightOn = matOf(v.light);
          const tripped = this.sim.power.isTripped(v.m);
          const want = tripped ? orbOff() : v.lightOn;
          if (want && matOf(v.light) !== want) setMat(v.light, want);
          const spark = tripped && !rm && Math.sin(t * 13 + v.m.x) > 0.97;
          const s = tripped ? (spark ? 0.14 : 0.07) : 0.1;
          v.light.setLocalScale(s, s, s);
          break;
        }
        case 'windTurbine': {
          // Blades turn with the output: still in calm air, brisk in a storm.
          const out = this.sim.power.output(v.m) / POWER.wind.output;
          if (!rm) {
            v.turn = ((v.turn ?? 0) + dt * 260 * out) % 360;
            v.spin[0]?.setLocalEulerAngles(0, 0, v.turn);
          }
          break;
        }
        case 'reservoirGarden': {
          const f = Math.min(1, (v.m.charge ?? 0) / TUNING.neighbourhood.reservoir.threshold);
          v.water!.setLocalPosition(0, 0.08 + 0.18 * f, 0);
          if (!rm) v.bob.forEach((p, i) => p.setLocalPosition(Math.cos(i * 2.1 + t * 0.3) * 0.2, 0.1 + 0.18 * f + 0.03, Math.sin(i * 2.1 + t * 0.3) * 0.2));
          const s = 0.06 + (f >= 1 ? 0.03 * (1 + Math.sin(t * 8)) : 0.01 * Math.sin(t * 2));
          v.light!.setLocalScale(s, s, s);
          break;
        }
        case 'core': {
          if (v.coreKind !== 'crystal') {
            this.updateRoofCore(v, t, rm);
            break;
          }
          const awake = v.root.tags.has('awake');
          const ready = v.root.tags.has('ready');
          if (v.collectors) for (const panel of v.collectors) {
            panel.enabled = awake;
            if (awake) this.faceSun(panel);
          }
          if (v.dial) this.poseDial(v); // twenty past four asleep, the game clock awake
          if (v.glass) this.poseGlass(v); // the smashed glass goes once Tock has the Glass to mend it
          // the leaf emblem sways and floats once it stirs (it faces the viewer, so it never spins round)
          if (!rm) v.spin[0].setLocalEulerAngles(0, awake ? Math.sin(t * 0.7) * 22 : ready ? Math.sin(t * 1.5) * 6 : 0, 0);
          v.spin[0].setLocalPosition(0, 0.8 + (!rm && (awake || ready) ? Math.sin(t * 2) * 0.05 : 0), 0);
          if (ready && !awake) {
            v.coreMat!.emissive = color(PALETTE.gold);
            v.coreMat!.emissiveIntensity = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4));
            v.coreMat!.update();
          }
          if (awake && !rm) {
            const [floor, halo] = v.rings!;
            floor?.setLocalEulerAngles(0, t * 20, 0);
            const h = 1 + Math.sin(t * 2.2) * 0.05;
            halo?.setLocalScale(0.72 * h, 0.08, 0.72 * h);
            halo?.setLocalPosition(0, 0.8 + Math.sin(t * 2) * 0.05, 0);
          }
          break;
        }
      }
      this.powerLook(v);
    }
  }

  /**
   * E23.3.3: a machine on the grid that has no power shows it: its status light goes dark (fading with the grid's
   * eased level), so a dark machine reads at a glance.
   */
  private powerLook(v: MachineView) {
    if (!v.light || v.m.type === 'charger' || !this.sim.power.roleOf(v.m)?.consumer) return;
    const lv = this.sim.power.level(v.m);
    if (!v.lightOn) v.lightOn = matOf(v.light);
    const want = lv < 0.5 ? orbOff() : v.lightOn;
    if (want && matOf(v.light) !== want) setMat(v.light, want);
    if (lv < 0.999) {
      const k = 0.4 + 0.6 * lv;
      const sc = v.light.getLocalScale();
      v.light.setLocalScale(sc.x * k, sc.y * k, sc.z * k);
    }
  }

  private updateRoofCore(v: MachineView, t: number, rm: boolean) {
    const awake = v.root.tags.has('awake');
    const ready = v.root.tags.has('ready');
    if (v.coreKind === 'elder') {
      // Elder Tree charge ring: lit seeds = charge.
      const lit = Math.round(Math.min(1, (v.m.charge ?? 0) / TUNING.neighbourhood.canopy.threshold) * v.orbs!.length);
      v.orbs!.forEach((o, i) => {
        const on = i < lit;
        const want = on ? orbOn() : orbOff();
        if (matOf(o) !== want) setMat(o, want);
        const sc = on ? 0.13 + (rm ? 0 : Math.sin(t * 4 + i) * 0.02) : 0.1;
        o.setLocalScale(sc, sc, sc);
      });
      if (!rm && !v.elderStage && v.canopy?.enabled && !this.tweens.has(v.canopy)) v.canopy.setLocalEulerAngles(Math.sin(t * 0.6) * 1.2, 0, Math.cos(t * 0.5) * 1.2);
    } else if (v.fountain) {
      // The flowing fountain moves (once it has finished waking); dry, it is still.
      if (awake && !rm && v.fountain.k >= 1) {
        this.fountainPose(v.fountain, t);
        v.spin[0].setLocalEulerAngles(0, 30 + Math.sin(t * 0.7) * 22, Math.sin(t * 1.1) * 3);
        v.spin[0].setLocalPosition(0, FOUNTAIN.sproutY + Math.sin(t * 2) * 0.025, 0);
      }
    } else if (!rm) v.spin[0].setLocalEulerAngles(0, t * (awake ? 40 : 6), 0);
    if (ready && !awake) {
      v.coreMat!.emissive = color(PALETTE.gold);
      v.coreMat!.emissiveIntensity = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4));
      v.coreMat!.update();
    }
    if (awake && !rm)
      v.rings!.forEach((r, i) => {
        r.setLocalEulerAngles(0, t * (30 + i * 20), 0);
        r.setLocalPosition(0, 1.2 + i * 0.4 + Math.sin(t * 1.5 + i) * 0.08, 0);
      });
  }
}
