import { pileTransform } from './SalvageLight';
import { cottageWalls } from './CottageWalls';
import { parkGeo } from './ParkArt';
import { lin } from './LinearColor';
export { lin } from './LinearColor';
import { mixHex, islandTones as tones } from './Palette';
import { JAM, jammed } from '../gameplay/IslandFlow';
import { hub, driftwood, millWheel, millFall, wheelTurn } from './IslandMill';
import { salvageGeo } from './SalvageArt';
import { districtDetail, repeater } from './IslandDistricts';
import { drinkingFountain } from './DrinkingFountain';
import { activeApron, orchard, tradingBooth } from './OldMarket';
import { millInset, millShoulder, spillway, springWall, springBank, springFlow } from './IslandFalls';
import { millGarden } from './MillGarden';
import { MILL, millRepaired, millSupply, millCurrent, riverWet, EAST, eastFront, onSpillway, canal, riverFront, RIVER, tideFront } from '../core/IslandRiver';
import { elderGrove } from './ElderGrove';
import { pathCourse } from './IslandPaths';
import { islandGarden } from './IslandGardens';
import { shoreRock } from './IslandShore';
import { skerry, underArch } from '../core/IslandShore';
import { RAISED_PAVING_LIFT, RESTORED_PATH_LIFT, SURFACE_LIFT } from './PavingSurface';
import { registerSoilRows } from './SoilRows';
import { holdSurfaceLayers, isSurfaceFlat, patchWide, SurfaceBuild, surfacePatchInfo, surfaceRoomForFlat, styleColour, surfaceEdgeMaterial, surfaceMaterial, type SurfaceCells, type SurfaceDress, type SurfacePatchMemo, type SurfaceStyle } from './GroundSurface';
import { POND_STEPS, pondAt, pondClearance, pondDistance, pondStrip, type Pond } from './PondBanks';
import { derelictCourt } from './Courtyards';
import { RESTORED_DRESS, restoredGreen } from './RestoredGround';
import { patchDressing } from './PatchDressing';
import { laidSurface, restoredSurface } from './SurfaceStyles';
import * as pc from 'playcanvas';
import { roadPlanFor, type RoadPiece, type RoadPlan } from '../core/RoadPlan';
import { CHUNK, tileRandom } from '../core/Hash';
import { GROUND } from '../core/GameState';
import { chunkKey } from '../core/Grid';
import { polyDist } from '../core/Picking';
import type { TileData, TileTransition } from '../core/types';
import type { Sim } from '../gameplay/Sim';
import { CITY_GEN, PARK_LAYOUT } from '../data/city';
import { RARE_PLANT_DEFAULT, RARE_PLANTS } from '../data/pulse';
import { buildingPlots, generateTile, type BuildingPlot } from '../core/Generation';
import { PALETTE } from './Materials';
import { darkerHex, flowerAt, grassTone, lawnDrift } from './Palette';
import { exposedSlab, lowGeometry, vertexColourMaterial, type VPrim } from './Shapes';
import { plotsInChunk, type PlotSpot } from '../core/Plots';
import { ISLAND_GEN, inSurfBand, moveLandAt, onJetty, pileById, pondCell, regionOfCell, regionPond, regionWater, seaCell, setPieceAt, shallowSea, surfCell } from '../core/OldCityLayout';
import { addGrassTop, emptyGrassTopGeo, GRASS_TOP_LIFT, grassCells, grassPaintsNow, grassTopMesh, laidGrassStyle, type GrassTopGeo } from './GrassTop';
import { addGroundFan, addGroundQuad, addGroundStrip, emptyGroundTexGeo, GROUND_TEXTURES, groundTexFor, groundTexMaterial, groundTexMesh, type GroundTexGeo, type GroundTexName } from './GroundTex';
import { oldCityModel } from './Models';
import { islandCliff, stairBank } from './IslandCliffs';
import { islandBank, islandPatch } from '../core/IslandRelief';
import { SLAB_TOP } from '../core/Picking';
import { edgeHeight, levelAt, levelY, rampAt, rampHeight } from '../core/Height';
import { fitOnGround, geoRadius, type GroundFit } from './GroundFit';
import { LOOK } from '../data/look';
import { GATE_MODELS, HOUSE_GARDEN, LANDING, PARK_SET } from '../data/oldcity';
import { drawGardenFence, drawHouse, type HouseSink } from './HouseArt';
import { SALVAGE } from '../data/salvage';
import { drawPlot } from './PlotArt';
import { drawDecor } from './DecorArt';
import { decorSize } from '../data/cozy';
import type { Decoration } from '../core/Decor';
import { FoliageBuilder, foliageBounds, foliageMaterial, updateWind } from './Foliage';
import { shrubGeo, treeGeo, warmTemplates, type TreeGeo, type TreeStage, type Lod } from './TreeGen';
import { TREE_GROWTH, treeSpot, treeWorldOf } from './TreePlacement';
import { warmGiants } from './GiantTreeGen';
import { snagGeo, trailingLeavesGeo, petalDriftGeo, turfGeo, gardenSprayGeo, wisteriaGeo, warmFlora, grassGeo, flowerGeo, leafyShrubGeo, reedGeo, tintGeo, vineGeo } from './Flora';
import { DEAD_DARK, TURF_LIFT, deadTop, areaEdges, beachDressing, buildingDressing, grassTufts, lawnFringe, hash01 as dhash, obstacleClutter, paving, planterBed, turfAt, turfTop, zonedPlanting, zoneOf, type DressCtx, type SolidSink } from './Surfaces';
import { zoneAt, type PlantingZone } from './PlantingZones';
import { MODELS, ModelBatch } from './Models';
import { pointsBox, SOLID_SINK, SolidCollector, SolidIndex } from '../core/Solids';
import { WATER } from './Water';
import { FALL_ANCHOR, fallFlow, fallLip, rockyWall, showcaseFall, wasteland } from './Terrain';
import { TERRAIN } from '../data/terrain';
import { deckOf, deckShade, jettyDeck, jettyLandEnd, jettyPosts, jettySolids, JETTY_DECK_MODEL, plankBridgeTiles, plankPost, wetLine, type Post, type Rect } from './Bridges';
import { alongRun, bankHeight, bankPoint, bankSize, bankStrip, leanGeo, runLength, shoreHash, shoreRuns, waterlineAt, type BankColours, type BankGeo, type ShoreRoom } from './Shore';
import { encodeWater, WATER_CLARITY, WATER_ENC, waterMaterial } from './WaterSurface';
import { TrMeshBuilder } from './transitions/TrMeshBuilder';
import { transitionMaterial } from './transitions/TransitionMaterial';
import type { WarmupSample } from './ShaderWarmup';
import { clearWaterCovers, clearWaterDisturbers, setWaterCovers, setWaterDisturbers, type WaterDisturber } from './WaterDisturbance';
import { clearWaterLife, lifeForTile, outletSpots, setWaterLife, type LifeSpot } from './WaterLife';
import { chunkBuilders, type ChunkHost, type GeoSink, type Sink, type TransitionRenderer, type TreeBloom } from './transitions/TransitionRenderer';
import { worksOf } from '../data/works';
import { MOVE_TRIPS } from '../data/moveSpots';
import { drawDigSpot } from './DigSpots';

/** A land tile for `waterDistance`: its corner, its rounded corners, and whether it slopes into the water as a bank. */
export interface ShoreLand {
  x: number;
  z: number;
  cut?: number[];
  /** E28.W02: natural ground with a bank (a sand beach's reaches further) */
  shore?: 'bank' | 'beach';
  /** E28.W02: how far the open water runs out in front of a point on its shore (a bank keeps to its share of it) */
  room?: ShoreRoom;
}

/**
 * E28.W01 (#694): the distance (tiles) from a point on the water to the nearest of the given land tiles, each a unit
 * square whose rounded corners (radius per corner, CORNERS order, as landCuts gives them) are cut away. Capped at
 * WATER_ENC. Exported for tests.
 */
export function waterDistance(px: number, pz: number, land: ShoreLand[]): number {
  let d = WATER_ENC;
  for (const L of land) {
    const dx = Math.max(L.x - px, 0, px - L.x - 1);
    const dz = Math.max(L.z - pz, 0, pz - L.z - 1);
    let e = Math.hypot(dx, dz);
    if (L.cut) {
      // in a rounded corner's zone the shore is the arc, not the square's corner
      for (let c = 0; c < 4; c++) {
        const R = L.cut[c];
        if (!R) continue;
        const [sx, sz] = CORNERS[c];
        const cx = L.x + 0.5 + sx * (0.5 - R);
        const cz = L.z + 0.5 + sz * (0.5 - R);
        if ((px - cx) * sx > 0 && (pz - cz) * sz > 0) e = Math.max(0, Math.hypot(px - cx, pz - cz) - R);
      }
    }
    // E28.W02: natural ground carries on as a shelf and slopes into the water as a bank, so the water starts further
    // out, by the shelf and the slope at the nearest point of the shore (the same noise the bank is built from).
    // The pull eases off between BANK_PULL_FULL and BANK_PULL_END tiles out rather than stopping dead: a hard stop
    // made a step in the distance (and so in the water's colour and shore waves) all round every bank
    if (L.shore && e < BANK_PULL_END) {
      const cx = Math.min(L.x + 1, Math.max(L.x, px));
      const cz = Math.min(L.z + 1, Math.max(L.z, pz));
      const room = L.room && e > 1e-9 ? L.room(cx, cz, (px - cx) / e, (pz - cz) / e) : Infinity;
      e = Math.max(0, e - waterlineAt(cx, cz, L.shore === 'beach', room) * bankPullShare(e));
    }
    if (e < d) d = e;
  }
  return d;
}

/**
 * How much of a bank's pull applies at a raw distance `e` from its land tile: all of it up to BANK_PULL_FULL, easing to
 * none at BANK_PULL_END. The ease is gentle enough that the pulled distance still only ever grows away from land (a
 * bank pulls at most a tile: its slope is at least 1 - 0.75 × 0.95).
 */
export const BANK_PULL_FULL = 1;
export const BANK_PULL_END = 3;
export function bankPullShare(e: number): number {
  const k = Math.min(1, Math.max(0, (e - BANK_PULL_FULL) / (BANK_PULL_END - BANK_PULL_FULL)));
  return 1 - k * k * (3 - 2 * k);
}

/**
 * How far (tiles) a water tile looks for land, and so the most any water vertex's distance to land reads: land beyond
 * it is at least that far from every point of the tile, so capping there keeps every tile sharing a point in agreement.
 */
export function waterReach(): number {
  return Math.max(BANK_PULL_END, Math.ceil(Math.min(WATER_ENC, LOOK.water.deepAt + 1)));
}

/** E28.W02: the same land with no banks (for how far the banks pulled the water's edge out). */
function bare(land: ShoreLand[]): ShoreLand[] {
  return land.map((l) => ({ x: l.x, z: l.z, cut: l.cut }));
}

/** Small seeded RNG for decoration placement (looks only). */
class VRng {
  constructor(private s: number) {}
  next() {
    this.s = (this.s * 1664525 + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
}

interface Template {
  pos: Float32Array;
  nrm: Float32Array;
  idx: Uint32Array;
  /** every normal lies along an axis (a box): scaling never changes their direction */
  axis: boolean;
}

const TEMPLATES = new Map<VPrim, Template>();
function template(type: VPrim): Template {
  let t = TEMPLATES.get(type);
  if (!t) {
    const g = lowGeometry(type);
    const nrm = new Float32Array(g.normals!);
    let axis = true;
    for (let i = 0; i < nrm.length; i += 3) if ((nrm[i] !== 0 ? 1 : 0) + (nrm[i + 1] !== 0 ? 1 : 0) + (nrm[i + 2] !== 0 ? 1 : 0) > 1) axis = false;
    t = { pos: new Float32Array(g.positions!), nrm, idx: new Uint32Array(g.indices!), axis };
    TEMPLATES.set(type, t);
  }
  return t;
}

/** A growable typed array (no per-element boxing; one copy per doubling). */
class Grow<T extends Float32Array | Uint8Array | Uint32Array> {
  n = 0;
  constructor(public a: T) {}
  reserve(k: number) {
    if (this.n + k <= this.a.length) return;
    let cap = this.a.length * 2;
    while (cap < this.n + k) cap *= 2;
    const b = new (this.a.constructor as new (n: number) => T)(cap);
    b.set(this.a);
    this.a = b;
  }
  view(): T {
    return this.a.subarray(0, this.n) as T;
  }
}

/** linear 0–1 → sRGB hex (the inverse of `lin`) */
function srgbHex(c: readonly number[]): string {
  return '#' + c.slice(0, 3).map((v) => Math.round(Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
}

type V3 = [number, number, number];
const UP: V3 = [0, 1, 0];

/** Accumulates transformed primitives into one vertex-coloured mesh. */
export class MeshBuilder {
  private pos = new Grow(new Float32Array(1 << 15));
  private nrm = new Grow(new Float32Array(1 << 15));
  private col = new Grow(new Uint8Array(1 << 15));
  private idx = new Grow(new Uint32Array(1 << 14));
  /** 0 = full colour … 1 = fully grey (fog / desaturation) */
  grey = 0;
  /** Look 2.2: when set, colours fade from the given colour at the bottom of a primitive to this one at its top. */
  tip = '';

  /** `glow` (0-1, Look 1.9) makes the primitive emissive: stored in the vertex alpha, read by the vertex-colour material. */
  add(type: VPrim, hex: string, p: [number, number, number], s: [number, number, number] | number, glow = 0, hiddenSides = 0) {
    SOLID_SINK.current?.prim(p, s); // E23.12.3: what's drawn solid, for the CPU line of sight
    const t = template(type);
    const indices = hiddenSides ? exposedSlab(t, hiddenSides) : t.idx;
    let sx: number, sy: number, sz: number;
    if (typeof s === 'number') sx = sy = sz = s;
    else [sx, sy, sz] = s;
    const [R, G, B] = this.rgb(hex);
    const [R2, G2, B2] = this.tip ? this.rgb(this.tip) : [R, G, B];
    const A = 255 - Math.round(Math.min(1, Math.max(0, glow)) * 255);
    const nv = t.pos.length;
    const base = this.pos.n / 3;
    this.pos.reserve(nv);
    this.nrm.reserve(nv);
    this.col.reserve((nv / 3) * 4);
    this.idx.reserve(indices.length);
    const P = this.pos.a;
    const N = this.nrm.a;
    const C = this.col.a;
    const I = this.idx.a;
    let o = this.pos.n;
    let c = this.col.n;
    // Uniform scale or axis-aligned normals: the direction survives scaling, so copy it.
    const copy = t.axis || (sx === sy && sy === sz);
    for (let i = 0; i < nv; i += 3, o += 3, c += 4) {
      P[o] = p[0] + t.pos[i] * sx;
      P[o + 1] = p[1] + t.pos[i + 1] * sy;
      P[o + 2] = p[2] + t.pos[i + 2] * sz;
      if (copy) {
        N[o] = t.nrm[i];
        N[o + 1] = t.nrm[i + 1];
        N[o + 2] = t.nrm[i + 2];
      } else {
        // non-uniform scale: approximate normals by inverse scale, renormalised
        const nx = t.nrm[i] / sx;
        const ny = t.nrm[i + 1] / sy;
        const nz = t.nrm[i + 2] / sz;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        N[o] = nx / len;
        N[o + 1] = ny / len;
        N[o + 2] = nz / len;
      }
      if (this.tip) {
        const k = Math.max(0, Math.min(1, t.pos[i + 1] + 0.5));
        C[c] = R + (R2 - R) * k;
        C[c + 1] = G + (G2 - G) * k;
        C[c + 2] = B + (B2 - B) * k;
      } else {
        C[c] = R;
        C[c + 1] = G;
        C[c + 2] = B;
      }
      C[c + 3] = A;
    }
    this.pos.n = this.nrm.n = o;
    this.col.n = c;
    let k = this.idx.n;
    for (let i = 0; i < indices.length; i++) I[k++] = base + indices[i];
    this.idx.n = k;
    this.tris += indices.length / 3;
  }

  private shade(r: number, g: number, b: number): [number, number, number] {
    if (this.grey > 0) {
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const k = this.grey;
      r = r + (l * 0.85 - r) * k;
      g = g + (l * 0.88 - g) * k;
      b = b + (l * 0.95 - b) * k;
    }
    return [r, g, b];
  }

  /** Look 3: stamps a cached template (flex ignored: solid props don't sway), turned about Y and scaled. */
  addGeo(g: TreeGeo, x: number, y: number, z: number, rotY: number, scale: number) {
    SOLID_SINK.current?.geo(foliageBounds(g), x, y, z, scale);
    const nv = g.pos.length / 4;
    const base = this.pos.n / 3;
    this.pos.reserve(nv * 3);
    this.nrm.reserve(nv * 3);
    this.col.reserve(nv * 4);
    this.idx.reserve(g.idx.length);
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const P = this.pos.a, N = this.nrm.a, C = this.col.a, I = this.idx.a;
    let o = this.pos.n, k = this.col.n;
    const grey = this.grey > 0;
    for (let i = 0; i < nv; i++, o += 3, k += 4) {
      const px = g.pos[i * 4], pz = g.pos[i * 4 + 2];
      P[o] = x + (px * c - pz * s) * scale;
      P[o + 1] = y + g.pos[i * 4 + 1] * scale;
      P[o + 2] = z + (px * s + pz * c) * scale;
      const nx = g.nrm[i * 3], nz = g.nrm[i * 3 + 2];
      N[o] = nx * c - nz * s;
      N[o + 1] = g.nrm[i * 3 + 1];
      N[o + 2] = nx * s + nz * c;
      if (grey) {
        const [r, gg, b] = this.shade(g.col[i * 4] / 255, g.col[i * 4 + 1] / 255, g.col[i * 4 + 2] / 255);
        C[k] = Math.round(r * 255);
        C[k + 1] = Math.round(gg * 255);
        C[k + 2] = Math.round(b * 255);
      } else {
        C[k] = g.col[i * 4];
        C[k + 1] = g.col[i * 4 + 1];
        C[k + 2] = g.col[i * 4 + 2];
      }
      C[k + 3] = 255;
    }
    this.pos.n = this.nrm.n = o;
    this.col.n = k;
    let q = this.idx.n;
    for (let i = 0; i < g.idx.length; i++) I[q++] = base + g.idx[i];
    this.idx.n = q;
    this.tris += g.tris;
  }

  /** Look 3.3: an upward quad with its own colour per corner (linear 0–1), for blended lawn tops. */
  quad(p: number[], cols: number[]) {
    if (SOLID_SINK.current) SOLID_SINK.current.box(pointsBox([p[0], p[1], p[2]], [p[3], p[4], p[5]], [p[6], p[7], p[8]], [p[9], p[10], p[11]]));
    const base = this.pos.n / 3;
    this.pos.reserve(12);
    this.nrm.reserve(12);
    this.col.reserve(16);
    this.idx.reserve(6);
    for (let i = 0; i < 4; i++) {
      const o = this.pos.n + i * 3;
      this.pos.a[o] = p[i * 3];
      this.pos.a[o + 1] = p[i * 3 + 1];
      this.pos.a[o + 2] = p[i * 3 + 2];
      this.nrm.a[o] = 0;
      this.nrm.a[o + 1] = 1;
      this.nrm.a[o + 2] = 0;
      const [r, g, b] = this.shade(cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]);
      const k = this.col.n + i * 4;
      this.col.a[k] = Math.round(Math.min(1, r) * 255);
      this.col.a[k + 1] = Math.round(Math.min(1, g) * 255);
      this.col.a[k + 2] = Math.round(Math.min(1, b) * 255);
      this.col.a[k + 3] = 255;
    }
    this.pos.n += 12;
    this.nrm.n += 12;
    this.col.n += 16;
    // corners run (x0,z0) (x0,z1) (x1,z1) (x1,z0): counter-clockwise seen from above
    const I = this.idx.a;
    let q = this.idx.n;
    I[q++] = base; I[q++] = base + 1; I[q++] = base + 2;
    I[q++] = base; I[q++] = base + 2; I[q++] = base + 3;
    this.idx.n = q;
    this.tris += 2;
  }

  /** One flat-shaded triangle (world positions), wound so it faces along `n`. */
  tri(hex: string, a: V3, b: V3, c: V3, n: V3) {
    if (SOLID_SINK.current) SOLID_SINK.current.box(pointsBox(a, b, c));
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const facing = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    if (facing < 0) [b, c] = [c, b];
    const [R, G, B] = this.rgb(hex);
    const base = this.pos.n / 3;
    this.pos.reserve(9);
    this.nrm.reserve(9);
    this.col.reserve(12);
    this.idx.reserve(3);
    let o = this.pos.n;
    let k = this.col.n;
    for (const p of [a, b, c]) {
      this.pos.a[o] = p[0];
      this.pos.a[o + 1] = p[1];
      this.pos.a[o + 2] = p[2];
      this.nrm.a[o] = n[0];
      this.nrm.a[o + 1] = n[1];
      this.nrm.a[o + 2] = n[2];
      o += 3;
      this.col.a[k] = R;
      this.col.a[k + 1] = G;
      this.col.a[k + 2] = B;
      this.col.a[k + 3] = 255;
      k += 4;
    }
    this.pos.n = this.nrm.n = o;
    this.col.n = k;
    for (let i = 0; i < 3; i++) this.idx.a[this.idx.n++] = base + i;
    this.tris++;
  }

  /**
   * A flat-topped piece from an outline: a top fan from `o` over the ring at `yTop`, and a wall down to `yBot` under
   * each ring segment, facing away from `o`. Used for the rounded banks of pools.
   */
  prism(hex: string, o: [number, number], ring: [number, number][], closed: boolean, yTop: number, yBot: number) {
    if (SOLID_SINK.current && ring.length) SOLID_SINK.current.box(pointsBox(...ring.flatMap(([x, z]) => [[o[0] + x, yBot, o[1] + z], [o[0] + x, yTop, o[1] + z]] as V3[])));
    const n = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < n; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      let nx = q[1] - p[1];
      let nz = -(q[0] - p[0]);
      const len = Math.hypot(nx, nz);
      if (len < 1e-6) continue;
      this.tri(hex, [o[0], yTop, o[1]], [p[0], yTop, p[1]], [q[0], yTop, q[1]], UP);
      nx /= len;
      nz /= len;
      if (nx * ((p[0] + q[0]) / 2 - o[0]) + nz * ((p[1] + q[1]) / 2 - o[1]) < 0) [nx, nz] = [-nx, -nz];
      const N: V3 = [nx, 0, nz];
      this.tri(hex, [p[0], yTop, p[1]], [q[0], yTop, q[1]], [q[0], yBot, q[1]], N);
      this.tri(hex, [p[0], yTop, p[1]], [q[0], yBot, q[1]], [p[0], yBot, p[1]], N);
    }
  }

  /**
   * E28.W02: a free-form patch: positions, normals and linear 0–1 colours per vertex, and triangle indices (the
   * shore's banks). Not counted as solid: the line of sight and everything else see the ground as before.
   */
  patch(g: BankGeo) {
    const nv = g.pos.length / 3;
    if (!nv) return;
    const base = this.pos.n / 3;
    this.pos.reserve(nv * 3);
    this.nrm.reserve(nv * 3);
    this.col.reserve(nv * 4);
    this.idx.reserve(g.idx.length);
    for (let i = 0; i < nv; i++) {
      const o = this.pos.n + i * 3;
      this.pos.a[o] = g.pos[i * 3];
      this.pos.a[o + 1] = g.pos[i * 3 + 1];
      this.pos.a[o + 2] = g.pos[i * 3 + 2];
      this.nrm.a[o] = g.nrm[i * 3];
      this.nrm.a[o + 1] = g.nrm[i * 3 + 1];
      this.nrm.a[o + 2] = g.nrm[i * 3 + 2];
      const [r, gg, b] = this.shade(g.col[i * 3], g.col[i * 3 + 1], g.col[i * 3 + 2]);
      const k = this.col.n + i * 4;
      this.col.a[k] = Math.round(Math.min(1, Math.max(0, r)) * 255);
      this.col.a[k + 1] = Math.round(Math.min(1, Math.max(0, gg)) * 255);
      this.col.a[k + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
      this.col.a[k + 3] = 255;
    }
    this.pos.n += nv * 3;
    this.nrm.n += nv * 3;
    this.col.n += nv * 4;
    for (let i = 0; i < g.idx.length; i++) this.idx.a[this.idx.n++] = base + g.idx[i];
    this.tris += g.idx.length / 3;
  }

  /** triangles added (perf readout) */
  tris = 0;

  /** A colour as 0–255 linear vertex channels, greyed for fog. */
  private rgb(hex: string): [number, number, number] {
    const [r, g, b] = this.shade(...lin(hex));
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  build(device: pc.GraphicsDevice): pc.Mesh | undefined {
    if (!this.idx.n) return undefined;
    const m = new pc.Mesh(device);
    m.setPositions(this.pos.view());
    m.setNormals(this.nrm.view());
    m.setColors32(this.col.view());
    m.setIndices(this.idx.view());
    m.update(pc.PRIMITIVE_TRIANGLES);
    return m;
  }
}

/** Ground colours per material, dead → alive (Look 2: PALETTE.ground / PALETTE.lawn). */
const DEAD = PALETTE.ground.dead;
/** E21.5: the gate models' length in metres (#379), so a gate model can be fitted to its cells. */
const GATE_LENGTH: Record<string, number> = { 'bridge-broken': 14, 'bridge-repaired': 14, 'skybridge-collapsed': 12, 'lift-bridge': 6, 'glide-perch': 1.2 };
const EDGE_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** #783: the workbench model (1.42 m across, 0.86 m deep, 1.5 m to the top of its tool rack) at about Bloombot's size */
const WORKBENCH_SCALE = 0.65;
/**
 * Curved paths: the radius of the quarter circle that rounds a path's corner (half a tile: stepped tiles join into
 * one curve), segments per corner, how far the piece stands above the tile top (restored / not), and the width of
 * the white border along the curve.
 */
const PATH_CURVE = { radius: 0.5, arc: 6, lift: RESTORED_PATH_LIFT, liftDead: 0.012, border: 0.07 };
/**
 * Dead paving stands a little above the earth beside it: how far its painted top is raised (a stone lip shows along
 * its edges and curves), and the soft contact shadow on the ground beside the lip (width in tiles, darkest tint).
 */
const PAVING_RAISE = { lift: RAISED_PAVING_LIFT, shadow: 0.13, dark: 0.58 };
/** City 16.6: the four sides of a road tile and their piece-mask bits (RoadPlan.pieceAt). */
const ROAD_SIDES = [
  [1, 0, 1],
  [-1, 0, 2],
  [0, 1, 4],
  [0, -1, 8],
] as const;
const hash01 = (x: number, z: number, salt: number) => {
  let h = Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 19349663) ^ Math.imul(salt, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};
const ALIVE = PALETTE.ground.alive;
/** The slab colours under a painted dead tile (the painting's average), or undefined where none is painted. */
const PAINTED_DEAD: Record<string, string[]> = PALETTE.ground.painted;
/** #919: dead ground's slab colour where it drifts at (x, z); badly polluted ground (over 80) is darker. */
function deadShade(dead: readonly string[], t: TileData, x: number, z: number): string {
  const c = lawnDrift(dead, x, z);
  return t.pollution > 80 ? darkerHex(c, DEAD_DARK) : c;
}
function paintedDead(t: TileData): string[] | undefined {
  if (t.level === undefined) return undefined;
  const g = derelictCourt(t) ? 'dead-earth' : groundTexFor(t.feature);
  if (g === 'sand' && moveLandAt(t.x, t.z)) return PALETTE.ground.wetSand; // #626: the sandbar's wet sand
  return g ? PAINTED_DEAD[g] : undefined;
}
/** #626: the vertex tint on a tile's painted ground: the sandbar's sand is wet and darker than the beach's. */
function paintTint(t: TileData, k: number): [number, number, number] {
  if (derelictCourt(t) === 'parking') return [Math.round(k * 0.42), Math.round(k * 0.61), Math.round(k * 0.79)];
  if (!moveLandAt(t.x, t.z)) return [k, k, k];
  const c = new pc.Color().fromString(PALETTE.ground.wetSandTint);
  return [Math.round(c.r * k), Math.round(c.g * k), Math.round(c.b * k)];
}
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
interface PoolGeo {
  pos: number[];
  col: number[];
  idx: number[];
  /** E28.W01: per vertex, the clarity fade's start and length on the transition clock (uv0) */
  tr: number[];
}

/** E28.W01: a water vertex's clarity now (`to`) and before a restore (`from`), and that restore's window. */
interface WaterState {
  to: number;
  from: number;
  t0: number;
  d: number;
}
/** no fade: long finished */
const NO_FADE = { t0: -1e6, d: 1 };

interface ChunkView {
  irrigatedBeds?: Map<TileData, boolean>;
  wheel?: pc.Entity;
  running?: boolean;
  key: string;
  cx: number;
  cz: number;
  ground?: pc.Entity;
  /** Phase 5: trees and shrubs (merged, vertex-coloured, swaying in the wind) */
  trees?: pc.Entity;
  fog?: pc.Entity;
  /** the fog sheets' one shared material (set while this chunk has a sheet); its own fade is `fogOpacity` */
  fogMat?: pc.StandardMaterial;
  /** this chunk's fog opacity (1, fading to 0 as its area clears), on its sheet's mesh instance */
  fogOpacity?: number;
  dirty: boolean;
  fogDirty: boolean;
  fading?: boolean;
  /** built at far level of detail (slabs only) */
  far?: boolean;
  /** Look 3.17: zoom band it was built for (1 mid, 2 near) */
  band?: number;
  /** Look 4.9: drawn sunk below the revealed city (an area not revealed yet) */
  sunk?: boolean;
  /** Look 3.19: the chunk's hand-built models (props, clutter, planters), hardware-instanced */
  models?: pc.Entity;
  /** clean pool water: its own animated surface */
  water?: pc.Entity;
  /** painted ground (GroundTex): one mesh per texture over the chunk's dead sand and dead earth */
  gtex?: (pc.Entity | undefined)[];
  /** #919: laid grass styles' paintings over their lawn (one mesh: they share the grass array) */
  grass?: pc.Entity;
  /** #916: laid and restored ground (GroundSurface): one textured mesh per style, and its soft edges */
  surf?: pc.Entity[];
  surfEdge?: pc.Entity;
  /** #916: some of its ground drew flat in a map colour (its type's texture array was full) */
  surfFlat?: boolean;
  /** near skyscrapers, each its own meshes so it can fade when it blocks the view */
  towers?: Tower[];
  modelVBs?: pc.VertexBuffer[];
  /** Look 6.12: the living surface (every ground slab) and the props of tiles mid-transition */
  surface?: pc.Entity;
  trans?: pc.Entity;
  /** Look 6.12: when the last transition drawn in this chunk ends (visual clock); 0 = none */
  trEnd?: number;
  /** Look 6.18: last rebuild during an area wave */
  waveAt?: number;
  /** Look 6.18: the fog is rolling back as a front (kept until the wave ends, then rebuilt) */
  fogHold?: boolean;
}

/** A skyscraper drawn on its own (near chunks): its axis, its meshes and how see-through it is right now. */
interface Tower {
  x: number;
  z: number;
  base: number;
  top: number;
  /** half its width */
  r: number;
  entities: pc.Entity[];
  mis: pc.MeshInstance[];
  /** opacity now and where it is heading (1 solid) */
  a: number;
  to: number;
}

/** How see-through a skyscraper gets when it stands between the camera and the cursor or the view's focus. */
const TOWER_FADE = { opacity: 0.1, speed: 9 };
/** Height of the jetty model's deck above its base, in model metres (measured from its upward faces) */
const JETTY_DECK = JETTY_DECK_MODEL;

let towerMat: pc.StandardMaterial | undefined;
/** The chunk material with dithered opacity (no sorting, still writes depth): each tower sets its own opacity. */
function towerMaterial(): pc.StandardMaterial {
  if (towerMat) return towerMat;
  const m = vertexColourMaterial().clone();
  m.setDefine('COTTAGE_WINDOWS', true);
  m.opacityDither = pc.DITHER_BAYER8;
  m.opacityShadowDither = pc.DITHER_NONE;
  m.update();
  return (towerMat = m);
}

/** Look 6.18: fog opacity with a receding front (a circle growing from the landmark, with a wobbly edge). */
const FOG_FRONT_PS = /* glsl */ `
uniform float material_opacity;
uniform float material_alphaDitherScale;
uniform vec4 uFogFront;
void getOpacity() {
	dAlpha = material_opacity;
	#ifdef STD_OPACITY_VERTEX
	dAlpha *= clamp(vVertexColor.a, 0.0, 1.0);
	#endif
	if (uFogFront.w > 0.0) {
		float d = distance(vPositionW.xz, uFogFront.xy);
		float wob = sin(vPositionW.x * 1.3 + vPositionW.z * 0.7) * 0.9 + sin(vPositionW.z * 2.1 - vPositionW.x * 0.4) * 0.5;
		dAlpha *= smoothstep(uFogFront.z - uFogFront.w, uFogFront.z + uFogFront.w * 0.5, d + wob);
	}
}
`;

/**
 * Look 4.9 (#153): how far unrevealed areas sit below the revealed city. The early city (the park, then the
 * suburbs) is at street level, so this is a low step: the revealed ground reads as a place with a stone kerb
 * at its edge, not a rooftop. Revealing an area raises it to the city level. Picking of sunk (hidden) ground
 * uses the same depth (`Game.pick`). A drop of `TALL_DROP` or more draws a full building facade instead (for
 * the skyscraper stage later in the game).
 */
export const SINK = 0.45;
const TALL_DROP = 2;
/** Look 4.9: how far a facade's wall reaches into the revealed chunk from the edge it stands on (E28.W04: an outlet in it sits on its face). */
export const FACADE_DEPTH = 0.4;

/**
 * E21.24: the level a retaining wall on cell (x, z)'s edge facing (dx, dz) drops to, or undefined when there's no
 * wall there (the neighbour is as high or higher, or this cell is a ramp's side). Beside a ramp the wall drops to
 * the ramp's lowest point.
 */
export function wallDrop(x: number, z: number, dx: number, dz: number, gen = 5): number | undefined {
  const mine = edgeHeight(x, z, dx, dz, gen);
  if (typeof mine !== 'number') return undefined;
  const theirs = edgeHeight(x + dx, z + dz, -dx, -dz, gen);
  const ramp = rampAt(x + dx, z + dz, gen)?.ramp;
  const low = typeof theirs === 'number' ? theirs : ramp ? Math.min(ramp.from, ramp.to) : mine;
  return low < mine - 1e-6 ? low : undefined;
}

/**
 * #648: whether the wall on cell (x, z)'s edge facing (dx, dz) runs on into the next cell along it, toward -1 and
 * +1 (the same height, the same drop on the same side, and no weir there). Where it doesn't, the wall ends or turns
 * a corner, and its stones reach on past the cell to close the corner.
 */
export function wallRuns(x: number, z: number, dx: number, dz: number, weir: (x: number, z: number, dx: number, dz: number) => boolean, gen = 5): [boolean, boolean] {
  const ax = dz ? 1 : 0;
  const az = dx ? 1 : 0;
  const runs = (k: number) => {
    const nx = x + ax * k;
    const nz = z + az * k;
    return !rampAt(nx, nz, gen) && levelAt(nx, nz, gen) === levelAt(x, z, gen) && wallDrop(nx, nz, dx, dz, gen) !== undefined && !weir(nx, nz, dx, dz);
  };
  return [runs(-1), runs(1)];
}

/**
 * Does water pour over cell (x, z)'s edge facing (dx, dz) instead of a wall standing there (a canal dropping a
 * level)? Water on both sides, and neither side a Keeper's garden pond: a pond is still water drawn on its own
 * level, so where one straddles a terrace step the wall stays (a weir there drew only a faint curtain of foam,
 * and the sky showed through the missing wall).
 */
export function weirEdge(feature: (x: number, z: number) => string | undefined, x: number, z: number, dx: number, dz: number): boolean {
  return feature(x, z) === 'water' && feature(x + dx, z + dz) === 'water' && !regionPond(x, z) && !regionPond(x + dx, z + dz);
}

/** #923: a tile and its four neighbours. */
const NB4: readonly [number, number][] = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function isGroveStair(x: number, z: number) {
  return (x === -19 || x === -18) && (z === 4 || z === 5 || z === 10 || z === 11);
}

/**
 * Renders the endless city ground: one merged, vertex-coloured mesh per 16×16 chunk (slabs + decoration),
 * streamed in around the camera and rebuilt within a per-frame budget when its tiles change, plus a per-tile
 * fog mesh that hangs over fogged areas and recedes tile by tile as the player restores.
 */
export class ChunkRenderer {
  /**
   * #982: the Great Bloom's story scene shows the causeway rising: until its beat, the risen middle is still drawn
   * under the sea (it is already open ground; only the picture waits). Game sets it and redraws those cells.
   */
  causewayHeld = false;

  private front = -1;
  private nextBedCheck = 0;
  private eastState = -1;
  private riverStrength = 0;
  private waveRow = -1;
  private waveStart = 0;
  private advancing(t: TileData) {
    if (!this.river(t) || this.front !== t.z || t.z === RIVER.mill - 1 || this.reducedMotion || ChunkRenderer.still)
      return false;
    if (this.waveRow !== t.z) {
      this.waveRow = t.z;
      this.waveStart = this.waterTime;
    }
    return true;
  }
  private flowRevision = -1;
  /** #985: the top row the sea reached through the open Sea Lock at the last frame (RIVER.mouth: none) */
  private tideRow = RIVER.mouth;
  private wetRows = new Map<number, number>();
  private wheelAngle = 0;
  private views = new Map<string, ChunkView>();
  /** E21.22: how far a building in front of the view fades (the Old City's exploration camera: to 30%) */
  fadeTo = TOWER_FADE.opacity;
  private root: pc.Entity;
  reducedMotion = false;
  /** Max chunk meshes rebuilt per frame (keeps frames smooth while panning or during big chains). */
  /** most chunk rebuilds per frame, and the time they may take (ms) */
  budget = 4;
  budgetMs = 6;
  /**
   * #960: true while the loading screen waits for the ground round Bloombot (the game sets it: after the models are
   * in, before the warm-up). Nothing is on screen to keep smooth then (the loading screen's Bloombot walks on the
   * compositor), and every frame also draws the whole scene, so the ground builds in long slices: the 6 ms ones
   * stretched that step over 5-15 s.
   */
  loading = false;
  static LOADING_BUDGET = { chunks: 64, ms: 40 };
  /** This frame's rebuild budget: chunks and milliseconds (the long one while loading). */
  frameBudget(): { chunks: number; ms: number } {
    return this.loading ? ChunkRenderer.LOADING_BUDGET : { chunks: this.budget, ms: this.budgetMs };
  }
  private time = 0;
  private lastFocus = { x: 8, z: 8 };
  /** Look 3.17: current zoom band (1 mid, 2 near) */
  private band = 1;
  /** Look 3.16: freeze the wind (deterministic screenshots: `?still`) */
  static still = typeof location !== 'undefined' && /[?&]still\b/.test(location.search);

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private device: pc.GraphicsDevice,
  ) {
    this.root = new pc.Entity('city-ground');
    parent.addChild(this.root);
    // #918: soil with rows lies the way each square was laid
    registerSoilRows((x, z) => this.sim.paths?.dirAt(x, z) ?? 'x');
  }

  get loadedCount() {
    return this.views.size;
  }

  /** E22.12: chunks in view still waiting to be built or rebuilt (the loading screen waits for none). */
  get pending(): number {
    let n = 0;
    for (const v of this.views.values()) if (v.dirty || v.fogDirty) n++;
    return n;
  }

  /** Third person: chunks waiting within `radius` world units of a point (the ground round bloombot). */
  pendingNear(f: { x: number; z: number }, radius: number): number {
    let n = 0;
    for (const v of this.views.values()) if ((v.dirty || v.fogDirty) && dist(v, f) <= radius) n++;
    return n;
  }

  /** A tile changed: rebuild its chunk (and fog) soon. */
  markTile(t: TileData) {
    if (t.roofId !== GROUND) return;
    const v = this.views.get(chunkKey(GROUND, Math.floor(t.x / CHUNK), Math.floor(t.z / CHUNK)));
    if (v) {
      v.dirty = true;
      v.fogDirty = true;
    }
    // #923: a ring's middle or a stripe re-lays across its whole patch: when laid ground changes, rebuild every chunk
    // the patch covers (once a frame, in update)
    this.laidChanged(t);
    // Fog alpha is smoothed across tile corners, so neighbouring chunks may need a fog refresh too.
    const lx = t.x - Math.floor(t.x / CHUNK) * CHUNK;
    const lz = t.z - Math.floor(t.z / CHUNK) * CHUNK;
    if (lx === 0 || lz === 0 || lx === CHUNK - 1 || lz === CHUNK - 1)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = this.views.get(chunkKey(GROUND, Math.floor((t.x + dx) / CHUNK), Math.floor((t.z + dz) / CHUNK)));
        if (n) {
          n.fogDirty = true;
          // A prop across the chunk boundary borrows this tile's visible ground.
          if (n !== v && this.sim.grid.peek(GROUND, t.x + dx, t.z + dz)?.prop) n.dirty = true;
        }
      }
    // #916: laid ground and city paving join across chunk edges (fills, rims, lips, the blend into a neighbour's
    // look): a square on an edge rebuilds the chunks round it
    if ((lx === 0 || lz === 0 || lx === CHUNK - 1 || lz === CHUNK - 1) && (t.laid || t.feature === 'paving'))
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const n = this.views.get(chunkKey(GROUND, Math.floor((t.x + dx) / CHUNK), Math.floor((t.z + dz) / CHUNK)));
          if (n && n !== v) n.dirty = true;
        }
    // P7-E30 (#743): a wall over this tile is drawn by the higher tile beside it, in its own chunk: rebuild that one
    // when this tile's restoration changes how the wall is dressed
    if ((lx === 0 || lz === 0 || lx === CHUNK - 1 || lz === CHUNK - 1) && t.level !== undefined && this.rockyRegion(t))
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = this.views.get(chunkKey(GROUND, Math.floor((t.x + dx) / CHUNK), Math.floor((t.z + dz) / CHUNK)));
        if (n && n !== v && wallDrop(t.x + dx, t.z + dz, -dx, -dz, this.sim.areas.map.gen) !== undefined) n.dirty = true;
      }
    // E28.W01: the water's clarity blends across tile corners, so a water tile on a chunk's edge reaches into the
    // chunks round it (diagonals too): rebuild those
    if ((lx === 0 || lz === 0 || lx === CHUNK - 1 || lz === CHUNK - 1) && (t.feature === 'water' || this.overWater(t)))
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const n = this.views.get(chunkKey(GROUND, Math.floor((t.x + dx) / CHUNK), Math.floor((t.z + dz) / CHUNK)));
          if (n && n !== v) n.dirty = true;
        }
  }

  /** #923: patches of laid ground found so far, shared by every chunk's build; cleared when laid ground changes. */
  private patchMemo: SurfacePatchMemo = new Map();
  /** #923: the style each marked tile was last seen with, to tell a change of laid ground from any other redraw. */
  private seenStyle = new Map<string, string | undefined>();
  /** #923: tiles whose laid ground changed since the last frame (their patches are rebuilt once, in update). */
  private patchTodo = new Map<string, TileData>();

  /**
   * #923: a marked tile: if its laid (or restored) style changed, forget the patches found so far, and if a patch-wide
   * style ('rings', 'strip') is on or beside it, queue its patches to be rebuilt. Lush, decay, water and machines
   * mark tiles without changing their style, and cost nothing here. A tile not seen before counts as changed only
   * with a patch-wide style on or beside it.
   */
  private laidChanged(t: TileData) {
    const id = this.styleFor(t)?.id;
    const known = this.seenStyle.has(t.id);
    if (known && this.seenStyle.get(t.id) === id) return;
    this.seenStyle.set(t.id, id);
    const cells = this.surfaceCells();
    let near = false;
    for (const [dx, dz] of NB4) if (patchWide(cells.style(t.x + dx, t.z + dz))) near = true;
    if (!known && !near) return;
    this.patchMemo.clear();
    if (near) this.patchTodo.set(t.id, t);
  }

  /**
   * #923: the patches of a patch-wide style on or beside the tiles whose laid ground changed (beside: a lifted square
   * leaves its neighbours' patch smaller), each rebuilt over its bounds and a square round them. Once a frame, each
   * patch once.
   */
  private markPatches() {
    if (!this.patchTodo.size) return;
    const cells = this.surfaceCells();
    const done = new Set<object>();
    for (const t of this.patchTodo.values())
      for (const [dx, dz] of NB4) {
        const x = t.x + dx;
        const z = t.z + dz;
        const s = cells.style(x, z);
        if (!s || !patchWide(s)) continue;
        const p = surfacePatchInfo(cells, s, x, z);
        if (done.has(p)) continue;
        done.add(p);
        let [x0, z0, x1, z1] = [x, z, x, z];
        for (const [px, pz] of p.cells) {
          x0 = Math.min(x0, px);
          z0 = Math.min(z0, pz);
          x1 = Math.max(x1, px);
          z1 = Math.max(z1, pz);
        }
        this.markRect(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
      }
    this.patchTodo.clear();
  }

  /** E23.4.4: rebuild every chunk touching these tile bounds (inclusive). */
  markRect(x0: number, z0: number, x1: number, z1: number) {
    for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++)
      for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
        const v = this.views.get(chunkKey(GROUND, cx, cz));
        if (v) v.dirty = true;
      }
  }

  /** Where an area's wave starts (its landmark) and how far it has to roll. */
  private waveFrom(id: string): [number, number, number] {
    const info = this.sim.areas.info(id);
    const [lx, lz] = info.landmark;
    let radius = 0;
    for (const [cx, cz] of info.chunks) radius = Math.max(radius, Math.hypot(cx * CHUNK + CHUNK / 2 - lx, cz * CHUNK + CHUNK / 2 - lz) + CHUNK * 0.71);
    return [lx, lz, radius];
  }

  /** An area's fog state changed: refresh its chunks (and their neighbours, for soft edges). */
  markArea(id: string, fade = false) {
    const tr = this.transitions;
    if (fade && tr && !this.reducedMotion) {
      // Look 6.18: the clear rolls out from the landmark: props wake, ground un-greys, fog recedes as a front.
      const [lx, lz, radius] = this.waveFrom(id);
      tr.areaWave(id, lx + 0.5, lz + 0.5, radius);
    }
    for (const [cx, cz] of this.sim.areas.info(id).chunks)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const v = this.views.get(chunkKey(GROUND, cx + dx, cz + dz));
          if (!v) continue;
          v.dirty = true;
          if (fade && dx === 0 && dz === 0 && v.fogMat && !this.reducedMotion) {
            if (tr) v.fogHold = true;
            else v.fading = true;
          }
          else v.fogDirty = true;
        }
  }

  /** Settings → Simple fog: one fog layer instead of two. */
  lowFog = false;

  /** Look 3.17: quality tier for foliage, grass and prop density (low | medium | high). */
  detail: 'low' | 'medium' | 'high' = 'high';
  setDetail(t: 'low' | 'medium' | 'high') {
    if (t === this.detail) return;
    this.detail = t;
    this.markAll();
  }

  markAll() {
    this.patchMemo.clear();
    for (const v of this.views.values()) {
      v.dirty = true;
      v.fogDirty = true;
    }
  }

  /**
   * Streams chunks for the visible ground rectangle (world x/z), keeping a margin loaded and dropping
   * chunks further away. Rebuilds at most `budget` dirty chunks per frame, nearest first.
   */
  /** Chunks further than this (in chunks) from the view centre draw as plain slabs when zoomed out. */
  farFrom = Infinity;

  /** City 05.2: the park's current look (0 dilapidated … 4 lush); a change rebuilds the park chunk. */
  parkStage = -1;
  /** Called when the park's stage rises (Game shows a line and a sparkle). */
  onParkStage?: (stage: number, prev: number) => void;
  /** #830: a chunk was just rebuilt (its snow layer is built again: something may stand where snow lay) */
  onChunkBuilt?: (cx: number, cz: number) => void;

  update(dt: number, rect: { x0: number; x1: number; z0: number; z1: number; poly?: [number, number][] }, focus: { x: number; z: number }, zoom = 1, wind = 0) {
    this.time += dt;
    if (this.sim.areas.map.gen === ISLAND_GEN) {
      const front = riverFront(this.sim);
      if (front !== this.front) this.waveRow = -1;
      const flow = this.sim.water.flow;
      // #985: the tide in through the open Sea Lock moves its edge a row at a time: the rows it crossed are drawn again
      const tide = tideFront(this.sim);
      const tideMoved = tide !== this.tideRow;
      if (tideMoved) {
        this.markRect(-5, Math.min(tide, this.tideRow) - 1, 1, Math.max(tide, this.tideRow));
        this.tideRow = tide;
      }
      if ((flow && this.flowRevision !== flow.revision) || tideMoved) {
        if (flow) this.flowRevision = flow.revision;
        for (let z = RIVER.lip; z < RIVER.mouth; z++) {
          let mask = 0;
          for (let x = -5; x <= 1; x++) if (riverWet(this.sim, x, z)) mask |= 1 << (x + 5);
          if (mask !== (this.wetRows.get(z) ?? 0)) this.markRect(-5, z - 1, 1, z + 1);
          this.wetRows.set(z, mask);
        }
      }
      // Recheck just the beds drawn in loaded chunks. Pipe supply can
      // change without any modification to the underlying ground tile.
      if (this.time >= this.nextBedCheck) {
        this.nextBedCheck = this.time + 1;
        for (const v of this.views.values()) {
          if (v.dirty || !v.irrigatedBeds?.size) continue;
          for (const [tile, wet] of v.irrigatedBeds) {
            if (this.sim.water.isWatered(tile) !== wet) {
              v.dirty = true;
              break;
            }
          }
        }
      }
      const east = eastFront(this.sim);
      const state = east < 0 ? -1 : east * 64 + Math.round(this.sim.water.levelOf(EAST.pond) * 32);
      if (state !== this.eastState) {
        this.markRect(EAST.first, EAST.z, EAST.lip - 1, EAST.z);
        this.eastState = state;
      }
      // Once the river reaches the sea its front stops moving, but a
      // falling supply must still thin the sheets and turn off the spray.
      const strength = Math.round(millCurrent(this.sim) * 16) * 1024 +
        (flow?.springFront ?? 0) * 64 + Math.round((flow?.depth(-3, RIVER.spring) ?? 0) * 16) * 2 +
        Number(millSupply(this.sim) > 0);
      if (this.riverStrength !== strength) this.markRect(MILL.end, 13, -1, MILL.bend);
      this.riverStrength = strength;
      if (front !== this.front) {
        this.markRect(-5, Math.max(12, Math.min(front, this.front) - 1), 1, Math.max(front, this.front));
        this.front = front;
      }
      const mill = this.views.get(chunkKey(GROUND, -1, 1));
      if (mill?.wheel && mill.running && front >= RIVER.mill && !this.reducedMotion && !ChunkRenderer.still) {
        this.wheelAngle = wheelTurn(this.wheelAngle, dt, millCurrent(this.sim));
        mill.wheel.setEulerAngles(this.wheelAngle, 0, 0);
      }
    }
    this.markPatches();
    this.retryFlatSurfaces(dt);
    this.warmTrees();
    // Phase 5 / Look 3.16: foliage, grass, flowers, vines and banners sway; still with reduced motion or `?still`
    updateWind(ChunkRenderer.still ? 0 : this.time, this.reducedMotion || ChunkRenderer.still ? 0 : 0.65 + 1.2 * wind);
    if (!this.reducedMotion && !ChunkRenderer.still) this.waterTime = this.time;
    const ps = this.sim.grid.isPlayable(GROUND) ? this.sim.progression.parkStage() : 0;
    if (ps !== this.parkStage) {
      const prev = this.parkStage;
      this.parkStage = ps;
      const v = this.views.get(chunkKey(GROUND, 0, 0));
      if (v) v.dirty = true;
      if (prev >= 0 && ps > prev) this.onParkStage?.(ps, prev);
      // Look 3.8 (#135): from stage 3 the park's edges come alive (ivy, banners); they grow in as a wave from the
      // fountain instead of popping. Edges only: the ground and obstacles keep their own transitions.
      if (prev >= 0 && ps > prev && ps >= 3 && this.transitions && !this.reducedMotion) {
        const [lx, lz, radius] = this.waveFrom('park');
        this.transitions.areaWave('park', lx + 0.5, lz + 0.5, radius, { from: prev, edgesOnly: true });
      }
    }
    // Zoomed out, all but the middle draw as plain slabs; close up, the low view reaches deep into the haze, so
    // chunks well past the focus (where the haze is thick) do too. Mid zooms keep full detail (no LOD churn while panning).
    this.farFrom = zoom < 0.55 ? 2 : zoom >= 0.9 ? 3.2 : Infinity;
    // Look 3.17: grass, flowers and clutter thin out between the near and mid zoom bands (hysteresis avoids churn)
    // 3 = super close (trees get individual leaves on their clusters)
    if (zoom > 2.5) this.band = 3;
    else if (zoom > 1.3 && (this.band !== 3 || zoom < 2.3)) this.band = 2;
    else if (zoom < 1.15) this.band = 1;
    for (const v of this.views.values()) {
      const far = dist(v, focus) / CHUNK > this.farFrom;
      if (v.ground && (!!v.far !== far || (!far && v.band !== this.band))) v.dirty = true;
    }
    const cx0 = Math.floor(rect.x0 / CHUNK) - 1;
    const cx1 = Math.floor(rect.x1 / CHUNK) + 1;
    const cz0 = Math.floor(rect.z0 / CHUNK) - 1;
    const cz1 = Math.floor(rect.z1 / CHUNK) + 1;
    // Look 4.11: only chunks near the view's ground trapezoid (not its whole bounding box), with hysteresis.
    const poly = rect.poly;
    const near = (cx: number, cz: number, margin: number) => !poly || polyDist(poly, cx * CHUNK + CHUNK / 2, cz * CHUNK + CHUNK / 2) <= CHUNK * 0.71 + margin;
    const want = new Set<string>();
    for (let cz = cz0; cz <= cz1; cz++)
      for (let cx = cx0; cx <= cx1; cx++) {
        if (!near(cx, cz, 4)) continue;
        const key = chunkKey(GROUND, cx, cz);
        want.add(key);
        if (!this.views.has(key)) this.views.set(key, { key, cx, cz, dirty: true, fogDirty: true });
      }
    // Drop chunks well outside the view (one extra ring of hysteresis).
    for (const [key, v] of this.views) {
      if (want.has(key)) continue;
      if (v.cx < cx0 - 1 || v.cx > cx1 + 1 || v.cz < cz0 - 1 || v.cz > cz1 + 1 || !near(v.cx, v.cz, 24)) this.drop(v);
    }
    // Fog fades (area cleared): opacity → 0, then rebuild.
    for (const v of this.views.values()) {
      if (!v.fading || !v.fogMat) continue;
      v.fogOpacity = Math.max(0, (v.fogOpacity ?? 1) - dt * 0.8);
      fogSheet(v)?.setParameter('material_opacity', v.fogOpacity);
      if (v.fogOpacity <= 0) {
        v.fading = false;
        v.fogDirty = true;
      }
    }
    this.lastFocus = focus;
    // Look 6.12: a chunk whose last transition ended folds its tiles back into the static mesh (one rebuild); one
    // inside a rolling area wave rebuilds a few times a second so the wave front advances.
    const tr = this.transitions;
    if (tr) {
      this.fogFronts();
      for (const v of this.views.values()) {
        if (v.dirty || !v.ground) continue;
        if (v.trEnd && tr.time >= v.trEnd) {
          v.trEnd = 0;
          v.dirty = true;
        } else if (v.waveAt !== undefined) {
          if (!this.sim.areas.map.areasInChunk(v.cx, v.cz).some((id) => tr.waving(id))) {
            v.waveAt = undefined;
            v.dirty = true;
          } else if (tr.time - v.waveAt > 0.2) v.dirty = true;
        }
      }
    }
    const dirty = [...this.views.values()].filter((v) => v.dirty || (v.fogDirty && !v.fading && !v.fogHold));
    dirty.sort((a, b) => dist(a, focus) - dist(b, focus));
    // Rebuild nearest first, within a time budget (at least one per frame so streaming always progresses).
    const t0 = performance.now();
    const { chunks: most, ms } = this.frameBudget();
    const over = () => performance.now() - t0 > ms;
    // City 15.4: the camera left the chunk being built (it was dropped above): abandon the job.
    if (this.job && this.views.get(this.job.v.key) !== this.job.v) this.job = undefined;
    let n = 0;
    if (!this.job || this.runJob(over))
      for (const v of dirty) {
        if (n >= most || (n > 0 && over())) break;
        if (v.dirty) {
          this.job = { v, steps: this.buildGround(v) };
          if (!this.runJob(over)) break; // carries on next frame
        }
        if (v.fogDirty && !v.fading && !v.fogHold) this.buildFog(v);
        n++;
      }
    // Gentle drift of the fog sheets.
    if (!this.reducedMotion)
      for (const v of this.views.values()) if (v.fog) v.fog.setLocalPosition(0, Math.sin(this.time * 0.4 + v.cx * 0.7 + v.cz) * 0.04, 0);
  }

  private drop(v: ChunkView) {
    this.solids.clearChunk(v.key);
    this.dropModels(v);
    v.surface?.destroy();
    v.trans?.destroy();
    this.transitions?.liveByChunk.delete(v.key);
    v.ground?.destroy();
    v.water?.destroy();
    v.wheel?.destroy();
    clearWaterDisturbers(`rocks:${v.key}`);
    clearWaterLife(`life:${v.key}`);
    v.gtex?.forEach((e) => e?.destroy());
    v.grass?.destroy();
    v.surf?.forEach((e) => e.destroy());
    v.surfEdge?.destroy();
    holdSurfaceLayers(`chunk:${v.key}`, undefined);
    for (const t of v.towers ?? []) for (const e of t.entities) e.destroy();
    v.trees?.destroy();
    v.fog?.destroy();
    this.treeTris.delete(v.key);
    this.groundTris.delete(v.key);
    this.views.delete(v.key);
  }

  private dropModels(v: ChunkView) {
    v.models?.destroy();
    for (const vb of v.modelVBs ?? []) vb.destroy();
    v.models = undefined;
    v.modelVBs = undefined;
  }

  /**
   * Look 3.19: this chunk's model copies (none in deep fog: hidden ground keeps its cheap grey shapes). The batch
   * culls as one box round the chunk.
   */
  private setModels(v: ChunkView, h: number) {
    this.dropModels(v);
    const batch = this.batch;
    this.batch = undefined;
    if (!batch?.count) return;
    const extra = this.sim.areas.map.gen === ISLAND_GEN ? levelY(16) / 2 : 0;
    const bounds = new pc.BoundingBox(new pc.Vec3(v.cx * CHUNK + CHUNK / 2, h + 3 + extra, v.cz * CHUNK + CHUNK / 2), new pc.Vec3(CHUNK / 2 + 2, 6 + extra, CHUNK / 2 + 2));
    const { entity, buffers, tris } = batch.build(this.device, bounds, !v.far);
    if (!entity) return;
    this.root.addChild(entity);
    v.models = entity;
    v.modelVBs = buffers;
    this.groundTris.set(v.key, (this.groundTris.get(v.key) ?? 0) + tris);
  }

  /** Look 3.19: the chunk being built collects model copies here (undefined: draw everything procedurally). */
  private batch?: ModelBatch;

  /**
   * E19.1.5 (#251): what each plot looks like, from the game (the renderer never reads choices itself): an option
   * id, null for the empty "waiting" look, undefined to draw nothing (not restored yet, or a machine on it).
   */
  plots?: {
    look(p: PlotSpot): string | null | undefined;
    /** E27.2 (#680): how grown back a worked plot is, 0 just picked or pruned to 1 ready (default 1) */
    growth?(p: PlotSpot): number;
  };
  /** Cells of the chunk being built that a chosen plot covers (their own grass and flowers stay flat under it). */
  private plotCells = new Set<string>();
  private chunkPlots: { p: PlotSpot; look: string | null; growth: number }[] = [];

  /**
   * E19.2 (#255): the decorations standing in a ground chunk, from the game. Drawn into the chunk's own meshes and
   * model batch like plots, so they cost no extra draw calls and stream with the chunk.
   */
  decor?: { inChunk(cx: number, cz: number): readonly Decoration[] };

  /** E19.1.5: redraw the chunk holding a plot (its choice or preview changed). */
  markPlot(p: PlotSpot) {
    const t = this.sim.grid.peek(GROUND, p.x, p.z);
    if (t) this.markTile(t);
  }

  /**
   * Look 3.19: an obstacle prop as its hand-built model: model, scale (to the procedural prop's size) and whether
   * its turn is seeded (props that face the street keep theirs).
   */
  private static readonly PROP_MODELS: Record<string, [string, number, boolean]> = {
    bench: ['bench', 0.58, false],
    lamp: ['lamp-post', 0.44, true],
    barrel: ['barrel', 0.62, true],
    bollard: ['bollard', 0.66, true],
    pillar: ['cracked-pillar', 0.55, true],
    post: ['mooring-post', 0.62, true],
    stall: ['market-stall', 0.54, false],
    drain: ['dry-drain', 0.8, true],
    stump: ['stump', 0.85, true],
  };

  /** how far right of a bench model's centre its planter tree stands: past the seat's end (the model is ~0.9 wide) */
  static readonly PLANTER_BESIDE = 0.64;

  private propModel(prop: string, x: number, y: number, z: number): boolean {
    if (!this.batch) return false;
    if (prop === 'bandstand') {
      // one structure over its 2×2 footprint, from its first tile only (the others draw nothing)
      const first = PARK_LAYOUT.props.find((p) => p.prop === 'bandstand')!.at;
      if (Math.floor(x) !== first[0] || Math.floor(z) !== first[1]) return !!MODELS?.has('bandstand');
      return this.batch.add('bandstand', x + 0.5, y, z + 0.5, 0, 0.58, 0.58, 0.58, this.neglected);
    }
    const [name, scale, turn] = ChunkRenderer.PROP_MODELS[prop] ?? ChunkRenderer.PROP_MODELS.stump;
    const rot = turn ? Math.floor(dhash(Math.floor(x), Math.floor(z), 211) * 4) * (Math.PI / 2) : 0;
    if (prop === 'bench') {
      // E23.2.3: an old park bench is broken until mended: weathered, sagging and sunk a little into the ground
      const bx = Math.floor(x);
      const bz = Math.floor(z);
      if (this.brokenBench(bx, bz)) return this.batch.add(name, x, y - 0.05, z, rot + 0.12, scale, scale * 0.82, scale, true);
    }
    return this.batch.add(name, x, y, z, rot, scale, scale, scale, this.neglected);
  }

  private rockyRegion(t: TileData): boolean {
    return TERRAIN.rockyWall.regions.includes(regionOfCell(t.x, t.z, this.sim.areas.map.gen)?.id ?? '');
  }

  /** P7-E30 (#743): is this the restored, open ground of a region whose walls turn rocky (Saltwind Beach)? */
  private rockyBelow(n: TileData): boolean {
    return n.ground === 'restored' && n.feature !== 'water' && !n.blocked && !n.ramp && TERRAIN.rockyWall.regions.includes(regionOfCell(n.x, n.z, this.sim.areas.map.gen)?.id ?? '');
  }

  /** A canal dropping a level over this edge: its water falls over it instead of a wall. */
  private weir = (x: number, z: number, dx: number, dz: number): boolean =>
    weirEdge((u, v) => this.sim.grid.peek(GROUND, u, v)?.feature, x, z, dx, dz);

  /**
   * E25 (#626): the places the level II moves reach, dressed so they read as places, not plinths. The ruins' roofs
   * are old buildings: their walls (the retaining wall's stone and courses, drawn by terrace) get a dark doorway and
   * bricked-up windows, the top edge is broken stubs of wall, and a few stones lie fallen on top. The boathouse is
   * planked, with eaves boards and a wide boat door to the water. The sandbar is wet sand with round stones, shells, a bleached log and tufts of grass.
   */
  private moveLand(b: Sink, t: TileData, h: number, th: number) {
    const ml = moveLandAt(t.x, t.z);
    if (!ml) return;
    const P = PALETTE.props;
    const r = (k: number) => dhash(t.x, t.z, 240 + k);
    const x = t.x + 0.5;
    const z = t.z + 0.5;
    if (ml.ground === 'sand') {
      // keep the tiles a trip lands on clear, and the stash's own tile
      if (t.prop || MOVE_TRIPS.some((m) => m.to[0] === t.x && m.to[1] === t.z)) return;
      const y = th + 0.086; // the painted sand's top
      // each tile keeps its rocks to one corner and its log to the other, so they never run through each other
      const flip = r(0) < 0.5 ? 1 : -1;
      if (r(1) < 0.6) {
        // a few round stones in a huddle, like the pebbles by the jetty steps
        const cx = x - 0.2 * flip + (r(2) - 0.5) * 0.12;
        const cz = z - 0.2 + (r(3) - 0.5) * 0.12;
        const n = 1 + Math.floor(r(4) * 3);
        for (let i = 0; i < n; i++) {
          const sz = 0.17 + r(5 + i) * 0.1;
          b.add('sphere', i % 2 ? PALETTE.stone.grey : PALETTE.stone.pebble, [cx + (i - 1) * 0.13, y + sz * 0.3, cz + ((i * 7) % 3 - 1) * 0.07], [sz, sz * 0.75, sz * 0.9]);
        }
      }
      if (r(10) < 0.4) {
        // a bleached log: a row of rounded pieces, thicker at its root end, with a stub of branch
        const along = r(11) < 0.5;
        const len = 0.55 + r(12) * 0.25;
        const lx = x + 0.18 * flip;
        const lz = z + 0.2;
        // pieces close enough to run together into one smooth trunk
        const n = 10;
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1) - 0.5;
          const d = 0.14 - i * 0.005;
          const piece = (len / (n - 1)) * 2.2;
          b.add('sphere', i === 0 ? P.driftwoodEnd : P.driftwood, [lx + (along ? k * len : 0), y + d * 0.4, lz + (along ? 0 : k * len)], [along ? piece : d, d * 0.8, along ? d : piece]);
        }
        b.add('sphere', P.driftwood, [lx + (along ? len * 0.15 : 0.08), y + 0.06, lz + (along ? 0.08 : len * 0.15)], [0.05, 0.05, 0.05]);
      }
      for (let i = 0; i < 3; i++) if (r(20 + i) < 0.5) b.add('sphere', P.shells[i % P.shells.length], [x + (r(23 + i) - 0.5) * 0.8, y + 0.02, z + (r(26 + i) - 0.5) * 0.8], [0.09, 0.045, 0.07]);
      if (r(30) < 0.4) {
        // a little tuft of dune grass
        const gx = x + (r(31) - 0.5) * 0.5;
        const gz = z + 0.25 * -flip;
        this.scatter.add(grassGeo(0, t.variant, 1), gx, y, gz, r(34) * 6.28, 1.45);
      }
      return;
    }
    if (ml.ground !== 'roof') return;
    const W = LOOK.wall; // the retaining wall terrace draws
    const boathouse = ml.id === 'boathouseRoof';
    const top = th + 0.08;
    // the middle cell of each side gets the door (the side to the water for the boathouse, else the south side)
    const mid = (a: number, w: number, c: number) => c === a + Math.floor(w / 2);
    const water = (dx: number, dz: number) => this.sim.grid.peek(GROUND, t.x + dx, t.z + dz)?.feature === 'water';
    const doorSide = (dx: number, dz: number) => (boathouse ? water(dx, dz) || (dz === 1 && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => this.waterBeside(ml, a, c))) : dz === 1);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const low = wallDrop(t.x, t.z, dx, dz, this.sim.areas.map.gen);
      if (low === undefined) continue;
      const ground = h + levelY(low);
      const H = top - ground;
      const fx = x + dx * (0.5 + W.thick / 2 + 0.004);
      const fz = z + dz * (0.5 + W.thick / 2 + 0.004);
      const across = (w: number): [number, number, number] => [dx ? 0.02 : w, 0, dz ? 0.02 : w];
      const isMid = dx ? mid(ml.z, ml.d, t.z) : mid(ml.x, ml.w, t.x);
      if (isMid && doorSide(dx, dz) && H > 0.9) {
        // a doorway (the boathouse's is a wide boat door), dark inside, a stone frame and lintel
        const dw = boathouse ? 0.86 : 0.5;
        const dh = Math.min(H - 0.25, boathouse ? 1.0 : 0.9);
        const [sx, , sz] = across(dw);
        b.add('box', P.doorwayDark, [fx, ground + dh / 2, fz], [sx, dh, sz]);
        const frame = boathouse ? PALETTE.wood.deep : PALETTE.stone.shadow;
        const [lx, , lz] = across(dw + 0.16);
        b.add('box', frame, [fx + dx * 0.01, ground + dh + 0.05, fz + dz * 0.01], [lx, 0.1, lz]);
        for (const k of [-1, 1]) b.add('box', frame, [fx + dx * 0.01 + (dx ? 0 : k * (dw / 2 + 0.04)), ground + dh / 2, fz + dz * 0.01 + (dz ? 0 : k * (dw / 2 + 0.04))], [dx ? 0.04 : 0.08, dh, dz ? 0.04 : 0.08]);
      } else if (H > 1 && r(30 + dx + dz * 2) < (boathouse ? 0.35 : 0.7)) {
        // a window, bricked up long ago, with a stone sill and lintel
        const ww = 0.34;
        const wh = 0.4;
        const wy = top - 0.42 - wh / 2;
        const [sx, , sz] = across(ww);
        b.add('box', P.brickedUp, [fx, wy, fz], [sx, wh, sz]);
        const [lx, , lz] = across(ww + 0.12);
        for (const k of [-1, 1]) b.add('box', PALETTE.stone.shadow, [fx + dx * 0.01, wy + k * (wh / 2 + 0.03), fz + dz * 0.01], [lx, 0.06, lz]);
      }
      if (boathouse) {
        // timber cladding under the eaves, and eaves boards along the top of the wall
        b.add('box', PALETTE.wood.dark, [x + dx * (0.5 + W.thick / 2 + W.copingLip + 0.02), top - 0.04, z + dz * (0.5 + W.thick / 2 + W.copingLip + 0.02)], [dx ? 0.04 : 1, 0.12, dz ? 0.04 : 1]);
        b.add('box', PALETTE.wood.mid, [x + dx * (0.5 + W.thick / 2 + 0.01), top - 0.3, z + dz * (0.5 + W.thick / 2 + 0.01)], [dx ? 0.02 : 1, 0.34, dz ? 0.02 : 1]);
        continue;
      }
      // the broken top of the old wall: a stub or two of masonry along the edge, with gaps between
      for (let i = 0; i < 2; i++) {
        if (r(40 + i * 3 + dx + dz * 5) < 0.45) continue;
        const along = (r(50 + i + dx * 2 + dz * 3) - 0.5) * 0.7;
        const sh = 0.12 + r(60 + i + dx + dz * 2) * 0.38;
        const len = 0.2 + r(70 + i + dx * 3 + dz) * 0.25;
        const cx = x + dx * (0.5 - W.thick / 2) + (dx ? 0 : along);
        const cz = z + dz * (0.5 - W.thick / 2) + (dz ? 0 : along);
        b.add('box', PALETTE.retaining.stone[1], [cx, top + 0.05 + sh / 2, cz], [dx ? W.thick : len, sh, dz ? W.thick : len]);
        b.add('box', PALETTE.retaining.coping[1], [cx, top + 0.06 + sh, cz], [dx ? W.thick + 0.04 : len + 0.04, 0.04, dz ? W.thick + 0.04 : len + 0.04]);
      }
    }
    if (boathouse) {
      // the roof is planked: boards across it, a little proud of the ground
      const surf = th + 0.08;
      for (let i = 0; i < 4; i++) b.add('box', i % 2 ? PALETTE.wood.mid : PALETTE.wood.light, [x - 0.375 + i * 0.25, surf + 0.01, z], [0.23, 0.02, 1]);
      // the ridge beam down the middle row, end to end
      if (t.z === ml.z + Math.floor(ml.d / 2)) b.add('box', PALETTE.wood.deep, [x, surf + 0.07, z], [1, 0.1, 0.12]);
      return;
    }
    // a few stones fallen on top
    if (!t.prop && r(80) < 0.4) b.add('box', PALETTE.retaining.stone[1], [x + (r(81) - 0.5) * 0.5, th + 0.08 + 0.07, z + (r(82) - 0.5) * 0.5], [0.18 + r(83) * 0.12, 0.14, 0.14 + r(84) * 0.1]);
    if (!t.prop && r(85) < 0.3) b.add('sphere', PALETTE.stone.grey, [x + (r(86) - 0.5) * 0.6, th + 0.08 + 0.04, z + (r(87) - 0.5) * 0.6], [0.16, 0.09, 0.13]);
  }

  /** Is there water beside this piece of move land on that side (anywhere along it)? */
  private waterBeside(ml: { x: number; z: number; w: number; d: number }, dx: number, dz: number): boolean {
    const cells: [number, number][] = [];
    if (dx) for (let k = 0; k < ml.d; k++) cells.push([dx > 0 ? ml.x + ml.w : ml.x - 1, ml.z + k]);
    else for (let k = 0; k < ml.w; k++) cells.push([ml.x + k, dz > 0 ? ml.z + ml.d : ml.z - 1]);
    return cells.some(([cx, cz]) => this.sim.grid.peek(GROUND, cx, cz)?.feature === 'water');
  }

  // The same lookup is used from both ends of each seam. Include the
  // short flat landing between successive flights in the rock cutting.
  private stairSide(b: MeshBuilder, t: TileData, h: number, dx: number, dz: number, far: boolean, slopePath = false) {
    const ax = Math.abs(dz), az = Math.abs(dx);
    const section = (i: number) => {
      const x = t.x + i * ax, z = t.z + i * az;
      const flight = (a: number, c: number) => {
        const hit = rampAt(a, c, ISLAND_GEN);
        if (!hit || (slopePath ? !hit.blended : hit.blended || hit.ramp.kind !== 'stair')) return false;
        if (isGroveStair(a, c)) return false;
        return (hit.ramp.dir === 'n' || hit.ramp.dir === 's') === !!dx;
      };
      if (!flight(x, z) && (slopePath || !flight(x - ax, z - az) || !flight(x + ax, z + az) || rampAt(x, z, ISLAND_GEN))) return;
      const a = edgeHeight(x, z, -ax, -az, ISLAND_GEN), c = edgeHeight(x, z, ax, az, ISLAND_GEN);
      if (typeof a !== 'number' || typeof c !== 'number') return;
      const bottom = h + levelY(levelAt(x + dx, z + dz, ISLAND_GEN)) - .18;
      const offset = h + SLAB_TOP + (slopePath ? .1 : 0);
      const grade: [number, number] = [offset + levelY(a), offset + levelY(c)];
      if (Math.min(...grade) <= bottom + .2) return;
      return { bottom, grade };
    };
    const here = section(0);
    if (!here) return false;
    const slope = (side: number) => {
      const next = section(side);
      if (!next || next.bottom !== here.bottom || next.grade[side < 0 ? 1 : 0] !== here.grade[side < 0 ? 0 : 1]) return;
      return next.grade[1] - next.grade[0];
    };
    const previous = slope(-1), following = slope(1);
    stairBank(b, {
      x: t.x, z: t.z, dx, dz, ...here, restored: t.ground === 'restored', far,
      joins: [previous !== undefined, following !== undefined], slopes: [previous, following],
    });
    return true;
  }

  /**
   * E21.24: the Old City's terraces. Where a neighbour's edge is lower, an old retaining wall (brick and stone,
   * coping on top) drops to it, with ivy once the ground above is restored. A ramp or stair tile is drawn as
   * steps from its low end to its high end. `h` is the chunk's base height, `th` this tile's.
   */
  private terrace(b: MeshBuilder, t: TileData, h: number, th: number, far: boolean) {
    const R = PALETTE.retaining;
    const x = t.x + 0.5;
    const z = t.z + 0.5;
    const alive = t.ground === 'restored' ? 0 : 1;
    if (t.ramp) {
      const hit = rampAt(t.x, t.z, this.sim.areas.map.gen);
      if (!hit) return;
      const steps = hit.ramp.kind === 'stair' ? 2 : 3;
      const [fx, fz] = ({ n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const)[hit.ramp.dir];
      const groveStair = this.sim.areas.map.gen === ISLAND_GEN && isGroveStair(t.x, t.z);
      const col = groveStair ? (alive ? tones.cedar5 : tones.clay7) :
        t.ground === 'restored' ? PALETTE.paving.slabs[0] : R.stone[1];
      if (hit.blended) {
        const start = h + levelY(rampHeight(hit, 0)) + SLAB_TOP;
        const end = h + levelY(rampHeight(hit, 1)) + SLAB_TOP;
        const centre = t.x < 0 ? -6 : 2;
        const millPath = this.sim.areas.map.gen === ISLAND_GEN && (t.x === centre - 1 || t.x === centre) &&
          t.z >= 21 && t.z < 24 && fx === 0;
        const outer = t.x === centre ? 1 : -1;
        const point = (along: number, side: number, y: number): V3 => {
          const zz = z + (along * fz + side * fx) / 2;
          let xx = x + (along * fx - side * fz) / 2;
          if (millPath && -side * fz * outer > 0) {
            const k = zz - t.z;
            xx -= outer * ((1 - k) * millInset(t.z, outer) + k * millInset(t.z + 1, outer));
          }
          return [xx, y, zz];
        };
        if (millPath) this.unsolid(() => millShoulder(b, t.z, outer, fz > 0 ? start : end,
          fz > 0 ? end : start, h + levelY(0) + SLAB_TOP, !alive, far, centre));
        const a = point(-1, -1, start), c = point(-1, 1, start);
        const d = point(1, -1, end), e = point(1, 1, end);
        const pitch = end - start;
        const len = Math.hypot(1, pitch);
        const normal: V3 = [-fx * pitch / len, 1 / len, -fz * pitch / len];
        const timber = groveStair || (t.z >= 16 && t.z <= 45 && t.x >= 0 && t.x < 16);
        const courses = timber ? 5 : 3;
        const finish = timber
          ? (alive ? [tones.oak22, tones.slate20, tones.oak19] : [tones.oak31, tones.oak50, tones.oak28])
          : (alive ? [tones.cedar37, tones.cedar45, tones.cedar40] : [tones.oak72, tones.sand38, tones.sand41]);
        const baseTone = millPath ? (alive ? tones.oak21 : tones.moss5) : timber ? tones.cedar12 : tones.slate15;
        b.tri(baseTone, a, c, e, normal);
        b.tri(baseTone, a, e, d, normal);
        for (let row = 0; row < courses; row++) {
          const from = (row + .028) / courses;
          const to = (row + .972) / courses;
          const corner = (k: number, side: number) => point(2 * k - 1, side, start + pitch * k + .009);
          if (millPath) {
            // Weathered flagstones leave an irregular strip of turf at each verge.
            const rand = (n: number) => tileRandom(237, t.x, t.z, row, n);
            const edge = -fz * outer;
            const left = edge < 0 ? -.67 - .26 * rand(1) : -.98;
            const right = edge > 0 ? .67 + .26 * rand(2) : .98;
            const cut = .08 + .17 * rand(3);
            const ring = [corner(from,left+cut),corner(from,right-.12),corner(from+.042,right),
              corner(to-.05,right),corner(to,right-cut),corner(to,left+.14),corner(to-.035,left),corner(from+.048,left)];
            const centre = corner((from+to)/2, (left+right)/2);
            const tint = (alive ? [tones.cedar38,tones.oak45,tones.oak61] : [tones.sand25,tones.sand31,tones.sand39])[Math.floor(rand(5)*3)];
            for (let i=0;i<ring.length;i++) b.tri(tint,centre,ring[i],ring[(i+1)%ring.length],normal);
            continue;
          }
          const tone = finish[(row + t.variant) % finish.length];
          this.unsolid(() => pathCourse(b, t.x, t.z, row, timber, !alive, far, tone, normal, corner));
        }
        for (const side of [-1, 1]) {
          const u = point(-1, side, start), v = point(1, side, end);
          const bottom = h + levelY(0) - 0.4;
          const lo = point(-1, side, bottom), hi = point(1, side, bottom);
          const n: V3 = [-fz * side, 0, fx * side];
          b.tri(R.stone[1], u, v, hi, n);
          b.tri(R.stone[1], u, hi, lo, n);
          if (!millPath && !rampAt(t.x + n[0], t.z + n[2], ISLAND_GEN)) {
            this.unsolid(() => { this.stairSide(b, t, h, n[0], n[2], far, true); });
          }
        }
        return;
      }
      const islandStair = this.sim.areas.map.gen === ISLAND_GEN && !groveStair;
      // Support the entire flight down to the adjoining terrain. Each new
      // flight used to restart its footing just below its own first tread.
      const base = h + levelY(Math.min(hit.ramp.from, hit.ramp.to));
      if (islandStair) {
        const lowest = hit.ramp.from < hit.ramp.to ? 0.5 / steps : 1 - 0.5 / steps;
        const edge = h + levelY(rampHeight(hit, lowest)) + SLAB_TOP;
        // The solid tread boxes below already cover the flight. As on
        // adjoining cliffs, decorative plants must not obstruct the camera.
        const solids = SOLID_SINK.current;
        SOLID_SINK.current = undefined;
        try {
          for (const side of [-1, 1]) {
            const dx = -fz * side, dz = fx * side;
            const nx = t.x + dx, nz = t.z + dz;
            if (rampAt(nx, nz, ISLAND_GEN)?.key === hit.key) continue;
            if (this.stairSide(b, t, h, dx, dz, far)) continue;
            const bottom = h + levelY(levelAt(nx, nz, ISLAND_GEN)) - 0.18;
            if (edge <= bottom + 0.3) continue;
            islandCliff(b, { x: t.x, z: t.z, dx, dz, top: edge, bottom, restored: !alive,
              masonry: true, joins: [true, true], far });
          }
        } finally {
          SOLID_SINK.current = solids;
        }
      }
      for (let k = 0; k < steps; k++) {
        const lv = rampHeight(hit, (k + 0.5) / steps);
        const top = h + levelY(lv);
        const low = islandStair ? h + levelY(0) - .4 : Math.min(top, base) - .4;
        const off = (k + 0.5) / steps - 0.5;
        const cx = x + fx * off;
        const cz = z + fz * off;
        const len = 1 / steps;
        b.add('box', islandStair ? (alive ? tones.cedar20 : tones.oak40) : col, [cx, (top + low) / 2 + 0.08, cz], [fx ? len : 1, top - low, fz ? len : 1]);
        if (islandStair && !far) {
          const lip = (len / 2) * Math.sign(hit.ramp.from - hit.ramp.to);
          b.add('box', alive ? tones.oak11 : tones.sand20, [cx + fx * lip, top + 0.045, cz + fz * lip],
            [fx ? 0.025 : 0.98, 0.038, fz ? 0.025 : 0.98]);
        }
        const tread = groveStair ? (alive ? tones.oak30 : tones.oak35) : R.coping[alive];
        b.add('box', tread, [cx, top + 0.085, cz], [fx ? len : 1.02, 0.03, fz ? len : 1.02]);
        if (groveStair || islandStair) {
          const timber = groveStair;
          const courses = timber ? 2 : 1;
          this.unsolid(() => {
            for (let row = 0; row < courses; row++) {
              const tone = timber ? (row === 0 ? tones.oak31 : tones.oak35) : tread;
              pathCourse(b, t.x, t.z * steps + k, row, timber, !alive, far, alive ? tread : tone, UP,
                (along, side) => [cx + (along - .5) * len * fx - side * fz * .5,
                  top + .102, cz + (along - .5) * len * fz + side * fx * .5], courses);
            }
          });
        }
      }
      return;
    }
    const W = LOOK.wall;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const lowLv = wallDrop(t.x, t.z, dx, dz, this.sim.areas.map.gen);
      if (lowLv === undefined) continue;
      const top = th + 0.08;
      const ground = h + levelY(lowLv);
      // #648: the foot goes well under the lower side's water, so its ripples never show a seam along the wall
      const bottom = ground - W.footSink;
      const H = top - bottom;
      const wx = x + dx * 0.5;
      const wz = z + dz * 0.5;
      if (this.sim.areas.map.gen === ISLAND_GEN && t.z === 15 && t.x >= -7 && t.x < 3 && dz === 1) {
        const sink: SolidCollector | undefined = SOLID_SINK.current;
        sink?.prim([wx, bottom + H / 2, wz], [1, H, W.thick]);
        try {
          SOLID_SINK.current = undefined;
          springWall(b, t.x, top, bottom, t.ground === 'restored', far);
        } finally { SOLID_SINK.current = sink; }
        continue;
      }
      // The canal surface is below the terrace. A full cliff here dams
      // the pool, hiding the crest and cutting the stream off in mid-air.
      if (t.z === RIVER.mill - 1 && dz === 1 && this.river(t)) {
        const sill = th + .08 - WATER.drop - .024;
        b.add('box', tones.oak10, [wx, (sill + bottom) / 2, wz - .09], [1, sill - bottom, .18]);
        continue;
      }
      // a weir: where a canal drops a level, its water falls over the edge
      if (this.weir(t.x, t.z, dx, dz) && !this.river(t)) {
        b.add('box', PALETTE.aqua.foam, [wx + dx * 0.04, bottom + H / 2, wz + dz * 0.04], [dx ? 0.1 : 1, H, dz ? 0.1 : 1], 0.3);
        b.add('box', PALETTE.ground.seaFoam, [wx + dx * 0.25, bottom + 0.06, wz + dz * 0.25], [dx ? 0.4 : 1, 0.05, dz ? 0.4 : 1]);
        continue;
      }
      // #648: along a run of wall each stone stops flush at the tile edge (no overlaps to notch the coping); where
      // the wall ends or turns a corner it reaches on to close the corner
      const ax = dz ? 1 : 0;
      const az = dx ? 1 : 0;
      const [on0, on1] = wallRuns(t.x, t.z, dx, dz, this.weir, this.sim.areas.map.gen);
      if (this.sim.areas.map.gen === ISLAND_GEN && !fallLip(t.x, t.z, dx, dz)) {
        // The same classification at either end, independent of chunk load order or bloom state.
        const style = (x: number, z: number, nx = dx, nz = dz) => {
          const patch = islandPatch(x, z);
          if ((!patch && !islandBank(x, z)) || moveLandAt(x, z)) return undefined;
          const nextToStairs = islandPatch(x - 1, z)?.ramp?.kind === 'stair' || islandPatch(x + 1, z)?.ramp?.kind === 'stair';
          return patch?.lane || nextToStairs || islandPatch(x + nx, z + nz)?.lane ? 'masonry' : 'rock';
        };
        const kind = style(t.x, t.z);
        if (kind) {
          const joins: [boolean, boolean] = [
            on0 && style(t.x - ax, t.z - az) === kind && wallDrop(t.x - ax, t.z - az, dx, dz, ISLAND_GEN) === lowLv,
            on1 && style(t.x + ax, t.z + az) === kind && wallDrop(t.x + ax, t.z + az, dx, dz, ISLAND_GEN) === lowLv,
          ];
          // Parallel faces can share only part of their height at a terrace step.
          const adjacent = (side: number) => {
            const x = t.x + ax * side, z = t.z + az * side;
            if (kind !== 'rock' || joins[side < 0 ? 0 : 1] || style(x, z) !== 'rock' ||
                rampAt(x, z, ISLAND_GEN) || fallLip(x, z, dx, dz) || this.weir(x, z, dx, dz)) return;
            const low = wallDrop(x, z, dx, dz, ISLAND_GEN);
            if (low === undefined) return;
            const otherTop = h + levelY(levelAt(x, z, ISLAND_GEN)) + SLAB_TOP;
            const otherBottom = h + levelY(low) - W.footSink;
            if (Math.min(top, otherTop) <= Math.max(bottom, otherBottom) + W.footSink + SLAB_TOP) return;
            return { top: otherTop, bottom: otherBottom };
          };
          // An outside corner shares its tile with the returning face.
          // At an inside corner that face belongs to the diagonal tile.
          const returnDepth: [number?,number?]=[];
          const turn = (side: number): -1 | 0 | 1 => {
            if (kind !== 'rock' || joins[side < 0 ? 0 : 1]) return 0;
            const sx = ax * side, sz = az * side;
            const matches = (x: number, z: number, nx: number, nz: number) =>
              style(x, z, nx, nz) === 'rock' && !fallLip(x, z, nx, nz) && !this.weir(x, z, nx, nz) &&
              !rampAt(x, z, ISLAND_GEN) && levelAt(x, z, ISLAND_GEN) === levelAt(t.x, t.z, ISLAND_GEN) &&
              wallDrop(x, z, nx, nz, ISLAND_GEN) !== undefined;
            if (matches(t.x, t.z, sx, sz)) {
              const sideLow=wallDrop(t.x,t.z,sx,sz,ISLAND_GEN)!;
              if(sideLow!==lowLv) returnDepth[side<0?0:1]=th-h-levelY(Math.max(sideLow,lowLv));
              return 1;
            }
            if (matches(t.x + dx + sx, t.z + dz + sz, -sx, -sz) &&
                wallDrop(t.x + dx + sx, t.z + dz + sz, -sx, -sz, ISLAND_GEN) === lowLv &&
                levelAt(t.x + sx, t.z + sz, ISLAND_GEN) === levelAt(t.x, t.z, ISLAND_GEN)) return -1;
            return 0;
          };
          // One wall occluder for the camera and sight queries. Individual
          // slivers of stone and leaves would otherwise add hundreds of boxes.
          const solids = SOLID_SINK.current;
          solids?.prim([wx, bottom + H / 2, wz], [dx ? W.thick : 1, H, dz ? W.thick : 1]);
          SOLID_SINK.current = undefined;
          try {
            if (this.stairSide(b, t, h, dx, dz, far)) continue;
            islandCliff(b, {
              x: t.x, z: t.z, dx, dz, top, bottom, restored: t.ground === 'restored', masonry: kind === 'masonry',
              joins, turns: [turn(-1), turn(1)], returnDepth, adjacent: [adjacent(-1), adjacent(1)], far,
            });
          } finally {
            SOLID_SINK.current = solids;
          }
          continue;
        }
      }
      const end0 = on0 ? 0 : 1;
      const end1 = on1 ? 0 : 1;
      // stone wall with brick courses, a coping stone on top
      const piece = (col: string, reach: number, y: number, height: number, across: number, out: number) => {
        const len = 1 + reach * (end0 + end1);
        const shift = (reach * (end1 - end0)) / 2;
        b.add('box', col, [wx + ax * shift + dx * out, y, wz + az * shift + dz * out], [dx ? across : len, height, dz ? across : len]);
      };
      piece(R.stone[alive], W.thick / 2, bottom + H / 2, H, W.thick, 0);
      // one colour per course along the whole run, standing proud of the face so its top edge never thins to nothing
      const bricks = PALETTE.bricks;
      const line = dx ? t.x * 2 + dx : t.z * 2 + dz;
      for (let c = 0, y = ground + W.courseFrom; y + W.courseHeight / 2 < top - 0.1; c++, y += W.courseStep)
        piece(bricks[(((line * 7 + c) % bricks.length) + bricks.length) % bricks.length], W.thick / 2 + W.courseProud, y, W.courseHeight, W.thick + W.courseProud, W.courseProud / 2);
      piece(R.coping[alive], W.thick / 2 + W.copingLip, top + 0.02, W.copingHeight, W.thick + W.copingLip * 2, 0);
      // E28.W03 (#696): a wall standing in water (the causeway, the old pier, an avenue over a canal) is wet at its foot
      const below = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
      if (below && this.standsInWater(below)) this.wallWet(b, wx, wz, dx, dz, ground, alive, end0, end1);
      // P7-E30 hook (#743): over restored beach, the wall turns stepped, rocky and mossy
      if (below && this.rockyBelow(below) && !this.rockyRegion(t) && !moveLandAt(t.x, t.z) && !fallLip(t.x, t.z, dx, dz)) rockyWall(b, t.x, t.z, dx, dz, ground, top, end0, end1);
      // ivy and hanging plants once the ground above is restored (P7-E30: none through the showcase fall)
      if (t.ground === 'restored' && !fallLip(t.x, t.z, dx, dz) && !(below && this.rockyBelow(below) && !this.rockyRegion(t) && !moveLandAt(t.x, t.z))) {
        const n = 2 + (t.variant % 3);
        for (let i = 0; i < n; i++) {
          const along = ((t.variant >> (i * 2)) % 10) / 10 - 0.45;
          const len = 0.3 + ((t.variant >> i) % 5) * 0.12;
          b.add('box', R.vine[i % 2], [wx + dx * 0.07 + (dz ? along : 0), top - len / 2, wz + dz * 0.07 + (dx ? along : 0)], [dx ? 0.04 : 0.14, len, dz ? 0.04 : 0.14]);
        }
      }
    }
  }

  /**
   * E21.2: the Old City's set pieces on their tile. A salvage pile is its material's model in three sizes,
   * shrinking as it empties; a barricade is a heap of rubble across the avenue; the ruined shed is drawn once
   * from its corner tile; a Keeper stands on bare ground (KeeperVisuals draws it). True when handled.
   */
  private oldCityProp(b: Sink, t: TileData, x: number, y: number, z: number): boolean {
    if (t.prop === 'bollard' && this.sim.areas.map.gen === ISLAND_GEN && this.ctx.area === 'mastRow') {
      repeater(b, t, y, activeApron(t, (u, v) => this.sim.grid.get(GROUND, u, v)));
      return true;
    }
    if (t.prop === 'stall' && this.sim.areas.map.gen === ISLAND_GEN && this.ctx.area === 'oldMarket') {
      tradingBooth(b, t, y, activeApron(t, (u, v) => this.sim.grid.get(GROUND, u, v)));
      return true;
    }
    const prop = t.prop!;
    if (prop.startsWith('pile:')) {
      const pile = pileById(prop.slice(5));
      if (!pile) return false;
      // #925: a dig spot (Stone, Sand) is drawn by DigSpots: it stays put, its loose heap shrinking as it is dug
      if (pile.dig) {
        drawDigSpot(b, pile.dig, t.x, t.z, x, y, z, Math.max(0, this.sim.salvage.left(pile.id)) / this.sim.salvage.size(pile));
        return true;
      }
      const left = this.sim.salvage.left(pile.id);
      const k = Math.max(0, left) / SALVAGE.units[pile.size];
      const { scale: sc, yaw: rot } = pileTransform(pile, left);
      if (pile.model === 'rubble-pile') {
        this.solidSink().addGeo(salvageGeo(pile.model), x, y, z, (rot - Math.PI) * 0.29, Math.min(sc, 1.21));
        return true;
      }
      const model = oldCityModel(pile.model); // the file once it lands, else its stand-in
      if (model && this.batch?.add(model, x, y, z, rot, sc, sc, sc, this.neglected)) return true;
      // E23.8.3.2: steel lies as a crossed stack of rusting I-beams (until E23.10.2's salvage-steel model)
      if (pile.material === 'steel') {
        this.girders(b, t, x, y, z, pile.size === 'large' ? 5 : pile.size === 'medium' ? 4 : 3, 0.55 + 0.45 * k);
        return true;
      }
      this.solidSink().addGeo(salvageGeo(pile.model), x, y, z, rot, sc);
      return true;
    }
    if (prop.startsWith('gate:')) {
      // E21.5: a gate is one model over all its cells (drawn from its first cell), fitted to the gate's length
      // and turned along its long side: the bridges (14 m, along +X) and the skybridge (12 m)
      const sp = setPieceAt(t.x, t.z);
      if (sp?.kind !== 'gate') return true;
      const g = sp.gate;
      if (g.kind === 'hedge') return true; // #hedge-line: HedgeLine draws the hedge and its forcefield
      const xs = g.cells.map((c) => c[0]);
      const zs = g.cells.map((c) => c[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      if (t.x !== x0 || t.z !== z0) return true;
      const name = GATE_MODELS[g.kind];
      const model = oldCityModel(name);
      // #981: a climb gate's fallen skybridge lies where it was placed (Atlas asleep under its south end)
      const sb = g.skybridge;
      if (sb && model && this.batch?.add(model, sb.x, y, sb.z, (sb.turn * Math.PI) / 180, sb.scale, sb.scale, sb.scale, false)) return true;
      const spanX = x1 - x0 + 1;
      const spanZ = z1 - z0 + 1;
      const alongX = spanX >= spanZ;
      const length = GATE_LENGTH[name] ?? 4;
      // a bridge spans the gap along its length
      const across = alongX ? spanX : spanZ;
      const sc = across / length;
      const cx = (x0 + x1 + 1) / 2;
      const cz = (z0 + z1 + 1) / 2;
      if (!model || !this.batch?.add(model, cx, y, cz, alongX ? 0 : Math.PI / 2, sc, sc, sc, false))
        for (const [gx, gz] of g.cells) b.add('sphere', PALETTE.stone.dark, [gx + 0.5, y + 0.15, gz + 0.5], [0.95, 0.45, 0.9]);
      return true;
    }
    if (prop.startsWith('keeper:')) return true;
    // #981: a tower of Spire Heights: drawn whole by SpireTowers (StoryWorld)
    if (prop.startsWith('tower:')) return true;
    if (prop.startsWith('ruin:')) {
      this.ruin(b, t, prop, x, y, z);
      return true;
    }
    if (prop.startsWith('lookout:')) {
      // E21.24: a lookout: its model once it lands, else a bench and a brass telescope on a tripod (stand-in)
      const model = oldCityModel('lookout-telescope');
      if (model) return !!this.batch?.add(model, x, y, z, 0, 0.65, 0.65, 0.65);
      if (!this.batch?.add('bench', x, y, z + 0.2, 0, 0.58, 0.58, 0.58)) b.add('box', PALETTE.wood.mid, [x, y + 0.18, z + 0.2], [0.8, 0.05, 0.3]);
      for (const a of [0, 2.1, 4.2]) b.add('cylinder', PALETTE.metal.iron, [x + Math.cos(a) * 0.12, y + 0.25, z - 0.2 + Math.sin(a) * 0.12], [0.03, 0.5, 0.03]);
      b.add('cylinder', PALETTE.trim.gold ?? PALETTE.metal.iron, [x, y + 0.55, z - 0.2], [0.09, 0.42, 0.09]);
      return true;
    }
    if (prop.startsWith('page:')) {
      // E23.9.1: a page of the maker's journal on its post (the post stays once the page is read)
      const rot = dhash(t.x, t.z, 217) * Math.PI * 2;
      const model = oldCityModel('journal-page-post');
      if (model && this.batch?.add(model, x, y, z, rot, 0.7, 0.7, 0.7)) return true;
      b.add('cylinder', PALETTE.wood.mid, [x, y + 0.35, z], [0.06, 0.7, 0.06]);
      b.add('box', PALETTE.stone.light, [x, y + 0.62, z + 0.05], [0.26, 0.32, 0.02]);
      return true;
    }
    if (prop.startsWith('vault:') || prop.startsWith('stash:')) {
      this.moveSpot(b, t, prop, x, y, z);
      return true;
    }
    if (prop.startsWith('cache:')) {
      this.buriedBox(b, t, prop.slice(6), x, y, z);
      return true;
    }
    if (prop.startsWith('works:')) {
      this.works(b, prop.slice(6), x, y, z);
      return true;
    }
    if (prop === 'shed') {
      const sh = PARK_SET.shed;
      if (t.x !== sh.x || t.z !== sh.z) return true;
      const cx = sh.x + sh.size / 2;
      const cz = sh.z + sh.size / 2;
      const house = this.sim.state.salvage?.house ?? 0;
      if (house >= 1) {
        // #782: the house mended, level by level (HouseArt)
        drawHouse(b as HouseSink, house, sh, y);
        if (house >= HOUSE_GARDEN.level) drawGardenFence(b as HouseSink, HOUSE_GARDEN, y); // the garden is on the house's own terrace
        return true;
      }
      // #984: the maker's note on the ruined shed's door (V33), facing the fountain; gone once the shed is mended
      const N = PALETTE.makerNote;
      const [ddx, ddz] = sh.door;
      b.add('box', N.paper, [ddx + 0.62, y + 0.98, ddz - 0.1], [0.2, 0.26, 0.01]);
      for (const [up, w] of [[1.05, 0.14], [1.01, 0.12], [0.97, 0.14], [0.93, 0.08]] as const) b.add('box', N.ink, [ddx + 0.62 - (0.14 - w) / 2, y + up, ddz - 0.094], [w, 0.008, 0.004]);
      b.add('box', N.string, [ddx + 0.62, y + 1.09, ddz - 0.093], [0.025, 0.025, 0.012]);
      // Keep the camera envelope inside the plot, clear of the doorway and adjoining paths.
      SOLID_SINK.current?.prim([cx, y + .84, cz], [2.78, 1.68, 2.78]);
      this.unsolid(() => this.solidSink().addGeo(parkGeo('shed'), cx, y, cz, 0, 1));
      if (this.ctx.lod) {
        for (const [i, u] of [-1.45, -.98, .93].entries())
          this.fb.add(vineGeo(this.level >= 3 ? 3 : 0, i === 1 ? .43 : .87, i, 1), cx + u, y + 1.15, cz + 1.46, 0, .52);
      }
      return true;
    }
    return false;
  }

  /**
   * #783: the workbench, outside beside the house: its model (a wooden table with a vice, a tool rack along the back
   * and a drawer at the front) turned so its front faces the open square, or the same shape in boxes until it loads.
   */
  private workbench(b: Sink, x: number, y: number, z: number, [dx, dz]: [number, number]) {
    const rot = Math.atan2(dx, dz); // the model's front is its +Z
    // local (across, along the front) → world: `a` runs across the front, `f` toward it
    const at = (a: number, f: number, up: number): [number, number, number] => [x + a * dz + f * dx, y + up, z - a * dx + f * dz];
    const size = (w: number, hgt: number, d: number): [number, number, number] => (dx ? [d, hgt, w] : [w, hgt, d]);
    // #984: the maker's note, pinned to the front of the bench where Bloombot walks up to it (V32)
    const N = PALETTE.makerNote;
    b.add('box', N.paper, at(-0.2, 0.305, 0.42), size(0.2, 0.25, 0.008));
    for (const [up, w] of [[0.5, 0.14], [0.46, 0.12], [0.42, 0.14], [0.38, 0.09]] as const) b.add('box', N.ink, at(-0.2 - (0.14 - w) / 2, 0.31, up), size(w, 0.008, 0.004));
    b.add('box', N.string, at(-0.2, 0.31, 0.535), size(0.025, 0.025, 0.012)); // the pin
    if (this.batch?.add('workbench', x, y, z, rot, WORKBENCH_SCALE)) return;
    const P = PALETTE.workbench;
    b.add('box', P.top, at(0, 0, 0.56), size(0.92, 0.06, 0.56));
    b.add('box', P.edge, at(0, 0.27, 0.51), size(0.92, 0.05, 0.03));
    for (const a of [-0.4, 0.4]) for (const f of [-0.22, 0.22]) {
      b.add('box', P.leg, at(a, f, 0.3), size(0.07, 0.42, 0.07));
      b.add('box', P.foot, at(a, f, 0.05), size(0.08, 0.1, 0.08));
    }
    b.add('box', P.edge, at(0, 0.2, 0.36), size(0.3, 0.1, 0.12)); // the drawer
    b.add('box', P.rack, at(0, -0.25, 0.75), size(0.9, 0.32, 0.04)); // the back board
    b.add('box', P.rack, at(0.18, -0.2, 0.86), size(0.44, 0.04, 0.1)); // the tool rack
    for (const a of [0.02, 0.12, 0.22, 0.32]) b.add('box', P.iron, at(a, -0.17, 0.76), size(0.02, 0.18, 0.02));
    b.add('box', P.iron, at(-0.3, 0.05, 0.65), size(0.12, 0.12, 0.12)); // the vice
    b.add('box', P.handle, at(-0.3, 0.13, 0.65), size(0.16, 0.02, 0.02));
    b.add('box', P.iron, at(0.22, 0.1, 0.6), size(0.18, 0.03, 0.06)); // a hammer
    b.add('box', P.handle, at(0.08, 0.1, 0.6), size(0.14, 0.02, 0.02));
  }

  /**
   * #787: a region's works (data/works), on its own tile: dark until power, water or drones reach it, then running for
   * good (sim.works; the tile is touched to redraw it). Drawn from primitives, about Bloombot's height so it reads from
   * the follow camera. Power pieces get a lamp that lights; water pieces a bed that fills; drone pieces gears that come
   * clean and bright.
   */
  private works(b: Sink, region: string, x: number, y: number, z: number) {
    const def = worksOf(region);
    if (!def) return;
    const on = this.sim.works.running(region);
    const W = PALETTE.works;
    const lamp = (lx: number, ly: number, lz: number, r = 0.09) => {
      b.add('sphere', on ? W.lampOn : W.lampOff, [lx, ly, lz], r * 2, on ? 1 : 0);
      if (on) b.add('sphere', W.lampOn, [lx, ly, lz], r * 3.2, 0.35);
    };
    const status = (lx: number, ly: number, lz: number) => b.add('sphere', on ? W.statusOn : W.statusOff, [lx, ly, lz], 0.07, on ? 1 : 0.15);
    switch (def.look) {
      case 'junction': {
        // a tall metal cabinet on a plinth, a cable running into the ground, a lamp on top and a status light on its door
        b.add('box', PALETTE.stone.dark, [x, y + 0.05, z], [0.7, 0.1, 0.5]);
        b.add('box', on ? W.cabinetLit : W.cabinet, [x, y + 0.5, z], [0.6, 0.8, 0.4]);
        b.add('box', W.door, [x, y + 0.5, z + 0.205], [0.48, 0.66, 0.02]);
        b.add('box', W.cable, [x - 0.22, y + 0.12, z - 0.26], [0.08, 0.24, 0.12]);
        b.add('cylinder', PALETTE.metal.iron, [x, y + 1.0, z], [0.05, 0.2, 0.05]);
        lamp(x, y + 1.16, z, 0.1);
        status(x + 0.16, y + 0.74, z + 0.22);
        if (!on) b.add('box', W.rust, [x + 0.1, y + 0.3, z + 0.215], [0.2, 0.12, 0.01]);
        break;
      }
      case 'winch': {
        // a capstan winch: a drum on a base, its chain coiled round, a lamp post beside it
        b.add('box', PALETTE.wood.dark, [x, y + 0.08, z], [0.85, 0.16, 0.85]);
        b.add('cylinder', on ? PALETTE.metal.steel : W.rust, [x, y + 0.45, z], [0.42, 0.6, 0.42]);
        for (let i = 0; i < 4; i++) b.add('cylinder', on ? W.brass : PALETTE.metal.iron, [x, y + 0.24 + i * 0.13, z], [0.46, 0.04, 0.46]);
        b.add('cylinder', PALETTE.metal.dark, [x, y + 0.8, z], [0.2, 0.1, 0.2]);
        for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) b.add('box', PALETTE.wood.mid, [x + dx * 0.9, y + 0.86, z + dz * 0.9], [dx ? 0.4 : 0.06, 0.05, dz ? 0.4 : 0.06]);
        b.add('cylinder', PALETTE.metal.iron, [x + 0.34, y + 0.6, z + 0.34], [0.04, 1.2, 0.04]);
        lamp(x + 0.34, y + 1.24, z + 0.34);
        break;
      }
      case 'feed':
      case 'motor': {
        // the Rooftop Core's power feed (a pillar under a crystal) and the dome's motor (a squat housing with a fan)
        if (def.look === 'feed') {
          b.add('box', PALETTE.stone.grey, [x, y + 0.1, z], [0.7, 0.2, 0.7]);
          b.add('cylinder', on ? W.cabinetLit : W.cabinet, [x, y + 0.5, z], [0.34, 0.6, 0.34]);
          for (const dy of [0.32, 0.68]) b.add('cylinder', on ? W.brass : PALETTE.metal.iron, [x, y + dy, z], [0.38, 0.05, 0.38]);
          b.add('cone', on ? W.crystalOn : W.crystalOff, [x, y + 1.02, z], [0.3, 0.44, 0.3], on ? 1 : 0);
          if (on) b.add('sphere', W.crystalOn, [x, y + 1.0, z], 0.5, 0.3);
          b.add('box', W.cable, [x, y + 0.04, z + 0.42], [0.08, 0.08, 0.2]);
        } else {
          b.add('box', PALETTE.stone.dark, [x, y + 0.06, z], [0.85, 0.12, 0.85]);
          b.add('box', on ? W.cabinetLit : W.cabinet, [x, y + 0.36, z], [0.72, 0.5, 0.6]);
          b.add('cylinder', on ? PALETTE.metal.steel : W.rust, [x, y + 0.7, z], [0.5, 0.18, 0.5]);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            b.add('box', on ? W.brass : PALETTE.metal.iron, [x + Math.cos(a) * 0.2, y + 0.81, z + Math.sin(a) * 0.2], [0.18, 0.03, 0.06]);
          }
          b.add('cylinder', PALETTE.metal.iron, [x - 0.3, y + 0.6, z - 0.24], [0.04, 0.9, 0.04]);
          lamp(x - 0.3, y + 1.1, z - 0.24);
          status(x + 0.2, y + 0.45, z + 0.31);
        }
        break;
      }
      case 'fountain': {
        if (b instanceof MeshBuilder || b instanceof TrMeshBuilder) {
          // Preserve the stepped sight bounds. A single solid enclosing the
          // turned mesh would block the view beside the column and tap.
          SOLID_SINK.current?.prim([x, y + .08, z], [.8, .16, .8]);
          SOLID_SINK.current?.prim([x, y + .3, z], [.3, .3, .3]);
          SOLID_SINK.current?.prim([x, y + .5, z], [.62, .14, .62]);
          SOLID_SINK.current?.prim([x, y + .75, z], [.08, .36, .08]);
          this.unsolid(() => b.addGeo(drinkingFountain(on), x, y, z, 0, 1));
          break;
        }
        // Primitive-only sinks retain the compact stand-in.
        b.add('cylinder', PALETTE.stone.light, [x, y + 0.08, z], [0.8, 0.16, 0.8]);
        b.add('cylinder', PALETTE.stone.warm, [x, y + 0.3, z], [0.3, 0.3, 0.3]);
        b.add('cylinder', PALETTE.stone.light, [x, y + 0.5, z], [0.62, 0.14, 0.62]);
        b.add('cylinder', on ? W.water : W.bedDry, [x, y + 0.575, z], [0.5, 0.02, 0.5], on ? 0.2 : 0);
        b.add('cylinder', PALETTE.stone.mid, [x, y + 0.75, z], [0.08, 0.36, 0.08]);
        if (on) {
          b.add('cylinder', W.waterHi, [x, y + 0.98, z], [0.05, 0.14, 0.05], 0.5);
          b.add('sphere', W.waterHi, [x, y + 1.06, z], 0.1, 0.5);
          b.add('cylinder', W.water, [x, y + 0.165, z], [0.7, 0.01, 0.7], 0.15);
        } else b.add('box', W.crack, [x + 0.1, y + 0.586, z], [0.3, 0.005, 0.03]);
        break;
      }
      case 'valve': {
        // the springs' pump: a squat pump body on a stone pad, a pipe stub into the ground, a big valve wheel on top
        b.add('box', PALETTE.stone.dark, [x, y + 0.06, z], [0.85, 0.12, 0.85]);
        b.add('cylinder', on ? W.cabinetLit : W.cabinet, [x - 0.08, y + 0.36, z], [0.46, 0.5, 0.46]);
        b.add('box', on ? PALETTE.metal.steel : W.rust, [x + 0.28, y + 0.22, z], [0.3, 0.16, 0.16]);
        b.add('cylinder', on ? PALETTE.metal.steel : W.rust, [x + 0.38, y + 0.12, z], [0.18, 0.24, 0.18]);
        b.add('cylinder', PALETTE.metal.iron, [x - 0.08, y + 0.7, z], [0.05, 0.2, 0.05]);
        b.add('cylinder', on ? W.brass : W.rust, [x - 0.08, y + 0.82, z], [0.44, 0.04, 0.44]);
        for (const [dx, dz] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) b.add('box', on ? W.brass : W.rust, [x - 0.08 + dx / 2, y + 0.82, z + dz / 2], [dx ? 0.2 : 0.03, 0.03, dz ? 0.2 : 0.03]);
        status(x + 0.17, y + 0.5, z + 0.24);
        b.add('cylinder', PALETTE.metal.iron, [x - 0.32, y + 0.6, z - 0.3], [0.04, 1.1, 0.04]);
        lamp(x - 0.32, y + 1.2, z - 0.3);
        if (on) b.add('sphere', W.waterHi, [x + 0.44, y + 0.04, z], 0.22, 0.4);
        break;
      }
      case 'channel': {
        // the greenhouse's watering channel: a stone channel across the tile between planting kerbs
        b.add('box', PALETTE.stone.grey, [x, y + 0.08, z], [0.95, 0.16, 0.6]);
        b.add('box', on ? W.water : W.bedDry, [x, y + 0.165, z], [0.95, 0.01, 0.38], on ? 0.2 : 0);
        if (!on) for (const dx of [-0.25, 0.15]) b.add('box', W.crack, [x + dx, y + 0.172, z + 0.04], [0.22, 0.005, 0.03]);
        for (const dz of [-0.36, 0.36]) b.add('box', PALETTE.wood.dark, [x, y + 0.2, z + dz], [0.95, 0.12, 0.1]);
        for (const dx of [-0.3, 0, 0.3]) b.add('sphere', on ? W.moss : W.dust, [x + dx, y + 0.3, z + 0.36], on ? 0.18 : 0.1);
        // a spout at its head, where the pipe's water comes in
        b.add('box', PALETTE.stone.dark, [x - 0.44, y + 0.3, z], [0.12, 0.44, 0.5]);
        if (on) b.add('box', W.waterHi, [x - 0.36, y + 0.24, z], [0.06, 0.12, 0.26], 0.4);
        break;
      }
      case 'clockwork':
      case 'liftgear': {
        // the Clock Tower's clockwork (a nest of gears on a plinth) and the lift's winding gear (a wheel on a frame):
        // rusty or dusty while seized; drones work them clean, bright and ticking
        const dirt = def.look === 'clockwork' ? W.rust : W.dust;
        b.add('box', PALETTE.stone.dark, [x, y + 0.15, z], [0.8, 0.3, 0.8]);
        const gear = (gx: number, gy: number, gz: number, r: number, teeth: number) => {
          b.add('cylinder', on ? W.brass : dirt, [gx, gy, gz], [r * 2, 0.08, r * 2], on ? 0.1 : 0);
          b.add('cylinder', on ? W.steelClean : PALETTE.metal.iron, [gx, gy + 0.05, gz], [r * 0.5, 0.06, r * 0.5]);
          for (let i = 0; i < teeth; i++) {
            const a = (i / teeth) * Math.PI * 2;
            b.add('box', on ? W.brass : dirt, [gx + Math.cos(a) * r, gy, gz + Math.sin(a) * r], [0.07, 0.08, 0.07]);
          }
        };
        if (def.look === 'clockwork') {
          b.add('cylinder', PALETTE.metal.iron, [x, y + 0.5, z], [0.06, 0.4, 0.06]);
          gear(x - 0.1, y + 0.36, z - 0.05, 0.28, 10);
          gear(x + 0.22, y + 0.5, z + 0.2, 0.16, 7);
          gear(x - 0.05, y + 0.72, z + 0.05, 0.2, 8);
          status(x + 0.3, y + 0.3, z + 0.41);
        } else {
          for (const dx of [-0.32, 0.32]) b.add('box', on ? W.steelClean : PALETTE.metal.iron, [x + dx, y + 0.7, z], [0.08, 1.1, 0.08]);
          b.add('box', on ? W.steelClean : PALETTE.metal.iron, [x, y + 1.25, z], [0.72, 0.08, 0.1]);
          gear(x, y + 0.4, z, 0.3, 12);
          b.add('cylinder', on ? W.steelClean : dirt, [x, y + 0.8, z], [0.3, 0.3, 0.3]);
          b.add('cylinder', PALETTE.metal.dark, [x, y + 1.02, z], [0.04, 0.4, 0.04]);
          lamp(x + 0.32, y + 1.34, z, 0.08);
        }
        if (!on) for (const [dx, dz] of [[0.25, -0.3], [-0.3, 0.25]]) b.add('sphere', W.dust, [x + dx, y + 0.3, z + dz], 0.12);
        break;
      }
    }
  }

  /**
   * E25 (#626): a sealed vault and a stash. A vault is a squat stone strongroom with an iron door on the side that
   * faces open ground: shut, a wheel and rivets; forced, the door stands open against the wall and the inside is dark.
   * A stash is a small wooden box with iron bands: shut, a gold catch glints; opened, its lid leans back, empty.
   */
  private moveSpot(b: Sink, t: TileData, prop: string, x: number, y: number, z: number) {
    const id = prop.slice(6);
    const open = !!this.sim.state.salvage?.caches.includes(id);
    // the side to face: the first neighbour Bloombot could stand on
    const sides: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const [dx, dz] = sides.find(([a, c]) => {
      const n = this.sim.grid.peek(GROUND, t.x + a, t.z + c);
      return !!n && !n.blocked && n.level === t.level;
    }) ?? [0, 1];
    const along = (k: number) => [dz ? k : 0, dx ? k : 0] as const; // across the door's face
    if (prop.startsWith('vault:')) {
      // taller than Bloombot, so it shows over its head from the follow camera
      const W = 0.98;
      const H = 1.4;
      b.add('box', PALETTE.stone.dark, [x, y + H / 2, z], [W, H, W]);
      b.add('box', PALETTE.stone.shadow, [x, y + H + 0.05, z], [W + 0.08, 0.1, W + 0.08]);
      for (let c = 0; c < 5; c++) b.add('box', PALETTE.stone.grey, [x, y + 0.16 + c * 0.26, z], [W + 0.01, 0.03, W + 0.01]);
      const fx = x + dx * (W / 2 + 0.01);
      const fz = z + dz * (W / 2 + 0.01);
      const dw = 0.62;
      const dh = 1.0;
      // a stone frame round the door, a lintel over it
      const [lx, lz] = along(dw / 2 + 0.06);
      for (const k of [-1, 1]) b.add('box', PALETTE.stone.shadow, [fx + dx * 0.02 + lx * k, y + dh / 2 + 0.04, fz + dz * 0.02 + lz * k], [dx ? 0.07 : 0.1, dh + 0.08, dz ? 0.07 : 0.1]);
      b.add('box', PALETTE.stone.shadow, [fx + dx * 0.02, y + dh + 0.12, fz + dz * 0.02], [dx ? 0.08 : dw + 0.3, 0.12, dz ? 0.08 : dw + 0.3]);
      if (!open) {
        b.add('box', PALETTE.metal.iron, [fx, y + dh / 2 + 0.04, fz], [dx ? 0.05 : dw, dh, dz ? 0.05 : dw]);
        b.add('box', PALETTE.metal.rust, [fx + dx * 0.01, y + dh / 2 + 0.04, fz + dz * 0.01], [dx ? 0.04 : dw * 0.84, dh * 0.88, dz ? 0.04 : dw * 0.84]);
        // the wheel that once turned the bolts, and its spokes
        b.add('sphere', PALETTE.trim.brass, [fx + dx * 0.05, y + 0.56, fz + dz * 0.05], [dx ? 0.04 : 0.3, 0.3, dz ? 0.04 : 0.3]);
        b.add('box', PALETTE.trim.bronzeAged, [fx + dx * 0.07, y + 0.56, fz + dz * 0.07], [dx ? 0.03 : 0.32, 0.04, dz ? 0.03 : 0.32]);
        b.add('box', PALETTE.trim.bronzeAged, [fx + dx * 0.07, y + 0.56, fz + dz * 0.07], [dx ? 0.03 : 0.04, 0.32, dz ? 0.03 : 0.04]);
        for (const k of [-1, 1])
          for (const h of [0.16, 0.95]) {
            const [ax, az] = along(k * dw * 0.4);
            b.add('sphere', PALETTE.metal.steel, [fx + dx * 0.03 + ax, y + h, fz + dz * 0.03 + az], [0.04, 0.04, 0.04]);
          }
      } else {
        b.add('box', PALETTE.props.vaultInside, [fx, y + dh / 2 + 0.04, fz], [dx ? 0.03 : dw, dh, dz ? 0.03 : dw]);
        const [ax, az] = along(dw / 2 + 0.02);
        b.add('box', PALETTE.metal.iron, [fx + dx * (dw / 2) + ax, y + dh / 2 + 0.04, fz + dz * (dw / 2) + az], [dx ? dw : 0.05, dh, dz ? dw : 0.05]);
      }
      return;
    }
    // a stash
    const L = 0.5;
    const D = 0.34;
    const bh = 0.24;
    const sx = dx ? D : L;
    const sz = dz ? D : L;
    b.add('box', PALETTE.wood.crate, [x, y + bh / 2, z], [sx, bh, sz]);
    for (const k of [-1, 1]) {
      const [ax, az] = along(k * L * 0.3);
      b.add('box', PALETTE.props.stashBand, [x + ax, y + bh / 2, z + az], [dx ? D + 0.02 : 0.04, bh + 0.01, dz ? D + 0.02 : 0.04]);
    }
    if (!open) {
      b.add('box', PALETTE.wood.dark, [x, y + bh + 0.035, z], [sx + 0.03, 0.07, sz + 0.03]);
      b.add('box', PALETTE.trim.gold, [x + dx * (D / 2 + 0.02), y + bh, z + dz * (D / 2 + 0.02)], [dx ? 0.02 : 0.07, 0.08, dz ? 0.02 : 0.07]);
    } else {
      b.add('box', PALETTE.props.vaultInside, [x, y + bh - 0.01, z], [sx - 0.06, 0.02, sz - 0.06]);
      b.add('box', PALETTE.wood.dark, [x - dx * (D / 2 + 0.03), y + bh + D / 2, z - dz * (D / 2 + 0.03)], [dx ? 0.05 : L + 0.03, D, dz ? 0.05 : L + 0.03]);
    }
  }

  /**
   * #981: a buried box (data/buriedBoxes). In the ground: a low mound of turned earth with the corner of an old wooden
   * box poking up out of it, an iron band round it. Dug up: a shallow dark hole, the box beside it with its lid back.
   */
  private buriedBox(b: Sink, t: TileData, id: string, x: number, y: number, z: number) {
    const open = !!this.sim.state.salvage?.caches.includes(id);
    const turn = dhash(t.x, t.z, 233) < 0.5 ? 1 : -1;
    if (!open) {
      b.add('sphere', PALETTE.soilDark, [x, y + 0.02, z], [0.78, 0.2, 0.7]);
      b.add('sphere', PALETTE.soil, [x + 0.08 * turn, y + 0.05, z - 0.06], [0.55, 0.18, 0.5]);
      for (const [ox, oz, s] of [[-0.3, 0.22, 0.12], [0.28, -0.24, 0.1], [0.05, 0.3, 0.08]] as const) b.add('sphere', PALETTE.soilDark, [x + ox * turn, y + 0.04, z + oz], [s, s * 0.7, s]);
      // the box's corner up through the earth, and its iron band
      b.add('box', PALETTE.wood.crate, [x - 0.06 * turn, y + 0.13, z + 0.04], [0.34, 0.16, 0.26]);
      b.add('box', PALETTE.wood.dark, [x - 0.06 * turn, y + 0.215, z + 0.04], [0.36, 0.03, 0.28]);
      b.add('box', PALETTE.props.stashBand, [x - 0.06 * turn, y + 0.14, z + 0.04], [0.05, 0.17, 0.27]);
      return;
    }
    b.add('box', PALETTE.props.vaultInside, [x + 0.12 * turn, y + 0.005, z], [0.42, 0.02, 0.36]);
    b.add('sphere', PALETTE.soilDark, [x + 0.12 * turn, y + 0.03, z + 0.24], [0.5, 0.12, 0.16]);
    b.add('box', PALETTE.wood.crate, [x - 0.22 * turn, y + 0.09, z - 0.05], [0.34, 0.18, 0.26]);
    b.add('box', PALETTE.props.vaultInside, [x - 0.22 * turn, y + 0.18, z - 0.05], [0.28, 0.01, 0.2]);
    b.add('box', PALETTE.wood.dark, [x - 0.22 * turn, y + 0.3, z - 0.19], [0.36, 0.24, 0.03]);
  }

  /**
   * E23.8.3.2: one I-beam (a web between two flanges), along x or z. The Sink draws unturned shapes, so a beam
   * lies along an axis; a stack crosses its layers like a crib.
   */
  private ibeam(b: Sink, hex: string, x: number, y: number, z: number, len: number, alongX: boolean, d = 0.16) {
    const L = (l: number, w: number): [number, number, number] => (alongX ? [l, 0, w] : [w, 0, l]);
    const [fx, , fz] = L(len, d);
    const [wx, , wz] = L(len, d * 0.22);
    b.add('box', hex, [x, y + 0.015, z], [fx, 0.03, fz]);
    b.add('box', hex, [x, y + d / 2, z], [wx, d - 0.04, wz]);
    b.add('box', hex, [x, y + d - 0.015, z], [fx, 0.03, fz]);
  }

  /** E23.8.3.2: a steel pile: layers of I-beams, each crossing the one below, shrinking as it is salvaged. */
  private girders(b: Sink, t: TileData, x: number, y: number, z: number, layers: number, k: number) {
    const tones = [PALETTE.metal.steel, PALETTE.metal.iron, PALETTE.metal.slate, PALETTE.metal.steel, PALETTE.props.girderRust];
    const first = dhash(t.x, t.z, 231) < 0.5;
    const n = Math.max(1, Math.round(layers * k));
    const d = 0.18;
    for (let i = 0; i < n; i++) {
      const alongX = (i % 2 === 0) === first;
      const len = 0.98 - i * 0.07;
      const per = i === n - 1 && n > 1 ? 2 : 3;
      for (let j = 0; j < per; j++) {
        const off = (j - (per - 1) / 2) * 0.29 + (dhash(t.x + i, t.z + j, 233) - 0.5) * 0.06;
        const slide = (dhash(t.x + j, t.z + i, 235) - 0.5) * 0.14;
        const tone = tones[Math.floor(dhash(t.x + i * 3, t.z + j * 5, 237) * tones.length)];
        this.ibeam(b, tone, x + (alongX ? slide : off), y + i * d, z + (alongX ? off : slide), len, alongX, d);
      }
    }
    // one beam slid off the stack, its end on the ground
    if (n >= 2) {
      const alongX = !first;
      this.ibeam(b, PALETTE.props.girderRust, x + (alongX ? 0.1 : 0.42), y, z + (alongX ? 0.42 : 0.1), 0.6, alongX, 0.12);
    }
    // rust run-off round its foot
    b.add('sphere', PALETTE.props.rustStain, [x, y + 0.004, z], [1.05, 0.01, 0.95]);
  }

  /**
   * E23.8.3.2: the industrial ruins round a steel field (core/Mainland chunkRuins): a rusted steel frame still
   * standing, a gantry whose girder snapped and fell (drawn from its first leg; you walk under it) and rust stains.
   */
  private ruin(b: Sink, t: TileData, prop: string, x: number, y: number, z: number) {
    const [, kind, turnS, part, spanS] = prop.split(':');
    const alongX = turnS === '0';
    const rust = PALETTE.metal.iron;
    const deep = PALETTE.props.girderRust;
    const at = (along: number, across: number): [number, number] => (alongX ? [x + along, z + across] : [x + across, z + along]);
    if (kind === 'stain') {
      if (t.ground === 'restored') return;
      const j = (s: number) => (dhash(t.x, t.z, s) - 0.5) * 0.4;
      b.add('sphere', PALETTE.props.rustStain, [x + j(241), y + 0.004, z + j(242)], [0.7 + j(243), 0.012, 0.55 + j(244)]);
      b.add('sphere', PALETTE.ground.rustStreak, [x + j(245), y + 0.008, z + j(246)], [0.3, 0.012, 0.22]);
      return;
    }
    // stained ground under every piece
    b.add('sphere', PALETTE.props.rustStain, [x, y + 0.004, z], [1.0, 0.01, 0.9]);
    if (kind === 'frame') {
      // a portal frame: two posts, a cross-girder, one brace rung half gone; it leans a little (one post shorter)
      const H = 1.5 + dhash(t.x, t.z, 251) * 0.5;
      const lean = 0.18;
      for (const [s, h] of [[-0.38, H], [0.38, H - lean]] as const) {
        const [px, pz] = at(s, 0);
        b.add('box', rust, [px, y + h / 2, pz], [0.13, h, 0.13]);
        b.add('box', deep, [px, y + 0.04, pz], [0.26, 0.08, 0.26]); // its base plate
      }
      const [tx, tz] = at(0, 0);
      this.ibeam(b, deep, tx, y + H - lean - 0.02, tz, 0.98, alongX, 0.18);
      const [rx, rz] = at(-0.16, 0);
      b.add('box', rust, [rx, y + H * 0.45, rz], alongX ? [0.44, 0.07, 0.07] : [0.07, 0.07, 0.44]);
      // a torn sheet of cladding still bolted on
      if (dhash(t.x, t.z, 253) < 0.6) {
        const [cx, cz] = at(0.15, 0.08);
        b.add('box', PALETTE.metal.grey, [cx, y + H * 0.7, cz], alongX ? [0.42, 0.5, 0.02] : [0.02, 0.5, 0.42]);
      }
      return;
    }
    if (kind === 'gantry') {
      if (part !== 'a') return; // drawn whole from its first leg
      const span = Number(spanS) || 3;
      const H = 2.3;
      // a leg pair at each end, tied by a cross-beam
      for (const s of [0, span]) {
        for (const w of [-0.34, 0.34]) {
          const [px, pz] = at(s, w);
          b.add('box', rust, [px, y + H / 2, pz], [0.14, H, 0.14]);
        }
        const [cx, cz] = at(s, 0);
        b.add('box', deep, [cx, y + H - 0.08, cz], alongX ? [0.18, 0.16, 0.86] : [0.86, 0.16, 0.18]);
        b.add('box', rust, [cx, y + H * 0.35, cz], alongX ? [0.08, 0.08, 0.7] : [0.7, 0.08, 0.08]);
      }
      // the runway girders: one still spans most of the way, the other snapped and fell
      const keep = span * 0.62;
      const [gx, gz] = at(keep / 2, -0.34);
      this.ibeam(b, deep, gx, y + H, gz, keep + 0.2, alongX, 0.22);
      const [sx, sz] = at(span, 0.34);
      this.ibeam(b, deep, sx - (alongX ? 0.3 : 0), y + H, sz - (alongX ? 0 : 0.3), 0.7, alongX, 0.22);
      // its broken end hangs from the far stub; the rest lies on the ground below
      const [hx, hz] = at(span - 0.68, 0.34);
      b.add('box', rust, [hx, y + H - 0.45, hz], [0.08, 0.9, 0.08]);
      const [fx, fz] = at(span * 0.45, 0.42);
      this.ibeam(b, PALETTE.metal.rust, fx, y, fz, span * 0.8, alongX, 0.2);
      // the hoist's hook block, still on the standing girder
      const [kx, kz] = at(keep * 0.5, -0.34);
      b.add('box', PALETTE.metal.dark, [kx, y + H - 0.25, kz], [0.03, 0.4, 0.03]);
      b.add('box', PALETTE.metal.iron, [kx, y + H - 0.5, kz], [0.16, 0.14, 0.12]);
    }
  }

  /**
   * #596: a small mesh for each chunk material made only when the world needs it (an area's towers once its fog
   * thins, a pool once it holds water, the growth transitions on a first pulse), in the same vertex layout, so the
   * loading screen can compile their shaders before play.
   */
  warmupSamples(): WarmupSample[] {
    const b = new MeshBuilder();
    b.add('box', PALETTE.stone.white, [0, 0, 0], 0.05); // the colour doesn't matter: only the layout does
    const tb = new TrMeshBuilder();
    tb.add('box', PALETTE.stone.white, [0, 0, 0], 0.05);
    const plain = b.build(this.device)!;
    return [
      { mesh: plain, material: towerMaterial(), own: true },
      { mesh: plain, material: waterMaterial(this.device) },
      { mesh: tb.build(this.device)!, material: transitionMaterial(), own: true },
    ];
  }

  private setMesh(holder: pc.Entity | undefined, name: string, mesh: pc.Mesh | undefined, material: pc.Material, shadows: boolean, layers?: number[]): pc.Entity | undefined {
    holder?.destroy();
    if (!mesh) return undefined;
    const e = new pc.Entity(name);
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: shadows, receiveShadows: true, ...(layers ? { layers } : {}) });
    this.root.addChild(e);
    return e;
  }

  // ───────────── ground mesh ─────────────

  /**
   * City 15.4: a chunk's ground is built as a resumable job, a tile at a time. `update` runs it for a few
   * milliseconds a frame (one chunk at near zoom can take far longer than a frame when its trees and props are
   * new), and abandons it if the camera has left and the chunk was dropped. Nothing is shown until the last step,
   * which swaps all of the chunk's meshes in at once. One job at a time: the build's working state lives on `this`.
   */
  private job?: { v: ChunkView; steps: Generator<void>; solids?: SolidCollector };

  /**
   * E23.12.3 (#530): every built ground chunk's solid boxes, as its build drew them (core/Solids), for the CPU line
   * of sight where the GPU sight pick can't run.
   */
  readonly solids = new SolidIndex();

  /** Runs the job until it finishes (true) or the frame's budget is spent (false). Always makes some progress. */
  private runJob(over: () => boolean): boolean {
    const job = this.job!;
    for (;;) {
      // only this chunk's own drawing reports solids (nothing else drawn between its steps)
      SOLID_SINK.current = job.solids;
      let done: boolean | undefined;
      try {
        done = job.steps.next().done;
      } finally {
        SOLID_SINK.current = undefined;
      }
      if (done) {
        this.job = undefined;
        return true;
      }
      if (over()) return false;
    }
  }

  /** A single moving mesh owned by the mill chunk. Geometry is built about
   * the axle so that streaming and rebuilding never move its pivot. */
  private mill(v: ChunkView, h: number) {
    if (v.cx !== -1 || v.cz !== 1 || this.sim.areas.map.gen !== ISLAND_GEN) return;
    const tile = this.sim.grid.peek(GROUND, -3, 22);
    if (v.sunk || !tile) return;
    const repaired = millRepaired(this.sim);
    const wheel = new MeshBuilder();
    this.unsolid(() => millWheel(wheel, repaired));
    v.wheel = this.setMesh(v.wheel, 'Saltwind mill', wheel.build(this.device), vertexColourMaterial(), true);
    v.wheel?.setPosition(hub.x, h + hub.y, hub.z);
    v.wheel?.setEulerAngles(repaired ? this.wheelAngle : 0, 0, 0);
    v.running = repaired;
  }

  private *buildGround(v: ChunkView): Generator<void> {
    v.dirty = false;
    const s = this.sim;
    const c = s.grid.chunkAt(GROUND, v.cx, v.cz);
    if (!c) return;
    // the chunks round this one, generated if they aren't yet: the water's distance to land, its banks and its
    // clarity all look past the chunk's edge, and a neighbour that didn't exist yet would read as open water (and
    // nothing rebuilds this chunk once it does), so the water would step at the border. Generating only loads tiles.
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) s.grid.chunkAt(GROUND, v.cx + dx, v.cz + dz);
    // the rocks this build stands in the water (ripples ring round them)
    this.rocks = [];
    // E28.W04: the life in this chunk's water (WaterLife draws it)
    this.life = [];
    v.irrigatedBeds?.clear();
    const irrigated = (t: TileData) => {
      const wet = s.water.isWatered(t);
      (v.irrigatedBeds ??= new Map()).set(t, wet);
      return wet;
    };
    const b = new MeshBuilder();
    const fb = new FoliageBuilder();
    const towers: Tower[] = [];
    this.fb = fb;
    this.chunkFb = fb;
    const tr = this.transitions;
    const tB = tr ? chunkBuilders() : undefined;
    let trEnd = 0;
    let trLive = 0;
    // Keep one streaming mesh, but only sink it when all its owners are hidden.
    const owners = s.areas.map.areasInChunk(v.cx, v.cz);
    const mixed = owners.length > 1;
    const area = owners.find((id) => s.areas.fog(id) !== 'hidden') ?? owners[0];
    this.areaType = s.areas.info(area).type;
    const gen = s.grid.layer(GROUND)?.gen ?? 1;
    this.roads = roadPlanFor(s.grid.seed, gen);
    const fog = s.areas.fog(area);
    v.sunk = fog === 'hidden';
    const city = s.grid.layer(GROUND)!.height;
    const h = city - (v.sunk ? SINK : 0);
    // E23.12.3: what this build draws solid is recorded as it goes (the job sets it as the sink for each step)
    const solids = new SolidCollector(h + 0.08);
    if (this.job?.v === v) this.job.solids = solids;
    SOLID_SINK.current = solids;
    v.far = dist(v, this.lastFocus) / CHUNK > this.farFrom;
    // Props in the park follow its stage; elsewhere they're broken until their area clears.
    this.level = area === 'park' ? Math.max(0, this.parkStage) : fog === 'cleared' ? 4 : 0;
    this.inPark = area === 'park';
    this.fog = fog;
    // Phase 5 E16: one obstacle per cleared chunk outside the park becomes a small local landmark (seeded).
    this.localMark = undefined;
    if (this.level >= 4 && !this.inPark) {
      let best = 2;
      for (const t of c.tiles)
        if (t && t.blocked && t.feature !== 'building' && t.prop) {
          const k = hash01(t.x, t.z, 71);
          if (k < best) [best, this.localMark] = [k, t.id];
        }
    }
    v.band = this.band;
    this.batch = MODELS && fog !== 'hidden' ? new ModelBatch(MODELS, !!v.far) : undefined;
    const tierK = this.detail === 'low' ? 0.4 : this.detail === 'medium' ? 0.7 : 1;
    const grid = s.grid;
    const map = s.areas.map;
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.sink = b;
    const zones = new Map<string, PlantingZone>();
    this.ctx = {
      get b() {
        return self.solidSink();
      },
      // #687: while a tile is dressed, its scattered pieces keep their footprint on its drawn top
      get fb() {
        return self.fitNow ? self.scatter : self.fb;
      },
      fit: (x, z, r) => self.spot(x, z, r),
      // hidden (deep fog) chunks keep only the cheap shapes: nothing fine shows through the fog
      dens: fog === 'hidden' ? 0 : tierK * (this.band >= 2 ? 1 : 0.6),
      lod: v.far || fog === 'hidden' ? 0 : this.band >= 2 ? 2 : 1,
      area,
      areaType: this.areaType,
      // a getter: area-wave edges redraw the old dressing with the level overridden (host.withLevel)
      get level() {
        return self.level;
      },
      gen: this.sim.areas.map.gen,
      peek: (x, z) => grid.peek(GROUND, x, z),
      areaAt: (x, z) => map.areaOfCell(x, z),
      slab: (hex, p, sc) => self.slab(self.sink, hex, p, sc),
      model: (name, x, y, z, rot, sx, sy, sz) => !!self.batch?.add(name, x, y, z, rot, sx, sy, sz),
      bloom: (t) => s.water.bloomShown(t), // E23.4.4: the lawn's colour fades with low water too
      wilting: (t) => s.decay.wilting(t),
      // P7-E28: planting zones, memoised for this build (a pure function of the cell, so a rebuild matches)
      landmark: s.areas.info(area).noLandmark ? undefined : s.areas.info(area).landmark,
      turfMemo: new Map(),
      propFloor: (t) => this.propFloor(t),
      zone: (x, z) => {
        const k = `${x},${z}`;
        let zn = zones.get(k);
        if (!zn) {
          // A blocked tile normally has no planting zone. Sample its underlying sand for turf blending.
          const tile = grid.peek(GROUND, x, z);
          const floor = tile?.blocked && self.propFloor(tile);
          const ctx = floor && floor.feature === 'sand'
            ? { ...self.ctx, peek: (u: number, v: number) => u === x && v === z ? floor : grid.peek(GROUND, u, v) }
            : self.ctx;
          zones.set(k, (zn = zoneAt(x, z, ctx)));
        }
        return zn;
      },
    };
    // E19.1.5: this chunk's plots and their looks (decided before the tiles, which stay flat under a chosen plot)
    this.plotCells.clear();
    this.chunkPlots = [];
    if (this.plots && fog !== 'hidden')
      for (const p of plotsInChunk(s.grid.seed, v.cx, v.cz, gen)) {
        if (mixed && s.areas.fog(p.areaId) === 'hidden') continue;
        const look = this.plots.look(p);
        if (look === undefined) continue;
        this.chunkPlots.push({ p, look, growth: look ? (this.plots.growth?.(p) ?? 1) : 1 });
        if (look) for (let j = 0; j < p.size; j++) for (let i = 0; i < p.size; i++) this.plotCells.add(`${p.x + i},${p.z + j}`);
      }
    const pool: PoolGeo = { pos: [], col: [], idx: [], tr: [] };
    const gtex = GROUND_TEXTURES.map(emptyGroundTexGeo);
    this.grassTops = emptyGrassTopGeo();
    this.gtexNow = gtex;
    this.surfMemo = new WeakMap();
    this.floorMemo = new WeakMap();
    // #916: laid and restored ground, one continuous surface per style (GroundSurface)
    const surf = new SurfaceBuild(this.surfaceCells());
    const dress = this.surfaceDress(b, fb);
    for (const t of c.tiles) {
      if (!t) continue;
      const area = mixed ? map.areaOfCell(t.x, t.z) : owners[0];
      const fog = s.areas.fog(area);
      if (mixed && this.ctx.area !== area) {
        const info = s.areas.info(area);
        this.ctx.area = area;
        this.ctx.areaType = this.areaType = info.type;
        this.ctx.landmark = info.noLandmark ? undefined : info.landmark;
        this.fog = fog;
        this.level = fog === 'cleared' ? 4 : 0;
        this.ctx.dens = fog === 'hidden' ? 0 : tierK * (this.band >= 2 ? 1 : 0.6);
        this.ctx.lod = v.far || fog === 'hidden' ? 0 : this.band >= 2 ? 2 : 1;
      }
      // Hidden ground is grey; fogged ground is greyed unless restored.
      // Look 6.18: while an area-clear wave rolls, ground it hasn't reached yet keeps its fogged look.
      const ahead = fog === 'cleared' && tr?.waveAhead(area, t.x, t.z);
      const visibleTile = this.propFloor(t) ?? t;
      b.grey = fog === 'hidden' ? 0.75 : (fog === 'cleared' && !ahead) || visibleTile.ground === 'restored' ? 0 : 0.35;
      // #626: the sea counts as cleared, but the sandbar out in it is dead ground like the beach it lies off
      if (fog === 'cleared' && visibleTile.ground !== 'restored' && moveLandAt(t.x, t.z)?.ground === 'sand') b.grey = 0.35;
      fb.grey = b.grey;
      // E21.24: an Old City tile stands at its terrace's height; cliff faces drop to lower neighbours
      const th = t.level !== undefined ? h + levelY(t.level) : h;
      if (t.level !== undefined) this.terrace(b, t, h, th, !!v.far);
      // P7-E30 hook (#745): the showcase fall off the Falls overlook, drawn from its anchor cell (its water to WaterLife)
      if (t.level !== undefined && (!v.far || (gen === ISLAND_GEN && fog !== 'hidden')) && !v.sunk && t.x === FALL_ANCHOR.x && t.z === FALL_ANCHOR.z) {
        const fall = gen === ISLAND_GEN
          ? springFlow(b, h, s.water.flow?.depth(-3, RIVER.spring) ?? 0,
              (x, z) => s.grid.peek(GROUND, x, z)?.ground === 'restored', !!v.far, s.water.flow?.springFront ?? -1)
          : showcaseFall(b, h, fallFlow((x, z) => s.grid.peek(GROUND, x, z)));
        this.life.push(...fall.life);
        this.rocks.push(...fall.rocks);
      }
      if (gen === ISLAND_GEN && fog !== 'hidden' && t.z < RIVER.mill && this.river(t)) {
        const bank = s.grid.peek(GROUND, t.x + (t.x < -2 ? -1 : 1), t.z);
        const sink: SolidCollector | undefined = SOLID_SINK.current;
        try {
          SOLID_SINK.current = undefined;
          springBank(b, t.x, t.z, th, bank?.ground === 'restored', !!v.far);
        } finally { SOLID_SINK.current = sink; }
      }
      if (gen === ISLAND_GEN && fog !== 'hidden') shoreRock(b, t, th, !!v.far);
      if (gen === ISLAND_GEN && underArch(t.x, t.z) && t.blocked) {
        this.slab(b, PALETTE.beachSand[0], [t.x + 0.5, th, t.z + 0.5], [1, 0.16, 1]);
        yield;
        continue;
      }
      if (gen === ISLAND_GEN && !v.far && fog !== 'hidden') {
        const solids: SolidCollector | undefined = SOLID_SINK.current;
        try {
          SOLID_SINK.current = undefined;
          if (!this.plotCells.has(`${t.x},${t.z}`)) districtDetail(b, fb, t, th + 0.08, area, t.bloom, irrigated);
          if (area === 'oldMarket' && !this.plotCells.has(`${t.x},${t.z}`)) orchard(b, fb, t, th + 0.08);
          if (area === 'elderGrove') {
            if (!this.plotCells.has(`${t.x},${t.z}`)) {
              const spot = treeSpot(t, this.areaType, treeWorldOf(this.sim));
              elderGrove(b, fb, t, th + 0.08, spot && !spot.planter ? spot.scale : 0);
            }
          } else islandGarden(b, t, th + 0.08, area);
          // restored ground by place: the tram's rails, the ring of stumps, nursery rows, spillway reeds, market beds
          patchDressing(b, fb, t, th + 0.08, this.peekGround);
        } finally {
          SOLID_SINK.current = solids;
        }
      }
      if (gen === ISLAND_GEN && fog !== 'hidden' && onSpillway(t.x, t.z)) {
        const end = eastFront(s);
        this.life.push(...spillway(b, t.x, t.z, th + 0.08, h + 0.083 - WATER.drop,
          t.ground === 'restored', end >= t.x ? (s.water.flow?.depth(t.x, t.z) ?? 0) : 0,
          t.x === EAST.lip - 1 && end === EAST.lip));
      }
      if (gen === ISLAND_GEN && fog !== 'hidden' && t.x >= MILL.end && t.x <= MILL.repairX &&
          t.z >= RIVER.mill && t.z <= MILL.bend) {
        millGarden(b, t, th, millRepaired(s), millSupply(s), !!v.far);
      }
      if (gen === ISLAND_GEN && fog !== 'hidden' && t.x === -3 && t.z === RIVER.mill) {
        const repaired = millRepaired(s);
        // Oak trestle, bronze bearing and stone-lined headrace.
        const timber = repaired ? tones.clay6 : tones.oak9;
        const band = repaired ? tones.honey12 : tones.sand3;
        b.add('box', timber, [-3.1, th + .63, hub.z], [.14, 1.26, .16]);
        b.add('box', tones.oak6, [-2.89, th + hub.y, hub.z], [.55, .12, .12]);
        for (const y of [.18, hub.y, 1.14])
          b.add('box', band, [-3.1, th + y, hub.z], [.158, .068, .177]);
        b.add('sphere', band, [-3.19, th + hub.y, hub.z], [.11, .23, .23]);
        for (const x of [-2.94, -2.36]) {
          const courses = repaired ? 5 : x < hub.x ? 3 : 2;
          for (let i = 0; i < courses; i++) {
            const z = 21.1 + .25 * i;
            b.add('box', i % 2 ? tones.sand28 : tones.oak69, [x, th + 1.17, z], [.12, .28, .246]);
            if (repaired) b.add('box', tones.honey33, [x, th + 1.31, z], [.155, .05, .246]);
          }
          if (repaired) b.add('box', band, [x, th + 1.18, 22.2], [.14, .3, .046]);
        }
        if (repaired) b.add('box', tones.sand8, [hub.x, th + 1.08, 21.62], [.6, .065, 1.28]);
        if (riverWet(s, -3, RIVER.mill)) {
          const flow = millCurrent(s);
          const fall = millFall(th, flow, repaired);
          this.life.push(...fall);
          for (const spot of fall) if (spot.kind === 'foam')
            this.rocks.push({ x: spot.x, z: spot.z, r: spot.size * .22, strength: 1.6 * flow, impact: true });
        }
      }
      if (gen === ISLAND_GEN && fog !== 'hidden' && t.x === JAM.x && t.z === JAM.z && jammed(s))
        this.unsolid(() => driftwood(b, t.x, th + .083 - WATER.drop, t.z));
      if (!v.far) this.moveLand(b, t, h, th);
      if (t.ramp) {
        yield;
        continue;
      }
      // Keep the lip's paving and turf where adjacent chunks switch detail.
      // Distant dressing still uses the cheap lod=0 foliage and prop variants.
      const farTile = !!v.far && !(gen === ISLAND_GEN && fog !== 'hidden' && t.feature !== 'water' &&
        (islandPatch(t.x, t.z) || islandBank(t.x, t.z)) &&
        EDGE_DIRS.some(([dx, dz]) => wallDrop(t.x, t.z, dx, dz, gen) !== undefined));
      if (tr && tB) {
        const end = tr.buildTile(this.host, t, th, farTile, { b, fb, sb: tB.sb, tb: tB.tb }, area);
        if (end > 0) {
          trEnd = Math.max(trEnd, end);
          trLive++;
        }
      } else if (farTile) this.farTile(b, t, th);
      else this.tile(b, t, th);
      // Look 3.10: railings, vines, banners and clutter on area boundaries (near chunks; with transitions on too).
      // Look 3.8 (#135): while an area wave rolls over the edge, the new dressing grows in through the transition.
      if (!v.far) {
        const end = tr && tB ? tr.edgeTile(this.host, area, t, th, tB.tb, fb, b.grey) : 0;
        if (end > 0) {
          trEnd = Math.max(trEnd, end);
          trLive++;
        } else {
          this.sink = b;
          areaEdges(this.ctx, t, th + 0.08);
        }
      }
      if (!v.far && fog !== 'hidden') this.pathCorners(b, t, th, gtex);
      if (!farTile && fog !== 'hidden' && surf.touches(t.x, t.z)) this.surfaceCell(surf, t, th, b, fb, this.ctx.lod > 0 ? dress : undefined, this.ctx.dens * this.dressBoost(t));
      // E23.13: ground poking out into water is rounded off (its slab, in `slabInto`): the water fills the corner
      const cut = v.far ? undefined : this.landCuts(t);
      if (cut) this.cutWater(b, t, th, cut, pool, gtex);
      // E28.W02: natural ground slopes down into the water, its waterline wandering, dressed with stones and plants
      this.shore(b, fb, visibleTile, th, !!v.far);
      const pond = this.gardenPond(t);
      if (pond) this.gardenBank(b, fb, t, th, pond, !!v.far, gtex);
      if (!v.far && this.isWater(t)) {
        if (!pond) this.poolBanks(b, fb, t, th, gtex);
        // a dead pond's bed: dried, cracked silt painted across the whole pond (no tile grid)
        if (this.siltBed(t)) {
          const k = Math.round(255 * (1 - 0.3 * b.grey));
          addGroundQuad(gtex[GROUND_TEXTURES.indexOf('silt-bed')], 'silt-bed', t.x, t.z, th + 0.08 - WATER.drop + 0.002, [k, k, k]);
        }
      }
      // E28.W01: the water's surface over every stretch of live water (the sea, its shallows, the surf, restored pools,
      // a pond that holds any), on its own layer. Always, even mid-transition: nothing rebuilds the chunk when a
      // transition ends, so a tile skipped now would keep its bare slab (restored surf clears in one step)
      const ws = fog === 'hidden' ? undefined : this.waterState(t);
      // the same grid near and far: a coarser far chunk would meet its near neighbour in T-junctions, its colours and
      // swell interpolated differently along the shared edge (a seam at every chunk border)
      if (ws) this.waterSurface(pool, t, th, ws, pond && !v.far ? 10 : WATER.grid, pond);
      if (ws && !v.far) this.waterLife(t, h, th, ws, pond);
      // painted ground over each dead Old City tile's slab (sand on the beach, dry earth elsewhere)
      // (not the jetty: its tiles are paving underneath, but its wooden deck is the model's)
      // (#916: not under laid ground, which draws its own base and surface)
      const gt = !farTile && t.level !== undefined && !t.occupantId && t.ground === 'polluted' && !this.overWater(t) && !this.styleFor(t) ? this.paintedGround(t) : undefined;
      if (gt) {
        const k = Math.round(255 * (1 - 0.3 * b.grey));
        const cut = this.landCuts(t);
        if (this.raisedPaving(t)) this.pavedTop(b, t, th, gtex, k);
        else if (cut) addGroundFan(gtex[GROUND_TEXTURES.indexOf(gt)], gt, [t.x + 0.5, t.z + 0.5], this.cutRing(t, cut), th + 0.086, paintTint(t, k));
        else addGroundQuad(gtex[GROUND_TEXTURES.indexOf(gt)], gt, t.x, t.z, th + 0.086, paintTint(t, k));
      }
      // E23.8.3.2: a rust stain in the industrial ruins, laid over the ground (and its pavers, when they are raised)
      if (!v.far && !t.blocked && t.prop?.startsWith('ruin:stain')) {
        this.sink = b;
        this.ruin(b, t, t.prop, t.x + 0.5, th + 0.086 + (gt && this.raisedPaving(t) ? PAVING_RAISE.lift : 0), t.z + 0.5);
      }
      yield; // a tile done: `update` decides whether this frame has time for the next
    }
    // From here to the end is one step: buildings, then every mesh of the chunk swaps in together.
    v.water = this.setMesh(v.water, `water-${v.key}`, this.poolMesh(pool), waterMaterial(this.device), false, this.waterLayer !== undefined ? [this.waterLayer] : undefined);
    setWaterDisturbers(`rocks:${v.key}`, this.rocks);
    setWaterLife(`life:${v.key}`, this.life);
    v.gtex = GROUND_TEXTURES.map((name, i) => this.setMesh(v.gtex?.[i], `ground-${name}-${v.key}`, groundTexMesh(this.device, gtex[i]), groundTexMaterial(this.device, name), false));
    // #919: laid grass styles' paintings over their lawn
    const grassTop = grassTopMesh(this.device, this.grassTops);
    if (grassTop) v.grass = this.setMesh(v.grass, `grass-${v.key}`, grassTop.mesh, grassTop.material, false);
    else v.grass = void v.grass?.destroy();
    this.gtexNow = undefined;
    v.surf?.forEach((e) => e.destroy());
    v.surfEdge?.destroy();
    const sm = surf.meshes(this.device);
    // the looks this chunk shows stay in the texture arrays while it does
    // #919: and the grass styles' looks its painted grass shows
    if (this.grassTops.layers.size) {
      const held = surf.held.get('grass') ?? new Set<number>();
      for (const l of this.grassTops.layers) held.add(l);
      surf.held.set('grass', held);
    }
    holdSurfaceLayers(`chunk:${v.key}`, surf.held);
    v.surfFlat = [...surf.held.values()].some((set) => [...set].some(isSurfaceFlat));
    v.surf = sm.tops.map(({ type, mesh }) => this.setMesh(undefined, `ground-${type}-${v.key}`, mesh, surfaceMaterial(this.device, type), false)!);
    v.surfEdge = this.setMesh(undefined, `ground-surface-edge-${v.key}`, sm.edge, surfaceEdgeMaterial(), false);
    if (this.inPark && !v.far) {
      b.grey = fb.grey = 0;
      for (const p of PARK_LAYOUT.pergolas) this.pergola(b, fb, p, h + 0.08);
    }
    // Buildings (generation 2): grey and shuttered in the fog, white with roof gardens once the area is clear.
    if ((s.grid.layer(GROUND)!.gen ?? 1) >= 2) {
      for (const p of buildingPlots(s.grid.seed, v.cx, v.cz, gen)) {
        const fog = s.areas.fog(map.areaOfCell(p.x, p.z));
        b.grey = fog === 'hidden' ? 0.75 : fog === 'cleared' ? 0 : 0.45;
        // An entry fix may have opened one of its tiles: then it's rubble, not a building.
        const whole = s.grid.peek(GROUND, p.x, p.z)?.feature === 'building' && s.grid.peek(GROUND, p.x + p.w - 1, p.z + p.d - 1)?.feature === 'building';
        if (!whole) continue;
        const bh = h + s.grid.groundOffset(GROUND, p.x, p.z); // E21.24: on its terrace
        // E21.22: in the Old City every near building can fade (one standing between the camera and bloombot)
        if ((p.storeys >= 6 || s.grid.terraced(GROUND)) && !v.far && fog !== 'hidden') towers.push(this.tower(p, bh, fog === 'cleared', b.grey));
        else this.building(b, p, bh, fog === 'cleared', v.far);
      }
    }
    // E19.1.5: plots, in the chunk's own meshes and model batch (no extra draw calls)
    if (this.chunkPlots.length) {
      b.grey = fb.grey = 0;
      const host = {
        add: (type: VPrim, hex: string, p: [number, number, number], sc: [number, number, number] | number, glow?: number) => b.add(type, hex, p, sc, glow),
        foliage: (g: TreeGeo, x: number, y: number, z: number, rot: number, scale: number) => fb.add(g, x, y, z, rot, scale),
        model: (name: string, x: number, y: number, z: number, rot: number, sc: number) => !!this.batch?.add(name, x, y, z, rot, sc),
        lod: (v.far ? 0 : this.band >= 2 ? 2 : 1) as Lod,
      };
      for (const { p, look, growth } of this.chunkPlots) drawPlot(host, p, look ?? undefined, h + 0.08 + s.grid.groundOffset(GROUND, p.x, p.z), !!v.far, growth);
    }
    // E19.2: decorations, the same way
    const decor = this.decor && fog !== 'hidden' ? this.decor.inChunk(v.cx, v.cz) : [];
    if (decor.length) {
      b.grey = fb.grey = 0;
      const host = {
        addGeo: b.addGeo.bind(b),
        add: (type: VPrim, hex: string, p: [number, number, number], sc: [number, number, number] | number, glow?: number) => b.add(type, hex, p, sc, glow),
        foliage: (g: TreeGeo, x: number, y: number, z: number, rot: number, scale: number) => fb.add(g, x, y, z, rot, scale),
        model: (name: string, x: number, y: number, z: number, rot: number, sc: number) => !!this.batch?.add(name, x, y, z, rot, sc),
        lod: (v.far ? 0 : this.band >= 2 ? 2 : 1) as Lod,
      };
      // #849: a big piece is drawn about the middle of its footprint
      for (const d of decor) {
        const [w, dd] = decorSize(d.kind, d.rot);
        drawDecor(host, d.kind, d.x + w / 2, h + 0.08 + s.grid.groundOffset(GROUND, d.x, d.z), d.z + dd / 2, d.rot, !!v.far, d.x * 31 + d.z);
      }
    }
    // #783: the workbench beside the house
    const wb = s.bench?.at;
    if (wb && Math.floor(wb.x / CHUNK) === v.cx && Math.floor(wb.z / CHUNK) === v.cz && fog !== 'hidden') {
      b.grey = 0;
      this.workbench(b, wb.x + 0.5, h + 0.08 + s.grid.groundOffset(GROUND, wb.x, wb.z), wb.z + 0.5, s.bench.facing());
    }
    this.fb = fb;
    this.sink = b;
    for (const t of v.towers ?? []) for (const e of t.entities) e.destroy();
    v.towers = towers.length ? towers : undefined;
    // Look 4.9: retaining-wall facades where the revealed city drops to an unrevealed (sunk) neighbour.
    if (!v.sunk) {
      const alive = fog === 'cleared' || this.inPark;
      b.grey = alive ? 0 : 0.4;
      for (const [dx, dz] of EDGE_DIRS)
        if (map.areasInChunk(v.cx + dx, v.cz + dz).every((id) => s.areas.fog(id) === 'hidden')) this.facade(b, v, dx, dz, city, alive, !!v.far);
    }
    // E23.12.3: everything this build drew solid, the facades included, into the per-tile index
    this.solids.setChunk(v.key, solids.boxes);
    this.onChunkBuilt?.(v.cx, v.cz);
    this.mill(v, h + levelY(0));
    // The outer cascade can still see the coarse terrain and trees after a chunk switches detail.
    const casts = !v.far || this.detail === 'high';
    v.ground = this.setMesh(v.ground, `chunk-${v.key}`, b.build(this.device), vertexColourMaterial(), casts);
    v.trees = this.setMesh(v.trees, `trees-${v.key}`, fb.build(this.device), foliageMaterial(), casts);
    this.treeTris.set(v.key, fb.tris);
    this.groundTris.set(v.key, b.tris);
    this.setModels(v, h);
    if (tr && tB) {
      // Look 6.12: the living surface casts no shadow (flat slabs), the moving props do.
      v.surface = this.setMesh(v.surface, `surface-${v.key}`, tB.sb.build(this.device), tr.material, false);
      v.trans = this.setMesh(v.trans, `trans-${v.key}`, tB.tb.build(this.device), tr.material, !v.far);
      v.trEnd = trEnd;
      tr.liveByChunk.set(v.key, trLive);
      if (owners.some((id) => tr.waving(id))) v.waveAt = tr.time;
    }
  }

  /** Look 2.3: the warm stone tone of one restored paving slab (stable per tile). */
  private slabTone(t: TileData): string {
    const s = PALETTE.paving.slabs;
    return s[Math.floor(hash01(t.x, t.z, 41) * s.length) % s.length];
  }

  private floorMemo = new WeakMap<TileData, TileData | null>();

  /** Props cannot be pulsed. Borrow the local surface for drawing only, keeping the real tile blocked. */
  private propFloor(t: TileData): TileData | undefined {
    if (!t.blocked || !t.prop || t.feature === 'building' || t.feature === 'water' ||
        t.prop === 'causeway-broken' || t.ramp || this.overWater(t)) return;
    const cached = this.floorMemo.get(t);
    if (cached !== undefined) return cached ?? undefined;
    const votes = new Map<TileData['feature'], number>();
    let best = 0, bloom = 1;
    let feature = t.feature ?? 'lawn';
    for (const [dx, dz] of EDGE_DIRS) {
      const n = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
      if (!n || n.blocked || n.level !== t.level || n.ramp || n.ground !== 'restored' ||
          n.feature === 'water' || n.feature === 'building' || n.feature === 'obstacle' || this.overWater(n)) continue;
      const f = n.feature ?? 'lawn';
      const count = (votes.get(f) ?? 0) + 1;
      votes.set(f, count);
      if (count > best) {
        best = count;
        feature = f;
        bloom = n.bloom;
      }
    }
    // A returning pile keeps the actual restored ground even when its neighbours have withered.
    if (t.ground === 'restored' && t.feature !== 'obstacle') feature = t.feature ?? 'lawn';
    const floor: TileData | undefined = best || t.ground === 'restored'
      ? { ...t, blocked: false, prop: undefined, ground: 'restored', bloom: t.bloom || bloom,
          feature: feature === 'obstacle' ? 'lawn' : feature }
      : undefined;
    this.floorMemo.set(t, floor ?? null);
    return floor;
  }

  private drawPropFloor(b: Sink, floor: TileData, h: number): number {
    const x = floor.x + .5, z = floor.z + .5;
    const style = this.styleFor(floor);
    if (style && !this.ctx.lod) {
      this.slab(b, styleColour(style), [x, h, z], [1, .16, 1]);
    } else if (style) {
      this.surfaceBase(b, floor, h, x, z);
      return SURFACE_LIFT[style.type];
    } else if (floor.feature === 'road') {
      this.slab(b, PALETTE.paving.roadAlive, [x, h, z], [1, .16, 1]);
    } else {
      const sand = floor.feature === 'sand' && zoneOf(this.ctx, floor.x, floor.z) === 'beach';
      const tone = sand ? PALETTE.beachSand[floor.variant % 3] : grassTone(floor.bloom, floor.x, floor.z);
      this.slab(b, tone, [x, h, z], [1, .16, 1]);
      turfTop(this.ctx, floor, h + SLAB_TOP);
    }
    return 0;
  }

  /**
   * The painted texture a dead Old City tile wears. An obstacle or a salvage pile takes its neighbours' ground, so
   * it stands on the beach or the earth, not on a square of its own.
   */
  private paintedGround(t: TileData): GroundTexName | undefined {
    if (!t.blocked) return derelictCourt(t) ? 'dead-earth' : groundTexFor(t.feature);
    if (this.propFloor(t)) return undefined;
    if (t.feature !== 'obstacle') return t.prop ? groundTexFor(t.feature) : undefined;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
      const g = n && !n.blocked && n.level === t.level ? groundTexFor(n.feature) : undefined;
      if (g) return g;
    }
    return undefined;
  }

  /** Far level of detail: one coloured slab per tile, with a bump for full bloom. */
  /** #919: the laid grass styles' paintings in the chunk being built */
  private grassTops: GrassTopGeo = emptyGrassTopGeo();

  /** #919: a green square of laid grass in a painted style: the painting over its turf, in the turf's colours. */
  private grassTop(t: TileData, top: number) {
    // a laid grass style, or the grass a Keeper's patch on natural ground comes back as (RestoredGround)
    const s = laidGrassStyle(t);
    if (!s) return;
    if (!grassPaintsNow(this.role, t.tr)) return;
    const peek = (x: number, z: number) => this.sim.grid.peek(t.roofId, x, z);
    addGrassTop(this.grassTops, s, t, top + TURF_LIFT + GRASS_TOP_LIFT, grassCells(peek), (x, z) => turfAt(this.ctx, t, x, z));
  }

  /** #919: does `n` draw as plain dead ground like `t` (so their tops blend at a shared corner)? */
  private plainDead(n: TileData, t: TileData): boolean {
    const f = n.feature ?? 'lawn';
    return n.ground === 'polluted' && !n.blocked && !n.laid && !n.occupantId && f !== 'water' && f !== 'paving' && f !== 'road' && (n.level ?? 0) === (t.level ?? 0) && !paintedDead(n);
  }

  private farTile(b: Sink, t: TileData, h: number) {
    this.sink = b;
    this.cutNow = undefined; // far off, ground stays square
    const floor = this.propFloor(t);
    if (floor) {
      this.drawPropFloor(b, floor, h);
      return;
    }
    const f = t.feature ?? 'lawn';
    const dead = paintedDead(t) ?? DEAD[f] ?? DEAD.lawn;
    const stage = Math.max(1, Math.min(4, this.sim.water.bloomShown(t) || 1)); // E23.4.4: fades by low water
    // E21.4: the open sea stays sea zoomed out
    if (this.river(t) && t.feature === 'water') return this.slab(b, riverWet(this.sim, t.x, t.z) ? ALIVE.water : PALETTE.aqua.bed, [t.x+.5,h+.04-WATER.drop,t.z+.5],[1,.08,1]);
    if (f === 'water' && ((t.blocked && t.level !== undefined) || t.ground === 'restored')) {
      const coast = t.blocked ? !pondCell(t.x, t.z) : surfCell(t.x, t.z, this.sim.areas.map.gen);
      const bed = h + SLAB_TOP - WATER.drop - (coast ? WATER.seaDepth : WATER.pondDepth);
      return this.slab(b, coast ? tones.lagoon4 : tones.lagoon3, [t.x + .5, bed - .04, t.z + .5], [1, .08, 1]);
    }
    if (f === 'water' && t.level !== undefined && t.ground !== 'restored' && surfCell(t.x, t.z, this.sim.areas.map.gen)) return this.slab(b, PALETTE.ground.shallows[t.variant % PALETTE.ground.shallows.length], [t.x + 0.5, h + 0.04 - WATER.drop, t.z + 0.5], [1, 0.08, 1]);
    const laid = this.styleFor(t);
    const col = laid ? styleColour(laid) : t.blocked ? (this.level >= 4 && f !== 'building' ? PALETTE.stone.light : dead[0]) : t.ground === 'restored' ? (f === 'water' ? ALIVE.water : f === 'paving' ? this.slabTone(t) : f === 'road' ? PALETTE.paving.roadAlive : grassTone(stage, t.x, t.z)) : t.ground === 'polluted' ? (f === 'water' ? dead[t.variant % dead.length] : deadShade(dead, t, t.x + 0.5, t.z + 0.5)) : t.ground === 'growing' ? PALETTE.ground.growing : PALETTE.ground.prepared;
    this.slab(b, col, [t.x + 0.5, f === 'water' && !t.blocked ? h - WATER.drop : h, t.z + 0.5], [1, 0.16, 1]);
    // #919: far off, a lawn keeps its blended turf top too (one quad), so zoomed out it shows no grid either
    // (laid sand, soil or paving keeps its own colour: only lawn gets turf)
    if (t.ground === 'restored' && !t.blocked && !laid && f !== 'water' && f !== 'paving' && f !== 'road') turfTop(this.ctx, t, h + 0.08);
    // #919: and dead ground drifts across the squares
    else if (t.ground === 'polluted' && !t.blocked && !laid && f !== 'water' && !paintedDead(t)) deadTop(this.ctx, t, h + 0.08, dead, (n) => this.plainDead(n, t));
    // Phase 5 E16: stages stay apart zoomed out too: a colour patch for Blooming, a gold disc for Radiant.
    if (t.ground === 'restored' && !laid && f !== 'water' && f !== 'paving' && f !== 'road') {
      if (stage === 2) b.add('box', flowerAt(t.x, t.z), [t.x + 0.4, h + 0.085, t.z + 0.55], [0.34, 0.02, 0.3]);
      if (stage === 4) b.add('cylinder', PALETTE.flowers.radiantFar, [t.x + 0.5, h + 0.085, t.z + 0.5], [0.8, 0.02, 0.8]);
    }
    if (this.plotCells.has(`${t.x},${t.z}`)) return; // E19.1.5: the plot's own far look stands here
    if (this.addTree(t, h, 0)) {
      // A street tree starts 0.16 above the slab even in the distant mesh.
      if (this.sim.areas.map.gen === ISLAND_GEN && treeSpot(t, this.areaType, treeWorldOf(this.sim))?.planter)
        b.add('box', PALETTE.stone.warm, [t.x + 0.5, h + SLAB_TOP + 0.08, t.z + 0.5], [0.62, 0.16, 0.62]);
      return;
    }
    if (t.ground === 'restored' && this.sim.water.bloomShown(t) >= 3 && f !== 'water') this.fb.add(shrubGeo(t.variant, 0), t.x + 0.5, h + 0.08, t.z + 0.5, t.variant, 1);
  }

  // ───────────── trees (Phase 5) ─────────────

  /** The foliage builder of the chunk being built, and its area type (tree species follow it). */
  private fb = new FoliageBuilder();
  private areaType = 'park';
  /** Foliage triangles per loaded chunk (perf readout). */
  readonly treeTris = new Map<string, number>();
  /** Look 3.17: ground + prop triangles per loaded chunk (perf readout). */
  readonly groundTris = new Map<string, number>();
  /** Look 3: what the surface builders (Surfaces.ts) need for the chunk being built */
  private ctx!: DressCtx;
  /**
   * Look 3 × Look 6: the sink the tile being drawn goes into. The chunk's own builder takes everything; a transition
   * sink takes plain primitives only, so template props and blended turf (addGeo / quad) wait for the static rebuild
   * when the transition ends.
   */
  private sink: Sink = { add() {}, grey: 0 };
  private solidSink(): SolidSink {
    const b = this.sink;
    // #919: while the transition framework takes a tile's ground quads (`quadCap`), they go to its living surface
    const cap = this.quadCap;
    if (b instanceof MeshBuilder && cap) return { get grey() { return b.grey; }, add: (type, hex, p, sc, glow) => b.add(type, hex, p, sc, glow), addGeo: (g, x, y, z, r, s) => b.addGeo(g, x, y, z, r, s), quad: (p, cols, o) => cap(p, cols, o) };
    if (b instanceof MeshBuilder) return b;
    // area-wave edges (#135): rails and clutter go through the transition builder so they grow in with the ivy
    // #919: a transitioning tile's blended quads (turf top, fringe) go to the living surface through `quadCap`
    if (b instanceof TrMeshBuilder) return { get grey() { return b.grey; }, add: (type, hex, p, sc, glow) => b.add(type, hex, p, sc, glow), addGeo: (g, x, y, z, r, s) => b.addGeo(g, x, y, z, r, s), quad: (p, cols, o) => this.quadCap?.(p, cols, o) };
    return { get grey() { return b.grey; }, add: (type, hex, p, sc, glow) => b.add(type as 'box', hex, p, sc, glow), addGeo() {}, quad() {} };
  }

  /** #687: the drawn top of the tile being dressed (undefined between tiles, and for water and decks). */
  private fitNow?: GroundFit;
  /** #687: the foliage sink a tile's scatter goes through: each piece is moved in until its footprint is on the ground. */
  private readonly scatter = {
    add: (g: TreeGeo, x: number, y: number, z: number, rot: number, scale: number) => {
      if (this.fitNow) [x, z] = fitOnGround(this.fitNow, x, z, geoRadius(g) * scale);
      this.fb.add(g, x, y, z, rot, scale);
    },
  };
  /** #687: where a scattered piece of footprint radius `r` meant for (x, z) goes, so it stays on the tile's top. */
  private spot(x: number, z: number, r: number): [number, number] {
    return this.fitNow ? fitOnGround(this.fitNow, x, z, r) : [x, z];
  }
  /** #687: `spot` as a primitive's position, at height y. */
  private at(x: number, y: number, z: number, r: number): [number, number, number] {
    const [px, pz] = this.spot(x, z, r);
    return [px, y, pz];
  }

  /**
   * #687: a land tile's drawn top for `fitOnGround`: its square, the corners `landCuts` rounds off, and the sides
   * where the ground ends (water, a deck over water, or a lower terrace). Undefined for water and decks.
   */
  groundFit(t: TileData): GroundFit | undefined {
    if (t.feature === 'water' || this.overWater(t)) return undefined;
    const g = this.sim.grid;
    const top = t.level !== undefined ? levelY(t.level) : 0;
    const open = EDGE_DIRS.map(([dx, dz]) => {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      if (!n) return false;
      if (n.feature === 'water' || this.overWater(n)) return true;
      return t.level !== undefined && n.level !== undefined && levelY(n.level) < top - 1e-3;
    }) as GroundFit['open'];
    return { x0: t.x, z0: t.z, open, cut: this.landCuts(t) ?? [0, 0, 0, 0] };
  }

  /** Draws one tree at the tile's stage, with a continuous morph during bloom. */
  private addTree(t: TileData, h: number, lod: 0 | 1): boolean {
    if ((t.feature ?? 'lawn') === 'water') return false;
    const spot = treeSpot(t, this.areaType, treeWorldOf(this.sim)); // P7-E29: from the generated world
    if (!spot) return false;
    const stage = this.sim.trees.stage(t); // E23.4.4: trees fade with low water
    if (!stage) return false;
    const growth = this.treeBloom;
    if (growth?.outgoing) return true;
    // Look 3.7: close-up trees at near zoom on High; the single-clump version at mid zoom and below
    const tl: Lod = lod === 1 && this.band >= 2 && this.detail === 'high' ? (this.band === 3 ? 3 : 2) : lod;
    const geometry = (age: TreeStage) => treeGeo(spot.species, age, spot.variant, tl, spot.form);
    const x = t.x + 0.5;
    const y = h + 0.08 + (spot.planter ? 0.16 : 0);
    const z = t.z + 0.5;
    const mesh = geometry(stage);
    if (growth && !growth.reducedMotion) {
      const tr = growth.transition;
      // Low water can suppress some or all of the visible bloom stages.
      const start = tr.k === 'restore' ? (stage === 1 ? 0 : stage)
        : Math.min(stage, Math.max(1, (tr.from ?? t.bloom - 1) - (t.bloom - stage)));
      if (start < stage) {
        const from = Math.floor(start) as TreeStage | 0;
        const next = Math.max(1, Math.ceil(start)) as TreeStage;
        growth.mesh.addGeo(mesh, x, y, z, spot.rot, spot.scale, {
          stage, from: from ? geometry(from) : undefined, next: geometry(next), ageMix: start - from, t0: tr.t0, duration: tr.d,
        });
        return true;
      }
    }
    (growth?.staticFoliage ?? this.fb).add(mesh, x, y, z, spot.rot, spot.scale);
    return true;
  }

  /** Fills the tree template cache a few milliseconds per frame after load (no first-pan generation spike). */
  private warm: Generator<void> | undefined = (function* () {
    yield* warmFlora(); // Look 3: grass, flowers and shrubs first (every restored tile uses them)
    yield* warmTemplates();
    yield* warmGiants(); // giant trees: their own entities (GiantTrees), but the same slices
  })();
  private warmTrees() {
    if (!this.warm) return;
    const t0 = performance.now();
    while (performance.now() - t0 < 3) if (this.warm.next().done) return void (this.warm = undefined);
  }

  /** Dev/perf readout: foliage triangles in loaded chunks. */
  foliageTris(): number {
    let n = 0;
    for (const k of this.views.keys()) n += this.treeTris.get(k) ?? 0;
    return n;
  }

  /** City 16: the planned road network of the chunk being built (ground generation 4+), for road pieces. */
  private roads?: RoadPlan;

  /**
   * City 16.6: a road tile's kerbs, markings and bridge, from its piece (so they follow the real road shape and
   * flow through junctions and across chunk borders). Kerbs on every side without road; a dashed centre line
   * between a street's two lanes on straights; an arterial's double centre line and edge lines; nothing painted in
   * junctions and corners. Lanes are paving, not road, so they never get here. Dead roads keep worn markings.
   */
  private roadMarks(b: Sink, p: RoadPiece, t: TileData, x: number, z: number, top: number, alive: boolean) {
    const y = top + 0.004;
    if (p.bridge) {
      b.add('box', alive ? PALETTE.paving.bridgeDeck : PALETTE.paving.bridgeDeckDead, [x, top + 0.02, z], [1, 0.05, 1]);
      for (const [dx, dz, bit] of ROAD_SIDES) {
        if (p.mask & bit) continue;
        b.add('box', PALETTE.paving.bridgeRail, [x + dx * 0.46, top + 0.16, z + dz * 0.46], [dx ? 0.05 : 1, 0.06, dz ? 0.05 : 1]);
        for (const k of [-0.4, 0, 0.4]) b.add('box', PALETTE.paving.bridgeRail, [x + (dx ? dx * 0.46 : k), top + 0.09, z + (dz ? dz * 0.46 : k)], [0.05, 0.14, 0.05]);
      }
      return;
    }
    for (const [dx, dz, bit] of ROAD_SIDES) {
      if (p.mask & bit) continue;
      b.add('box', alive ? PALETTE.paving.kerb : PALETTE.paving.kerbDead, [x + dx * 0.47, top + 0.02, z + dz * 0.47], [dx ? 0.06 : 1, 0.05, dz ? 0.06 : 1]);
    }
    if (p.kind !== 'straight') return;
    const worn = !alive && t.variant % 3 === 0; // dead roads lose a third of their paint
    if (worn) return;
    const alongX = (p.through & 3) === 3;
    // the two across-sides: lo (−z / −x) and hi (+z / +x)
    const lo = p.mask & (alongX ? 8 : 2);
    const hi = p.mask & (alongX ? 4 : 1);
    const at = (off: number, len: number, thick: number, col: string) =>
      b.add('box', col, alongX ? [x, y, z + off] : [x + off, y, z], alongX ? [len, 0.01, thick] : [thick, 0.01, len]);
    if (p.tier === 'arterial') {
      if (lo && hi) {
        at(-0.05, 1, 0.05, PALETTE.paving.roadLine);
        at(0.05, 1, 0.05, PALETTE.paving.roadLine);
      } else at(lo ? 0.36 : -0.36, 1, 0.05, PALETTE.paving.roadEdgeLine);
    } else if (hi && !lo && (alongX ? t.x : t.z) % 2 === 0) at(0.5, 0.5, 0.07, PALETTE.paving.roadLine); // dash on the shared seam
  }

  /** Look 3.17 budget readout: triangles in loaded chunks (ground + props, foliage) and the worst chunk. */
  detailStats() {
    let ground = 0, foliage = 0, worst = 0;
    for (const k of this.views.keys()) {
      const g = this.groundTris.get(k) ?? 0, f = this.treeTris.get(k) ?? 0;
      ground += g;
      foliage += f;
      worst = Math.max(worst, g + f);
    }
    return { chunks: this.views.size, ground, foliage, worstChunk: worst, band: this.band, tier: this.detail };
  }

  /** Look of the chunk being built: prop level 0–4, and whether it's the park. */
  private level = 0;
  /** E20.6 (#289): props look neglected until their area wakes (the park from its second stage). */
  private get neglected(): boolean {
    return this.level < 2;
  }
  private inPark = false;
  /** Phase 5 E16: the obstacle tile shown as this chunk's local landmark (cleared areas only). */
  private localMark?: string;

  /**
   * Phase 5 E16: a small local landmark on an obstacle cell (never a build cell), by area type: a flower arch on
   * streets and rooftops, an ivy statue in plazas, a topiary in markets, a lantern post with a hanging basket by
   * canals, a spouting basin at reservoirs, a mushroom ring in groves. Meshy hook: these are candidates for the
   * "edge clutter" / obstacle set in docs/art/meshy-assets.md.
   */
  private landmark(b: Sink, x: number, y: number, z: number, variant: number) {
    const flower = PALETTE.flower[variant % PALETTE.flower.length];
    switch (this.areaType) {
      case 'plaza':
        b.add('box', PALETTE.stone.light, [x, y + 0.12, z], [0.5, 0.24, 0.5]);
        b.add('capsule', PALETTE.stone.white, [x, y + 0.5, z], [0.18, 0.2, 0.16]);
        b.add('sphere', PALETTE.stone.white, [x, y + 0.78, z], 0.16);
        b.add('sphere', PALETTE.leaf.ivy, [x + 0.12, y + 0.4, z + 0.1], [0.16, 0.3, 0.1]); // ivy
        b.add('sphere', flower, [x - 0.2, y + 0.26, z + 0.2], 0.1);
        break;
      case 'market':
        b.add('box', PALETTE.stone.warm, [x, y + 0.1, z], [0.4, 0.2, 0.4]);
        b.add('sphere', PALETTE.leaf.shrub[0], [x, y + 0.42, z], [0.38, 0.4, 0.38]);
        b.add('sphere', PALETTE.leaf.shrub[1], [x, y + 0.74, z], [0.26, 0.28, 0.26]);
        b.add('sphere', PALETTE.leaf.shrubTip, [x, y + 0.95, z], 0.14);
        break;
      case 'canal':
        b.add('cylinder', PALETTE.metal.dark, [x, y + 0.55, z], [0.06, 1.1, 0.06]);
        b.add('box', PALETTE.metal.dark, [x + 0.15, y + 1.08, z], [0.34, 0.03, 0.03]);
        b.add('sphere', PALETTE.flowers.radiantDisc, [x + 0.3, y + 0.98, z], 0.12);
        b.add('sphere', PALETTE.leaf.shrub[1], [x, y + 0.7, z], [0.3, 0.16, 0.3]); // hanging basket
        b.add('sphere', flower, [x + 0.08, y + 0.74, z + 0.08], 0.1);
        break;
      case 'reservoir':
        b.add('cylinder', PALETTE.stone.light, [x, y + 0.1, z], [0.7, 0.2, 0.7]);
        b.add('cylinder', PALETTE.water, [x, y + 0.2, z], [0.6, 0.02, 0.6]);
        b.add('cylinder', PALETTE.stone.light, [x, y + 0.35, z], [0.1, 0.4, 0.1]);
        b.add('sphere', PALETTE.aqua.pale, [x, y + 0.6, z], [0.14, 0.18, 0.14]);
        break;
      case 'grove':
        b.add('cylinder', PALETTE.wood.bark, [x, y + 0.1, z], [0.42, 0.2, 0.42]);
        b.add('sphere', PALETTE.leaf.light, [x, y + 0.21, z], [0.4, 0.06, 0.4]);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const mx = x + Math.cos(a) * 0.36;
          const mz = z + Math.sin(a) * 0.36;
          b.add('cylinder', PALETTE.props.mushroomStem, [mx, y + 0.05, mz], [0.04, 0.1, 0.04]);
          b.add('sphere', i % 2 ? PALETTE.props.mushroom : PALETTE.flowers.radiantFar, [mx, y + 0.11, mz], [0.12, 0.06, 0.12]);
        }
        break;
      default: {
        // a white flower arch
        for (const s of [-1, 1]) b.add('cylinder', PALETTE.stone.white, [x + s * 0.32, y + 0.4, z], [0.06, 0.8, 0.06]);
        b.add('box', PALETTE.stone.white, [x, y + 0.82, z], [0.74, 0.06, 0.1]);
        for (let i = 0; i < 7; i++) {
          const k = i / 6;
          const px = x - 0.32 + k * 0.64;
          const py = y + 0.3 + Math.sin(k * Math.PI) * 0.56;
          b.add('sphere', i % 2 ? PALETTE.leaf.shrub[1] : flower, [px, py, z], 0.13);
        }
      }
    }
  }

  // ───────────── Look 6.12: transition hooks ─────────────

  /** The transition framework (Game sets it). Without it, chunks build exactly as before Look 6. */
  transitions?: TransitionRenderer;
  /** E28.W01: the layer the water's surface draws in (its own, so the planar reflection leaves it out) */
  waterLayer?: number;
  /** E28 water: the rocks the chunk being built stands in the water */
  private rocks: WaterDisturber[] = [];
  /** E28.W04: the life in the water of the chunk being built */
  private life: LifeSpot[] = [];
  /** E28.W01: the open sea's surface height once a chunk of it is built (the planar reflection's plane) */
  seaY?: number;
  /** E28.W01: the water's clock (held still for reduced motion), read by Game for WaterSurface */
  waterTime = 0;
  private slabCap?: (hex: string, p: [number, number, number], s: [number, number, number]) => void;
  /** #919: see ChunkHost.quadCap */
  private quadCap?: (p: number[], cols: number[], overlay?: boolean) => void;
  /** #919: see ChunkHost.role */
  private role?: 'to' | 'from';

  /** E23.7.1: the fog sheets' tint by the time of day (unlit, so the light can't dim them): DayNight sets it */
  fogTint = new pc.Color(1, 1, 1);
  private fogTintBuilt = new pc.Color(1, 1, 1);
  /**
   * One material for every chunk's fog sheet: a material per chunk made each new chunk look up its shader variant
   * afresh (hashing the custom chunk's whole source), a burst of ~350 ms the first time the map showed the far city.
   * Each sheet keeps its own fade and receding front as parameters on its mesh instance.
   */
  private fogShared?: pc.StandardMaterial;

  /** E23.7.1: applies `fogTint` to every fog sheet when it changes (and to new sheets as they're built). */
  tintFog(force = false) {
    const t = this.fogTint;
    const b = this.fogTintBuilt;
    if (!force && Math.abs(t.r - b.r) + Math.abs(t.g - b.g) + Math.abs(t.b - b.b) < 0.004) return;
    b.copy(t);
    const m = this.fogShared;
    if (m) {
      m.emissive = new pc.Color(t.r, t.g, t.b);
      m.update();
    }
  }

  /** Look 6.18: pushes each fogged chunk's receding front (if its area is clearing) to its fog material. */
  private fogFronts() {
    const tr = this.transitions!;
    for (const v of this.views.values()) {
      if (!v.fogMat) continue;
      const a = v.fogHold ? this.sim.areas.map.areasInChunk(v.cx, v.cz).find((id) => tr.waving(id)) : undefined;
      const f = a ? tr.fogFront(a) : undefined;
      fogSheet(v)?.setParameter('uFogFront', f ?? [0, 0, 0, 0]);
      if (v.fogHold && !a) {
        v.fogHold = false;
        v.fogDirty = true;
      }
    }
  }

  /** A tile's ground slab: drawn by the living surface when transitions are on, else straight into the chunk. */
  private slab(b: Sink, hex: string, p: [number, number, number], s: [number, number, number]) {
    if (this.slabCap) this.slabCap(hex, p, s);
    else this.slabInto(b, hex, p, s);
  }

  /** E23.13: the tile being drawn, and the radius of each of its corners (CORNERS order) rounded off into water. */
  private cutNow?: { x: number; z: number; r: number[] };

  /**
   * E23.13: a tile's ground slab into `sink`. Where the tile pokes out into water (water on both sides of a corner and
   * across it), that corner is rounded off: the slab is laid as a cross of boxes with a smooth disc in each rounded
   * corner (a hair lower, so where it runs under the boxes they win), and square pieces in the others.
   */
  private slabInto(sink: Sink, hex: string, p: [number, number, number], s: [number, number, number]) {
    const c = this.cutNow;
    // A fillet requires water on both sides, so an adjacent level land
    // tile always covers the full shared edge, even if its far corner curves.
    let mask = 0;
    if (s[0] === 1 && s[2] === 1 && s[1] === 0.16 && PALETTE.beachSand.includes(hex)) {
      const x = p[0] - 0.5, z = p[2] - 0.5;
      const tile = this.sim.grid.peek(GROUND, x, z);
      if (tile) EDGE_DIRS.forEach(([dx, dz], i) => {
        const n = this.sim.grid.peek(GROUND, x + dx, z + dz);
        if (n && n.level === tile.level && !n.ramp && !this.bankless(n))
          mask |= 1 << i;
      });
    }
    if (!c || s[0] !== 1 || s[2] !== 1 || p[0] !== c.x + 0.5 || p[2] !== c.z + 0.5) return sink.add('box', hex, p, s, 0, mask);
    const R = WATER.fillet;
    const [x, y, z] = p;
    sink.add('box', hex, p, [1, s[1], 1 - 2 * R], 0, mask & 3);
    sink.add('box', hex, [x, y, z - 0.5 + R / 2], [1 - 2 * R, s[1], R], 0, mask & 8);
    sink.add('box', hex, [x, y, z + 0.5 - R / 2], [1 - 2 * R, s[1], R], 0, mask & 4);
    CORNERS.forEach(([sx, sz], i) => {
      if (c.r[i]) sink.add('disc', hex, [x + sx * (0.5 - R), y - 0.001, z + sz * (0.5 - R)], [2 * R, s[1], 2 * R]);
      else sink.add('box', hex, [x + sx * (0.5 - R / 2), y, z + sz * (0.5 - R / 2)], [R, s[1], R], 0, mask & ((sx > 0 ? 1 : 2) | (sz > 0 ? 4 : 8)));
    });
  }

  /**
   * E23.13: the radius of each corner of a land tile (CORNERS order) that pokes out into water, rounded off as a
   * pool's inside corners are (water on both sides of the corner and across it, at the same level). Undefined when
   * none is (and for water, decks over water, ramps and raised paving, which keep their square shapes).
   */
  private landCuts(t: TileData): number[] | undefined {
    if (t.feature === 'water' || t.ramp || this.overWater(t) || this.raisedPaving(t)) return undefined;
    const g = this.sim.grid;
    const wet = (dx: number, dz: number) => {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      return !!n && n.level === t.level && this.bankless(n);
    };
    const r = CORNERS.map(([sx, sz]) => (wet(sx, 0) && wet(0, sz) && wet(sx, sz) ? WATER.fillet : 0));
    return r.some((k) => k) ? r : undefined;
  }

  /** E23.13: a land tile's outline, closed, its corners rounded where `landCuts` says (round the tile in CORNERS order). */
  private cutRing(t: TileData, cut: number[]): [number, number][] {
    const ring: [number, number][] = [];
    CORNERS.forEach(([sx, sz], i) => {
      const cx = t.x + 0.5 + sx * 0.5;
      const cz = t.z + 0.5 + sz * 0.5;
      if (!cut[i]) {
        ring.push([cx, cz]);
        return;
      }
      // the arc runs from the corner's x edge round to its z edge: going round in CORNERS order, the even corners are
      // reached along their x edge, the odd ones along their z edge
      const arc = this.arc(cx, cz, sx, sz, cut[i]);
      ring.push(...(i % 2 ? arc.reverse() : arc));
    });
    ring.push(ring[0]);
    return ring;
  }

  /**
   * E23.13: under each rounded corner of a land tile, the water it opens onto: a corner square of the water across
   * the corner (its slab, a clear pool's surface, or a dead pond's silt).
   */
  private cutWater(b: MeshBuilder, t: TileData, th: number, cut: number[], pool: PoolGeo, gtex: GroundTexGeo[]) {
    const g = this.sim.grid;
    const keep = b.grey;
    CORNERS.forEach(([sx, sz], i) => {
      const R = cut[i];
      const n = R ? g.peek(t.roofId, t.x + sx, t.z + sz) : undefined;
      if (!n) return;
      const x0 = sx > 0 ? t.x + 1 - R : t.x;
      const z0 = sz > 0 ? t.z + 1 - R : t.z;
      const surf = th + 0.08 - WATER.drop;
      b.grey = this.greyOf(n);
      b.add('box', this.waterHex(n), [x0 + R / 2, surf - 0.04, z0 + R / 2], [R, 0.08, R]);
      const sq: [number, number][] = [[x0, z0], [x0 + R, z0], [x0 + R, z0 + R], [x0, z0 + R]];
      if (this.isWater(n) && this.siltBed(n)) {
        const k = Math.round(255 * (1 - 0.3 * b.grey));
        addGroundFan(gtex[GROUND_TEXTURES.indexOf('silt-bed')], 'silt-bed', sq[0], sq.slice(1), surf + 0.002, [k, k, k]);
      }
      // E28.W01: the water's surface carries on into the corner, right up to the rounded bank
      const st = this.fog !== 'hidden' ? this.waterState(n) : undefined;
      if (st) {
        // the same distance search, cap and per-point clarity as the water tiles' own surface, so the two agree
        // wherever they meet
        const reach = waterReach();
        const land = this.landAround(n, reach);
        const plain = bare(land);
        const base = pool.pos.length / 3;
        for (const [px, pz] of sq) {
          pool.pos.push(px, surf + 0.003, pz);
          const d = Math.min(reach, waterDistance(px, pz, land));
          const q = this.waterStateAt(t, px, pz, st);
          pool.col.push(...encodeWater(d, q.to, q.from, Math.min(reach, waterDistance(px, pz, plain)) - d));
          pool.tr.push(q.t0, q.d);
        }
        pool.idx.push(base, base + 3, base + 1, base + 1, base + 3, base + 2);
      }
    });
    b.grey = keep;
  }

  /** E23.13: the colour a water tile's slab is drawn in (as `tile` and `waterTile` draw it). */
  private waterHex(n: TileData): string {
    const v = n.variant;
    if (this.overWater(n) || (n.blocked && !pondCell(n.x, n.z))) {
      const sea = shallowSea(n.x, n.z, this.sim.areas.map.gen) || (n.level !== undefined && (regionWater(n.x, n.z) || onJetty(n.x, n.z)) && inSurfBand(n.x, n.z)) ? PALETTE.ground.shallows : PALETTE.ground.sea;
      return sea[v % sea.length];
    }
    if (n.level !== undefined && n.ground !== 'restored' && surfCell(n.x, n.z, this.sim.areas.map.gen)) return PALETTE.ground.shallows[v % PALETTE.ground.shallows.length];
    return n.ground === 'restored' || this.livePond(n) ? ALIVE.water : n.ground === 'polluted' ? PALETTE.aqua.bed : PALETTE.ground.wetSoil;
  }

  private treeBloom?: TreeBloom;

  /** Trees growing into a stage they reached by age (TreeGrowth), by tile id: the stage they grew from, and when. */
  private treeGrows = new Map<string, { from: number; t0: number }>();

  /** A tree grew a stage as it aged: it grows into it on screen over a few seconds (a step down just redraws). */
  treeGrew(t: TileData, from: number, to: number) {
    if (from >= 1 && to > from) this.treeGrows.set(t.id, { from, t0: this.sim.time });
    this.markTile(t);
  }

  private treeGrowOf(t: TileData): TileTransition | undefined {
    const g = this.treeGrows.get(t.id);
    if (!g) return undefined;
    if (this.sim.time > g.t0 + TREE_GROWTH.morph) {
      this.treeGrows.delete(t.id);
      return undefined;
    }
    const stage = this.sim.trees.stage(t) ?? 0;
    // addTree grows a bloom transition from `from - (bloom - stage)`: start from the stage it grew from
    return { k: 'bloom', t0: g.t0, d: TREE_GROWTH.morph, from: g.from + ((t.bloom || 1) - stage) };
  }

  private readonly host: ChunkHost = (() => {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return {
      tile: (sink: Sink, t: TileData, h: number) => self.tile(sink, t, h),
      far: (sink: Sink, t: TileData, h: number) => self.farTile(sink, t, h),
      setFoliage: (f: GeoSink | undefined) => {
        self.fb = (f ?? self.chunkFb) as FoliageBuilder;
      },
      edges: (sink: Sink, t: TileData, h: number) => {
        self.sink = sink;
        areaEdges(self.ctx, t, h + 0.08);
      },
      withLevel: (level: number, fn: () => void) => {
        const old = self.level;
        self.level = level;
        fn();
        self.level = old;
      },
      set treeBloom(growth: TreeBloom | undefined) {
        self.treeBloom = growth;
      },
      get slabCap() {
        return self.slabCap;
      },
      slab: (sink: Sink, hex: string, p: [number, number, number], s: [number, number, number]) => self.slabInto(sink, hex, p, s),
      treeGrow: (t: TileData) => self.treeGrowOf(t),
      green: (t: TileData) => self.green(t),
      set slabCap(v) {
        self.slabCap = v;
      },
      get quadCap() {
        return self.quadCap;
      },
      set quadCap(v) {
        self.quadCap = v;
      },
      get role() {
        return self.role;
      },
      set role(v) {
        self.role = v;
      },
    };
  })();
  private chunkFb = new FoliageBuilder();

  private tile(b: Sink, t: TileData, h: number) {
    const keep = this.fitNow;
    this.fitNow = this.groundFit(t);
    try {
      this.dressTile(b, t, h);
    } finally {
      this.fitNow = keep;
    }
  }

  /** A dead court and its restored planting share the same footprint and transition sinks. */
  private dressCourt(t: TileData, y: number, style: SurfaceStyle) {
    const near = this.ctx.lod === 2;
    const dx = (dhash(t.x, t.z, 901) - 0.5) * 0.58;
    const dz = (dhash(t.x, t.z, 902) - 0.5) * 0.58;
    const x = t.x + 0.5, z = t.z + 0.5;
    const a = t.variant * 2.4;
    const k = dhash(t.x, t.z, 903);
    if (near) this.fb.add(turfGeo(2, t.variant, 1), x, y, z, 0, 0.95);
    if (k < this.ctx.dens * 0.31 && !t.occupantId && !t.laid && !t.ramp && !this.sim.decay.wilting(t)) {
      this.fb.add(leafyShrubGeo(t.variant, near ? 1 : 0, true), x + dx * 0.5, y, z + dz * 0.5, a, 0.88 + k);
      if (near) this.fb.add(leafyShrubGeo(t.variant + 2, 0, false), x - dx, y, z - dz, a + 1.3, 0.6);
    }
    else if (k < this.ctx.dens * 0.8) {
      const sp = style.id === 'clover-lawn' ? 'daisy' : 'lavender';
      this.fb.add(flowerGeo(sp, t.variant, true, t.variant, near ? 2 : 0), x + dx, y, z + dz, a, 1.15);
      if (near) this.fb.add(gardenSprayGeo(t.variant), x - dx, y, z - dz, a, 0.85);
    }
  }

  private derelictBed(b: Sink, t: TileData, y: number, parking: boolean) {
    const x = t.x + 0.5, z = t.z + 0.5;
    const k = dhash(t.x, t.z, 903);
    if (parking) {
      // Worn paint, two tiles per bay, with chipped wheel stops on the closed end.
      const row = t.z & 3;
      if (row !== 3 && !(t.x & 1)) b.add('box', PALETTE.paving.roadLine, [x - 0.43, y, z], [0.072, 0.009, 0.72 + k * 0.27]);
      if (row === 0) {
        b.add('box', PALETTE.paving.roadLine, [x, y, z - 0.42], [0.96, 0.009, 0.072]);
        if ((t.x & 1) && k > 0.15) b.add('box', PALETTE.stone.grey, [x - 0.32, y + 0.05, z - 0.13], [0.89, 0.1, 0.16]);
      }
    } else if (k < 0.135) {
      this.fb.add(snagGeo(t.variant), x, y, z, t.variant * 2.4, 0.75 + k * 3);
    }
    if (k < 0.52) this.fb.add(grassGeo(0, t.variant, 1), x + 0.23, y, z - 0.16, t.variant, 1.3);
  }

  private dressTile(b: Sink, t: TileData, h: number) {
    this.sink = b;
    const cut = this.landCuts(t);
    this.cutNow = cut && { x: t.x, z: t.z, r: cut };
    const x = t.x + 0.5;
    const z = t.z + 0.5;
    const f = t.feature ?? 'lawn';
    const r = new VRng(t.variant * 7919 + 13);
    const dead = paintedDead(t) ?? DEAD[f] ?? DEAD.lawn;
    // E21.26: the Landing's jetty: its model (once it lands) from the first plank, else procedural planks on posts
    if (t.level !== undefined && onJetty(t.x, t.z)) {
      const J = LANDING.jetty;
      const model = oldCityModel('jetty');
      if (model === 'jetty') {
        // the model (8 m long along +X, 5.2 m wide, 4.2 m from its posts' feet to the deck) at half size, turned along
        // the jetty (its end rail out to sea), deck at the beach
        const sc = J.d / 8;
        // water under the planks: the shallow surf where the jetty starts, open sea further out
        const under = surfCell(t.x, t.z, this.sim.areas.map.gen) || !seaCell(t.x, t.z + 1, this.sim.areas.map.gen) ? PALETTE.ground.shallows : PALETTE.ground.sea;
        this.slab(b, under[t.variant % under.length], [x, h + 0.04 - WATER.drop, z], [1, 0.08, 1]);
        // its deck is 1.7 m up the model (the rope posts rise above it), so that height goes at the beach, not the top
        if (t.x === J.x && t.z === J.z) {
          // (its solids are its rope posts and ropes, not its whole bounds: a look over the planks is clear)
          const sink = SOLID_SINK.current;
          try {
            SOLID_SINK.current = undefined;
            this.batch?.add('jetty', J.x + J.w / 2, h + 0.08 - JETTY_DECK * sc, J.z + J.d / 2, LANDING.jettyYaw, sc, sc, sc);
          } finally {
            SOLID_SINK.current = sink;
          }
          for (const box of jettySolids(h + 0.08)) sink?.box(box);
        }
        this.deckMeetsWater(b, t, h, jettyPosts(true), jettyLandEnd(true), h + 0.08);
        this.feedJetty(t, true);
        return;
      }
      const sea = PALETTE.ground.sea;
      this.slab(b, sea[t.variant % sea.length], [x, h + 0.04 - WATER.drop, z], [1, 0.08, 1]);
      for (let i = 0; i < 4; i++) b.add('box', i % 2 ? PALETTE.wood.mid : PALETTE.wood.dark, [x, h + 0.06, z - 0.375 + i * 0.25], [0.98, 0.05, 0.22]);
      if (t.x === J.x || t.x === J.x + J.w - 1) b.add('cylinder', PALETTE.wood.deep, [t.x === J.x ? x - 0.42 : x + 0.42, h - 0.25, z], [0.09, 0.7, 0.09]);
      this.deckMeetsWater(b, t, h, jettyPosts(false), jettyLandEnd(false), h + 0.085);
      this.feedJetty(t, false);
      return;
    }
    // E23.13: a gate or bridge standing on a canal keeps the canal under it: the water, then the barricade on it while
    // it's shut, or a plank boardwalk across once it's open (planks run along the canal, so you walk across them)
    if (t.feature === 'obstacle' && this.overWater(t)) {
      const sea = this.river(t) && !riverWet(this.sim, t.x, t.z) ? [PALETTE.aqua.bed] : PALETTE.ground.sea;
      this.slab(b, sea[t.variant % sea.length], [x, h + 0.04 - WATER.drop, z], [1, 0.08, 1]);
      this.feedPlankBridge(t);
      if (t.blocked && t.prop && this.oldCityProp(b, t, x, h + 0.08, z)) return;
      for (let i = 0; i < 4; i++) b.add('box', i % 2 ? PALETTE.wood.mid : PALETTE.wood.dark, [x - 0.375 + i * 0.25, h + 0.06, z], [0.22, 0.05, 0.98]);
      b.add('cylinder', PALETTE.wood.deep, [x, h - 0.25, t.z % 2 ? z + 0.42 : z - 0.42], [0.09, 0.7, 0.09]);
      this.plankBridge(b, t, h);
      return;
    }
    // E23.8.3.1: the Long Causeway's broken middle: its low deck under the sea, a few deck stones breaking the surface,
    // until the Great Bloom raises it (then it draws as the road it is)
    if ((t.blocked || this.causewayHeld) && t.prop === 'causeway-broken') {
      const sea = PALETTE.ground.sea;
      this.slab(b, sea[t.variant % sea.length], [x, h + 0.04 - WATER.drop, z], [1, 0.08, 1]);
      if (t.variant % 3 === 0) b.add('box', PALETTE.stone.light, [x + r.range(-0.25, 0.25), h + 0.02 - WATER.drop, z + r.range(-0.25, 0.25)], [r.range(0.3, 0.55), 0.16, r.range(0.25, 0.45)]);
      if (t.variant % 4 === 1) b.add('box', PALETTE.paving.grout, [x + r.range(-0.3, 0.3), h - WATER.drop, z + r.range(-0.3, 0.3)], [0.3, 0.1, 0.24]);
      return;
    }
    // a natural pond in a region (the Cistern's): a pool, with banks, not open water
    if (f === 'water' && t.blocked && (pondCell(t.x, t.z) || this.river(t))) return this.waterTile(b, t, h, x, z, r);
    // E21.4: the Old City's open sea: deep water, never restored
    if (t.blocked && f === 'water') {
      // E23.13: the bay's ragged shallow shelf, and a canal where it runs out through the surf, are the shallows' colour
      const shelf = shallowSea(t.x, t.z, this.sim.areas.map.gen) || (t.level !== undefined && regionWater(t.x, t.z) && inSurfBand(t.x, t.z));
      // (E28.W01: no foam dashes on it any more: the water's surface draws its own glints, following the ripples)
      if (shelf)
        this.waterBed(b, t, h + SLAB_TOP - WATER.drop, true);
      else this.slab(b, tones.lagoon4, [x, h + .04 - WATER.drop - WATER.seaDepth, z], [1, .08, 1]);
      return;
    }
    if (t.blocked) {
      const floor = this.propFloor(t);
      const lift = floor ? this.drawPropFloor(b, floor, h) : 0;
      if (!floor) this.slab(b, dead[t.variant % dead.length], [x, h, z], [1, .16, 1]);
      if (floor && t.prop === 'bench' && this.ctx.lod && !floor.laid && !this.styleFor(floor) &&
          floor.feature !== 'road' && floor.feature !== 'sand') {
        // Smaller overlapping patches under the rails, shorter still at the front edge of the seat.
        const stage = Math.max(1, Math.min(4, floor.bloom));
        const layers = this.detail === 'high' ? 3 : this.detail === 'medium' ? 2 : 1;
        for (let k = 0; k < layers; k++)
          for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
            const feet = dz > 0;
            this.fb.add(turfGeo(feet ? 1 : stage, t.variant + k + dx + 2 * dz, this.ctx.lod),
              x + dx * .25, h + SLAB_TOP, z + dz * .25, k * Math.PI / 2, .51);
          }
        for (const dx of [-1, 1]) for (let i = 0; i < 6; i++)
          this.fb.add(grassGeo(stage, t.variant + i, 1), x + dx * (.38 + .07 * dhash(t.x, t.z, i)),
            h + SLAB_TOP, z - .42 + .16 * i, i * 2.4, 1.05);
      }
      const base = h + SLAB_TOP + lift;
      if (t.feature === 'building') return;
      if (t.prop && this.oldCityProp(b, t, x, base, z)) return; // E21: piles, barricades, the shed, Keepers
      if (t.id === this.localMark) this.landmark(b, x, base, z, t.variant);
      else if ((t.prop ?? 'stump') === 'stump' && dhash(t.x, t.z, 211) < 0.45) planterBed(this.ctx, t, this.level >= 3, x, z, base, 0.82, 0.82); // Look 3.9
      else this.prop(b, t.prop ?? 'stump', x, base, z, r);
      obstacleClutter(this.ctx, t, x, z, base); // Look 3.11
      return;
    }
    // #916: laid ground and restored city paving: the ground under it here (it shows where a corner is rounded off);
    // the surface itself is drawn over it by GroundSurface, the same on any ground
    const surface = this.styleFor(t);
    if (surface) {
      if (surface.type === 'grass' && !this.plotCells.has(`${t.x},${t.z}`))
        this.dressCourt(t, h + 0.08 + SURFACE_LIFT.grass, surface);
      if (b instanceof TrMeshBuilder && !t.laid) {
        // restored paving fading in through its transition: its colour, flat; the textured surface comes with the
        // rebuild when the transition ends
        this.slab(b, styleColour(surface), [x, h, z], [1, 0.16, 1]);
        return;
      }
      this.surfaceBase(b, t, h, x, z);
      if (!t.laid && !t.occupantId && t.ground === 'restored') {
        if (treeSpot(t, this.areaType, treeWorldOf(this.sim))?.planter) planterBed(this.ctx, t, true, x, z, h + 0.08 + SURFACE_LIFT[surface.type], 0.62, 0.62);
        this.addTree(t, h, 1);
      }
      return;
    }
    if (t.occupantId || this.plotCells.has(`${t.x},${t.z}`)) {
      this.slab(b, t.ground === 'restored' ? (t.feature === 'paving' ? this.slabTone(t) : grassTone(Math.max(1, this.sim.water.bloomShown(t) || 1), t.x, t.z)) : PALETTE.soil, [x, h, z], [1, 0.16, 1]);
      // #919: a machine on restored lawn stands on the same blended turf as the lawn round it, not on a flat square
      if (t.ground === 'restored' && t.occupantId && (t.feature ?? 'lawn') === 'lawn') turfTop(this.ctx, t, h + 0.08);
      return;
    }
    const top = h + 0.08;
    if (f === 'water') return this.waterTile(b, t, h, x, z, r);
    switch (t.ground) {
      case 'polluted': {
        // #919: dead ground's colour drifts over the ground in world space, not one shade per square
        const shade = deadShade(dead, t, x, z);
        const bed = derelictCourt(t);
        if (bed) {
          this.slab(b, bed === 'parking' ? PALETTE.stone.dark : shade, [x, h, z], [1, 0.16, 1]);
          this.derelictBed(b, t, top + 0.008, bed === 'parking');
          break;
        }
        if (f === 'paving' && !paintedDead(t)) {
          // Look 3.2: cracked slabs with weeds in the gaps (scrubbed lighter once the park is swept)
          paving(this.ctx, t, false, x, z, h, this.inPark && this.level >= 1);
          if (!(this.inPark && this.level >= 1) && this.inPark) for (let i = 0; i < 2; i++) b.add('sphere', [PALETTE.soilDark, PALETTE.soil][i], this.at(x + r.range(-0.35, 0.35), top + 0.04, z + r.range(-0.35, 0.35), 0.07), [0.14, 0.025, 0.09]);
          break;
        }
        if (paintedDead(t)) {
          // Painted ground (GroundTex) lies on top: this slab only gives it sides where it meets lower ground. No
          // drawn cracks or dirt patches (the painting has them); a few dry tufts and leaves stand on it.
          this.slab(b, shade, [x, h, z], [1, 0.16, 1]);
          if (f === 'litter') for (let i = 0; i < 2; i++) b.add('sphere', PALETTE.ground.leafLitter[i % 3], this.at(x + r.range(-0.35, 0.35), top + 0.016, z + r.range(-0.35, 0.35), 0.08), [0.16, 0.03, 0.1]);
          if (f !== 'sand' && r.next() < (f === 'paving' ? 0.15 : 0.35)) this.scatter.add(grassGeo(0, t.variant + 1, 1), x + r.range(-0.3, 0.3), top, z + r.range(-0.3, 0.3), t.variant * 2, 1);
          if (t.variant % 7 === 0) this.scatter.add(grassGeo(0, t.variant + 1, 1), x + r.range(-0.3, 0.3), top, z + r.range(-0.3, 0.3), t.variant, 0.8);
          // P7-E30 hook (#758): the wasteland's cracks, broken path and derelict debris; a dead beach's litter
          if (!t.prop && !t.occupantId && !moveLandAt(t.x, t.z)) wasteland(this.solidSink(), t.x, t.z, top, f === 'sand' ? 'sand' : f === 'paving' ? 'paving' : 'earth');
          break;
        }
        this.slab(b, shade, [x, h, z], [1, 0.16, 1]);
        // #919: its top drifts across the squares (the slab's one colour shows only on its sides)
        if (f !== 'road') deadTop(this.ctx, t, top, dead, (n) => this.plainDead(n, t));
        if (f === 'road') {
          const piece = this.roads?.pieceAt(t.x, t.z);
          if (piece) this.roadMarks(b, piece, t, x, z, top, false);
          else if (t.variant % 3 === 0) b.add('box', PALETTE.paving.roadLine, [x, top + 0.004, z], [0.12, 0.01, 0.4]);
        } else if (this.inPark && this.level >= 1) {
          // Swept: the litter is gone, a few weeds remain.
          if (t.variant % 3 === 0) {
            const [gx, gz] = [x + r.range(-0.2, 0.2), z + r.range(-0.2, 0.2)];
            const w = r.range(0.2, 0.4);
            b.add('box', PALETTE.paving.grout, this.at(gx, top + 0.004, gz, w / 2), [w, 0.01, 0.03]);
          }
          if (r.next() < 0.5) this.scatter.add(grassGeo(0, t.variant, 1), x + r.range(-0.3, 0.3), top, z + r.range(-0.3, 0.3), t.variant, 1);
        } else {
          for (let i = 0; i < 1 + (t.variant % 2); i++) {
            const [kx, kz] = [x + r.range(-0.25, 0.25), z + r.range(-0.25, 0.25)];
            const w = r.range(0.3, 0.6);
            b.add('box', PALETTE.paving.crack, this.at(kx, top + 0.004, kz, w / 2), [w, 0.01, 0.035]);
          }
          // Look 2.6: weathered, not flat: a rust streak on hard ground, a dirt patch on soft ground (seeded).
          const wx = hash01(t.x, t.z, 91);
          if (wx < 0.22 && f === 'obstacle') {
            const len = 0.3 + hash01(t.x, t.z, 93) * 0.3;
            b.add('box', PALETTE.ground.rustStreak, this.at(x + (hash01(t.x, t.z, 92) - 0.5) * 0.5, top + 0.003, z, len / 2), [0.05, 0.008, len]);
          } else if (wx < 0.3) b.add('sphere', PALETTE.ground.dirt, this.at(x + (hash01(t.x, t.z, 94) - 0.5) * 0.4, top + 0.002, z + (hash01(t.x, t.z, 95) - 0.5) * 0.4, 0.18), [0.36, 0.02, 0.28]);
          if (r.next() < 0.6) this.scatter.add(grassGeo(0, t.variant + 1, 1), x + r.range(-0.3, 0.3), top, z + r.range(-0.3, 0.3), t.variant * 2, 1.1);
          // Leaf litter: groves always, the dilapidated park until its paths are swept.
          if (f === 'litter' || this.inPark) for (let i = 0; i < (this.inPark ? 2 + (t.variant % 3) : 3); i++) b.add('sphere', PALETTE.ground.leafLitter[i % 3], this.at(x + r.range(-0.35, 0.35), top + 0.01, z + r.range(-0.35, 0.35), 0.08), [0.16, 0.03, 0.1]);
        }
        break;
      }
      case 'prepared':
      case 'growing': {
        this.slab(b, t.ground === 'growing' ? PALETTE.ground.growing : PALETTE.ground.prepared, [x, h, z], [1, 0.16, 1]);
        const n = t.ground === 'growing' ? 5 : 3 + (t.variant % 3);
        for (let i = 0; i < n; i++) {
          const sx = x + r.range(-0.3, 0.3);
          const sz = z + r.range(-0.3, 0.3);
          if (t.ground === 'growing') this.scatter.add(grassGeo(1, t.variant + i, 1), sx, top, sz, i * 1.7, 0.8);
          else {
            const [mw, md] = [r.range(0.14, 0.26), r.range(0.12, 0.24)];
            b.add('sphere', PALETTE.moss, this.at(sx, top + 0.005, sz, Math.max(mw, md) / 2), [mw, 0.05, md]);
          }
        }
        break;
      }
      case 'restored': {
        this.restoredTile(b, t, h, x, z, top, f, r);
        break;
      }
    }
    // E23.2.2.3: a buried find the ripple revealed: a little mound of turned earth with a sprout, until dug up
    if (t.roofId === GROUND && this.sim.buried?.known(t.x, t.z)) {
      // (the mound moves as one: it is fitted by its widest part)
      const [mx, mz] = this.spot(x + 0.08, z - 0.06, 0.18);
      const [ox, oz] = [mx - x - 0.08, mz - z + 0.06];
      b.add('sphere', PALETTE.turnedEarth, [mx, top + 0.02, mz], [0.36, 0.11, 0.3]);
      b.add('sphere', PALETTE.turnedEarthDark, [x + 0.02 + ox, top + 0.06, z - 0.02 + oz], [0.18, 0.07, 0.15]);
      this.fb.add(grassGeo(2, t.variant, 1), x + 0.04 + ox, top + 0.06, z - 0.04 + oz, t.variant, 0.5);
    }
  }

  // ───────────── laid ground (#916) ─────────────

  /** The painted-ground meshes of the chunk being built (a surface's base can lay painted earth). */
  private gtexNow?: GroundTexGeo[];
  /**
   * Surfaces looked up during one build, by tile (a cell is asked about by its neighbours several times). Keyed by the
   * tile object, so a transition's old tile (a copy) is judged by its own state, not the live one's.
   */
  private surfMemo = new WeakMap<TileData, SurfaceStyle | null>();
  /** A ground cell by position (RestoredGround's verges look at the cells beside one). */
  private readonly peekGround = (x: number, z: number) => this.sim.grid.peek(GROUND, x, z);
  /**
   * Restored world paving (a street, a square's walks: not laid by the player, not a green place) comes back with moss,
   * grass and small flowers in its joints and along its edges: its dressing at RESTORED_DRESS times the usual.
   */
  private dressBoost(t: TileData): number {
    if (t.ground !== 'restored' || t.laid || t.feature !== 'paving') return 1;
    return this.styleFor(t)?.type === 'paving' ? RESTORED_DRESS : 1;
  }
  /** ChunkHost: will this tile come back green (a lawn, or a green place in restored paving)? */
  green(t: TileData): boolean {
    return (t.feature ?? 'lawn') === 'lawn' || !!restoredGreen({ ...t, ground: 'restored' }, this.peekGround);
  }

  /**
   * #916: the surface a tile wears (GroundSurface): a laid footpath's style on any ground, or restored city paving's.
   * Not under the fog, on the jetty or over water, nor roads (they keep their own look).
   */
  styleFor(t: TileData | undefined, cached = true): SurfaceStyle | undefined {
    if (!t || t.blocked || t.roofId !== GROUND) return undefined;
    const memo = cached ? this.surfMemo.get(t) : undefined;
    if (memo !== undefined) return memo ?? undefined;
    let s: SurfaceStyle | undefined;
    // the fog of the cell's own area (a neighbour may lie in another area's chunk)
    if (this.sim.areas.fog(this.sim.areas.map.areaOfCell(t.x, t.z)) === 'hidden' || this.overWater(t) || t.ramp) s = undefined;
    else if (t.laid) s = laidSurface(t);
    // restored ground by place (RestoredGround): Keeper patches, courtyards and verges turn green; the rest of the
    // world's paving keeps its region's stone (roads and sand only ever take a patch's green)
    else if (t.ground === 'restored' && (t.feature === 'paving' || t.feature === 'road' || t.feature === 'sand'))
      s = restoredGreen(t, this.peekGround) ?? (t.feature === 'paving' ? restoredSurface(t) : undefined);
    if (cached) this.surfMemo.set(t, s ?? null);
    return s;
  }

  /**
   * #916: draws a cell's part of the surface (its own top, or fills reaching into it from the squares beside it). A
   * surface is laid or restored ground and is never greyed, so its fills, lips and dressing take its full colour too,
   * whatever the grey of the open cell they are drawn from.
   */
  private surfaceCell(surf: SurfaceBuild, t: TileData, th: number, b: MeshBuilder, fb: FoliageBuilder, dress: SurfaceDress | undefined, dens: number) {
    const grey = b.grey;
    const fgrey = fb.grey;
    b.grey = fb.grey = 0;
    surf.cell(t.x, t.z, th + 0.08, 255, b, dress, dens);
    if (dress && this.inPark && this.level >= 3 && t.ground === 'restored' && t.feature === 'paving' &&
        !t.blocked && !t.laid && !t.occupantId && dhash(t.x, t.z, 908) < 0.55) {
      fb.add(petalDriftGeo(t.variant), t.x + 0.5, th + 0.084 + RESTORED_PATH_LIFT, t.z + 0.5, t.variant * Math.PI / 2, 1);
    }
    b.grey = grey;
    fb.grey = fgrey;
  }

  private flatWait = 0;
  /**
   * #916: chunks whose ground drew flat (every texture layer of its type was held) are rebuilt once a layer can be
   * had, looked at once a second.
   */
  private retryFlatSurfaces(dt: number) {
    this.flatWait += dt;
    if (this.flatWait < 1) return;
    this.flatWait = 0;
    let any = false;
    for (const v of this.views.values()) if (v.surfFlat) any = true;
    if (!any || !surfaceRoomForFlat()) return;
    for (const v of this.views.values()) if (v.surfFlat) v.dirty = true;
  }

  /**
   * #916: a tile whose ground is mid-transition and not laid (restored city paving fading in): the transition draws
   * it (its old slabs fading out, the new surface's colour fading in), so the chunk's static surface leaves it out
   * until the transition ends and the chunk is rebuilt.
   */
  private surfaceFading(t: TileData): boolean {
    return !t.laid && this.transitions?.fadeWindow(t) !== undefined;
  }

  /** What GroundSurface asks about the cells round the one it draws. */
  private surfaceCells(): SurfaceCells {
    const g = this.sim.grid;
    const at = (x: number, z: number) => g.peek(GROUND, x, z);
    return {
      patches: this.patchMemo,
      style: (x, z) => {
        const n = at(x, z);
        return n && this.surfaceFading(n) ? undefined : this.styleFor(n && (this.propFloor(n) ?? n));
      },
      open: (x, z) => {
        const n = at(x, z);
        if (!n || n.blocked || n.occupantId || n.ramp || this.styleFor(n) || this.overWater(n)) return false;
        const f = n.feature ?? 'lawn';
        return f === 'lawn' || f === 'litter' || f === 'clay' || f === 'sand';
      },
      level: (x, z) => at(x, z)?.level,
      lift: (x, z) => this.soilBedLift(at(x, z)),
    };
  }

  /**
   * #918 with #920: laid soil inside edging is a raised bed, its surface `bedHeight` above the ground (read through
   * `sim.edging` when the edging system is there; 0 without it). Only soil rises: edged paving stays at its own height.
   */
  private soilBedLift(t: TileData | undefined): number {
    if (!t || t.laid !== 'soil') return 0;
    const edging = (this.sim as { edging?: { bedHeight(x: number, z: number): number } }).edging;
    return edging?.bedHeight(t.x, t.z) ?? 0;
  }

  /** The pebbles, grass, moss and flowers along a surface's edge and in its joints. */
  private surfaceDress(b: MeshBuilder, fb: FoliageBuilder): SurfaceDress {
    return {
      pebble: (x, y, z, size, seed) => b.add('sphere', seed % 3 ? PALETTE.stone.pebble : PALETTE.stone.warm, [x, y + size * 0.25, z], [size, size * 0.55, size * 0.8]),
      tuft: (x, y, z, scale, seed) => fb.add(grassGeo(1, seed, 1), x, y, z, seed * 1.7, scale),
      moss: (x, y, z, seed) => b.add('sphere', PALETTE.moss, [x, y, z], [0.07 + (seed % 5) * 0.01, 0.012, 0.05 + (seed % 3) * 0.01]),
      flower: (x, y, z, seed) => fb.add(flowerGeo('wild', seed, true, seed, 1), x, y, z, seed * 0.7, 0.42),
    };
  }

  /**
   * The ground under a surface cell: what was there before it was laid (or lawn under restored paving), as plain as
   * the ground beside it: a green slab on restored ground, the dead colour (and the painted earth or sand in the Old
   * City) on dead ground. It shows only where the surface's corner is rounded off.
   */
  private surfaceBase(b: Sink, t: TileData, h: number, x: number, z: number) {
    const nat = t.laid ? (generateTile(this.sim.grid.seed, this.sim.grid.layer(GROUND)!, t.x, t.z)?.feature ?? 'lawn') : t.feature === 'sand' ? 'sand' : 'lawn';
    if (t.ground === 'restored') {
      // restored ground beside it is lawn (a beach's sand only by the sea): the same blended turf top as the lawn
      const stage = Math.max(1, Math.min(4, this.sim.water.bloomShown(t) || 1));
      const beach = nat === 'sand' && zoneOf(this.ctx, t.x, t.z) === 'beach';
      this.slab(b, beach ? PALETTE.beachSand[t.variant % 3] : grassTone(stage, t.x, t.z), [x, h, z], [1, 0.16, 1]);
      if (!beach) turfTop(this.ctx, t, h + 0.08);
      return;
    }
    const gt = t.level !== undefined ? groundTexFor(nat) : undefined;
    const dead = (gt ? PAINTED_DEAD[gt] : undefined) ?? DEAD[nat] ?? DEAD.lawn;
    this.slab(b, dead[t.variant % dead.length], [x, h, z], [1, 0.16, 1]);
    if (gt && this.gtexNow) {
      const k = Math.round(255 * (1 - 0.3 * b.grey));
      addGroundQuad(this.gtexNow[GROUND_TEXTURES.indexOf(gt)], gt, t.x, t.z, h + 0.086, [k, k, k]);
    }
  }

  // ───────────── curved paths ─────────────

  /** Paving a path can curve through: open, or under a landmark or machine (the plaza runs on under the fountain). */
  private isPath(t: TileData | undefined): t is TileData {
    return !!t && !t.blocked && t.feature === 'paving' && !derelictCourt(t) && !this.styleFor(t);
  }

  /** Soft ground a path curves against: open lawn, leaf litter or clay. */
  private isSoft(t: TileData | undefined): t is TileData {
    if (!t || t.blocked || t.occupantId) return false;
    const f = t.feature ?? 'lawn';
    return f === 'lawn' || f === 'litter' || f === 'clay' || !!derelictCourt(t);
  }

  /** The painted texture a tile's top wears now (dead, unoccupied Old City ground), if any. */
  private paintedTop(t: TileData | undefined): GroundTexName | undefined {
    if (this.styleFor(t)) return undefined; // #916: laid ground wears its own surface
    return t && t.level !== undefined && !t.occupantId && t.ground === 'polluted' && !this.overWater(t) ? this.paintedGround(t) : undefined;
  }

  /** Dead painted paving: it stands a little above the earth beside it. */
  private raisedPaving(t: TileData | undefined): boolean {
    return !!t && this.isPath(t) && this.paintedTop(t) === 'dead-paving';
  }

  /**
   * A dead paved tile's painted top, raised a little above the earth: rounded where a corner is cut back against
   * soft ground (as `pathCorners` cuts it), with a stone lip down every side and curve that meets lower ground and
   * a soft contact shadow painted on the earth beside the lip, so the paving reads as standing higher.
   */
  private pavedTop(b: MeshBuilder, t: TileData, h: number, gtex: GroundTexGeo[], k: number) {
    const g = this.sim.grid;
    const cx = t.x + 0.5;
    const cz = t.z + 0.5;
    const R = PATH_CURVE.radius;
    const yTop = h + 0.086 + PAVING_RAISE.lift;
    const yBot = h + 0.08;
    const at = (dx: number, dz: number) => g.peek(t.roofId, t.x + dx, t.z + dz);
    const level = (n: TileData | undefined) => !!n && n.level === t.level;
    const ring: [number, number][] = [];
    /** per ring segment (from its point to the next): the lower ground it meets, a curve or not; undefined: none */
    const low: ({ n?: TileData; curve: boolean } | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      const [sx, sz] = CORNERS[i];
      const xFirst = i % 2 === 0; // the ring runs from the x side round to the z side at this corner, or back
      const nx = at(sx, 0);
      const nz = at(0, sz);
      // (rounded only where both sides are at this height: over a drop the corner stays square, like the wall under it)
      if (this.isSoft(nx) && this.isSoft(nz) && level(nx) && level(nz)) {
        for (let j = 0; j < PATH_CURVE.arc; j++) {
          const a = ((xFirst ? j : PATH_CURVE.arc - j) / PATH_CURVE.arc) * (Math.PI / 2);
          ring.push([cx + sx * R * Math.cos(a), cz + sz * R * Math.sin(a)]);
          low.push({ n: nx, curve: true });
        }
        continue;
      }
      const side = (n: TileData | undefined) => (this.raisedPaving(n) && level(n) ? undefined : { n, curve: false });
      ring.push(xFirst ? [cx + sx * 0.5, cz] : [cx, cz + sz * 0.5]);
      low.push(side(xFirst ? nx : nz));
      ring.push([cx + sx * 0.5, cz + sz * 0.5]);
      low.push(side(xFirst ? nz : nx));
    }
    const geo = gtex[GROUND_TEXTURES.indexOf('dead-paving')];
    addGroundFan(geo, 'dead-paving', [cx, cz], [...ring, ring[0]], yTop, [k, k, k]);
    const dark = Math.round(k * PAVING_RAISE.dark);
    for (let i = 0; i < ring.length; i++) {
      const e = low[i];
      if (!e) continue;
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      // outward: away from the tile's centre
      let nx = q[1] - p[1];
      let nz = -(q[0] - p[0]);
      const len = Math.hypot(nx, nz) || 1;
      nx /= len;
      nz /= len;
      if (nx * ((p[0] + q[0]) / 2 - cx) + nz * ((p[1] + q[1]) / 2 - cz) < 0) [nx, nz] = [-nx, -nz];
      const N: V3 = [nx, 0, nz];
      b.tri(PALETTE.ground.pavingKerb, [p[0], yTop, p[1]], [q[0], yTop, q[1]], [q[0], yBot, q[1]], N);
      b.tri(PALETTE.ground.pavingKerb, [p[0], yTop, p[1]], [q[0], yBot, q[1]], [p[0], yBot, p[1]], N);
      // the lip's shadow on the painted earth beside it (level with this tile)
      const name = level(e.n) ? this.paintedTop(e.n) : undefined;
      if (!name || name === 'dead-paving') continue;
      const w = PAVING_RAISE.shadow;
      // along a curve the band fans out from the tile's centre, so its pieces meet without gaps
      const out = (pt: [number, number]): [number, number] => (e.curve ? [pt[0] + ((pt[0] - cx) / R) * w, pt[1] + ((pt[1] - cz) / R) * w] : [pt[0] + nx * w, pt[1] + nz * w]);
      addGroundStrip(gtex[GROUND_TEXTURES.indexOf(name)], name, [p, q], [out(p), out(q)], h + (e.curve ? 0.1 : 0.09), [dark, dark, dark], [k, k, k]);
    }
  }

  /**
   * Paths are laid on square tiles; this rounds them. Where a paved tile turns an outer corner against soft ground,
   * the corner is cut back to a quarter circle and the ground beyond grows into it; where soft ground sits in the
   * crook of a path, the paving fills its corner the same way. Stepped runs of tiles then read as one winding path
   * and a blocky disc as a round plaza. Each piece takes the colour of the tile it extends, at that tile's state,
   * and restored paving keeps its white border along the curve. Dead painted ground (GroundTex) carries its painting
   * on over the piece, so the corner blends into the tile it extends.
   */
  private pathCorners(b: MeshBuilder, t: TileData, h: number, gtex?: GroundTexGeo[]) {
    const paved = this.isPath(t);
    if (!paved && !this.isSoft(t)) return;
    const g = this.sim.grid;
    const R = PATH_CURVE.radius;
    const top = h + 0.08;
    const keep = b.grey;
    for (const [sx, sz] of CORNERS) {
      const nx = g.peek(t.roofId, t.x + sx, t.z);
      const nz = g.peek(t.roofId, t.x, t.z + sz);
      // both sides of the corner must be the other kind of ground, at this tile's height: where either side drops (a
      // terrace's wall, a step) the corner stays square, as the wall under it is (a curve on top would leave the
      // wall's square corner poking out under it)
      if (paved ? !this.isSoft(nx) || !this.isSoft(nz) : !this.isPath(nx) || !this.isPath(nz)) continue;
      if (nx!.level !== t.level || nz!.level !== t.level) continue;
      const from = nx!; // the tile whose ground spreads into this corner
      const alive = t.ground === 'restored' && from.ground === 'restored' && nz!.ground === 'restored';
      const cx = t.x + 0.5 + sx * 0.5;
      const cz = t.z + 0.5 + sz * 0.5;
      // centre of the quarter circle, and its rim from the x edge round to the z edge
      const ox = cx - sx * R;
      const oz = cz - sz * R;
      const rim = (rad: number): [number, number][] => {
        const out: [number, number][] = [];
        for (let i = 0; i <= PATH_CURVE.arc; i++) {
          const a = (i / PATH_CURVE.arc) * (Math.PI / 2);
          out.push([ox + sx * rad * Math.cos(a), oz + sz * rad * Math.sin(a)]);
        }
        return out;
      };
      // dead paving filling a corner stands as high as the paving it extends (its side is the stone lip)
      const raised = !paved && this.raisedPaving(from);
      const y = raised ? top + 0.002 + PAVING_RAISE.lift : top + (alive ? PATH_CURVE.lift : PATH_CURVE.liftDead);
      b.grey = this.greyOf(from);
      // #919: restored lawn filling a path's crook takes the blended turf's colour at that corner, as the turf beside it
      // shows it (the lawn's flat tone there made a lighter or darker triangle in the grass)
      const turf = !paved && !raised && from.ground === 'restored' && !from.blocked && (from.feature ?? 'lawn') === 'lawn';
      b.prism(raised ? PALETTE.ground.pavingKerb : turf ? srgbHex(turfAt(this.ctx, from, cx, cz)) : this.topColour(from), [cx, cz], rim(R), false, y, top - 0.02);
      // the same painted ground as the tile it extends (as `build` lays it over that tile's slab)
      const gt = gtex ? this.paintedTop(from) : undefined;
      if (gt) {
        const k = Math.round(255 * (1 - 0.3 * b.grey));
        addGroundFan(gtex![GROUND_TEXTURES.indexOf(gt)], gt, [cx, cz], rim(R), y + 0.004, paintTint(from, k));
      }
      // the lip's contact shadow on this tile's own earth, inside the curve
      const own = raised && gtex ? this.paintedTop(t) : undefined;
      if (own) {
        const k = Math.round(255 * (1 - 0.3 * keep));
        const d = Math.round(k * PAVING_RAISE.dark);
        addGroundStrip(gtex![GROUND_TEXTURES.indexOf(own)], own, rim(R), rim(R - PAVING_RAISE.shadow), top + 0.01, [d, d, d], [k, k, k]);
      }
      b.grey = keep;
      if (!alive) continue;
      // the white border follows the curve, on the paved side of it
      const w = PATH_CURVE.border;
      const inner = rim(paved ? R - w : R);
      const outer = rim(paved ? R : R + w);
      const yb = y + 0.012;
      for (let i = 0; i < PATH_CURVE.arc; i++) {
        const A: V3 = [inner[i][0], yb, inner[i][1]];
        const B: V3 = [outer[i][0], yb, outer[i][1]];
        const C: V3 = [outer[i + 1][0], yb, outer[i + 1][1]];
        const D: V3 = [inner[i + 1][0], yb, inner[i + 1][1]];
        b.tri(PALETTE.stone.bright, A, B, C, UP);
        b.tri(PALETTE.stone.bright, A, C, D, UP);
      }
    }
  }

  // ───────────── pools ─────────────

  /** Fog of the area being built (bank colours are greyed like the tile they copy). */
  private fog = 'cleared';

  /** Edited or interrupted pools retain the per-tile banks, as do canals. */
  private gardenPond(t: TileData) {
    if (t.level === undefined || t.feature !== 'water' || t.blocked) return;
    const p = pondAt(t.x, t.z);
    if (!p) return;
    for (let x = p.x; x < p.x + p.w; x++) for (let z = p.z; z < p.z + p.d; z++) {
      const n = this.sim.grid.peek(t.roofId, x, z);
      if (!this.isWater(n) || n.level !== t.level) return;
    }
    return p;
  }

  private gardenBank(b: MeshBuilder, fb: FoliageBuilder, t: TileData, h: number, p: Pond, far: boolean, gtex: GroundTexGeo[]) {
    const geo: BankGeo = { pos: [], nrm: [], col: [], idx: [] };
    const top = h + 0.08, water = top - WATER.drop + 0.003;
    const alive = this.poolAlive(t);
    const L = LOOK.shore;
    const colours = {
      top: lin(alive ? grassTone(2, t.x, t.z) : PAINTED_DEAD['dead-earth'][0]),
      bank: lin(L.earth), wet: lin(alive ? L.wet : PALETTE.soilDark), under: lin(L.bed),
    };
    for (const [dx, dz] of EDGE_DIRS) {
      if (pondAt(t.x + dx, t.z + dz) === p) continue;
      const first = geo.idx.length;
      const land = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
      const lawn = land && land.ground === 'restored' && (land.feature ?? 'lawn') === 'lawn';
      const edge = lawn ? (x: number, z: number) => turfAt(this.ctx, land, x, z) : undefined;
      const { outer, lip } = pondStrip(geo, p, t.x, t.z, dx, dz, top, water, colours, far ? 5 : POND_STEPS, edge);
      // Continue dry earth over the shelf so the old square boundary disappears.
      if (!far && land && this.paintedTop(land) === 'dead-earth') {
        const k = Math.round(255 * (1 - 0.3 * this.greyOf(land)));
        const shade = Math.round(k * 0.78);
        addGroundStrip(gtex[GROUND_TEXTURES.indexOf('dead-earth')], 'dead-earth', outer, lip, top + 0.006, [k, k, k], [shade, shade, shade]);
      }
      if (far || this.fog === 'hidden') continue;
      for (let i = 0; i < 5; i++) {
        const seed = (dx + 2 * dz) * 73 + i;
        const k = dhash(t.x, t.z, 519 + seed);
        const along = (i + 0.2 + 0.6 * k) / 5 - 0.5;
        const ax = t.x + 0.5 + dx * 0.5 - dz * along, az = t.z + 0.5 + dz * 0.5 + dx * along;
        const vx = p.x + p.w / 2 - ax, vz = p.z + p.d / 2 - az;
        const inset = -pondDistance(p, ax, az) * (i % 2 ? 0.35 : 0.88) / Math.hypot(vx, vz);
        const x = ax + vx * inset, z = az + vz * inset;
        const y = bankHeight(geo, [first, geo.idx.length], x, z);
        if (y === undefined) continue;
        // Break up the join to the lawn with bunches that straddle the lip.
        if (alive && (lawn || k < 0.5)) {
          const bx = ax + vx * inset * 0.14, bz = az + vz * inset * 0.14;
          fb.add(grassGeo(2, t.variant + i, 1), bx, top - 0.005, bz, 6.28 * k, 1.4);
          if (k < 0.38) fb.add(flowerGeo(i % 2 ? 'cosmos' : 'daisy', i, true, t.variant, 1), bx, top, bz, 5 * k, 1.1);
        }
        if (!(i % 2) && k < 0.58) {
          const size = 0.08 + 0.24 * k;
          b.add('sphere', i ? PALETTE.stone.pebble : PALETTE.stone.grey, [x, y, z], [size, size * 0.72, size * 0.89]);
          this.rocks.push({ x, z, r: size / 2 });
        } else if (alive && i === 2) fb.add(reedGeo(t.variant, 1), x, y, z, k * 6.28, 0.85 + k * 0.35);
        else if (alive && i % 2 && k < 0.65) fb.add(gardenSprayGeo(t.variant + i), x, y, z, k * 6.28, 0.78);
        else fb.add(grassGeo(alive ? 2 : 0, t.variant + i, 1), x, y, z, k * 6.28, 1.3);
      }
    }
    b.patch(geo);
  }

  /** A pool whose banks grow reeds and moss: restored, or a natural pond once its region is awake (cleared). */
  private river(t: TileData) {
    return this.sim.areas.map.gen === ISLAND_GEN && canal(t.x, t.z);
  }

  private poolAlive(t: TileData): boolean {
    if (this.river(t)) return riverWet(this.sim, t.x, t.z);
    return t.ground === 'restored' || (pondCell(t.x, t.z) && this.fog === 'cleared');
  }

  /** A pool tile: shallow water, or a region's natural pond (deep, but drawn as a pool). */
  private isWater(t: TileData | undefined): t is TileData {
    return !!t && !t.occupantId && t.feature === 'water' && (!t.blocked || pondCell(t.x, t.z) || this.river(t));
  }

  /**
   * E23.13: a neighbour a pool's bank never walls off: other water (surf, the open bay, a canal) or a deck standing
   * over water (the jetty, a canal's boardwalk bridge), which has water under it too.
   */
  private bankless(n: TileData): boolean {
    return n.feature === 'water' || this.overWater(n); // (isWater's pools and ponds are water too)
  }

  /** E23.13: a tile that stands over water and keeps the water drawn under it (the jetty; a gate or bridge on a canal). */
  private overWater(t: TileData): boolean {
    return t.level !== undefined && (onJetty(t.x, t.z) || (t.feature === 'obstacle' && regionWater(t.x, t.z)));
  }

  /**
   * E28.W03 (#696): the ground a wall's foot meets has water on it: live water (the sea, a canal, restored water; not
   * a pond, whose level falls and rises) or the Long Causeway's broken middle, its deck under the sea.
   */
  private standsInWater(n: TileData): boolean {
    return (this.liveWater(n) !== undefined && !pondCell(n.x, n.z)) || ((n.blocked || this.causewayHeld) && n.prop === 'causeway-broken');
  }

  /**
   * E28.W03 (#696): a wall's foot where it stands in water: a band darker with the wet from just under the surface up
   * to a line that wanders along the wall (`wetLine`), and a thin line of weed at the waterline. Both wrap the wall's
   * face (over its brick courses) and close round its corners like the wall's own stones. Not solid.
   */
  private wallWet(b: Sink, wx: number, wz: number, dx: number, dz: number, ground: number, alive: number, end0: number, end1: number) {
    const W = LOOK.wall;
    const B = LOOK.bridge.wall;
    const surf = ground + 0.08 - WATER.drop + 0.003;
    const ax = dz ? 1 : 0;
    const az = dx ? 1 : 0;
    const face = W.thick + 2 * (W.courseProud + 0.006);
    const reach = face / 2;
    const lines = wetLine(wx, wz, ax, az);
    const n = lines.length;
    this.unsolid(() => {
      for (let i = 0; i < n; i++) {
        const a0 = i / n - 0.5 - (i === 0 ? reach * end0 : 0);
        const a1 = (i + 1) / n - 0.5 + (i === n - 1 ? reach * end1 : 0);
        const tall = lines[i] + 0.03;
        const mid = (a0 + a1) / 2;
        b.add('box', B.wet[alive], [wx + ax * mid, surf - 0.03 + tall / 2, wz + az * mid], [dx ? face : a1 - a0, tall, dz ? face : a1 - a0]);
      }
      const a0 = -0.5 - reach * end0 - 0.004;
      const a1 = 0.5 + reach * end1 + 0.004;
      const mid = (a0 + a1) / 2;
      b.add('box', B.weed[alive], [wx + ax * mid, surf + B.weedHeight / 2 - 0.006, wz + az * mid], [dx ? face + 0.008 : a1 - a0, B.weedHeight, dz ? face + 0.008 : a1 - a0]);
    });
  }

  /** E28.W03: draws without telling the line of sight (small dressing that was never solid before). */
  private unsolid(draw: () => void) {
    const solids = SOLID_SINK.current;
    SOLID_SINK.current = undefined;
    try {
      draw();
    } finally {
      SOLID_SINK.current = solids;
    }
  }

  /** E28.W03: a post's wet sleeve where it stands in the water (`surf`: the surface), and its line of weed. Not solid. */
  private postSleeve(b: Sink, p: Post, surf: number) {
    const S = LOOK.bridge.sleeve;
    const d = 2 * (p.r + S.grow);
    b.add('cylinder', S.wet, [p.x, surf + (S.height - S.sink) / 2, p.z], [d, S.height + S.sink, d]);
    b.add('cylinder', S.weed, [p.x, surf + S.weedHeight / 2 - 0.004, p.z], [d + 0.008, S.weedHeight, d + 0.008]);
  }

  /**
   * E28.W03 (#696): where a deck tile meets the water: the wet sleeves on the posts standing in this tile, and where
   * the deck's land end crosses this tile, the worn stones it sits on (a row under the deck's edge, half into the
   * bank, and a bigger stone either side of the deck where the end runs out). Not solid.
   */
  private deckMeetsWater(b: Sink, t: TileData, h: number, posts: Post[], end: { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number } | undefined, deckTop: number, corners: readonly [boolean, boolean] = [true, true]) {
    const surf = h + 0.08 - WATER.drop + 0.003;
    const mine = (x: number, z: number) => Math.floor(x) === t.x && Math.floor(z) === t.z;
    this.unsolid(() => {
      for (const p of posts) if (mine(p.x, p.z)) this.postSleeve(b, p, surf);
      if (!end) return;
      const S = LOOK.bridge.sill;
      const len = Math.hypot(end.x1 - end.x0, end.z1 - end.z0);
      if (len < 1e-6) return;
      const ux = (end.x1 - end.x0) / len;
      const uz = (end.z1 - end.z0) / len;
      const count = Math.max(1, Math.round(len * S.stones));
      const step = len / count;
      const land = h + 0.08;
      for (let i = 0; i < count; i++) {
        const along = (i + 0.5) * step;
        const cx = end.x0 + ux * along + end.nx * S.depth * 0.15;
        const cz = end.z0 + uz * along + end.nz * S.depth * 0.15;
        if (!mine(cx, cz) && !mine(cx - end.nx * 0.2, cz - end.nz * 0.2)) continue;
        const k = shoreHash(cx, cz, 6961);
        const top = deckTop - 0.012 - k * 0.02;
        const lx = step * (0.9 + 0.06 * k);
        b.add('box', S.colours[Math.floor(k * S.colours.length) % S.colours.length], [cx, top - S.height / 2, cz], [ux ? lx : S.depth, S.height, uz ? lx : S.depth]);
      }
      // a rounded boulder either side, where the end runs out past the deck, half sunk into the ground, and a pebble
      for (const [px, pz, sgn, on] of [[end.x0, end.z0, -1, corners[0]], [end.x1, end.z1, 1, corners[1]]] as const) {
        if (!on) continue;
        const cx = px + ux * sgn * 0.13 + end.nx * 0.06;
        const cz = pz + uz * sgn * 0.13 + end.nz * 0.06;
        if (!mine(px - end.nx * 0.3, pz - end.nz * 0.3)) continue;
        const k = shoreHash(cx, cz, 6962);
        const w = S.boulder * (0.85 + 0.3 * k);
        b.add('sphere', S.colours[(Math.floor(k * 7) + 1) % S.colours.length], [cx, land + 0.01, cz], [w, w * 0.55, w * 0.85]);
        b.add('sphere', PALETTE.stone.pebble, [cx + ux * sgn * w * 0.6 + end.nx * 0.05, land + 0.005, cz + uz * sgn * w * 0.6 + end.nz * 0.05], [w * 0.45, w * 0.25, w * 0.4]);
      }
    });
  }

  /**
   * E28.W03 (#696): the canal's plank bridge (once its gate is open) meets the water: two beams under its planks, the
   * sleeve on its post, and stones under each end where it lands on the bank. Not solid.
   */
  private plankBridge(b: Sink, t: TileData, h: number) {
    const B = LOOK.bridge.stringer;
    const g = this.sim.grid;
    const z = t.z + 0.5;
    this.unsolid(() => {
      for (const s of [-1, 1]) b.add('box', PALETTE.wood.deep, [t.x + 0.5, h + 0.035 - B.size / 2, z + s * B.apart], [1, B.size, B.size]);
    });
    // its ends: the sides along the span (x) where the next tile is land; the big stones only at the bridge's own two
    // sides, not between its tiles
    const deckAt = (x: number, z: number) => {
      const n = g.peek(t.roofId, x, z);
      return !!n && this.overWater(n);
    };
    const corners: [boolean, boolean] = [!deckAt(t.x, t.z - 1), !deckAt(t.x, t.z + 1)];
    let posts = [plankPost(t.x, t.z)];
    for (const dx of [-1, 1]) {
      const n = g.peek(t.roofId, t.x + dx, t.z);
      if (!n || this.bankless(n)) continue;
      const ex = dx < 0 ? t.x : t.x + 1;
      this.deckMeetsWater(b, t, h, posts, { x0: ex, z0: t.z + 0.01, x1: ex, z1: t.z + 0.99, nx: dx, nz: 0 }, h + 0.085, corners);
      posts = [];
    }
    if (posts.length) this.deckMeetsWater(b, t, h, posts, undefined, h + 0.085);
  }

  /**
   * E28.W03 (#696): the jetty's posts and its deck, for the water (rings round the posts, the swell flat and the water
   * shaded under the deck). Fed from its first tile, as drawn: the model's six posts, or the planks' while it's missing.
   */
  private feedJetty(t: TileData, model: boolean) {
    const J = LANDING.jetty;
    if (t.x !== J.x || t.z !== J.z) return;
    setWaterDisturbers('jetty', jettyPosts(model));
    setWaterCovers('jetty', [jettyDeck(model)]);
  }

  /**
   * E28.W03 (#696): a canal's plank bridge for the water: while it's open, its posts (rings round them) and its deck
   * (the swell flat and the water shaded under it), as one source per bridge (keyed by its lowest corner tile); while
   * its barricade still stands, nothing. Fed from each of its tiles as it's drawn (they're all the same bridge).
   */
  private feedPlankBridge(t: TileData) {
    const tiles = plankBridgeTiles(t, (x, z) => {
      const n = this.sim.grid.peek(t.roofId, x, z);
      return !!n && n.feature === 'obstacle' && this.overWater(n) ? n : undefined;
    });
    const key = `bridge:${Math.min(...tiles.map((n) => n.x))},${Math.min(...tiles.map((n) => n.z))}`;
    if (tiles.some((n) => n.blocked)) {
      clearWaterDisturbers(key);
      clearWaterCovers(key);
      return;
    }
    setWaterDisturbers(key, tiles.map((n) => plankPost(n.x, n.z)));
    setWaterCovers(key, [deckOf(tiles)]);
  }

  /**
   * E28.W03 (#696): the decks over the water round a tile (each once): the jetty's deck, or a canal bridge's tile while
   * it's open. The bank under them is shaded (`deckShade`).
   */
  private decksNear(t: TileData): Rect[] {
    const g = this.sim.grid;
    const out: Rect[] = [];
    let jetty = false;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = g.peek(t.roofId, t.x + dx, t.z + dz);
        if (!n || !this.overWater(n)) continue;
        if (onJetty(n.x, n.z)) {
          if (!jetty) out.push(jettyDeck(oldCityModel('jetty') === 'jetty'));
          jetty = true;
        } else if (!n.blocked) out.push({ x0: n.x, z0: n.z + 0.01, x1: n.x + 1, z1: n.z + 0.99 }); // (its planks' ends)
      }
    return out;
  }

  /** The colour of a tile's top, as `tile` draws it (pool banks borrow it from the neighbouring tile). */
  private topColour(t: TileData): string {
    const f = t.feature ?? 'lawn';
    const dead = DEAD[f] ?? DEAD.lawn;
    if (t.blocked) {
      const floor = this.propFloor(t);
      if (floor) return this.topColour(floor);
      const texture = t.prop && t.ground === 'polluted' && this.paintedGround(t);
      const colours = texture ? PAINTED_DEAD[texture] ?? dead : dead;
      return colours[t.variant % colours.length];
    }
    const stage = Math.max(1, Math.min(4, this.sim.water.bloomShown(t) || 1)); // E23.4.4: fades by low water
    if (t.occupantId) return t.ground === 'restored' ? grassTone(stage, t.x, t.z) : PALETTE.soil;
    if (t.ground === 'restored') return f === 'paving' ? this.slabTone(t) : f === 'road' ? PALETTE.paving.roadAlive : grassTone(stage, t.x, t.z);
    if (t.ground === 'growing') return PALETTE.ground.growing;
    if (t.ground === 'prepared') return PALETTE.ground.prepared;
    // dead painted ground: the painting's own colour, so walls and banks cut from it match the top beside them
    const painted = t.ground === 'polluted' ? paintedDead(t) : undefined;
    if (painted) return painted[t.variant % painted.length];
    if (f === 'paving' && this.inPark && this.level >= 1) return PALETTE.paving.swept;
    return t.pollution > 80 ? dead[(t.variant + 1) % dead.length] : dead[t.variant % dead.length];
  }

  private greyOf(t: TileData): number {
    return this.fog === 'hidden' ? 0.75 : this.fog === 'cleared' || t.ground === 'restored' ? 0 : 0.35;
  }

  /** Quarter arc inside a tile corner: from the x edge round to the z edge, bulging towards the corner. */
  private arc(cx: number, cz: number, sx: number, sz: number, r: number): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i <= WATER.arc; i++) {
      const a = (i / WATER.arc) * (Math.PI / 2);
      out.push([cx - sx * r + sx * r * Math.cos(a), cz - sz * r + sz * r * Math.sin(a)]);
    }
    return out;
  }

  /**
   * A pool tile's surface: water below ground level (a silted bed when polluted, clear with lily pads once
   * restored). Its banks are `poolBanks`.
   */
  /** A dead shallow pond tile: its bed wears the painted silt (`silt-bed`). Not the surf, not deep water. */
  private siltBed(t: TileData): boolean {
    if (this.river(t)) return !riverWet(this.sim, t.x, t.z) || this.advancing(t);
    if (this.livePond(t)) return false; // its water is back: the bed it bares as it drains is WaterLevels'
    return t.ground === 'polluted' && (!t.blocked || pondCell(t.x, t.z)) && !(t.level !== undefined && surfCell(t.x, t.z, this.sim.areas.map.gen));
  }

  /**
   * A region's natural pond whose landmark has woken (the Cistern's): living water, drawn as a restored pool is (its
   * bed a clear pool's, not the dead silt, which would show through the surface's tile seams as dark dots).
   */
  private livePond(t: TileData): boolean {
    return t.ground !== 'restored' && (pondCell(t.x, t.z) || this.river(t)) && this.poolAlive(t);
  }

  /** The swim volume is visual only. Keep the dry silt, navigation and water simulation at their original heights. */
  private waterBed(b: Sink, t: TileData, surf: number, coast: boolean) {
    const x = t.x + .5, z = t.z + .5;
    const bed = surf - (coast ? WATER.seaDepth : WATER.pondDepth);
    this.slab(b, coast ? tones.lagoon4 : tones.lagoon3, [x, bed - .04, z], [1, .08, 1]);
    if (!this.ctx.lod) return;
    this.unsolid(() => {
      // Continue the bank underwater so oblique views never see under the lawn.
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
        if (!n || this.liveWater(n) !== undefined) continue;
        b.add('box', tones.lagoon1, [x + dx * .49, (surf + bed) / 2, z + dz * .49],
          [dx ? .02 : 1, surf - bed, dz ? .02 : 1]);
      }
      const seed = (i: number) => dhash(t.x, t.z, i);
      const px = x + .54 * (seed(12) - .5), pz = z + .54 * (seed(13) - .5);
      const stones = [tones.lagoon1, PALETTE.stone.grey, tones.lagoon4, PALETTE.stone.warm];
      for (let i = 0; i < 7; i++) {
        const r = (.21 - .025 * i) * (.55 + .55 * seed(20 + i));
        b.add('sphere', stones[i % 4], [px + .33 * (seed(30 + i) - .5), bed, pz + .38 * (seed(40 + i) - .5)],
          [r, r * .66, r * .83]);
      }
      if (seed(3) < .72)
        for (let j = 0; j < 3; j++)
          this.fb.add(grassGeo(3, t.variant + j, 1), px + .08 * j, bed, pz - .1, j * 2.3, .83 + seed(50 + j) * .45);
      // One relic at most per patch of coast, even on adjacent chunks.
      if (coast && seed(4) < .034) {
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++)
          if (dx * dx + dz * dz <= 4 && dhash(t.x + dx, t.z + dz, 4) < seed(4)) return;
        // A drowned sun gate, broken off and half buried in the shelf.
        for (let j = 0; j < 18; j++) {
          const a = j * Math.PI / 10 + .37;
          const h = .095 + seed(j + 70) * .07;
          b.add('cylinder', j % 3 ? PALETTE.stone.mid : PALETTE.stone.warm,
            [x + .34 * Math.cos(a), bed, z + .34 * Math.sin(a)], [.108, h, .108]);
        }
        b.add('cylinder', tones.lagoon1, [x, bed, z], [.57, .09, .57]);
        b.add('cylinder', PALETTE.brass, [x, bed + .046, z], [.24, .014, .24]);
        b.add('cylinder', tones.lagoon2, [x, bed + .054, z], [.18, .012, .18]);
      }
    });
  }

  private waterTile(b: Sink, t: TileData, h: number, x: number, z: number, r: VRng) {
    const surf = h + 0.08 - WATER.drop;
    if (!this.river(t) && !t.occupantId && (t.ground === 'restored' || this.livePond(t)))
      return this.waterBed(b, t, surf, surfCell(t.x, t.z, this.sim.areas.map.gen));
    // the beach's surf is shallow sea, murky while dead: never the dried-out canal bed
    const shallows = t.level !== undefined && t.ground !== 'restored' && surfCell(t.x, t.z, this.sim.areas.map.gen);
    // a dead pond's slab is one colour, the painted silt's own (its top wears the silt texture: see `siltBed`)
    const hex = shallows ? PALETTE.ground.shallows[t.variant % PALETTE.ground.shallows.length] : t.ground === 'restored' || this.livePond(t) ? ALIVE.water : t.ground === 'polluted' ? PALETTE.aqua.bed : PALETTE.ground.wetSoil;
    this.slab(b, hex, [x, surf - 0.04, z], [1, 0.08, 1]);
    if (shallows) return; // (E28.W01: the surf's foam is the water surface's own now, not dashes on the grid)
    if (t.ground === 'polluted') return; // a dried-out, silted bed: the painted silt does the rest
    // (E28.W04: restored water's lily pads and flowers are WaterLife's now: they ride the swell, see `waterLife`)
    void r;
  }

  /** E28.W04: whether this chunk stands a Look 4.9 facade on the edge between tile `t` and its neighbour `n`. */
  private facadeOn(t: TileData, n: TileData): boolean {
    const s = this.sim;
    const [cx, cz] = [Math.floor(t.x / CHUNK), Math.floor(t.z / CHUNK)];
    const [nx, nz] = [Math.floor(n.x / CHUNK), Math.floor(n.z / CHUNK)];
    if (cx === nx && cz === nz) return false;
    return s.areas.map.areasInChunk(cx, cz).some((id) => s.areas.fog(id) !== 'hidden') && s.areas.map.areasInChunk(nx, nz).every((id) => s.areas.fog(id) === 'hidden');
  }

  /** E28.W04: how far the restored land within two tiles of a tile has bloomed (its best), or -1 when there is none. */
  private restoredShore(t: TileData): number {
    const g = this.sim.grid;
    let best = -1;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dz) continue;
        const n = g.peek(t.roofId, t.x + dx, t.z + dz);
        if (n && n.ground === 'restored' && !this.bankless(n) && n.feature !== 'water') best = Math.max(best, n.bloom);
      }
    return best;
  }

  /**
   * E28.W04 (#697): the life on a tile of live water (WaterLife draws it): lily pads, fish, leaves, flecks and plants
   * on restored clear water (`lifeForTile`), and an outlet where a restored channel of fresh water ends against
   * higher ground. Rocks for the rings go in `rocks`.
   */
  private waterLife(t: TileData, h: number, th: number, ws: WaterState, pond?: Pond) {
    if (t.feature !== 'water' || t.occupantId) return;
    if (ws.to < WATER_CLARITY.clear - 1e-6) return;
    if (this.advancing(t)) return;
    if (this.river(t) && t.z !== RIVER.mill - 1 && riverWet(this.sim, t.x, t.z + 1)) {
      const current = this.sim.water.flow?.at(t.x, t.z); // (#985: the tide below the Sea Lock is wet with no river yet)
      const phase = (t.x * 37 + t.z * 11) % 6;
      this.life.push({ kind: 'fleck', x: t.x + .5 + .22 * Math.cos(phase), y: th + .083 - WATER.drop,
        z: t.z + .08, phase, size: .055, edge: .45, range: 1.26, yaw: Math.PI / 2, t0: ws.t0, d: ws.d, current });
    }
    // living water: restored itself, a pond that has woken, or clear water beside a restored shore (a canal's or the
    // sea's own tiles never restore; their banks do). It blooms with the shore beside it.
    const shore = this.restoredShore(t);
    const own = t.ground === 'restored' ? t.bloom : this.livePond(t) ? Math.max(2, shore) : -1;
    const bloom = Math.max(own, shore);
    const living = bloom >= 0;
    if (!living) return;
    const y = th + 0.08 - WATER.drop + 0.003;
    const sea = t.level !== undefined && (seaCell(t.x, t.z, this.sim.areas.map.gen) || surfCell(t.x, t.z, this.sim.areas.map.gen));
    if (sea && this.sim.areas.map.gen === ISLAND_GEN) {
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++)
        if (skerry(t.x + dx, t.z + dz)) return;
    }
    const reach = waterReach();
    const land = pond ? [] : this.landAround(t, reach);
    const dist = (px: number, pz: number) => pond ? pondClearance(pond, px, pz) : Math.min(waterDistance(px, pz, land), reach);
    const covered = this.sim.water.covered(t);
    // Keep lily pads, plants and fish out of the fast water at the sill.
    if (this.river(t) && (t.z === RIVER.mill - 1 || t.z === RIVER.mill)) return;
    this.life.push(...lifeForTile({ x: t.x, z: t.z, y, fresh: !sea, garden: this.inPark && this.level >= 2, living, bloom, covered, dist, t0: ws.t0, d: ws.d }));
    // The eastern spillway is the pond's visible inlet. Extra automatic
    // culverts would pour out of the same cliff while the flume is dry.
    if (this.sim.areas.map.gen === ISLAND_GEN && this.sim.water.bodyAt(t)?.id === EAST.pond) return;
    // an outlet: this channel ends against higher ground (the water carries on away from the wall)
    if (sea || this.river(t) || t.level === undefined || !covered) return;
    const g = this.sim.grid;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      const o = g.peek(t.roofId, t.x - dx, t.z - dz);
      if (!n || n.level === undefined || this.bankless(n) || n.level <= t.level || !o || !this.bankless(o)) continue;
      // P7-E30 (#745): the showcase fall pours here instead (unless the overlook is hidden behind a facade)
      if (fallLip(n.x, n.z, -dx, -dz) && !this.facadeOn(t, n)) continue;
      const drop = h + levelY(n.level) + 0.08 - y;
      // on the wall's face (in front of its courses and its wet band), in the middle of the tile's edge; the water
      // lies away from it. While the ground above is in a hidden area in another chunk, this chunk stands a facade on
      // that edge (Look 4.9) in front of the wall: then the outlet is on the facade's face.
      const proud = this.facadeOn(t, n) ? FACADE_DEPTH + 0.012 : LOOK.wall.thick / 2 + LOOK.wall.courseProud + 0.012;
      const wx = t.x + 0.5 + dx * (0.5 - proud);
      const wz = t.z + 0.5 + dz * (0.5 - proud);
      const yaw = Math.atan2(dz, -dx);
      const spots = outletSpots(wx, wz, y, yaw, drop, ws.t0, ws.d);
      this.life.push(...spots);
      const foam = spots.find((q) => q.kind === 'foam');
      if (foam) this.rocks.push({ x: foam.x, z: foam.z, r: 0.12, strength: LOOK.waterLife.falls.ring });
    }
  }

  /** The radius of the rounded bank in each corner of a pool tile (0: none), in CORNERS order. */
  private poolCorners(t: TileData): number[] {
    const g = this.sim.grid;
    const water = (dx: number, dz: number) => {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      return !n || this.bankless(n);
    };
    return CORNERS.map(([sx, sz]) => (water(sx, 0) || water(0, sz) ? 0 : water(-sx, 0) && water(0, -sz) && water(-sx, -sz) ? WATER.wide : WATER.fillet));
  }

  /**
   * E28.W01 (#694): how clear a tile's water is when it has a live water surface (WaterSurface), else undefined: the
   * open sea and its shallow shelf, the water under the jetty and canal decks and the broken causeway (clear); the
   * beach's surf while it is dead (murky; restoring it clears it); restored water and a pond that holds any (clear).
   * Dead canals and dried beds have none: their slabs and silt show as they are.
   */
  private liveWater(t: TileData): number | undefined {
    if (this.river(t)) return riverWet(this.sim, t.x, t.z) ? WATER_CLARITY.clear : undefined;
    // under the jetty the water is as clear as the surf round it (restoring the jetty's paving doesn't clear it)
    if (t.level !== undefined && this.overWater(t)) return surfCell(t.x, t.z, this.sim.areas.map.gen) && !this.surfRestoredBy(t) ? WATER_CLARITY.murky : WATER_CLARITY.clear;
    if (t.feature !== 'water' || t.occupantId) return undefined;
    if (t.blocked && !pondCell(t.x, t.z)) return t.level !== undefined ? WATER_CLARITY.clear : undefined;
    if (t.ground === 'restored' || pondCell(t.x, t.z)) return WATER_CLARITY.clear;
    if (t.level !== undefined && surfCell(t.x, t.z, this.sim.areas.map.gen)) return WATER_CLARITY.murky;
    return undefined;
  }

  /** E28.W01: whether a restored stretch of surf lies beside a tile (the water under the jetty follows it). */
  private surfRestoredBy(t: TileData): boolean {
    const g = this.sim.grid;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      if (n && n.feature === 'water' && n.ground === 'restored' && surfCell(n.x, n.z, this.sim.areas.map.gen)) return true;
    }
    return false;
  }

  /**
   * E28.W01: the water's clarity at a tile corner (the tile's own lower-x, lower-z corner shifted by `cx`, `cz`):
   * the mean of the live water tiles meeting there, so murky surf and clear water blend over a tile rather than
   * stepping at the border. `own` when none of the others has live water.
   */
  /**
   * The water's state at any point: blended bilinearly from the four corners of the tile cell it lies in, each the
   * mean of the live water tiles meeting there (`fallback` for a corner with none). A water tile's own surface works
   * out the same, so a surface built from a neighbouring tile (a rounded corner's fill) matches it where they meet.
   */
  private waterStateAt(t: TileData, px: number, pz: number, fallback: WaterState): WaterState {
    const ix = Math.min(Math.floor(px), Math.ceil(px) - 1);
    const iz = Math.min(Math.floor(pz), Math.ceil(pz) - 1);
    const u = px - ix;
    const w = pz - iz;
    const at = (cx: number, cz: number) => this.cornerMean(t.roofId, ix + cx, iz + cz) ?? fallback;
    const k00 = at(0, 0);
    const k10 = at(1, 0);
    const k01 = at(0, 1);
    const k11 = at(1, 1);
    const mix = (key: keyof WaterState) => (k00[key] * (1 - u) + k10[key] * u) * (1 - w) + (k01[key] * (1 - u) + k11[key] * u) * w;
    return { to: mix('to'), from: mix('from'), t0: mix('t0'), d: mix('d') };
  }

  /** The mean state of the live water tiles meeting at the grid corner (x, z); undefined where none do. */
  private cornerMean(roofId: string, x: number, z: number): WaterState | undefined {
    const g = this.sim.grid;
    const s = { to: 0, from: 0, t0: 0, d: 0 };
    let n = 0;
    let m = 0;
    for (let dz = -1; dz <= 0; dz++)
      for (let dx = -1; dx <= 0; dx++) {
        const o = g.peek(roofId, x + dx, z + dz);
        const c = o && this.fog !== 'hidden' ? this.waterState(o) : undefined;
        if (!c) continue;
        s.to += c.to;
        s.from += c.from;
        n++;
        if (c.t0 > NO_FADE.t0) {
          s.t0 += c.t0;
          s.d += c.d;
          m++;
        }
      }
    if (!n) return undefined;
    return { to: s.to / n, from: s.from / n, ...(m ? { t0: s.t0 / m, d: s.d / m } : NO_FADE) };
  }

  private cornerState(t: TileData, cx: number, cz: number, own: WaterState): WaterState {
    const g = this.sim.grid;
    const s = { to: 0, from: 0, t0: 0, d: 0 };
    let n = 0;
    let m = 0;
    for (let dz = -1; dz <= 0; dz++)
      for (let dx = -1; dx <= 0; dx++) {
        const o = dx + cx === 0 && dz + cz === 0 ? t : g.peek(t.roofId, t.x + cx + dx, t.z + cz + dz);
        const c = o === t ? own : o && this.fog !== 'hidden' ? this.waterState(o) : undefined;
        if (!c) continue;
        s.to += c.to;
        s.from += c.from;
        n++;
        // the fade's window: from the tiles here that are fading (a corner they share fades with them)
        if (c.t0 > NO_FADE.t0) {
          s.t0 += c.t0;
          s.d += c.d;
          m++;
        }
      }
    if (!n) return own;
    return { to: s.to / n, from: s.from / n, ...(m ? { t0: s.t0 / m, d: s.d / m } : NO_FADE) };
  }

  /**
   * E28.W01: a tile's water clarity now and, while a restore is still playing on it, before (so the surf clears in
   * step with the tile's transition rather than all at once). The water under the jetty fades with the surf beside
   * it. Undefined where there's no live water.
   */
  private waterState(t: TileData): WaterState | undefined {
    const to = this.liveWater(t);
    if (to === undefined) return undefined;
    const tr = this.transitions;
    const still = { to, from: to, ...NO_FADE };
    if (!tr || to !== WATER_CLARITY.clear || !surfCell(t.x, t.z, this.sim.areas.map.gen)) return still;
    let w: [number, number] | undefined;
    if (t.feature === 'water' && t.ground === 'restored') w = tr.fadeWindow(t);
    else if (this.overWater(t)) {
      // cleared by restored surf beside it: fades while every such neighbour is still mid-restore
      const g = this.sim.grid;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = g.peek(t.roofId, t.x + dx, t.z + dz);
        if (!n || n.feature !== 'water' || n.ground !== 'restored' || !surfCell(n.x, n.z, this.sim.areas.map.gen)) continue;
        const nw = tr.fadeWindow(n);
        if (!nw) return still;
        w ??= nw;
      }
    }
    return w ? { to, from: WATER_CLARITY.murky, t0: w[0], d: w[1] } : still;
  }

  /**
   * E28.W02 (#695): whether a land tile slopes into the water as a bank: natural ground (lawn, earth, sand, clay),
   * not paving, roads, buildings, ramps, raised paving or a deck over the water, which keep their built edges. A sand
   * beach (dead painted sand) reaches further out, more gently.
   */
  private shoreKind(t: TileData): 'bank' | 'beach' | undefined {
    if (t.blocked && t.prop) {
      const floor = this.propFloor(t);
      if (floor) return this.shoreKind(floor);
      if (t.feature === 'obstacle' && !this.overWater(t) && !t.ramp && this.paintedGround(t) === 'sand') return 'beach';
    }
    // A flush retaining edge prevents the planted bank growing through the mill intake.
    if (t.x === MILL.repairX && t.z === RIVER.mill - 1 && this.sim.areas.map.gen === ISLAND_GEN) return undefined;
    if (t.feature === 'water' || t.ramp || this.overWater(t) || this.raisedPaving(t)) return undefined;
    const f = t.feature ?? 'lawn';
    if (f === 'paving' || f === 'road' || f === 'building' || f === 'obstacle') return undefined;
    if (t.blocked) return undefined;
    return t.ground !== 'restored' && groundTexFor(t.feature) === 'sand' ? 'beach' : 'bank';
  }

  /**
   * E28.W02: how far the open water runs out from a point on the shore in a direction before it meets land again
   * (tiles, up to 3): three rays a little apart, averaged, so it changes smoothly along a shore. Cached by point and
   * direction (the grid's land and water don't change while a chunk builds).
   */
  private roomCache = new Map<string, number>();
  private readonly shoreRoom: ShoreRoom = (x, z, nx, nz) => {
    const key = `${x.toFixed(3)},${z.toFixed(3)},${nx.toFixed(3)},${nz.toFixed(3)}`;
    const hit = this.roomCache.get(key);
    if (hit !== undefined) return hit;
    if (this.roomCache.size > 50000) this.roomCache.clear();
    const g = this.sim.grid;
    const ray = (ox: number, oz: number) => {
      for (let d = 0.05; d < 3; d += 0.1) {
        const n = g.peek(GROUND, Math.floor(ox + nx * d), Math.floor(oz + nz * d));
        if (!n || !this.bankless(n)) return d;
      }
      return 3;
    };
    const r = (ray(x - nz * 0.25, z + nx * 0.25) + ray(x, z) + ray(x + nz * 0.25, z - nx * 0.25)) / 3;
    this.roomCache.set(key, r);
    return r;
  };

  /**
   * E28.W02: does the shore carry on past this end of a run along a built edge (the next tile along is land with no
   * bank: paving, a road, a building)? Then the bank tapers off there instead of stopping in a step.
   */
  private builtPast(t: TileData, run: { x: number; z: number; nx: number; nz: number }[], end: number): boolean {
    const p = run[end];
    const q = run[end === 0 ? 1 : end - 1];
    let tx = p.x - q.x;
    let tz = p.z - q.z;
    const l = Math.hypot(tx, tz);
    if (l < 1e-9) return false;
    tx /= l;
    tz /= l;
    // the tile just past the end, on the land side of the shore line
    const n = this.sim.grid.peek(t.roofId, Math.floor(p.x + tx * 0.5 - p.nx * 0.25), Math.floor(p.z + tz * 0.5 - p.nz * 0.25));
    return !!n && n !== t && !this.bankless(n) && n.level === t.level && !this.shoreKind(n);
  }

  /** E28.W02: the sides (SIDES order: +x, -x, +z, -z) where a tile's ground opens onto water at its own level. */
  private shoreOpen(t: TileData): [boolean, boolean, boolean, boolean] {
    const g = this.sim.grid;
    return EDGE_DIRS.map(([dx, dz]) => {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      return !!n && n.level === t.level && this.bankless(n) && !this.gardenPond(n);
    }) as [boolean, boolean, boolean, boolean];
  }

  /**
   * E28.W02 (#695): a land tile's banks. Each run of its outline that opens onto water (round its rounded corners too)
   * slopes from the tile's top down under the surface (Shore.bankStrip), so the waterline wanders with the shore's
   * noise instead of following the grid. Near chunks also get the shore's dressing, seeded by position: pebbles and
   * the odd rock along the waterline on every bank; on restored banks reeds in the shallows, grass and flowers on the
   * slope, and now and then a plant on the top of the bank leaning out over the water. None of it is solid (the line
   * of sight, collision and paths are unchanged).
   */
  private shore(b: MeshBuilder, fb: FoliageBuilder, t: TileData, th: number, far: boolean) {
    const kind = this.shoreKind(t);
    if (!kind) return;
    const open = this.shoreOpen(t);
    if (!open.some((o) => o)) return;
    const L = LOOK.shore;
    const cut = (!far && this.landCuts(t)) || [0, 0, 0, 0];
    const runs = shoreRuns(t.x, t.z, open, cut, far ? 2 : L.segments, far ? 2 : L.arc);
    if (!runs.length) return;
    const top = th + 0.08;
    const surface = top - WATER.drop + 0.003;
    const beach = kind === 'beach';
    const restored = t.ground === 'restored';
    const topRgb = lin(this.topColour(t));
    const scale = (c: readonly number[], k: number) => [c[0] * k, c[1] * k, c[2] * k] as [number, number, number];
    const sandy = restored && t.feature === 'sand' && zoneOf(this.ctx, t.x, t.z) === 'beach';
    const colours: BankColours = sandy
      ? { top: topRgb, bank: lin(PALETTE.beachWet), wet: lin(L.wetSand), under: scale(lin(L.wetSand), 0.85) }
      : restored
      ? { top: topRgb, bank: lin(L.earth), wet: lin(L.wet), under: lin(L.bed) }
      : beach
        ? { top: topRgb, bank: topRgb, wet: lin(L.wetSand), under: scale(lin(L.wetSand), 0.85) }
        : { top: topRgb, bank: scale(topRgb, 0.86), wet: lin(L.wet), under: lin(L.bed) };
    const geo: BankGeo = { pos: [], nrm: [], col: [], idx: [] };
    // a restored lawn's bank starts in the lawn's own mottled colour at that very point, so the lip never shows
    const lawn = restored && (t.feature ?? 'lawn') !== 'paving' && (t.feature ?? 'lawn') !== 'road';
    const topAt = lawn ? (x: number, z: number) => turfAt(this.ctx, t, x, z) : undefined;
    const ranges = runs.map((run) => bankStrip(geo, run, top, surface, beach, colours, topAt, this.shoreRoom, [this.builtPast(t, run, 0), this.builtPast(t, run, run.length - 1)], lawn ? TURF_LIFT : 0));
    // E28.W03 (#696): the bank under a deck (the jetty, a canal bridge) lies in its shade
    const decks = this.decksNear(t);
    if (decks.length)
      for (let i = 0; i < geo.col.length; i += 3) {
        const k = deckShade(geo.pos[i], geo.pos[i + 2], decks);
        geo.col[i] *= k;
        geo.col[i + 1] *= k;
        geo.col[i + 2] *= k;
      }
    b.patch(geo);
    if (far || this.fog === 'hidden') return;
    // the dressing: not solid, so the line of sight sees what it saw before
    const solids = SOLID_SINK.current;
    SOLID_SINK.current = undefined;
    try {
      const { wetU } = bankSize(top - L.crown - surface);
      const stage = Math.max(1, Math.min(4, this.sim.water.bloomShown(t) || 1));
      const stones = [PALETTE.stone.pebble, PALETTE.stone.grey, PALETTE.stone.warm, PALETTE.stone.mid];
      runs.forEach((run, ri) => {
        const len = runLength(run);
        if (len < 0.05) return;
        const h = (i: number, salt: number) => shoreHash(run[0].x + ri * 0.37, run[0].z + i * 0.113, salt);
        // a point on this run's bank, standing exactly on its surface (undefined if it falls off the mesh: skipped)
        const on = (s: number, u: number): [number, number, number] | undefined => {
          const [x, , z] = bankPoint(run, s, u, top, surface, beach, this.shoreRoom);
          const y = bankHeight(geo, ranges[ri], x, z);
          return y === undefined ? undefined : [x, y, z];
        };
        // pebbles strewn along the waterline
        const nPeb = Math.round(len * L.pebbles + h(0, 1));
        for (let i = 0; i < nPeb; i++) {
          const at = on(h(i, 2), wetU + (h(i, 3) - 0.6) * 0.35);
          if (!at) continue;
          const [x, y, z] = at;
          const r = 0.035 + 0.04 * h(i, 4);
          b.add('sphere', stones[Math.floor(h(i, 5) * stones.length)], [x, y + r * 0.25, z], [r * 1.3, r * 0.75, r]);
        }
        const garden = this.inPark && restored && this.level >= 2 && !this.sim.decay.wilting(t) && this.detail !== 'low';
        // a bigger rock, half in the water
        if (h(0, 6) < (garden ? 0.78 : L.rock) * len) {
          const at = on(h(0, 7), wetU + 0.08);
          const [x, y, z] = at ?? [0, 0, 0];
          const r = (garden ? 0.23 : restored ? 0.15 : 0.09) + 0.07 * h(0, 8);
          const base = Math.max(y, surface - r * 0.4);
          if (at) b.add('sphere', stones[Math.floor(h(0, 9) * stones.length)], [x, base + r * 0.2, z], [r * 1.35, r, r * 1.1]);
          if (at) this.rocks.push({ x, z, r: r * 0.7 });
          if (at) b.add('sphere', stones[Math.floor(h(1, 9) * stones.length)], [x + r * 0.9, base + r * 0.05, z - r * 0.4], [r * 0.7, r * 0.55, r * 0.6]);
        }
        if (!restored) return;
        // a stand of reeds in the shallows (their feet on the bank under the water)
        if (h(0, 10) < L.reeds * len) {
          const s0 = h(0, 11);
          const at = on(s0, wetU + 0.06 + 0.12 * h(0, 12));
          if (at) fb.add(reedGeo(t.variant + ri, garden || stage >= 2 ? 1 : 0), ...at, h(0, 13) * 6.28, garden ? 1.48 : 0.9 + 0.1 * stage);
        }
        // a fringe of grass along the lip, so the lawn spills over the top of the bank
        const nFringe = Math.round(len * L.fringe);
        for (let i = 0; i < nFringe; i++) {
          const at = on((i + 0.2 + 0.6 * h(i, 30)) / nFringe, 0.02 + 0.1 * h(i, 31));
          if (!at) continue;
          const [x, y, z] = at;
          fb.add(grassGeo(stage, t.variant + i + 3, 1), x, y, z, h(i, 32) * 6.28, 0.55 + 0.3 * h(i, 33));
        }
        // grass tufts and flowers on the dry slope above the water
        const nTuft = Math.round(len * L.tufts * (0.5 + 0.5 * h(1, 14)));
        for (let i = 0; i < nTuft; i++) {
          const at = on(h(i, 15), 0.04 + (wetU - 0.16) * h(i, 16));
          if (!at) continue;
          const [x, y, z] = at;
          fb.add(grassGeo(stage, t.variant + i, 1), x, y, z, h(i, 17) * 6.28, 0.6 + 0.35 * h(i, 18));
        }
        // Keep the park's waterline open between irregular pockets of colour.
        if (garden && len > 0.35) {
          const centre = 0.26 + h(0, 41) * 0.48;
          const variant = Math.floor(h(1, 42) * 8);
          for (let i = 0; i < (this.detail === 'high' ? 3 : 1); i++) {
            const at = on(centre + [0, -0.22, 0.22][i], 0.04 + h(i, 43) * wetU * 0.38);
            if (at) fb.add(gardenSprayGeo(variant + (i === 2 ? 1 : 0)), ...at, i * 2, (i ? 0.81 : 1.22) + h(i, 44) * 0.28);
          }
        }
        // Mature banks carry mixed drifts: tall colour at the lip and little
        // flowers part way down. Leave narrow corners and young banks sparse.
        const full = stage >= 3 && this.detail !== 'low';
        const density = full ? (this.detail === 'high' ? 6 : 3) : 1;
        const count = Math.floor(len * density * L.flowers + h(2, 19));
        const species = ['cosmos', 'lavender', 'daisy', 'cosmos'] as const;
        const main = species[Math.floor(h(2, 22) * species.length)];
        const colour = Math.floor(h(2, 23) * 4);
        for (let i = 0; i < count; i++) {
          const s = (i + 0.12 + 0.76 * h(i, 20)) / count;
          const tall = i % 2 === 0;
          const at = on(s, 0.04 + (wetU - 0.16) * (tall ? 0.22 : 0.8) * h(i, 21));
          if (!at) continue;
          const sp = tall ? main : h(i, 25) < 0.5 ? 'daisy' : 'wild';
          const size = (tall ? 1.28 : 0.92) + h(i, 29) * 0.35;
          fb.add(flowerGeo(sp, colour, true, t.variant + i, tall ? 1 : 0), ...at, h(i, 24) * 6.28, size);
        }
        // now and then a plant standing on the top of the bank, leaning out over the water
        if (stage >= 2 && h(3, 26) < L.overhang.chance * len) {
          const [[px, pz], nx, nz] = alongRun(run, 0.2 + 0.6 * h(3, 27));
          const plant = leanGeo(leafyShrubGeo(t.variant + ri, 1, stage >= 3), (L.overhang.lean * Math.PI) / 180);
          fb.add(plant, px - nx * L.overhang.inset, top, pz - nz * L.overhang.inset, Math.atan2(nz, nx), L.overhang.scale * (0.85 + 0.3 * h(3, 28)));
        }
      });
    } finally {
      SOLID_SINK.current = solids;
    }
  }

  /**
   * E28.W01: the land round a tile, out to the water's deepest colour: each land tile (anything that isn't water or a
   * deck over it) with its rounded corners (E23.13), for `waterDistance`.
   */
  private landAround(t: TileData, reach: number): ShoreLand[] {
    const g = this.sim.grid;
    const land: ShoreLand[] = [];
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const n = g.peek(t.roofId, t.x + dx, t.z + dz);
        if (!n || this.bankless(n)) continue;
        const shore = this.shoreKind(n);
        land.push({ x: n.x, z: n.z, cut: this.landCuts(n), shore, room: shore && this.shoreRoom });
      }
    return land;
  }

  /**
   * E28.W01 (#694): a tile's water surface: a `N`x`N` grid of quads (one on far chunks) a hair over the slab, each
   * vertex carrying its distance to the nearest land (following the land's rounded corners) and the water's clarity
   * (encodeWater). The shader turns those into colour by depth, the sand bed in the shallows, foam on the shore and
   * waves that follow it. Replaces the old pool surface (which only covered restored pools).
   */
  private waterSurface(out: PoolGeo, t: TileData, h: number, st: WaterState, N: number, pond?: Pond) {
    const y = h + 0.08 - WATER.drop + 0.003;
    // the open sea's height: the plane the High-tier reflection mirrors in
    if (t.blocked && t.feature === 'water' && !this.river(t)) this.seaY = y;
    const reach = waterReach();
    const land = pond ? [] : this.landAround(t, reach);
    const plain = bare(land);
    const radius = this.isWater(t) && !pond ? this.poolCorners(t) : [0, 0, 0, 0];
    const base = out.pos.length / 3;
    // clarity (now and before a restore, and the restore's window) at the four corners, blended across the tile
    const leading = this.advancing(t);
    const k00 = this.cornerState(t, 0, 0, st);
    const k10 = this.cornerState(t, 1, 0, st);
    const k01 = this.cornerState(t, 0, 1, st);
    const k11 = this.cornerState(t, 1, 1, st);
    const mix = (key: keyof WaterState, u: number, w: number) =>
      (k00[key] * (1 - u) + k10[key] * u) * (1 - w) + (k01[key] * (1 - u) + k11[key] * u) * w;
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const px = t.x + i / N;
        const pz = t.z + j / N;
        const u = i / N;
        const w = j / N;
        let d = pond ? pondClearance(pond, px, pz) : waterDistance(px, pz, land);
        // E28.W02: how far the banks pulled the water's edge out here
        let d0 = pond ? d : waterDistance(px, pz, plain);
        // a pool's own rounded inside corners: the bank curves round them (as poolBanks builds it)
        for (let c = 0; c < 4; c++) {
          const R = radius[c];
          if (!R) continue;
          const [sx, sz] = CORNERS[c];
          const vx = (px - (t.x + 0.5 + sx * (0.5 - R))) * sx;
          const vz = (pz - (t.z + 0.5 + sz * (0.5 - R))) * sz;
          if (vx > 0 && vz > 0) {
            d = Math.min(d, Math.max(0, R - Math.hypot(vx, vz)));
            d0 = Math.min(d0, Math.max(0, R - Math.hypot(vx, vz)));
          }
        }
        // land further off than the search reach is only seen by some of the tiles sharing this point: cap every
        // distance at the reach, so all of them agree (no step where one tile's search stops short)
        d = Math.min(d, reach);
        d0 = Math.min(d0, reach);
        out.pos.push(px, y, pz);
        out.col.push(...encodeWater(d, mix('to', u, w), mix('from', u, w), d0 - d));
        // Negative duration reserves UV0 for the advancing river edge.
        if (leading) out.tr.push(this.waveStart, -1 - w);
        else out.tr.push(mix('t0', u, w), mix('d', u, w));
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = base + j * (N + 1) + i;
        out.idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
      }
  }

  private poolMesh(geo: PoolGeo): pc.Mesh | undefined {
    if (!geo.idx.length) return undefined;
    const m = new pc.Mesh(this.device);
    const nrm: number[] = [];
    for (let i = 0; i < geo.pos.length; i += 3) nrm.push(0, 1, 0);
    m.setPositions(geo.pos);
    m.setNormals(nrm);
    m.setColors32(geo.col);
    if (geo.tr.length) m.setUvs(0, geo.tr);
    m.setIndices(geo.idx);
    m.update(pc.PRIMITIVE_TRIANGLES);
    return m;
  }

  /**
   * A pool tile's banks (static mesh): a wall in the neighbouring tile's material on every land side, and a rounded
   * bank of that material in each outer corner, wider where the pool carries on behind the tile, with the odd rock
   * or clump of reeds on it.
   */
  private poolBanks(b: MeshBuilder, fb: FoliageBuilder, t: TileData, h: number, gtex?: GroundTexGeo[]) {
    const g = this.sim.grid;
    const x = t.x + 0.5;
    const z = t.z + 0.5;
    const top = h + 0.08;
    const foot = top - WATER.drop - 0.02;
    const keep = b.grey;
    // a land neighbour (one not generated yet counts as water: canals run on across chunks)
    const side = (dx: number, dz: number) => {
      const n = g.peek(t.roofId, t.x + dx, t.z + dz);
      return n && !this.bankless(n) ? n : undefined;
    };
    const radius = this.poolCorners(t);
    for (let i = 0; i < 4; i++) {
      const [sx, sz] = CORNERS[i];
      const nx = side(sx, 0);
      const nz = side(0, sz);
      const R = radius[i];
      if (!R || !nx || !nz) continue;
      // the rounded bank takes the material of the tile across the corner (or of a side, if that one is water)
      const land = side(sx, sz) ?? nx;
      b.grey = this.greyOf(land);
      const cx = x + sx * 0.5;
      const cz = z + sz * 0.5;
      // the bank carries on the land's painted ground (and stands as high as raised paving does)
      const lgt = gtex ? this.paintedTop(land) : undefined;
      const bankTop = top + (this.raisedPaving(land) ? PAVING_RAISE.lift : 0);
      // The corner sits over the two bank shelves. Sample the shared lawn
      // corner just as the shelves do, including the turf's mottling.
      const corner = land.ground === 'restored' && this.shoreKind(land)
        ? srgbHex(turfAt(this.ctx, land, cx, cz))
        : this.topColour(land);
      b.prism(lgt === 'dead-paving' ? PALETTE.ground.pavingKerb : corner, [cx, cz], this.arc(cx, cz, sx, sz, R), false, bankTop, foot);
      if (lgt) {
        const k = Math.round(255 * (1 - 0.3 * b.grey));
        addGroundFan(gtex![GROUND_TEXTURES.indexOf(lgt)], lgt, [cx, cz], this.arc(cx, cz, sx, sz, R), bankTop + 0.006, paintTint(land, k));
      }
      b.grey = keep;
      const k = hash01(t.x * 2 + sx, t.z * 2 + sz, 91);
      const px = cx - sx * R * 0.3;
      const pz = cz - sz * R * 0.3;
      const alive = this.poolAlive(t);
      if (k < 0.4) {
        b.add('sphere', PALETTE.stone.pebble, [px, top + 0.04, pz], [0.2, 0.14, 0.17]);
        b.add('sphere', PALETTE.stone.grey, [px + sx * 0.12, top + 0.03, pz - sz * 0.1], [0.13, 0.1, 0.12]);
        if (alive) b.add('sphere', PALETTE.leaf.light, [px, top + 0.09, pz], [0.14, 0.05, 0.12]);
      } else if (alive && k < 0.9) {
        fb.add(reedGeo(t.variant + i, t.bloom >= 2 ? 1 : 0), px, top, pz, k * 6.28, 1);
      }
    }
    // straight banks, stopping where a rounded corner takes over
    for (const [dx, dz] of EDGE_DIRS) {
      const n = side(dx, dz);
      if (!n) continue;
      // a boulder or a stand of reeds at the water's edge, here and there
      const k = hash01(t.x * 2 + dx, t.z * 2 + dz, 93);
      const along = (hash01(t.x + dx, t.z + dz, 94) - 0.5) * 0.5;
      const ex0 = x + dx * 0.4 + (dz ? along : 0);
      const ez0 = z + dz * 0.4 + (dx ? along : 0);
      const surf = top - WATER.drop;
      b.grey = keep;
      if (k < 0.3) {
        b.add('sphere', k < 0.15 ? PALETTE.stone.pebble : PALETTE.stone.grey, [ex0, surf + 0.05, ez0], [0.24, 0.2, 0.2]);
        this.rocks.push({ x: ex0, z: ez0, r: 0.12 });
        b.add('sphere', PALETTE.stone.warm, [ex0 + (dz ? 0.16 : 0), surf + 0.03, ez0 + (dx ? 0.16 : 0)], [0.14, 0.12, 0.13]);
        if (this.poolAlive(t)) b.add('sphere', PALETTE.leaf.light, [ex0, surf + 0.14, ez0], [0.15, 0.04, 0.12]);
      } else if (k < 0.5 && this.poolAlive(t)) {
        fb.add(reedGeo(t.variant + dx + dz, 1), ex0, surf, ez0, k * 6.28, 1.2);
      }
      b.grey = this.greyOf(n);
      const hex = this.topColour(n);
      // (and short of the land's own corner where that is rounded off into the water)
      const ncut = this.landCuts(n);
      const reach = [-1, 1].map((e) => 0.5 - Math.max(radius[CORNERS.findIndex((c) => c[0] === (dx || e) && c[1] === (dz || e))], ncut?.[CORNERS.findIndex((c) => c[0] === (dx ? -dx : e) && c[1] === (dz ? -dz : e))] ?? 0));
      const ex = x + dx * 0.497;
      const ez = z + dz * 0.497;
      const a: V3 = dx ? [ex, top, z - reach[0]] : [x - reach[0], top, ez];
      const c: V3 = dx ? [ex, top, z + reach[1]] : [x + reach[1], top, ez];
      const N: V3 = [-dx, 0, -dz];
      b.tri(hex, a, c, [c[0], foot, c[2]], N);
      b.tri(hex, a, [c[0], foot, c[2]], [a[0], foot, a[2]], N);
    }
    b.grey = keep;
  }

  // ───────────── flower canopies ─────────────

  /**
   * A pergola over a stretch of park path (posts on the path's edges, so every tile under it stays open). It
   * follows the park's stage: a weathered frame with a fallen post, then repaired and white with climbers, then
   * hanging wisteria, then full bloom with flowers along the top.
   */
  private pergola(b: MeshBuilder, fb: FoliageBuilder, p: { x: number; z: number; w: number; d: number }, y: number) {
    const L = this.level;
    const wood = L >= 2 ? PALETTE.stone.bright : PALETTE.stone.grey;
    const H = 1.25;
    const alongX = p.w >= p.d;
    const len = alongX ? p.w : p.d;
    const span = alongX ? p.d : p.w;
    // local (u along the path, v across it) → world
    const at = (u: number, v: number, yy: number): V3 => (alongX ? [p.x + u, yy, p.z + v] : [p.x + v, yy, p.z + u]);
    const box = (hex: string, u: number, v: number, yy: number, su: number, sy: number, sv: number) => b.add('box', hex, at(u, v, yy), alongX ? [su, sy, sv] : [sv, sy, su]);
    const r = new VRng(p.x * 131 + p.z * 17 + 5);
    for (const v of [0.06, span - 0.06]) {
      for (let u = 0; u <= len; u++) {
        const uu = Math.min(len - 0.06, Math.max(0.06, u));
        if (L < 2 && u === 1 && v > 1) {
          box(wood, uu + 0.4, v + 0.25, y + 0.05, 0.9, 0.09, 0.09); // a post lying where it fell
          continue;
        }
        b.add('box', L >= 2 ? PALETTE.stone.warm : PALETTE.stone.dark, at(uu, v, y + 0.06), [0.2, 0.12, 0.2]);
        b.add('cylinder', wood, at(uu, v, y + H / 2), [0.09, H, 0.09]);
        if (L >= 2) {
          box(wood, uu, v, y + 0.135, 0.165, 0.04, 0.165);
          box(wood, uu, v, y + H - 0.03, 0.175, 0.06, 0.175);
          for (const rise of [0.17, H - 0.075])
            b.add('cylinder', PALETTE.brass, at(uu, v, y + rise), [0.12, 0.03, 0.12]);
        }
      }
      if (L >= 2 || v < 1) box(wood, len / 2, v, y + H + 0.04, len + 0.3, 0.08, 0.09);
    }
    // rafters across the path
    const n = len * 2 + 1;
    for (let i = 0; i < n; i++) {
      if (L < 2 && i % 3 !== 0) continue;
      box(wood, (i / (n - 1)) * len, span / 2, y + H + 0.11, 0.06, 0.06, span + 0.3);
    }
    // Planting, from the same leaves and flowers as the rest of the park. A vine hangs from the edge it is given,
    // running along its local +x with its leaves facing +z: `turn` lays that along a side beam, facing outwards.
    const stage = L >= 4 ? 4 : L >= 3 ? 3 : L >= 2 ? 2 : 0;
    const vine = (u: number, outer: boolean, yy: number, hang: number, scale: number, variant: number) => {
      const turn = alongX ? (outer ? 0 : Math.PI) : outer ? -Math.PI / 2 : Math.PI / 2;
      const [wx, , wz] = at(alongX === outer ? u : u + scale, outer ? span + 0.02 : -0.02, 0);
      fb.add(vineGeo(stage, hang, variant, 1), wx, yy, wz, turn, scale);
    };
    for (const outer of [false, true]) {
      if (L < 2) {
        // dead strands on the old frame
        for (let u = 0; u < len; u += 2) vine(u, outer, y + H, 0.3, 1, p.x + u);
        continue;
      }
      // a fringe along each beam, longer as the park wakes, and a climber down each post
      for (let u = 0; u < len; u++) vine(u, outer, y + H + 0.02, 0.22 + 0.08 * (stage - 2) + r.range(0, 0.15), 1, p.x * 7 + u + (outer ? 11 : 0));
      for (let u = 0; u <= len; u++) vine(Math.min(len - 0.17, Math.max(-0.17, u - 0.17)), outer, y + H, 3.2, 0.34, p.z * 5 + u + (outer ? 3 : 0));
    }
    if (L < 2) return;
    // the roof: leafy shrubs along both beams (in flower from stage 3), then flowers standing among them
    for (let i = 0; i < len * 3; i++) {
      const u = (i + 0.5) / 3;
      for (const v of [0.04, span - 0.04]) {
        const [wx, wy, wz] = at(u + r.range(-0.08, 0.08), v, y + H + 0.08);
        fb.add(leafyShrubGeo(i + (v > 1 ? 3 : 0), 1, L >= 3 && i % 2 === 0), wx, wy, wz, r.range(0, 6.28), r.range(0.68, 0.86));
        if (L < 3) continue;
        const side = v > 1 ? 1 : -1;
        if (this.ctx.lod && this.detail !== 'low') {
          const seed = i + side * 7;
          const lip = v + side * 0.14;
          const face = alongX ? (side > 0 ? 0 : Math.PI) : -side * Math.PI / 2;
          fb.add(trailingLeavesGeo(seed), ...at(u, lip, y + H + 0.21), face, 0.73 + dhash(i, side, 28) * 0.52);
          fb.add(gardenSprayGeo(seed), ...at(u, lip, y + H + 0.16), i * 2.4, 1.58);
          if (i % 3 !== 1 || L === 4)
            fb.add(wisteriaGeo(seed), ...at(u, lip + side * 0.12, y + H + 0.13), alongX ? 0 : Math.PI / 2, 0.72 + dhash(i, side, 19) * 0.68);
        }
        const [fx, fy, fz] = at(u + 0.25, v + (v > 1 ? -0.1 : 0.1), y + H + 0.1);
        fb.add(flowerGeo('lavender', i % 2, true, i, 1), fx, fy, fz, i * 1.3, 0.95);
      }
    }
    if (L < 4) return;
    for (let i = 0; i < len * 2; i++) {
      const [wx, wy, wz] = at(r.range(0.2, len - 0.2), r.range(0.4, span - 0.4), y + H + 0.14);
      if (i % 3 === 0) fb.add(leafyShrubGeo(i + 1, 1, true), wx, wy, wz, i * 2.1, 0.6);
      else fb.add(flowerGeo(i % 2 ? 'cosmos' : 'daisy', i, true, i, 1), wx, wy, wz, i * 1.7, 0.9);
    }
  }

  /**
   * Phase 5 E16: a restored tile, by stage. Each stage reads differently at gameplay zoom:
   *  1 Restored: pale young grass, short tufts;
   *  2 Blooming: fresh green with two tight flower clusters of one colour each (patches of colour);
   *  3 Thriving: deep lush green; a tree, or a seeded mix of shrubs, tall flower spikes and mossy rocks;
   *  4 Radiant: the Thriving tile under a warm golden glow with luminous gold flowers.
   * Lawns get a darker trimmed edge where they meet paving, and paving a raised white border where it meets
   * lawn. All of it is low and inside the tile, so the grid and the restored/dead contrast stay readable.
   */
  private restoredTile(b: Sink, t: TileData, h: number, x: number, z: number, top: number, f: string, r: VRng) {
    void r;
    const stage = Math.max(1, Math.min(4, this.sim.water.bloomShown(t) || 1)); // E23.4.4: fades by low water
    const grass = grassTone(stage, t.x, t.z);
    const planted = !!t.plant && !this.sim.decay.wilting(t);
    const c = this.ctx;
    if (f === 'paving') {
      // Look 3.2: clean stone slabs, moss and tiny flowers in the gaps; a street tree stands in a stone planter.
      paving(c, t, true, x, z, h);
      if (treeSpot(t, this.areaType, treeWorldOf(this.sim))?.planter) planterBed(c, t, true, x, z, top, 0.62, 0.62);
      this.edges(b, t, x, z, top, true);
    } else if (f === 'road') {
      // Look 2.5: a restored road keeps its surface (cleaner), with greenery creeping in from the edges.
      const piece = this.roads?.pieceAt(t.x, t.z);
      b.add('box', piece?.tier === 'arterial' ? PALETTE.paving.arterialAlive : PALETTE.paving.roadAlive, [x, h, z], [1, 0.16, 1]);
      if (piece) this.roadMarks(b, piece, t, x, z, top, true);
      else if (t.variant % 3 === 0) b.add('box', PALETTE.paving.roadLine, [x, top + 0.004, z], [0.12, 0.01, 0.4]);
      for (const [dx, dz] of EDGE_DIRS) {
        const n = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
        if (!n || (n.feature ?? 'lawn') === 'road') continue;
        b.add('box', grass, [x + dx * 0.43, top + 0.004, z + dz * 0.43], [dx ? 0.14 : 1, 0.012, dz ? 0.14 : 1]);
        // Stagger the roots along the kerb. Arching tips and leaves sway with the lawn.
        const nTufts = this.ctx.dens < 0.6 ? 3 : 6;
        for (let i = 0; i < nTufts; i++) {
          const along = (i + r.range(0.2, 0.8)) / nTufts - 0.5;
          const offset = r.range(0.39, 0.46);
          const px = x + (dx ? dx * offset : along), pz = z + (dz ? dz * offset : along);
          this.scatter.add(grassGeo(stage, t.variant + i, 1), px, top + 0.009, pz, r.next() * 6.28, r.range(0.84, 1.46));
          if (i === 1 && dhash(t.x, t.z, 298 + dx + 2 * dz) < 0.33)
            this.scatter.add(flowerGeo('wild', t.variant, true, i, 1), px, top + 0.009, pz, t.variant, 0.63);
        }
      }
      return;
    } else if (f === 'sand' && zoneOf(c, t.x, t.z) === 'beach') {
      // P7-E28: the beach by the sea stays sand once restored (clean and pale; it blends into the lawn behind it).
      // Visual only: the tile is still restored ground with its own feature.
      this.slab(b, PALETTE.beachSand[((t.variant % 3) + 3) % 3], [x, h, z], [1, 0.16, 1]);
      turfTop(c, t, top);
      beachDressing(c, t, x, z, top);
      if (planted) this.plantExtras(t, x, z, top);
      return;
    } else {
      this.slab(b, grass, [x, h, z], [1, 0.16, 1]);
      turfTop(c, t, top); // Look 3.3: corner-blended turf, no square seams between lawns
      this.grassTop(t, top);
      lawnFringe(c, t, top); // P7-E28: a ragged grass edge over dead ground next door, not a grid of squares
      this.edges(b, t, x, z, top, false);
      if (this.sim.areas.map.gen === ISLAND_GEN && onSpillway(t.x, t.z) && !planted) return;
      // Look 3.9: some reservoir clay becomes a raised bed
      if (f === 'clay' && stage >= 2 && dhash(t.x, t.z, 221) < 0.25 && !treeSpot(t, this.areaType, treeWorldOf(this.sim))) {
        planterBed(c, t, true, x, z, top, 0.9, 0.9);
        return;
      }
    }
    if (f === 'paving') {
      grassTufts(c, t, stage, x, z, top, 0.2, 1);
      this.addTree(t, h, 1);
      return;
    }
    // P7-E28 (#714): natural ground is planted by its zone (lawn, meadow, bed, shore, woodland floor, path border,
    // clearing), in layers that fill in with the bloom stage, instead of the same drifts on every tile
    const zone = zoneOf(c, t.x, t.z);
    if (planted) this.plantExtras(t, x, z, top); // E23.2.2: what a loaded pulse grew
    const tree = this.addTree(t, h, 1);
    zonedPlanting(c, t, stage, x, z, top, zone, tree || planted);
    if (this.inPark && c.lod && !t.laid && !t.occupantId && !this.sim.decay.wilting(t)) {
      // Cross the jittered grids to fill the gaps between tufts. Keep the
      // extra density close to the camera and leave laid paths unobstructed.
      if (this.detail !== 'low') {
        const layers = c.lod === 2 ? (this.detail === 'high' ? 5 : 2) : 1;
        for (let i = 0; i < layers; i++) {
          const yaw = i * Math.PI / 2;
          const seed = i < 4 ? t.variant + i : t.variant + 2;
          c.fb.add(turfGeo(stage, seed, c.lod), x, top, z, yaw, 0.99 - i * 0.018);
        }
      }
      if (this.level >= 2 && !tree && !planted) this.parkFlowers(t, x, z, top, stage);
    }
    if (stage <= 2 && !tree && (zone === 'open_lawn' || zone === 'landmark_clearance') && dhash(t.x, t.z, 67) < 0.07) {
      // the odd pebble in young lawns (seeded), so open lawn doesn't repeat exactly
      b.add('sphere', PALETTE.stone.pebble, this.at(x + (dhash(t.x, t.z, 68) - 0.5) * 0.6, top + 0.03, z + (dhash(t.x, t.z, 69) - 0.5) * 0.6, 0.08), [0.16, 0.08, 0.13]);
    }
  }

  /**
   * E23.2.2.2: what a loaded pulse grew. A wildflower meadow (seeds) is a scatter of mixed wildflowers; a rare seed
   * grows its region's own flower, taller and denser; fertiliser grows a young tree (unless the tile already has
   * one) in a ring of flowering shrubs. Seeded per tile, so a chunk rebuild draws the same plants.
   */
  private plantExtras(t: TileData, x: number, z: number, top: number) {
    const fb = this.scatter;
    const at = (i: number, salt: number) => [x + (dhash(t.x, t.z, salt + i * 7) - 0.5) * 0.78, z + (dhash(t.x, t.z, salt + i * 7 + 3) - 0.5) * 0.78] as const;
    if (t.plant === 'meadow') {
      const mix = ['daisy', 'cosmos', 'wild', 'lavender'] as const;
      for (let i = 0; i < 7; i++) {
        const [px, pz] = at(i, 901);
        fb.add(flowerGeo(mix[(t.variant + i) % mix.length], i, true, t.variant + i, 1), px, top, pz, i * 1.9, 0.85 + dhash(t.x, t.z, 950 + i) * 0.3);
      }
    } else if (t.plant === 'rare') {
      const rp = RARE_PLANTS[this.sim.areas.areaOf(t) ?? ''] ?? RARE_PLANT_DEFAULT;
      for (let i = 0; i < 9; i++) {
        const [px, pz] = at(i, 911);
        fb.add(tintGeo(flowerGeo(rp.flower, i, true, t.variant + i * 3, 1), rp.tint), px, top, pz, i * 2.3, rp.height * (0.95 + dhash(t.x, t.z, 960 + i) * 0.3));
      }
      fb.add(leafyShrubGeo(t.variant, 1, true), x, top, z, t.variant, 0.55);
    } else if (t.plant === 'grove') {
      if (!treeSpot(t, this.areaType, treeWorldOf(this.sim))) {
        const kinds = ['oak', 'cherry', 'birch'] as const;
        fb.add(treeGeo(kinds[t.variant % kinds.length], 3, t.variant, 1), x + (dhash(t.x, t.z, 921) - 0.5) * 0.2, top, z + (dhash(t.x, t.z, 922) - 0.5) * 0.2, t.variant * 0.7, 0.55);
      }
      for (let i = 0; i < 3; i++) {
        const [px, pz] = at(i, 931);
        fb.add(leafyShrubGeo(t.variant + i, 1, true), px, top, pz, i * 2.1, 0.5);
      }
    }
  }

  /**
   * Phase 5 E16: where restored lawn meets restored paving, the lawn gets a trimmed darker edge and the paving a
   * raised white border (only on that side; neighbours in chunks not generated yet are skipped).
   */
  private edges(b: Sink, t: TileData, x: number, z: number, top: number, paving: boolean) {
    for (const [dx, dz] of EDGE_DIRS) {
      const n = this.sim.grid.peek(t.roofId, t.x + dx, t.z + dz);
      if (!n || n.ground !== 'restored' || n.blocked || n.occupantId) continue;
      if (this.styleFor(n) || this.styleFor(t)) continue; // #916: a surface draws its own edge, along its curves
      const nf = n.feature ?? 'lawn';
      if (paving ? nf !== 'lawn' : nf !== 'paving') continue;
      const ex = x + dx * (paving ? 0.455 : 0.47);
      const ez = z + dz * (paving ? 0.455 : 0.47);
      const sx = dx ? (paving ? 0.07 : 0.05) : 0.98;
      const sz = dz ? (paving ? 0.07 : 0.05) : 0.98;
      if (paving) b.add('box', PALETTE.stone.bright, [ex, top + 0.015, ez], [sx, 0.05, sz]);
      else b.add('box', PALETTE.lawn.edge, [ex, top - 0.02, ez], [sx, 0.03, sz]);
    }
  }

  /** Small props on obstacle tiles (benches, stalls, stumps…). */
  /** A skyscraper built into meshes of its own (walls and planting), so it can fade without touching its chunk. */
  private tower(p: BuildingPlot, h: number, alive: boolean, grey: number): Tower {
    const b = new MeshBuilder();
    const fb = new FoliageBuilder();
    b.grey = fb.grey = grey;
    const keep = { fb: this.fb, sink: this.sink };
    this.fb = fb;
    this.sink = b;
    this.building(b, p, h, alive, false);
    this.fb = keep.fb;
    this.sink = keep.sink;
    const t: Tower = { x: p.x + p.w / 2, z: p.z + p.d / 2, base: h + 0.08, top: h + 0.08 + p.storeys * CITY_GEN.buildings.storey, r: Math.max(p.w, p.d) / 2, entities: [], mis: [], a: 1, to: 1 };
    const parts: [pc.Mesh | undefined, pc.Material][] = [[b.build(this.device), towerMaterial()], [fb.build(this.device), foliageMaterial()]];
    for (const [mesh, material] of parts) {
      if (!mesh) continue;
      const mi = new pc.MeshInstance(mesh, material);
      const e = new pc.Entity('tower');
      e.addComponent('render', { meshInstances: [mi], castShadows: true, receiveShadows: true });
      this.root.addChild(e);
      t.entities.push(e);
      t.mis.push(mi);
    }
    return t;
  }

  /**
   * See-through skyscrapers. `points` are screen positions (pixels) to keep in view, each with the view depth of the
   * ground there: the cursor and the middle of the view. A tower standing in front of one fades to a ghost; it
   * comes back when it no longer covers any. Called once per frame.
   */
  fadeTowers(dt: number, cam: pc.CameraComponent, points: { x: number; y: number; depth: number }[], through?: pc.Vec3) {
    const eye = cam.entity.getPosition();
    const fwd = cam.entity.forward;
    const a = new pc.Vec3();
    const c = new pc.Vec3();
    const k = Math.min(1, dt * TOWER_FADE.speed);
    for (const v of this.views.values()) {
      if (!v.towers) continue;
      for (const t of v.towers) {
        let cover = false;
        const depth = (t.x - eye.x) * fwd.x + (t.base - eye.y) * fwd.y + (t.z - eye.z) * fwd.z;
        if (points.length && depth > 0.2) {
          cam.worldToScreen(new pc.Vec3(t.x, t.base, t.z), a);
          cam.worldToScreen(new pc.Vec3(t.x, t.top, t.z), c);
          const sx = c.x - a.x;
          const sy = c.y - a.y;
          const len = Math.max(1, Math.hypot(sx, sy));
          // its half width on screen, from its height on screen (plus a little, so the edge doesn't flicker)
          const half = (t.r / (t.top - t.base)) * len * 1.25;
          for (const p of points) {
            if (p.depth < depth + t.r + 0.5) continue; // the point is in front of the tower (or on it)
            const u = Math.min(1, Math.max(0, ((p.x - a.x) * sx + (p.y - a.y) * sy) / (len * len)));
            if (Math.hypot(p.x - (a.x + sx * u), p.y - (a.y + sy * u)) < half) cover = true;
          }
        }
        // E21.22: anything standing between the camera and bloombot fades (a world-space test of the sight line)
        if (!cover && through && blocksSight(eye, through, t)) cover = true;
        t.to = cover ? this.fadeTo : 1;
        if (Math.abs(t.to - t.a) < 0.004) {
          if (t.a === t.to) continue;
          t.a = t.to;
        } else t.a += (t.to - t.a) * k;
        for (const mi of t.mis) mi.setParameter('material_opacity', t.a);
      }
    }
  }

  /**
   * A real city building, by its height: a house (one or two storeys: pitched tile roof, chimney, door), a town
   * block (flat roof that blooms when clear), or a skyscraper (six storeys and up: a podium, a glass shaft and a
   * set-back crown, with planted terraces on the ledges once the area is clear).
   */
  private building(b: MeshBuilder, p: BuildingPlot, h: number, alive: boolean, far = false) {
    const S = CITY_GEN.buildings.storey;
    const base = h + 0.08;
    const cx = p.x + p.w / 2;
    const cz = p.z + p.d / 2;
    const bw = p.w - 0.25;
    const bd = p.d - 0.25;
    const wall = (alive ? PALETTE.building.wallsAlive : PALETTE.building.wallsDead)[p.style % 5];
    const glass = alive ? PALETTE.building.glassAlive : PALETTE.building.glassDead;
    if (p.storeys >= 6) return this.skyscraper(b, p, base, wall, glass, alive, far);
    const H = p.storeys * S;
    const top = base + H;
    const house = p.storeys <= 2;
    if (house && !far) {
      SOLID_SINK.current?.prim([cx, base + H / 2, cz], [bw, H, bd]);
      this.fb.grey = b.grey;
      this.unsolid(() => cottageWalls(b, this.fb, p, base, S, wall, alive));
    } else b.add('box', wall, [cx, base + H / 2, cz], [bw, H, bd]);
    if (house) this.gable(b, p, top, wall, alive, far);
    if (far) {
      if (!house) b.add('box', alive ? PALETTE.building.roofGarden : PALETTE.building.roofDead, [cx, top + 0.03, cz], [bw * 0.9, 0.06, bd * 0.9]);
      return;
    }
    const south = p.z + p.d - 0.12 + 0.005;
    const east = p.x + p.w - 0.12 + 0.005;
    if (house) {
      buildingDressing(this.ctx, p, h, H, alive);
      return;
    }
    // Window bands on the two faces the camera sees (south and east), one per storey.
    for (let i = 0; i < p.storeys; i++) {
      const y = base + S * (i + 0.55);
      b.add('box', glass, [cx, y, south], [bw * 0.82, S * 0.38, 0.02]);
      b.add('box', glass, [east, y, cz], [0.02, S * 0.38, bd * 0.82]);
    }
    // Parapet and roof.
    b.add('box', alive ? PALETTE.building.parapetAlive : PALETTE.stone.shadow, [cx, top + 0.04, cz], [bw + 0.06, 0.08, bd + 0.06]);
    if (alive) {
      // A roof garden, a solar panel or two, and vines down the sunny face.
      b.add('box', PALETTE.building.gardenBed, [cx, top + 0.09, cz], [bw * 0.86, 0.05, bd * 0.86]);
      const r = new VRng(p.style * 131 + p.x * 7 + p.z * 13);
      for (let i = 0; i < 1 + (p.style % 2); i++) b.add('box', PALETTE.panel, [p.x + 0.6 + i * 0.7, top + 0.2, p.z + 0.6], [0.5, 0.04, 0.4]);
      this.fb.grey = b.grey;
      for (let i = 0; i < 3; i++) this.fb.add(leafyShrubGeo(p.style + i, 1, i % 2 === 0), p.x + r.range(0.5, p.w - 0.5), top + 0.1, p.z + r.range(0.9, p.d - 0.4), r.range(0, 6.28), r.range(0.5, 0.7));
    } else {
      // A rusty water tank or a dead antenna on the roof.
      if (p.style % 3 === 0) b.add('cylinder', PALETTE.building.tank, [p.x + 0.6, top + 0.3, p.z + 0.6], [0.4, 0.45, 0.4]);
      else b.add('box', PALETTE.paving.crack, [p.x + p.w - 0.5, top + 0.4, p.z + 0.5], [0.04, 0.7, 0.04]);
    }
    buildingDressing(this.ctx, p, h, H, alive); // Look 3.8/3.11: ivy down the facades, wall clutter
  }

  /** A house's pitched roof: two tiled slopes off a ridge along the longer side, gable ends in the wall colour, a chimney. */
  private gable(b: MeshBuilder, p: BuildingPlot, y0: number, wall: string, alive: boolean, far: boolean) {
    const cx = p.x + p.w / 2;
    const cz = p.z + p.d / 2;
    const bw = p.w - 0.25;
    const bd = p.d - 0.25;
    const alongX = bw >= bd;
    const half = (alongX ? bd : bw) / 2;
    const len = (alongX ? bw : bd) / 2;
    const eave = 0.1;
    const rise = half * 0.8;
    const y1 = y0 + rise;
    const ye = y0 - (eave * rise) / half; // the eaves hang a little past the wall, a little lower
    const tiles = p.style % 3 === 1 ? (alive ? PALETTE.metal.slate : PALETTE.building.roofDead) : alive ? PALETTE.terracotta : PALETTE.terracottaDead;
    // along = the ridge axis, across = the slope axis
    const P = (along: number, y: number, across: number): V3 => (alongX ? [cx + along, y, cz + across] : [cx + across, y, cz + along]);
    const N = (along: number, y: number, across: number): V3 => (alongX ? [along, y, across] : [across, y, along]);
    const nl = Math.hypot(rise, half);
    for (const side of [-1, 1]) {
      const n = N(0, half / nl, (side * rise) / nl);
      const a = P(-len, ye, side * (half + eave));
      const c = P(len, ye, side * (half + eave));
      b.tri(tiles, a, c, P(len, y1, 0), n);
      b.tri(tiles, a, P(len, y1, 0), P(-len, y1, 0), n);
      b.tri(wall, P(side * len, y0, -half), P(side * len, y0, half), P(side * len, y1, 0), N(side, 0, 0));
    }
    const brick = alive ? PALETTE.bricks[p.style % 3] : PALETTE.building.tank;
    const stack = (y: number) => P(len * .45, y, half * .4);
    const cap = y0 + rise * 1.2;
    b.add('box', brick, stack(y0 + rise * .75), [.24, rise * .9, .24]);
    const beam = alive ? PALETTE.wood.deep : PALETTE.woodDead;
    b.add('box', beam, P(0, y1 + .03, 0), N(2 * len + .22, .12, .18));
    b.add('box', PALETTE.stone.warm, stack(cap), [.34, .075, .34]);
    if (far) return;
    this.unsolid(() => {
      const width = len + .09;
      const rows = Math.ceil(nl / .27);
      const pitch = (half + eave) / rows;
      const spacing = width * 2 / Math.ceil(width * 2 / .32);
      const shades = !alive ? [tiles, tones.slate14, tones.slate16] : p.style % 3 === 1
        ? [tiles, mixHex(tiles, tones.slate12, .43), mixHex(tiles, tones.slate8, .51), mixHex(tiles, tones.slate24, .44)] : [tiles, tones.clay24, tones.clay27, tones.clay32];
      for (const side of [-1, 1]) {
        const normal = N(0, half / nl, side * rise / nl);
        b.add('box', beam, P(0, ye - .035, side * (half + eave)), N(width * 2, .092, .08));
        // Overlap staggered shingles. The downturned lip catches a line of shade under each course.
        for (let row = 0; row < rows; row++) {
          const z = row * pitch;
          for (let col = 0; col < Math.ceil(width * 2 / spacing) + 1; col++) {
            const start = -width + (col - .5 * (row % 2)) * spacing;
            const l = Math.max(-width, start) + .004, r = Math.min(width, start + spacing) - .004;
            if (r <= l) continue;
            const tone = shades[Math.floor(dhash(p.x + col, p.z + row, 42 + side) * shades.length)];
            const top = y1 - z * .8 + .012, bottom = top - pitch * .8 + .035;
            const a = P(l, top, side * z), c = P(r, top, side * z);
            const d = P(l, bottom, side * (z + pitch)), e = P(r, bottom, side * (z + pitch));
            b.tri(tone, a, c, d, normal);
            b.tri(tone, d, c, e, normal);
            const lip = N(0, 0, side);
            const f = P(l, bottom - .05, side * (z + pitch)), g = P(r, bottom - .05, side * (z + pitch));
            b.tri(beam, d, e, f, lip);
            b.tri(beam, f, g, e, lip);
          }
        }
        // Timber fascia and louvred loft vents on the gable ends.
        for (const slope of [-1, 1]) {
          const edge = (z: number, h: number) => P(side * width, y1 - z * .8 + h, slope * z);
          const n = N(side, 0, 0);
          const a = edge(0, .04), c = edge(half + eave, .04), d = edge(half + eave, -.08);
          b.tri(beam, a, c, d, n);
          b.tri(beam, a, d, edge(0, -.08), n);
        }
        b.add('box', beam, P(side * len, y0 + rise * .36, 0), N(.045, .32, .39));
        for (let j = -2; j <= 2; j++)
          b.add('box', PALETTE.wood.mid, P(side * (len + .035), y0 + rise * .36 + j * .056, 0), N(.04, .026, .34));
      }
      for (let y = cap - .1; y > y0 + rise * .55; y -= .1)
        b.add('box', PALETTE.stone.shadow, stack(y), [.245, .013, .245]);
      b.add('cylinder', brick, stack(cap + .12), [.19, .18, .19]);
      b.add('cylinder', beam, stack(cap + .22), [.23, .05, .23]);
    });
  }

  /**
   * A skyscraper: a two-storey podium over the whole plot, a glass shaft set in from it, and a narrower crown, each
   * with window bands on the faces the camera sees. Clear, its ledges and roof are planted terraces with solar
   * panels and a mast; in the fog it is a dark shell with a dead antenna.
   */
  private skyscraper(b: MeshBuilder, p: BuildingPlot, base: number, wall: string, glass: string, alive: boolean, far: boolean) {
    const S = CITY_GEN.buildings.storey;
    const cx = p.x + p.w / 2;
    const cz = p.z + p.d / 2;
    const bw = p.w - 0.25;
    const bd = p.d - 0.25;
    const n = p.storeys;
    const crownFrom = Math.max(4, Math.round(n * 0.72));
    // tiers: [first storey, storeys, footprint scale]
    const tiers: [number, number, number][] = [[0, 2, 1], [2, crownFrom - 2, 0.84], [crownFrom, n - crownFrom, 0.62]];
    const trim = alive ? PALETTE.building.parapetAlive : PALETTE.stone.shadow;
    const r = new VRng(p.style * 131 + p.x * 7 + p.z * 13);
    if (!far) this.fb.grey = b.grey;
    tiers.forEach(([from, count, k], ti) => {
      if (count <= 0) return;
      const w = bw * k;
      const d = bd * k;
      const y0 = base + from * S;
      const H = count * S;
      b.add('box', wall, [cx, y0 + H / 2, cz], [w, H, d]);
      const last = ti === tiers.length - 1 || tiers[ti + 1][1] <= 0;
      if (far) {
        b.add('box', glass, [cx, y0 + H / 2, cz + d / 2 + 0.004], [w * 0.84, H * 0.86, 0.01]);
        b.add('box', glass, [cx + w / 2 + 0.004, y0 + H / 2, cz], [0.01, H * 0.86, d * 0.84]);
        if (last) b.add('box', alive ? PALETTE.building.roofGarden : PALETTE.building.roofDead, [cx, y0 + H + 0.03, cz], [w * 0.9, 0.06, d * 0.9]);
        return;
      }
      for (let i = 0; i < count; i++) {
        const y = y0 + S * (i + 0.55);
        const tall = ti === 0 && i === 0 ? 0.62 : 0.5; // a glazed ground floor
        b.add('box', glass, [cx, y, cz + d / 2 + 0.005], [w * 0.86, S * tall, 0.02]);
        b.add('box', glass, [cx + w / 2 + 0.005, y, cz], [0.02, S * tall, d * 0.86]);
      }
      // corner piers up the faces the camera sees, and a ledge on top of the tier
      for (const [px, pz] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2]]) b.add('box', trim, [cx + px, y0 + H / 2, cz + pz], [0.09, H, 0.09]);
      b.add('box', trim, [cx, y0 + H + 0.035, cz], [w + 0.08, 0.07, d + 0.08]);
      if (alive) {
        // a planted terrace on the ledge (the roof, for the crown)
        b.add('box', PALETTE.building.gardenBed, [cx, y0 + H + 0.08, cz], [w * 0.92, 0.04, d * 0.92]);
        for (let i = 0; i < (last ? 3 : 4); i++) {
          // on the crown anywhere on the roof; lower down along the south and east ledges
          const u = r.range(-0.42, 0.42);
          const sx = last ? u * w : i % 2 ? w * 0.46 : u * w;
          const sz = last ? r.range(-0.4, 0.4) * d : i % 2 ? u * d : d * 0.46;
          this.fb.add(leafyShrubGeo(p.style + i + ti * 3, 1, i % 2 === 0), cx + sx, y0 + H + 0.09, cz + sz, r.range(0, 6.28), r.range(0.45, 0.65));
        }
        if (!last) for (let i = 0; i < Math.floor(w); i++) if (r.next() < 0.7) this.fb.add(vineGeo(4, S * r.range(0.9, 1.8), p.x + i + ti, 1), cx - w / 2 + 0.3 + i, y0 + H + 0.06, cz + d / 2 + 0.05, 0, 1);
      }
      if (last) {
        const top = y0 + H + 0.07;
        if (alive) {
          b.add('box', PALETTE.panel, [cx - w * 0.2, top + 0.14, cz - d * 0.2], [Math.min(0.6, w * 0.4), 0.04, Math.min(0.45, d * 0.35)]);
          b.add('box', trim, [cx + w * 0.25, top + 0.45, cz - d * 0.25], [0.05, 0.9, 0.05]);
          b.add('box', PALETTE.glow.lamp, [cx + w * 0.25, top + 0.92, cz - d * 0.25], 0.09, 0.8);
        } else {
          b.add('cylinder', PALETTE.building.tank, [cx - w * 0.2, top + 0.2, cz - d * 0.2], [0.34, 0.4, 0.34]);
          b.add('box', PALETTE.paving.crack, [cx + w * 0.25, top + 0.4, cz - d * 0.25], [0.04, 0.8, 0.04]);
        }
      }
    });
    if (!far) buildingDressing(this.ctx, p, base - 0.08, 2 * S, alive); // ivy off the podium ledge, clutter at street level
  }

  /**
   * Look 4.9: the face of the raised city where it drops to a sunk neighbour chunk (side dx, dz). For the low
   * street-level step, a stone kerb. For a tall drop (TALL_DROP or more): a retaining wall with a plinth, two storeys of windows, pilasters, balconies with
   * planters, vines, and a coping with a low rail along the top edge. Only the sides the camera sees (east and
   * south) get the detail; the far sides are plain walls.
   */
  private facade(b: MeshBuilder, v: ChunkView, dx: number, dz: number, top: number, alive: boolean, far: boolean) {
    const N = CHUNK;
    const x0 = v.cx * N;
    const z0 = v.cz * N;
    const bottom = top - SINK - 0.4;
    const H = top + 0.08 - bottom;
    // Wall centre line, flush with the chunk edge; `along` runs the edge, `out` points down the drop.
    const ex = dx > 0 ? x0 + N : dx < 0 ? x0 : x0 + N / 2;
    const ez = dz > 0 ? z0 + N : dz < 0 ? z0 : z0 + N / 2;
    const alongX = dz !== 0;
    const at = (a: number, o: number, y: number): [number, number, number] => (alongX ? [x0 + a, y, ez + dz * o] : [ex + dx * o, y, z0 + a]);
    /** (along the edge, out from the wall, height) */
    const size = (a: number, o: number, y: number): [number, number, number] => (alongX ? [a, y, o] : [o, y, a]);
    const F = PALETTE.retaining;
    const pick = (c: readonly string[]) => (alive ? c[0] : c[1]);
    const stone = pick(F.stone);
    b.add('box', stone, at(N / 2, -FACADE_DEPTH / 2, bottom + H / 2), size(N, FACADE_DEPTH, H));
    if (far) return;
    const seen = dx > 0 || dz > 0;
    if (SINK < TALL_DROP) {
      // A street-level step: a stone kerb with a coping (Look 3 places railings, hedges and clutter along it).
      b.add('box', pick(F.coping), at(N / 2, 0.02, top + 0.1), size(N, 0.14, 0.08));
      if (seen) b.add('box', pick(F.plinth), at(N / 2, 0.02, bottom + 0.25), size(N, 0.04, 0.5));
      return;
    }
    // Coping and a low rail along the top edge (all sides: it outlines the terrace).
    b.add('box', pick(F.coping), at(N / 2, 0.02, top + 0.11), size(N, 0.12, 0.08));
    for (let a = 0.5; a < N; a += 2) b.add('box', F.rail, at(a, 0.02, top + 0.3), size(0.05, 0.05, 0.36));
    b.add('box', F.rail, at(N / 2, 0.02, top + 0.47), size(N, 0.04, 0.05));
    if (!seen) return;
    const glass = pick(F.glass);
    const r = new VRng(v.cx * 7919 + v.cz * 104729 + dx * 13 + dz * 31);
    // Plinth band and a darker foot.
    b.add('box', pick(F.plinth), at(N / 2, 0.02, bottom + 0.35), size(N, 0.06, 0.7));
    const storey = (SINK - 0.3) / 2;
    for (let f = 0; f < 2; f++) {
      const y = bottom + 0.7 + storey * (f + 0.5);
      for (let a = 1; a < N; a += 2) {
        if (r.next() < 0.12) continue; // a blank bay now and then
        b.add('box', glass, at(a, 0.015, y), size(1.05, 0.03, storey * 0.5));
        b.add('box', pick(F.sill), at(a, 0.03, y - storey * 0.3), size(1.25, 0.08, 0.06)); // sill
      }
      // Cornice between the storeys.
      b.add('box', pick(F.cornice), at(N / 2, 0.04, bottom + 0.7 + storey * (f + 1) - 0.05), size(N, 0.1, 0.08));
    }
    // Pilasters.
    for (let a = 0; a <= N; a += 4) b.add('box', pick(F.pilaster), at(a, 0.05, bottom + H / 2), size(0.3, 0.1, H));
    // Balconies with planters on the upper storey, and vines down the wall once the area is alive.
    const yb = bottom + 0.7 + storey;
    for (let a = 2; a < N; a += 4) {
      if (r.next() < 0.3) continue;
      b.add('box', pick(F.balcony), at(a, 0.28, yb), size(1.6, 0.5, 0.08));
      b.add('box', F.rail, at(a, 0.52, yb + 0.22), size(1.6, 0.04, 0.03));
      if (alive) for (let k = 0; k < 3; k++) b.add('sphere', k % 2 ? PALETTE.flower[(a + k) % PALETTE.flower.length] : PALETTE.shrub[k % 3], at(a - 0.5 + k * 0.5, 0.3, yb + 0.12), [0.26, 0.2, 0.26]);
    }
    if (alive)
      for (let i = 0; i < 4; i++) {
        const a = r.range(0.6, N - 0.6);
        const len = r.range(0.8, H * 0.8);
        b.add('box', F.vine[i % 2 ? 0 : 1], at(a, 0.07, top - len / 2), size(0.22, 0.04, len));
      }
  }

  /** Low lawn flowers, with deeper drifts of colour against the walks and hedge. */
  private parkFlowers(t: TileData, x: number, z: number, top: number, stage: number) {
    const c = this.ctx;
    const rich = this.detail === 'high' && c.lod === 2;
    for (const [dx, dz] of EDGE_DIRS) {
      const n = c.peek(t.x + dx, t.z + dz);
      const border = t.x + dx < 0 || t.z + dz < 0 || t.x + dx >= CHUNK || t.z + dz >= CHUNK;
      if (!border && (n?.feature !== 'paving' || n.laid)) continue;
      const k = dhash(t.x + dx, t.z + dz, 801);
      const count = rich ? (border ? 4 : k < 0.42 ? 1 : 3) : 1;
      for (let i = 0; i < count; i++) {
        const offset = ((i + 0.5) / count - 0.5) * 0.92 + (dhash(t.x, t.z, 802 + i) - 0.5) * 0.15;
        const inset = 0.27 + 0.13 * dhash(t.x, t.z, 812 + i);
        const px = x + dx * inset + dz * offset;
        const pz = z + dz * inset + dx * offset;
        const size = (border ? 1.45 : 0.72) + 0.36 * k + stage * 0.05;
        const seed = t.variant + i;
        c.fb.add(gardenSprayGeo(seed), px, top, pz, seed * 2.4, size);
        if (rich) c.fb.add(grassGeo(3, seed, 1), px - dz * 0.12, top, pz - dx * 0.12, seed, size);
        if (rich && i === 1 && k > 0.55)
          c.fb.add(flowerGeo('lavender', seed, true, seed, 1), px, top, pz, seed, size * 1.18);
      }
    }
    if (rich) {
      for (let i = 0; i < 9; i++) {
        const px = x + dhash(t.x, t.z, 831 + i) * 0.94 - 0.47;
        const pz = z + dhash(t.x, t.z, 841 + i) * 0.94 - 0.47;
        c.fb.add(i % 3 === 0 ? flowerGeo('wild', i, true, t.variant, 0) : grassGeo(2, i, 1), px, top, pz, i * 2.4, i % 3 ? 0.55 : 0.94);
      }
    }
  }

  /** A tree in a stone planter: bare twigs until it leafs out. */
  private planterTree(b: Sink, x: number, y: number, z: number, leafy: boolean) {
    b.add('box', leafy ? PALETTE.stone.warm : PALETTE.props.planterDead, [x, y + 0.09, z], [0.26, 0.18, 0.26]);
    if (leafy) {
      b.add('box', PALETTE.stone.cream, [x, y + 0.173, z], [0.29, 0.035, 0.29]);
      b.add('box', PALETTE.brass, [x, y + 0.147, z], [0.268, 0.015, 0.268]);
      b.add('box', PALETTE.soil, [x, y + 0.19, z], [0.225, 0.01, 0.225]);
      this.fb.add(treeGeo('cherry', 2, 1, 1), x, y + 0.19, z, 0.7, 0.68);
      if (this.ctx.lod) this.fb.add(gardenSprayGeo(0), x, y + 0.19, z, 0.4, 0.85);
    } else {
      b.add('cylinder', PALETTE.trunk, [x, y + 0.36, z], [0.04, 0.4, 0.04]);
      b.add('box', PALETTE.wood.bark, [x + 0.05, y + 0.58, z], [0.14, 0.02, 0.02]);
      b.add('box', PALETTE.wood.bark, [x - 0.04, y + 0.52, z + 0.03], [0.02, 0.02, 0.12]);
    }
  }

  /** E23.2.3: an old park bench that has not been mended yet. */
  private brokenBench(x: number, z: number): boolean {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    return !this.sim.rest.usable({ id: `bench:${bx}:${bz}`, x: bx, z: bz, kind: 'old', facing: 0 });
  }

  private prop(b: Sink, prop: string, x: number, y: number, z: number, r: VRng) {
    const loaded = this.propModel(prop, x, y, z);
    if (prop === 'bench') {
      const broken = this.brokenBench(x, z);
      if (!loaded) this.solidSink().addGeo(parkGeo('bench', broken), x, y, z, 0, 1);
      if (this.inPark) this.planterTree(b, x + ChunkRenderer.PLANTER_BESIDE, y, z - .04, this.level >= 3);
      if (broken) {
        b.add('box', PALETTE.wood.deep, [x + .08, y + .02, z + .3], [.6, .03, .07]);
        b.add('box', PALETTE.metal.rust, [x + .4, y + .025, z + .2], [.05, .05, .14]);
      }
      return;
    }
    if (prop === 'bandstand') {
      const first = PARK_LAYOUT.props.find(p => p.prop === 'bandstand')!.at;
      if (Math.floor(x) !== first[0] || Math.floor(z) !== first[1]) return;
      if (!loaded) this.solidSink().addGeo(parkGeo('bandstand', this.level < 2), x + .5, y, z + .5, 0, 1);
      return;
    }
    if (loaded) return;
    switch (prop) {
      case 'lamp':
        if (this.level >= 3) {
          // Relit: standing again, with a warm glowing lantern.
          b.add('cylinder', PALETTE.metal.dark, [x, y + 0.04, z], [0.22, 0.08, 0.22]);
          b.add('cylinder', PALETTE.metal.mid, [x, y + 0.55, z], [0.06, 1.0, 0.06]);
          b.add('box', PALETTE.metal.mid, [x, y + 1.06, z], [0.22, 0.04, 0.22]);
          b.add('sphere', PALETTE.flowers.radiantDisc, [x, y + 0.96, z], 0.16, 1);
          b.add('cylinder', PALETTE.glow.lamp, [x, y + 0.002, z], [0.9, 0.004, 0.9], 0.12); // its pool of light
        } else {
          b.add('box', PALETTE.metal.mid, [x, y + 0.05, z], [0.9, 0.06, 0.08]); // toppled
          b.add('sphere', PALETTE.props.lampToppled, [x + 0.42, y + 0.07, z], 0.12);
        }
        break;
      case 'barrel':
        b.add('cylinder', this.level >= 2 ? PALETTE.props.binAlive : PALETTE.props.bin, [x, y + 0.25, z], [0.4, 0.5, 0.4]);
        if (this.level >= 2) b.add('cylinder', PALETTE.aqua.surface, [x, y + 0.505, z], [0.34, 0.01, 0.34]);
        break;
      case 'bollard':
        b.add('cylinder', this.level >= 4 ? PALETTE.building.parapetClean : PALETTE.metal.grey, [x, y + 0.2, z], [0.14, 0.4, 0.14]);
        if (this.level >= 4) b.add('sphere', PALETTE.flower[(((Math.floor(x) + Math.floor(z)) % PALETTE.flower.length) + PALETTE.flower.length) % PALETTE.flower.length], [x, y + 0.44, z], [0.2, 0.12, 0.2]); // a flower cap
        break;
      case 'pillar':
        b.add('box', this.level >= 4 ? PALETTE.stone.light : PALETTE.stone.mid, [x, y + 0.45, z], [0.32, 0.9, 0.32]);
        b.add('box', PALETTE.stone.dark, [x + 0.1, y + 0.95, z], [0.2, 0.12, 0.3]);
        if (this.level >= 4) b.add('sphere', PALETTE.leaf.ivy, [x + 0.12, y + 0.5, z + 0.12], [0.14, 0.6, 0.12]); // ivy up the sunny side
        break;
      case 'post':
        b.add('cylinder', PALETTE.wood.post, [x, y + 0.3, z], [0.12, 0.6, 0.12]);
        if (this.level >= 4) b.add('cylinder', PALETTE.trim.brass, [x, y + 0.5, z], [0.16, 0.05, 0.16]); // a brass band
        break;
      case 'stall':
        b.add('box', this.level >= 4 ? PALETTE.wood.light : PALETTE.wood.crate, [x, y + 0.25, z], [0.8, 0.5, 0.6]);
        b.add('box', PALETTE.props.awning[r.next() < 0.5 ? 0 : 1], [x, y + 0.62, z], [0.95, 0.06, 0.75]);
        if (this.level >= 4) for (let i = 0; i < 3; i++) b.add('sphere', PALETTE.props.produce[i], [x - 0.25 + i * 0.25, y + 0.54, z + 0.1], 0.12); // produce
        break;
      case 'drain':
        b.add('box', PALETTE.metal.drain, [x, y + 0.02, z], [0.6, 0.04, 0.6]);
        if (this.level >= 4) b.add('box', PALETTE.water, [x, y + 0.045, z], [0.5, 0.01, 0.5]);
        break;
      default:
        b.add('cylinder', PALETTE.wood.bark, [x, y + 0.12, z], [0.36, 0.24, 0.36]);
        b.add('cylinder', this.level >= 4 ? PALETTE.leaf.light : PALETTE.props.planterSoilDead, [x, y + 0.25, z], [0.3, 0.02, 0.3]);
        if (this.level >= 4) {
          // a mossy stump with mushrooms
          b.add('cylinder', PALETTE.props.mushroomStem, [x + 0.2, y + 0.05, z + 0.1], [0.04, 0.1, 0.04]);
          b.add('sphere', PALETTE.props.mushroom, [x + 0.2, y + 0.11, z + 0.1], [0.12, 0.06, 0.12]);
          b.add('sphere', PALETTE.flowers.radiantFar, [x - 0.18, y + 0.06, z + 0.16], [0.08, 0.05, 0.08]);
        }
    }
  }

  // ───────────── fog ─────────────

  /** Fog alpha of one tile cell (0 clear … 1 thick). Uses area state for chunks not generated yet. */
  private fogAt(x: number, z: number): number {
    const s = this.sim;
    const id = s.areas.map.areaOfCell(x, z);
    const fog = s.areas.fog(id);
    if (fog === 'cleared') return 0;
    if (fog === 'hidden') return 1; // hidden and sealed areas: a solid wall of fog (owner, 18 Nov 2026)
    // An open region has no fog left: it is restored anywhere (E21.5), so a sheet over every dead tile only washed
    // the whole region out to a white haze. Its dead ground reads by colour instead.
    return 0;
  }

  private buildFog(v: ChunkView) {
    v.fogDirty = false;
    const N = CHUNK;
    const x0 = v.cx * N;
    const z0 = v.cz * N;
    // Per-cell alpha with a one-cell border, then each grid vertex takes the average of its four cells,
    // which gives soft, rolling fog edges.
    const A: number[] = [];
    let any = false;
    for (let z = -1; z <= N; z++)
      for (let x = -1; x <= N; x++) {
        const a = this.fogAt(x0 + x, z0 + z);
        A.push(a);
        if (a > 0.01) any = true;
      }
    if (!any) {
      v.fog = this.setMesh(v.fog, 'fog', undefined, vertexColourMaterial(), false);
      return;
    }
    const W = N + 2;
    const cell = (x: number, z: number) => A[(z + 1) * W + (x + 1)];
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const h = this.sim.grid.layer(GROUND)!.height - (v.sunk ? SINK : 0);
    const terraced = this.sim.grid.terraced(GROUND);
    // Denser fog (owner, 18 Nov 2026): three thicker sheets (one on Simple fog), stacked higher.
    const sheets = this.lowFog
      ? [{ y: 0.5, alpha: 0.95, tint: [112, 121, 132] }]
      : [
          { y: 0.3, alpha: 0.85, tint: [104, 113, 124] },
          { y: 0.95, alpha: 0.72, tint: [124, 132, 142] },
          { y: 1.7, alpha: 0.5, tint: [138, 145, 154] },
        ];
    for (const sh of sheets) {
      const base = pos.length / 3;
      for (let z = 0; z <= N; z++)
        for (let x = 0; x <= N; x++) {
          const a = (cell(x - 1, z - 1) + cell(x, z - 1) + cell(x - 1, z) + cell(x, z)) / 4;
          const wob = 0.9 + 0.2 * Math.sin((x0 + x) * 0.9 + (z0 + z) * 1.3);
          // E21.24: on the terraces the fog follows the highest ground at each vertex
          const lift = terraced ? Math.max(levelY(levelAt(x0 + x - 1, z0 + z - 1, this.sim.areas.map.gen)), levelY(levelAt(x0 + x, z0 + z - 1, this.sim.areas.map.gen)), levelY(levelAt(x0 + x - 1, z0 + z, this.sim.areas.map.gen)), levelY(levelAt(x0 + x, z0 + z, this.sim.areas.map.gen))) : 0;
          pos.push(x0 + x, h + sh.y + a * 0.25 + lift, z0 + z);
          col.push(sh.tint[0], sh.tint[1], sh.tint[2], Math.round(Math.min(1, a * sh.alpha * wob) * 255));
        }
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const i = base + z * (N + 1) + x;
          idx.push(i, i + N + 1, i + 1, i + 1, i + N + 1, i + N + 2);
        }
    }
    // Look 4.5: soft vertical curtains where the fog's thickness steps (its edge against cleared ground), fading
    // upward, so the fog-of-war has a side to it when seen from the low close-up camera instead of reading as a
    // flat card. Each cell owns its west and north edges (the border cells cover the chunk seams).
    const tint = this.lowFog ? [112, 121, 132] : [110, 119, 130];
    const curtainH = this.lowFog ? 1.4 : 2.2;
    const curtain = (ax: number, az: number, bx: number, bz: number, a: number, ox: number, oz: number) => {
      const base = pos.length / 3;
      const rows: [number, number][] = [[0.02, 0.85], [curtainH * 0.45, 0.62], [curtainH, 0]];
      for (const [y, k] of rows) {
        const al = Math.round(Math.min(1, a * k) * 255);
        pos.push(ax + ox, h + y, az + oz, bx + ox, h + y, bz + oz);
        col.push(tint[0], tint[1], tint[2], al, tint[0], tint[1], tint[2], al);
      }
      for (let r = 0; r < 2; r++) {
        const i = base + r * 2;
        idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
    };
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const a = cell(x, z);
        const w = cell(x - 1, z);
        const n = cell(x, z - 1);
        // Inset a little into the foggy side, so the curtain stands at the fog's edge.
        if (Math.abs(a - w) > 0.15) curtain(x0 + x, z0 + z, x0 + x, z0 + z + 1, Math.max(a, w), a > w ? 0.15 : -0.15, 0);
        if (Math.abs(a - n) > 0.15) curtain(x0 + x, z0 + z, x0 + x + 1, z0 + z, Math.max(a, n), 0, a > n ? 0.15 : -0.15);
      }
    const m = new pc.Mesh(this.device);
    m.setPositions(pos);
    // the shader asks for normals even unlit (a console error every frame without them): straight up
    m.setNormals(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)));
    m.setColors32(col);
    m.setIndices(idx);
    m.update(pc.PRIMITIVE_TRIANGLES);
    if (!this.fogShared) {
      const mat = new pc.StandardMaterial();
      mat.useLighting = false;
      mat.diffuse = new pc.Color(0, 0, 0);
      mat.emissive = new pc.Color(this.fogTintBuilt.r, this.fogTintBuilt.g, this.fogTintBuilt.b);
      mat.emissiveVertexColor = true;
      mat.opacityVertexColor = true;
      mat.opacityVertexColorChannel = 'a';
      mat.blendType = pc.BLEND_NORMAL;
      mat.depthWrite = false;
      mat.cull = pc.CULLFACE_NONE;
      if (this.transitions) {
        try {
          mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('opacityPS', FOG_FRONT_PS);
        } catch {
          /* no per-material chunks: the fog fades as before */
        }
        mat.setParameter('uFogFront', [0, 0, 0, 0]);
      }
      // just under 1, so its shader always reads the opacity each sheet sets on its own mesh instance
      mat.opacity = 0.999;
      mat.update();
      this.fogShared = mat;
    }
    v.fogMat = this.fogShared;
    v.fogOpacity = 1;
    v.fog = this.setMesh(v.fog, 'fog', m, v.fogMat, false);
    const sheet = fogSheet(v);
    sheet?.setParameter('material_opacity', 1);
    if (this.transitions) sheet?.setParameter('uFogFront', [0, 0, 0, 0]);
  }
}

/** A chunk's fog sheet (its mesh instance carries the chunk's own fog opacity and front). */
function fogSheet(v: ChunkView): pc.MeshInstance | undefined {
  return v.fog?.render?.meshInstances[0];
}

function dist(v: ChunkView, f: { x: number; z: number }) {
  return Math.hypot(v.cx * CHUNK + 8 - f.x, v.cz * CHUNK + 8 - f.z);
}

/** E21.22: does the sight line from the eye to a point pass through a building's box (its footprint, base to top)? */
export function blocksSight(eye: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, t: { x: number; z: number; r: number; base: number; top: number }): boolean {
  for (let i = 1; i < 40; i++) {
    const k = i / 40;
    const x = eye.x + (to.x - eye.x) * k;
    const y = eye.y + (to.y - eye.y) * k;
    const z = eye.z + (to.z - eye.z) * k;
    if (Math.abs(x - t.x) <= t.r && Math.abs(z - t.z) <= t.r && y >= t.base && y <= t.top) return true;
  }
  return false;
}
