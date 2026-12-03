import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import { levelY } from '../core/Height';
import { SLAB_TOP } from '../core/Picking';
import { EDGING_LOOK, EDGING_MATERIALS, type EdgingMaterial } from '../data/edging';
import { cornerEdges, edgeEnds, edgeKey, type Corner, type Edge, type EdgingPiece } from '../gameplay/Edging';
import type { Sim } from '../gameplay/Sim';
import { lin } from './ChunkRenderer';
import { addTexBox, houseTexMaterial, type TexGeo } from './HouseTex';
import { PALETTE } from './Palette';
import type { WarmupSample } from './ShaderWarmup';
import { glowMaterial } from './TileFx';

type V3 = [number, number, number];

/** One box of edging: what it's made of, its colour, centre and size (world units, the ground layer's own). */
export interface EdgingBox {
  mat: EdgingMaterial;
  hex: string;
  p: V3;
  s: V3;
  /** the joint behind the pieces (mortar), drawn without the face texture's grain mattering */
  backing?: boolean;
}

/** How far edging sinks into the ground, so it never floats over a slab's edge. */
const SINK = 0.02;

const hash = (a: number, b: number, c: number) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** What stands at a grid corner: the edges meeting there, and whether they run straight through it. */
interface CornerInfo {
  edges: [Edge, EdgingPiece][];
  /** exactly two edges in one line: each runs on to the corner and the next carries on (no post) */
  through: boolean;
  /** the post's material and courses (the tallest edge meeting there, brick before timber before stone on a tie) */
  post?: EdgingPiece;
  /** the post's width (the widest edging meeting there) */
  w: number;
}

function cornerInfo(get: (e: Edge) => EdgingPiece | undefined, c: Corner): CornerInfo {
  const edges = cornerEdges(c)
    .map((e) => [e, get(e)] as [Edge, EdgingPiece | undefined])
    .filter((q): q is [Edge, EdgingPiece] => !!q[1]);
  const through = edges.length === 2 && edges[0][0].dir === edges[1][0].dir;
  let post: EdgingPiece | undefined;
  let w = 0;
  for (const [, p] of edges) {
    w = Math.max(w, EDGING_LOOK[p.mat].width);
    if (!post || p.h > post.h || (p.h === post.h && EDGING_MATERIALS.indexOf(p.mat) < EDGING_MATERIALS.indexOf(post.mat))) post = p;
  }
  return { edges, through, post: through ? undefined : post, w };
}

/**
 * #920: the boxes every piece of edging is built from (pure, so tests can check corners meet). Each edge's courses
 * run between its two corners; where two edges carry straight on through a corner they meet end to end, and the
 * pieces' joints run on across it (they're set out from the world's grid, not from each edge). At any other corner
 * (an end, an L, a T, a cross) a post the width of the widest edging there stands on the corner, as tall as the
 * tallest, and the edges stop at its faces: so an L, a T and a closed loop all meet cleanly, with no gap and nothing
 * poking through. Bricks and stone blocks are staggered course over course; a timber sleeper is one length, and its
 * post stands a little proud.
 *
 * `surface(x, z)`: the ground's top under a grid corner (world y). Positions are in the ground layer's cell units.
 */
export function edgingBoxes(all: readonly [Edge, EdgingPiece][], surface: (x: number, z: number) => number): EdgingBox[] {
  const map = new Map(all.map(([e, p]) => [edgeKey(e), p]));
  const get = (e: Edge) => map.get(edgeKey(e));
  const corners = new Map<string, CornerInfo>();
  const info = (c: Corner) => {
    const k = `${c.x},${c.z}`;
    let i = corners.get(k);
    if (!i) corners.set(k, (i = cornerInfo(get, c)));
    return i;
  };
  const out: EdgingBox[] = [];
  for (const [e, piece] of all) {
    const L = EDGING_LOOK[piece.mat];
    const [a, b] = edgeEnds(e);
    const ia = info(a);
    const ib = info(b);
    // along the edge: from its start corner to its end, stopping short at a post's face
    const s0 = ia.through ? 0 : ia.w / 2;
    const s1 = 1 - (ib.through ? 0 : ib.w / 2);
    const y0 = Math.min(surface(a.x, a.z), surface(b.x, b.z)) - SINK;
    const along = e.dir === 'h';
    const base = along ? e.x : e.z; // the world coordinate where the edge starts, along it
    const at = (s: number, y: number, len: number, h: number, w: number, hex: string, backing = false) => {
      const mid = s;
      const p: V3 = along ? [e.x + mid, y, e.z] : [e.x, y, e.z + mid];
      const sz: V3 = along ? [len, h, w] : [w, h, len];
      out.push({ mat: piece.mat, hex, p, s: sz, backing });
    };
    if (s1 - s0 <= 1e-4) continue;
    // the joint behind the pieces, the full height, a little narrower than them
    const H = L.course * piece.h;
    at((s0 + s1) / 2, y0 + (H + SINK) / 2, s1 - s0, H + SINK - 0.004, L.width - 2 * L.joint, L.backing, true);
    for (let c = 0; c < piece.h; c++) {
      const yc = y0 + SINK + c * L.course;
      const stagger = piece.mat !== 'timber' && c % 2 === 1 ? 0.5 / L.pieces : 0;
      const n = L.pieces;
      // piece boundaries set out from the world grid, so they carry on across a straight-through corner
      for (let i = -1; i <= n; i++) {
        let p0 = i / n + stagger;
        let p1 = (i + 1) / n + stagger;
        p0 = Math.max(p0, s0);
        p1 = Math.min(p1, s1);
        if (p1 - p0 < 0.02) continue;
        const g0 = p0 > s0 + 1e-6 ? L.joint / 2 : 0;
        const g1 = p1 < s1 - 1e-6 ? L.joint / 2 : 0;
        const len = p1 - p0 - g0 - g1;
        const hex = L.colours[Math.floor(hash(base * n + Math.round((p0 + p1) * n), along ? e.z : e.x, c * 7 + (along ? 1 : 2)) * L.colours.length)];
        const top = c === piece.h - 1 ? 0 : L.joint;
        at(p0 + g0 + len / 2, yc + (L.course - top) / 2 - (c === 0 ? SINK / 2 : 0), len, L.course - top + (c === 0 ? SINK : 0), L.width, hex);
      }
    }
  }
  // the posts: one at every corner that isn't straight through
  for (const [k, i] of corners) {
    if (!i.post) continue;
    const [x, z] = k.split(',').map(Number);
    const L = EDGING_LOOK[i.post.mat];
    const y0 = surface(x, z) - SINK;
    const w = i.w + (L.postRise ? 0.02 : 0);
    if (L.postRise) {
      // a square timber post, one length, a little proud of the sleepers
      const H = L.course * i.post.h + L.postRise + SINK;
      out.push({ mat: i.post.mat, hex: L.colours[Math.floor(hash(x, z, 3) * L.colours.length)], p: [x, y0 + H / 2, z], s: [w, H, w] });
      continue;
    }
    // a pier of corner blocks, one a course, the mortar between
    out.push({ mat: i.post.mat, hex: L.backing, p: [x, y0 + (L.course * i.post.h + SINK) / 2, z], s: [w - 2 * L.joint, L.course * i.post.h + SINK - 0.004, w - 2 * L.joint], backing: true });
    for (let c = 0; c < i.post.h; c++) {
      const top = c === i.post.h - 1 ? 0 : L.joint;
      const h = L.course - top + (c === 0 ? SINK : 0);
      out.push({ mat: i.post.mat, hex: L.colours[Math.floor(hash(x, z, c + 11) * L.colours.length)], p: [x, y0 + (c === 0 ? 0 : SINK) + c * L.course + h / 2, z], s: [w, h, w] });
    }
  }
  return out;
}

/** The ground's top at a grid corner: the highest of the squares round it (they're one level where edging can go). */
export function edgingSurface(sim: Sim, x: number, z: number): number {
  const base = sim.grid.layer(GROUND)!.height;
  let lv = -Infinity;
  for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
    const t = sim.grid.peek(GROUND, x + dx, z + dz);
    if (t && !t.ramp && t.level !== undefined) lv = Math.max(lv, t.level);
  }
  return base + levelY(Number.isFinite(lv) ? lv : 1) + SLAB_TOP;
}

/** World metres one copy of each face texture covers on a piece. */
const TEX_METRES: Record<EdgingMaterial, number> = { brick: 0.45, timber: 0.9, stone: 0.7 };

type FaceName = 'clay' | 'stone';
const FACE_FILES = import.meta.glob('../../assets/raw/textures/edging/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Each face tile's mean brightness (sRGB, measured from the PNGs): the material lifts the tint by its inverse. */
export const EDGING_TEX_MEAN: Record<FaceName, number> = { clay: 0.85, stone: 0.862 };

const faceMats = new Map<FaceName, pc.StandardMaterial>();

/** A painted face's material (the tile times the vertex colour, lifted by its mean), loaded once. */
function faceMaterial(device: pc.GraphicsDevice, name: FaceName): pc.StandardMaterial {
  const have = faceMats.get(name);
  if (have) return have;
  const m = new pc.StandardMaterial();
  const k = 1 / EDGING_TEX_MEAN[name];
  m.diffuse = new pc.Color(k, k, k);
  m.diffuseVertexColor = true;
  m.useMetalness = true;
  m.metalness = 0;
  m.gloss = name === 'stone' ? 0.18 : 0.12;
  // #922: a white map until the painting loads, so the shader is the same before and after (one link, warmed at load)
  m.diffuseMap = (blank ??= new pc.Texture(device, { name: 'edging-blank', width: 1, height: 1, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, levels: [new Uint8Array([255, 255, 255, 255])] }));
  m.update();
  faceMats.set(name, m);
  const url = Object.entries(FACE_FILES).find(([p]) => p.endsWith(`/${name}.png`))?.[1];
  if (url) {
    const img = new Image();
    img.onload = () => {
      const tex = new pc.Texture(device, {
        name: `edging-${name}`,
        mipmaps: true,
        anisotropy: 8,
        addressU: pc.ADDRESS_REPEAT,
        addressV: pc.ADDRESS_REPEAT,
        minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
        magFilter: pc.FILTER_LINEAR,
      });
      tex.setSource(img);
      m.diffuseMap = tex;
      m.update();
    };
    img.src = url;
  }
  return m;
}

let blank: pc.Texture | undefined;

function materialFor(device: pc.GraphicsDevice, mat: EdgingMaterial): pc.StandardMaterial {
  return mat === 'timber' ? houseTexMaterial(device, 'wood') : faceMaterial(device, mat === 'brick' ? 'clay' : 'stone');
}

/** #922: each edging material on a small box, for the loading screen's shader warm-up (ShaderWarmup). */
export function edgingWarmupSamples(device: pc.GraphicsDevice): WarmupSample[] {
  const g: TexGeo = { pos: [], nrm: [], uv: [], col: [], idx: [] };
  addTexBox(g, [1, 1, 1], [0, 0, 0], [0.05, 0.05, 0.05], 1);
  const m = new pc.Mesh(device);
  m.setPositions(g.pos);
  m.setNormals(g.nrm);
  m.setUvs(0, g.uv);
  m.setColors32(g.col);
  m.setIndices(g.idx);
  m.update(pc.PRIMITIVE_TRIANGLES);
  return EDGING_MATERIALS.map((mat, i) => ({ mesh: m, material: materialFor(device, mat), own: i === 0, reflect: true }));
}

/**
 * #920: the edging in the world. One mesh per material (three draw calls at most, however much is laid), built from
 * `edgingBoxes` and rebuilt only when edging is laid or picked up. The boxes are the game's own brick reds, plank
 * browns and limestone, with a painted face on each piece (klad: assets/raw/textures/edging, and the house's wood).
 */
export class EdgingVisuals {
  private entity?: pc.Entity;
  private meshes: pc.Mesh[] = [];
  private stamp = -1;

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    private device: pc.GraphicsDevice,
  ) {}

  update() {
    const v = this.sim.edging.version;
    if (v === this.stamp) return;
    this.stamp = v;
    this.build();
  }

  private clear() {
    this.entity?.destroy();
    this.entity = undefined;
    for (const m of this.meshes) m.destroy();
    this.meshes = [];
  }

  private build() {
    this.clear();
    const boxes = edgingBoxes(this.sim.edging.all(), (x, z) => edgingSurface(this.sim, x, z));
    if (!boxes.length) return;
    const geo = new Map<EdgingMaterial, TexGeo>();
    let n = 0;
    for (const b of boxes) {
      let g = geo.get(b.mat);
      if (!g) geo.set(b.mat, (g = { pos: [], nrm: [], uv: [], col: [], idx: [] }));
      addTexBox(g, lin(b.hex), b.p, b.s, TEX_METRES[b.mat], ++n + Math.round(b.p[0] * 7 + b.p[2] * 13));
    }
    const o = this.sim.grid.layer(GROUND)!.origin;
    const parts: pc.MeshInstance[] = [];
    for (const [mat, g] of geo) {
      // into world space (the ground layer's origin)
      for (let i = 0; i < g.pos.length; i += 3) {
        g.pos[i] += o[0];
        g.pos[i + 2] += o[2];
      }
      const m = new pc.Mesh(this.device);
      m.setPositions(g.pos);
      m.setNormals(g.nrm);
      m.setUvs(0, g.uv);
      m.setColors32(g.col);
      m.setIndices(g.idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      this.meshes.push(m);
      parts.push(new pc.MeshInstance(m, materialFor(this.device, mat)));
    }
    const e = new pc.Entity('edging');
    e.addComponent('render', { meshInstances: parts, castShadows: true, receiveShadows: true });
    this.parent.addChild(e);
    this.entity = e;
  }

  // ── the placement preview: the edging a press or a drag would lay (green) or can't (red), as a glowing ghost ──

  private ghost?: pc.Entity;
  private ghostMeshes: pc.Mesh[] = [];
  private ghostKey = '';
  private ghostMats?: { ok: pc.Material; bad: pc.Material };
  /** how many edges the preview shows (tests and the review shots read it) */
  previewShown = 0;

  /**
   * Shows edging as it would stand: each edge `ok` (green) or not (red), its courses as laid (`piece`). Picking up shows
   * in red too. Rebuilt only when what it shows changes.
   */
  showPreview(items: readonly { edge: Edge; piece: EdgingPiece; ok: boolean }[]) {
    const key = items.map((i) => `${edgeKey(i.edge)}${i.piece.mat[0]}${i.piece.h}${i.ok ? '+' : '-'}`).join(' ');
    if (key === this.ghostKey) {
      if (this.ghost) this.ghost.enabled = true;
      this.previewShown = items.length;
      return;
    }
    this.dropPreview();
    this.ghostKey = key;
    this.previewShown = items.length;
    if (!items.length) return;
    this.ghostMats ??= { ok: glowMaterial(PALETTE.signal.ok, 1.0), bad: glowMaterial(PALETTE.signal.bad, 1.0) };
    const surface = (x: number, z: number) => edgingSurface(this.sim, x, z);
    const o = this.sim.grid.layer(GROUND)!.origin;
    const parts: pc.MeshInstance[] = [];
    for (const ok of [true, false]) {
      const mine = items.filter((i) => i.ok === ok);
      if (!mine.length) continue;
      const g: TexGeo = { pos: [], nrm: [], uv: [], col: [], idx: [] };
      // a little proud of what is laid there, so the ghost shows over it
      for (const b of edgingBoxes(mine.map((i) => [i.edge, i.piece]), surface)) {
        if (b.backing) continue;
        addTexBox(g, [1, 1, 1], [b.p[0] + o[0], b.p[1] + 0.004, b.p[2] + o[2]], [b.s[0] + 0.012, b.s[1] + 0.01, b.s[2] + 0.012], 1);
      }
      for (let i = 3; i < g.col.length; i += 4) g.col[i] = 120;
      const m = new pc.Mesh(this.device);
      m.setPositions(g.pos);
      m.setNormals(g.nrm);
      m.setColors32(g.col);
      m.setIndices(g.idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      this.ghostMeshes.push(m);
      parts.push(new pc.MeshInstance(m, ok ? this.ghostMats.ok : this.ghostMats.bad));
    }
    const e = new pc.Entity('edging-preview');
    e.addComponent('render', { meshInstances: parts, castShadows: false, receiveShadows: false });
    this.parent.addChild(e);
    this.ghost = e;
  }

  /** Hides the preview (kept built, so showing the same again next frame is free). */
  hidePreview() {
    if (this.ghost) this.ghost.enabled = false;
    this.previewShown = 0;
  }

  private dropPreview() {
    this.ghost?.destroy();
    this.ghost = undefined;
    for (const m of this.ghostMeshes) m.destroy();
    this.ghostMeshes = [];
    this.ghostKey = '';
    this.previewShown = 0;
  }

  destroy() {
    this.clear();
    this.dropPreview();
  }
}
