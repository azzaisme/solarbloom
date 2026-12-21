import { marketProduce, produceColours } from './MarketProduce';
import { islandTones as tones } from './Palette';
import { marketCanvas } from './MarketCanvas';
import type { MeshBuilder } from './ChunkRenderer';
import { Rng } from '../core/Rng';
import type { TileData } from '../core/types';
import type { Sink, GeoSink } from './transitions/TransitionRenderer';
import { flowerGeo, leafyShrubGeo, snagGeo } from './Flora';
import { islandPatch } from '../core/IslandRelief';

// Obstacles cannot be pulsed. Repair the canopy from an adjacent apron on
// the same shelf. A neighbour above a retaining wall belongs to another row.
export function activeApron(t: TileData, get: (x: number, z: number) => TileData | undefined) {
  return [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].some(([dx, dz]) => {
    const n = get(t.x + dx, t.z + dz);
    return n && !n.blocked && !n.ramp && n.level === t.level && n.ground === 'restored';
  });
}

// Shop signs face both approaches. The motifs stay in place when the apron
// blooms, so a shuttered shop and its working counterpart share an identity.
function tradeSign(b: Sink, t: TileData, y: number, open: boolean) {
  const shop = new Rng((t.x * 19349663) ^ (t.z * 73856093)).int(0, 2);
  const ink = open ? tones.honey36 : tones.sand34;
  const enamel = [tones.lagoon2, tones.coral3, tones.cedar10][shop];
  for (const face of [-1, 1]) {
    const position = (u: number, v: number, d: number): [number, number, number] =>
      [t.x + .5 + u, y + .254 + v, t.z + .5 + face * d];
    const paint = (u: number, v: number, w: number, h: number, colour = ink) =>
      b.add('sphere', colour, position(u, v, .342), [w, h, .021]);
    b.add('box', tones.cedar1, position(0, 0, .303), [.56, .26, .04]);
    b.add('box', enamel, position(0, 0, .326), [.52, .216, .014]);
    for (const end of [-1, 1]) {
      b.add('sphere', tones.sand30, position(end * .224, 0, .336), .021);
      b.add('box', ink, position(end * .165, 0, .335), [.05, .012, .01]);
    }
    if (shop === 0) {
      paint(.017, 0, .174, .103);
      paint(-.086, .024, .056, .07);
      paint(-.086, -.024, .056, .07);
      b.add('sphere', enamel, position(.061, .012, .351), .019);
    } else if (shop === 1) {
      for (const u of [-.032, .032]) paint(u, -.016, .094, .12);
      paint(.025, .061, .074, .034);
    } else {
      paint(0, 0, .17, .144);
      for (const u of [-.052, 0, .052]) paint(u, .05, .058, .052);
      for (const u of [-.034, .034]) b.add('sphere', enamel, position(u, .012, .351), .018);
    }
  }
}

// Slatted produce crate, open at the top. The second slat is missing on
// abandoned crates. A narrow rim separates each tray of fruit after repair.
function crate(b: Sink, x: number, y: number, z: number, open: boolean) {
  const oak = open ? tones.clay14 : tones.cedar11;
  const edge = open ? tones.sand24 : tones.cedar49;
  b.add('box', oak, [x, y + .018, z], [.264, .036, .403]);
  for (const side of [-1, 1]) {
    b.add('box', edge, [x + side * .124, y + .062, z], [.022, .123, .411]);
    b.add('box', edge, [x, y + .055, z + side * .195], [.23, .038, .022]);
    if (open || side === -1) b.add('box', oak, [x, y + .103, z + side * .195], [.23, .031, .022]);
  }
}

function marketScale(b: Sink, x: number, y: number, z: number) {
  // A cast iron base, brass beam, suspension wires and shallow twin pans.
  b.add('cylinder', tones.cedar12, [x, y + .021, z], [.17, .042, .15]);
  b.add('cylinder', tones.gold8, [x, y + .048, z], [.138, .015, .122]);
  b.add('cylinder', tones.sand30, [x, y + .175, z], [.036, .302, .036]);
  b.add('box', tones.sand30, [x, y + .3, z], [.324, .029, .032]);
  b.add('sphere', tones.honey36, [x, y + .331, z], .052);
  for (const end of [-1, 1]) {
    const u = x + end * .138;
    b.add('box', tones.cedar1, [u, y + .217, z], [.01, .168, .01]);
    b.add('sphere', tones.sand30, [u, y + .13, z], [.136, .042, .135]);
    b.add('cylinder', tones.cedar1, [u, y + .15, z], [.107, .009, .107]);
  }
}

type BoothSink = Sink & Partial<Pick<MeshBuilder, 'addGeo'>>;

// A storm took the roof, snapped a post, or tore a continuous bite out of
// the canvas. Keep the surviving fabric anchored to a rail or the counter.
function weatheredBooth(b: BoothSink, t: TileData, y: number, back: number) {
  const r = new Rng((t.x * 73856093) ^ (t.z * 19349663) ^ t.variant);
  // Even a ruined lane should read as a market from the steps. Keep
  // enough striped cloth overhead to carry that silhouette across the row.
  const wear = r.next();
  const kind = wear < .1 ? 'snapped' : wear < .2 ? 'stripped' : wear < .8 ? 'torn' : 'rolled';
  const side = r.pick([-1, 1]);
  const wood = r.pick([tones.cedar6, tones.cedar12, tones.clay16]);
  const edge = r.pick([tones.cedar38, tones.sand25, tones.cedar49]);
  const dye = r.pick([tones.lagoon4, tones.cedar44, tones.clay32]);
  const height = r.range(1.02, 1.27);
  const box = (colour: string, u: number, h: number, w: number, width: number, tall: number, depth: number) =>
    b.add('box', colour, [t.x + 0.5 + side * u, y + h, t.z + 0.5 + back * w], [width, tall, depth]);

  box(wood, 0, 0.24, 0, 0.83, 0.48, 0.55);
  const gap = r.int(-2, 2);
  for (let j = -2; j <= 2; j++) {
    const h = j === gap ? 0.17 : 0.39;
    box(j === gap ? wood : edge, 0.152 * j, 0.05 + h / 2, 0, 0.138, h, 0.58);
  }
  box(edge, 0, 0.5, 0, 0.94, 0.068, 0.71);
  for (const end of [-1, 1]) {
    const post = kind === 'snapped' && end === 1 ? 0.69 : height + (kind === 'torn' ? .027 : .066);
    box(wood, end * 0.4, (post + .012) / 2, -0.23, 0.078, post - .012, 0.078);
    box(edge, end * 0.4, post - 0.05, -0.23, 0.094, 0.045, 0.094);
    box(wood, end * 0.4, 0.254, 0.285, 0.06, 0.468, 0.06);
  }
  if (kind === 'snapped') {
    // The broken crossbar rests across the counter with a folded cloth under it.
    box(dye, 0.12, 0.57, 0.16, 0.46, 0.078, 0.43);
    box(dye, 0.12, 0.361, 0.37, 0.46, 0.34, 0.06);
    box(edge, 0, 0.648, 0.05, 0.9, 0.08, 0.095);
    box(wood, -0.4, height, 0, 0.072, 0.072, 0.6);
    return;
  }
  box(wood, 0, height - (kind === 'torn' ? .01 : 0), -0.23, 0.94, 0.088, 0.1);
  if (kind === 'stripped') {
    box(edge, -0.4, height, 0, 0.072, 0.07, 0.61);
    box(edge, 0.4, height, -0.17, 0.072, 0.07, 0.28);
  } else if (kind === 'torn' && b.addGeo) {
    box(edge, 0, height + .036, -.23, .846, .006, .024);
    b.addGeo(marketCanvas(dye, true), t.x + .5, y + height, t.z + .5, back < 0 ? Math.PI : 0, 1);
  } else {
    const strips = kind === 'rolled' ? 7 : r.int(4, 6);
    for (let i = 0; i < strips; i++) {
      const u = (i - 3) * 0.134;
      const colour = i % 2 ? tones.sand33 : dye;
      const depth = kind === 'rolled' ? 0.2 : i === strips - 1 ? 0.38 : 0.67;
      const drop = kind === 'rolled' ? r.range(0.24, 0.43) : r.range(0.08, 0.23);
      box(colour, u, height + 0.056, depth / 2 - 0.33, 0.134, 0.044, depth);
      box(colour, u, height + 0.034 - drop / 2, depth - 0.33, 0.134, drop, 0.054);
      b.add('sphere', colour, [t.x + .5 + side * u, y + height + .034 - drop, t.z + .5 + back * (depth - .33)], [.134, .115, .054]);
    }
  }
  // The counter is visible from both sides of the lane.
  const top = y + .534;
  crate(b, t.x + .5 - side * .21, top, t.z + .5, false);
  if (kind !== 'rolled') {
    marketScale(b, t.x + .5 + side * .166, top, t.z + .58);
    return;
  }
  const boards = r.int(1, 3);
  for (let i = 0; i < boards; i++)
    box(i % 2 ? edge : wood, 0.18 + r.range(-.02, .02), 0.554 + i * 0.04, 0.08 + i * 0.04, 0.36, 0.04, 0.15);
}

export function tradingBooth(b: BoothSink, t: TileData, y: number, open: boolean) {
  const x = t.x + 0.5,
    z = t.z + 0.5,
    v = t.variant;
  const back = t.z < 14 ? 1 : -1;
  tradeSign(b, t, y, open);
  if (!open) return weatheredBooth(b, t, y, back);
  const oak = tones.clay14, trim = tones.sand24;
  const stripe = [tones.coral3, tones.jade1, tones.sand15, tones.sky4][v % 4];
  // Recessed panels with a brass-edged serving counter.
  b.add('box', oak, [x, y + 0.245, z], [0.84, 0.49, 0.57]);
  for (let j = -2; j <= 2; j++) b.add('box', stripe, [x + j * 0.152, y + 0.27, z], [0.144, 0.32, 0.59]);
  b.add('box', trim, [x, y + 0.5, z], [0.96, 0.065, 0.72]);
  for (const side of [-1, 1]) {
    const u = x + side * 0.409;
    b.add('box', oak, [u, y + 0.66, z - back * 0.23], [0.069, 1.31, 0.069]);
    b.add('sphere', trim, [u, y + 1.33, z - back * 0.23], 0.097);
    b.add('box', trim, [u, y + 0.26, z + back * 0.29], [0.051, 0.48, 0.055]);
  }
  b.add('box', oak, [x, y + 1.22, z - back * 0.23], [0.92, 0.075, 0.086]);
  if (b.addGeo) {
    b.addGeo(marketCanvas(stripe, false), x, y + 1.22, z, 0, 1);
    for (const side of [-1, 1]) {
      b.add('box', oak, [x + side * .409, y + 1.219, z], [.045, .055, .795]);
    }
  } else for (let i = -4; i <= 4; i++) {
    const u = x + i * 0.109;
    const cloth = i % 2 ? stripe : tones.honey36;
    const h = y + 1.22;
    b.add('box', cloth, [u, h, z - back * 0.03], [0.109, 0.044, 0.7]);
    b.add('box', cloth, [u, h - 0.067, z + back * 0.35], [0.109, 0.09, 0.106]);
    b.add('sphere', cloth, [u, h - 0.111, z + back * 0.35], [0.109, 0.102, 0.1]);
  }
  b.add('cylinder', oak, [x, y + 1.253, z], [.023, .148, .023]);
  b.add('cylinder', tones.gold8, [x, y + 1.088, z], [0.11, 0.19, 0.11], 0.58);
  b.add('cylinder', trim, [x, y + 0.99, z], [0.132, 0.037, 0.132]);
  for (let j = -1; j <= 1; j++) {
    const u = x + j * 0.29;
    crate(b, u, y + .5325, z, true);
    const crop = (v + j + 1) % produceColours.length;
    if (b.addGeo) b.addGeo(marketProduce(crop), u, y + .5325, z, 0, 1);
    else for (let i = 0; i < 6; i++)
      b.add(
        'sphere',
        produceColours[crop],
        [u + ((i % 2) - 0.5) * 0.114, y + 0.628, z + (Math.floor(i / 2) - 1) * 0.123],
        0.122,
      );
  }
}

// Low terracotta orchard boxes frame the hall and the square. Leave the
// central restoration patch, loading lanes and player structures clear.
/** #1058 review: an orchard box stands on this Old Market tile (walkable, but a box round a tree: no place to stand). */
export function orchardBox(t: TileData): boolean {
  const { x, z } = t;
  if (t.blocked || t.occupantId || t.ramp || t.laid || t.prop || t.feature !== 'paving' || islandPatch(x, z)?.lane) return false;
  return ((x === 27 || x === 34) && z >= 14 && z <= 17) || ((z === 22 || z === 13) && x >= 26 && x <= 35 && x !== 30 && x !== 31);
}

export function orchard(b: Sink, fb: GeoSink, t: TileData, y: number) {
  const { x, z, variant: v } = t;
  if (!orchardBox(t)) return;
  const u = x + 0.5,
    w = z + 0.5,
    alive = t.ground === 'restored';
  b.add('cylinder', alive ? tones.clay34 : tones.clay21, [u, y + 0.106, w], [0.55, 0.21, 0.55]);
  b.add('cylinder', alive ? tones.cedar56 : tones.cedar33, [u, y + 0.2, w], [0.61, 0.065, 0.61]);
  b.add('cylinder', tones.clay1, [u, y + 0.237, w], [0.54, 0.022, 0.54]);
  if (!alive) {
    const wind = new Rng(x * 13573 ^ z * 7621);
    const height = wind.range(.41, .68);
    fb.add(snagGeo(v), u, y + .24, w, wind.range(0, 2 * Math.PI), height);
    if (wind.next() > .54) fb.add(snagGeo(v + 1), u + .115, y + .24, w - .07, wind.range(0, Math.PI), .28);
  } else {
    fb.add(leafyShrubGeo(v, 1, true), u, y + 0.23, w, v, 1.25 + 0.18 * Math.sin(v));
    for (const s of [-1, 1]) {
      fb.add(leafyShrubGeo(v + s + 2, 0, false), u + s * 0.16, y + 0.22, w + s * 0.08, v + s, 0.73);
    }
    for (let j = 0; j < 3; j++)
      fb.add(
        flowerGeo(j ? 'daisy' : 'lavender', v, true, v, 1),
        u + 0.16 * Math.cos(j * 2.1),
        y + 0.24,
        w + 0.16 * Math.sin(j * 2.1),
        j,
        1.26,
      );
  }
}
