import * as pc from 'playcanvas';
import { lin } from './ChunkRenderer';
import { HOUSE_FLOORS, type HouseFloor } from '../data/houseInside';

/**
 * #861 (epic #845): the house's painted textures, on the pieces inside that are made of something you'd see the
 * grain or weave of: wood (beams, wall plates, joist ends, door posts, skirting), the rugs' weave and the coir
 * doormat; #858: the kitchen's gingham tablecloth and its tiled splashback (its table, chairs and counter are wood);
 * #859: the Home's fireplace in brick, on a stone hearth. Painted by hand in klad (owner, 28 Nov 2026: no procedural noise or stock images), as seamless tiles in
 * light warm greys: the piece's palette colour tints them, so one wood tile serves the dark beams and the paler
 * skirting, and one weave every rug. The `.klad` sources sit next to the PNGs in `assets/raw/textures/house/`
 * (`paint.py` there made the strokes, `klad render <name>.klad --region 256,256,256,256` cuts out the tile), so
 * they can be repainted.
 *
 * Each texture is one mesh per room (boxes with UVs, the vertex colour the tint), drawn with its own material.
 */

export type HouseTexName = 'wood' | 'weave' | 'coir' | 'cloth' | 'tiles' | 'brick' | 'hearth' | 'linen' | 'plaster' | 'grime';
/** #843: `linen`, the curtains' cloth; #936: `plaster` on the walls and `grime` low along them */
export const HOUSE_TEXTURES: HouseTexName[] = ['wood', 'weave', 'coir', 'cloth', 'tiles', 'brick', 'hearth', 'linen', 'plaster', 'grime'];

/** World metres one copy of each tile covers. */
export const HOUSE_TEX_METRES: Record<HouseTexName, number> = { wood: 0.9, weave: 1.6, coir: 1.0, cloth: 0.5, tiles: 0.6, brick: 1.0, hearth: 1.2, linen: 0.45, plaster: 1.5, grime: 1.5 };

/**
 * Each tile's mean brightness (sRGB, measured from the PNGs): the material lifts the tint by its inverse, so a
 * textured piece averages out at its palette colour rather than a shade darker. (Full-colour tiles are not lifted.)
 */
export const HOUSE_TEX_MEAN: Record<HouseTexName, number> = { wood: 0.846, weave: 0.893, coir: 0.802, cloth: 0.807, tiles: 0.885, brick: 0.513, hearth: 0.637, linen: 0.888, plaster: 0.906, grime: 0.985 };

/**
 * #936: tiles painted in their own colours (the chimney's brick and the hearth stone), drawn untinted; the rest are
 * light warm greys the piece's palette colour tints.
 */
export const HOUSE_TEX_FULL_COLOUR: ReadonlySet<HouseTexName> = new Set(['brick', 'hearth']);
/**
 * Built things, not grain: laid upright on every side of a box (courses of brick, rows of tiles, the plaster, the
 * hearth's flags run level, whichever way the box is longest), where wood's grain runs along the box's longest side.
 */
export const HOUSE_TEX_UPRIGHT: ReadonlySet<HouseTexName> = new Set(['brick', 'hearth', 'plaster', 'tiles']);

/** #936: the tiles with relief: a normal map (`<name>-normal.png`, from its klad height map) and how strongly it shows. */
export const HOUSE_TEX_BUMP: Partial<Record<HouseTexName, number>> = { plaster: 0.25, brick: 0.45, hearth: 0.4 };

/**
 * #936: the grime's tile spans the wall from 0.5 m up to 0.1 m below the floor (klad_house_inside.py paint_grime), laid
 * over the plaster with a multiply blend; how far out from the wall it sits.
 */
export const GRIME = { top: 0.5, bottom: -0.1, out: 0.003 };

const FILES = import.meta.glob(['../../assets/raw/textures/house/*.png', '../../assets/raw/textures/house/floor/*/*.png', '!**/*height.png'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** A file's URL in the build by the end of its path (`house/plaster.png`, `floor-oak/2.png`). */
function fileUrl(tail: string): string | undefined {
  for (const [path, url] of Object.entries(FILES)) if (path.endsWith(`/${tail}`)) return url;
  return undefined;
}

export function houseTexUrl(name: HouseTexName): string | undefined {
  return fileUrl(`house/${name}.png`);
}

/** #936: the URL of a texture's normal map, if it has relief. */
export function houseNormalUrl(name: HouseTexName): string | undefined {
  return HOUSE_TEX_BUMP[name] ? fileUrl(`house/${name}-normal.png`) : undefined;
}

/** #936: a floor look's texture and its finish's normal map, as the build serves them. */
export function floorUrls(f: HouseFloor, look: number): { colour?: string; normal?: string } {
  const tail = (p: string) => p.split('/').slice(-2).join('/');
  return { colour: fileUrl(tail(f.textures[look])), normal: fileUrl(tail(f.normal)) };
}

type V3 = [number, number, number];

export interface TexGeo {
  pos: number[];
  nrm: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

const AXES = [0, 1, 2] as const;

/**
 * Adds a box (centre `p`, size `s`) to `g` with texture coordinates in metres over `metres`: on each face the tile's
 * U runs along the box's longest side when that side lies in the face (so wood grain runs along a beam or a skirting
 * board), else along the face's longer side. Coordinates start at the box's corner, shifted by `seed` so two boards
 * side by side don't show the same knot. `uvSize` (#936): the size the texture is laid over, when the box is drawn at
 * another (an inner wall is drawn a unit high and stretched to its height).
 */
export function addTexBox(g: TexGeo, rgb: V3, p: V3, s: V3, metres: number, seed = 0, uvSize: V3 = s, upright = false, yBase = 0) {
  const long = AXES.reduce((a, b) => (s[b] > s[a] ? b : a), 0);
  const shift = (((seed * 0.6180339) % 1) + 1) % 1;
  const R = Math.round(rgb[0] * 255), G = Math.round(rgb[1] * 255), B = Math.round(rgb[2] * 255);
  for (const axis of AXES)
    for (const sign of [-1, 1]) {
      const [a, b] = AXES.filter((k) => k !== axis);
      // U along the long side if it's in this face, else the face's longer side; V the other. Upright: on a side face
      // U runs level and V up (a top or bottom face as before)
      const u = upright && axis !== 1 ? (a === 1 ? b : a) : a === long || b === long ? long : s[a] >= s[b] ? a : b;
      const v = u === a ? b : a;
      const base = g.pos.length / 3;
      for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q: V3 = [0, 0, 0];
        q[axis] = p[axis] + (sign * s[axis]) / 2;
        q[u] = p[u] + (du * s[u]) / 2;
        q[v] = p[v] + (dv * s[v]) / 2;
        g.pos.push(...q);
        const n: V3 = [0, 0, 0];
        n[axis] = sign;
        g.nrm.push(...n);
        // upright: laid where the box stands (U along the ground, V the height above yBase, each in the box's own scale
        // where it is drawn stretched), so courses and rows run on level from box to box and round corners; grain:
        // each box its own piece, shifted by its seed
        if (upright) g.uv.push((q[u] * (uvSize[u] / s[u])) / metres, (((v === 1 ? q[v] - yBase : q[v]) * uvSize[v]) / s[v]) / metres);
        else g.uv.push(((du + 1) / 2) * (uvSize[u] / metres) + shift, ((dv + 1) / 2) * (uvSize[v] / metres) + shift * 0.37);
        g.col.push(R, G, B, 255);
      }
      // wind each face so it faces out along its normal: (q1 − q0) × (q2 − q0) along the normal's axis
      const P = g.pos;
      const e1 = [0, 1, 2].map((k) => P[(base + 1) * 3 + k] - P[base * 3 + k]);
      const e2 = [0, 1, 2].map((k) => P[(base + 2) * 3 + k] - P[base * 3 + k]);
      const cross = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (cross[axis] * sign > 0) g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else g.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
}

/**
 * #936: what a mesh of the house's textures wears: one of the tiles (HouseTexName), or a look of a floor
 * (`floor:<id>:<look>`).
 */
export type HouseTexKey = HouseTexName | `floor:${HouseFloor['id']}:${number}`;

const newGeo = (): TexGeo => ({ pos: [], nrm: [], uv: [], col: [], idx: [] });

/** #861: collects the house's textured boxes, one geometry per texture, and builds a mesh of each. */
export class HouseTexBuilder {
  readonly geo = new Map<HouseTexKey, TexGeo>();
  private n = 0;

  /** `yBase`: where the room's floor is, in the geometry's own height (built textures' courses count up from it) */
  constructor(readonly yBase = 0) {}

  private g(key: HouseTexKey): TexGeo {
    let g = this.geo.get(key);
    if (!g) this.geo.set(key, (g = newGeo()));
    return g;
  }

  box(name: HouseTexName, hex: string, p: V3, s: V3, uvSize?: V3) {
    const rgb: V3 = HOUSE_TEX_FULL_COLOUR.has(name) ? [1, 1, 1] : lin(hex);
    addTexBox(this.g(name), rgb, p, s, HOUSE_TEX_METRES[name], ++this.n + Math.round(p[0] * 7 + p[2] * 13), uvSize, HOUSE_TEX_UPRIGHT.has(name), this.yBase);
  }

  /**
   * #936: one square of the floor, its top at `y` from (x0, z0) to (x0 + 1, z0 + 1) in the world, in look `look` of
   * floor `f`. Its texture is laid in the room's own metres (`rx`, `rz`: the square in the room), so the boards run on
   * across the squares whatever look each shows; the boards run along x.
   */
  floor(f: HouseFloor, look: number, x0: number, z0: number, y: number, rx: number, rz: number) {
    const g = this.g(`floor:${f.id}:${look}`);
    const base = g.pos.length / 3;
    for (const [dx, dz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      g.pos.push(x0 + dx, y, z0 + dz);
      g.nrm.push(0, 1, 0);
      g.uv.push((rx + dx) / f.scale, (rz + dz) / f.scale);
      g.col.push(255, 255, 255, 255);
    }
    // facing up: (q1 − q0) × (q2 − q0) along +y
    g.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  /**
   * #936: the grime low along a stretch of wall face, from `a` to `b` (world x, z at the face) facing `n` (x, z), its
   * floor at `y`: a strip from GRIME.bottom to GRIME.top over the plaster, laid along the wall in its metres from `u0`.
   * `k`: the strip's heights are multiplied by it (an inner wall is drawn a unit high: 1 / its height).
   */
  grime(a: [number, number], b: [number, number], n: [number, number], y: number, u0 = 0, k = 1) {
    const g = this.g('grime');
    const base = g.pos.length / 3;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ox = n[0] * GRIME.out;
    const oz = n[1] * GRIME.out;
    const m = HOUSE_TEX_METRES.grime;
    for (const [t, top] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      g.pos.push(a[0] + (b[0] - a[0]) * t + ox, y + (top ? GRIME.top : GRIME.bottom) * k, a[1] + (b[1] - a[1]) * t + oz);
      g.nrm.push(n[0], 0, n[1]);
      g.uv.push((u0 + t * len) / m, top ? 0 : 1);
      g.col.push(255, 255, 255, 255);
    }
    // wound to face along n: the first triangle (a, b, b-top) faces (b − a) × up
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    // (ex, 0, ez) × (0, 1, 0) = (−ez, 0, ex)
    if (-ez * n[0] + ex * n[1] > 0) g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else g.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  /** The boxes of one texture (for tests). */
  count(name: HouseTexName): number {
    return (this.geo.get(name)?.idx.length ?? 0) / 36;
  }

  build(device: pc.GraphicsDevice): { name: HouseTexKey; mesh: pc.Mesh }[] {
    const out: { name: HouseTexKey; mesh: pc.Mesh }[] = [];
    for (const [name, g] of this.geo) {
      if (!g.idx.length) continue;
      const m = new pc.Mesh(device);
      m.setPositions(g.pos);
      m.setNormals(g.nrm);
      m.setUvs(0, g.uv);
      m.setColors32(g.col);
      // #936: the tiles with relief need tangents for their normal maps
      if (houseTexHasRelief(name)) m.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(g.pos, g.nrm, g.uv, g.idx), 4);
      m.setIndices(g.idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      out.push({ name, mesh: m });
    }
    return out;
  }
}

/** A floor look's key, read back: its floor and look. */
export function floorOfKey(key: HouseTexKey): { f: HouseFloor; look: number } | undefined {
  const m = /^floor:(\w+):(\d+)$/.exec(key);
  return m ? { f: HOUSE_FLOORS[m[1] as HouseFloor['id']], look: +m[2] } : undefined;
}
/** #936: does a texture have relief (a normal map)? */
export const houseTexHasRelief = (key: HouseTexKey) => !!floorOfKey(key) || !!HOUSE_TEX_BUMP[key as HouseTexName];

function loadTexture(device: pc.GraphicsDevice, url: string, name: string, clampV: boolean, then: (t: pc.Texture) => void) {
  const img = new Image();
  img.onload = () => {
    const tex = new pc.Texture(device, {
      name,
      mipmaps: true,
      anisotropy: 8,
      addressU: pc.ADDRESS_REPEAT,
      addressV: clampV ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
    });
    tex.setSource(img);
    then(tex);
  };
  img.src = url;
}

const materials = new Map<HouseTexKey, pc.StandardMaterial>();

/**
 * The material of one of the house's textures: the painted tile times the vertex colour, lifted by its mean (a
 * full-colour tile as painted); #936: with its normal map where it has relief; the grime unlit, multiplying what is
 * under it (white leaves the plaster as it is); a floor's look in its own colours with its finish's normal map.
 */
export function houseTexMaterial(device: pc.GraphicsDevice, key: HouseTexKey): pc.StandardMaterial {
  const have = materials.get(key);
  if (have) return have;
  const m = new pc.StandardMaterial();
  const floor = floorOfKey(key);
  const name = key as HouseTexName;
  const grime = name === 'grime';
  let colour: string | undefined;
  let normal: string | undefined;
  let bump = 0;
  if (floor) {
    m.diffuse = new pc.Color(1, 1, 1);
    m.gloss = floor.f.id === 'oak' ? 0.42 : 0.3;
    ({ colour, normal } = floorUrls(floor.f, floor.look));
    bump = floor.f.bump;
  } else if (grime) {
    m.useLighting = false;
    m.diffuse = new pc.Color(0, 0, 0);
    m.emissive = new pc.Color(1, 1, 1);
    m.blendType = pc.BLEND_MULTIPLICATIVE;
    m.depthWrite = false;
    colour = houseTexUrl(name);
  } else {
    const k = HOUSE_TEX_FULL_COLOUR.has(name) ? 1 : 1 / HOUSE_TEX_MEAN[name];
    m.diffuse = new pc.Color(k, k, k);
    m.gloss = name === 'wood' ? 0.3 : 0.12;
    colour = houseTexUrl(name);
    normal = houseNormalUrl(name);
    bump = HOUSE_TEX_BUMP[name] ?? 0;
  }
  if (!grime) {
    m.diffuseVertexColor = true;
    m.useMetalness = true;
    m.metalness = 0;
  }
  m.update();
  materials.set(key, m);
  if (colour)
    loadTexture(device, colour, `house-${key}`, grime, (t) => {
      if (grime) m.emissiveMap = t;
      else m.diffuseMap = t;
      m.update();
    });
  if (normal)
    loadTexture(device, normal, `house-${key}-normal`, false, (t) => {
      m.normalMap = t;
      m.bumpiness = bump;
      m.update();
    });
  return m;
}

/** #936: whether a texture's maps have loaded onto its material (tests and the review): colour, and normal if any. */
export function houseTexLoaded(key: HouseTexKey): { colour: boolean; normal: boolean } {
  const m = materials.get(key);
  return { colour: !!(m?.diffuseMap || m?.emissiveMap), normal: !!m?.normalMap };
}
