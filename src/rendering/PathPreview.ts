import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import type { Grid } from '../core/Grid';
import type { TileData } from '../core/types';
import { cellLayers, fillLayers, holdSurfaceLayers, layoutUv, PREVIEW_OPACITY, pushSurfaceFan, surfaceCell, surfaceGeo, surfaceLayerIn, surfaceMaterial, surfaceMesh, type SurfaceCells, type SurfaceHeld, type SurfaceLayerOf, type SurfaceStyle, type XZ } from './GroundSurface';
import { SURFACE_LIFT } from './PavingSurface';
import { SLAB_TOP } from './SceneBuilder';
import { glowMaterial } from './TileFx';
import { PALETTE } from './Materials';

/**
 * #916: the placement preview for laid ground: the joined-up shape the squares would make, see-through, in the style
 * in hand, joined to what is already laid beside it (its corners round and its crooks fill the way the laid path
 * will), with a soft light line along its outline. Squares that can't be laid show the same way in a faint red.
 * It replaces the bright green square.
 */
export class PathPreview {
  private root: pc.Entity;
  private parts: pc.Entity[] = [];
  private key = '';
  /** squares shown that would be laid (tests and review shots read it) */
  shown = 0;
  private lineMat = glowMaterial(PALETTE.pure.white, 1.1);
  private badMat = glowMaterial(PALETTE.signal.bad, 0.9);

  constructor(
    private device: pc.GraphicsDevice,
    parent: pc.Entity,
    private grid: Grid,
    /** the surface already on a ground cell (ChunkRenderer.styleFor), so the preview joins up with it */
    private laidStyle: (t: TileData | undefined) => SurfaceStyle | undefined,
  ) {
    this.root = new pc.Entity('path-preview');
    parent.addChild(this.root);
  }

  /** Shows `ok` squares as they would be laid in `style`, and `bad` ones (that can't be laid) in faint red. */
  show(ok: readonly TileData[], bad: readonly TileData[], style: SurfaceStyle) {
    const key = `${style.id}|${ok.map((t) => `${t.x},${t.z}`).join(';')}|${bad.map((t) => `${t.x},${t.z}`).join(';')}`;
    this.shown = ok.length;
    if (key === this.key && this.root.enabled) return;
    this.key = key;
    this.clear();
    this.root.enabled = true;
    const okSet = new Set(ok.map((t) => `${t.x},${t.z}`));
    const badSet = new Set(bad.map((t) => `${t.x},${t.z}`));
    const g = this.grid;
    const at = (x: number, z: number) => g.peek(GROUND, x, z);
    const cellsFor = (set: Set<string>): SurfaceCells => ({
      // #923: patches (a ring's middle) found once for this drag's squares, not once per cell
      patches: new Map(),
      style: (x, z) => (set.has(`${x},${z}`) ? style : this.laidStyle(at(x, z))),
      open: (x, z) => {
        const t = at(x, z);
        if (!t || t.blocked || t.occupantId || t.ramp || set.has(`${x},${z}`) || this.laidStyle(t)) return false;
        const f = t.feature ?? 'lawn';
        return f === 'lawn' || f === 'litter' || f === 'clay' || f === 'sand';
      },
      level: (x, z) => at(x, z)?.level,
    });
    // the looks it shows stay in the texture arrays while it is up
    const held: SurfaceHeld = new Map();
    // (#923: a stripe's squares show the stripe, picked from the cells each build sees)
    const track =
      (cells: SurfaceCells): SurfaceLayerOf =>
      (s, x, z) => {
        const l = surfaceLayerIn(cells)(s, x, z);
        let set = held.get(s.type);
        if (!set) held.set(s.type, (set = new Set()));
        set.add(l);
        return l;
      };
    const okCells = cellsFor(okSet);
    this.build(okCells, okSet, style, surfaceMaterial(this.device, style.type, PREVIEW_OPACITY), this.lineMat, track(okCells));
    if (badSet.size) {
      const badCells = cellsFor(badSet);
      this.build(badCells, badSet, style, this.badMat, this.badMat, track(badCells), true);
    }
    holdSurfaceLayers('path-preview', held);
  }

  private build(cells: SurfaceCells, set: Set<string>, style: SurfaceStyle, mat: pc.Material, line: pc.Material, layerOf: SurfaceLayerOf, bad = false) {
    const top = surfaceGeo();
    const plain = { pos: [] as number[], col: [] as number[], idx: [] as number[] };
    const edge = { pos: [] as number[], col: [] as number[], idx: [] as number[] };
    const seen = new Set<string>();
    const lift = SURFACE_LIFT[style.type] + 0.008;
    const cand: XZ[] = [];
    for (const k of set) {
      const [x, z] = k.split(',').map(Number);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) cand.push([x + dx, z + dz]);
    }
    for (const [x, z] of cand) {
      const k = `${x},${z}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const t = this.grid.peek(GROUND, x, z);
      if (!t) continue;
      const cs = surfaceCell(cells, x, z);
      const y = this.grid.tileWorld(t)[1] + SLAB_TOP + lift;
      const fans: { fan: (typeof cs.fills)[number]['fan']; ox: number; oz: number }[] = [];
      if (cs.top && set.has(k)) fans.push({ fan: cs.top.fan, ox: x, oz: z });
      // fills: only those reaching from a previewed square (not the crooks of what is already laid)
      for (const f of cs.fills) {
        const [px, pz] = f.fan.o;
        const sx = px > x + 0.5 ? 1 : -1;
        const sz = pz > z + 0.5 ? 1 : -1;
        if (set.has(`${x + sx},${z}`) || set.has(`${x},${z + sz}`)) fans.push({ fan: f.fan, ox: x + sx, oz: z + sz });
      }
      for (const { fan: f, ox, oz } of fans) {
        if (bad) {
          // squares that can't be laid: a faint red shape
          const i = plain.pos.length / 3;
          for (const [px, pz] of [f.o, ...f.rim]) {
            plain.pos.push(px, y, pz);
            plain.col.push(255, 255, 255, 90);
          }
          for (let j = 1; j < f.rim.length; j++) plain.idx.push(i, i + j, i + j + 1);
          continue;
        }
        // the looks the laid path will show (a fill: those of the square it reaches out of)
        const l = ox === x ? cellLayers(cells, style, x, z, layerOf) : fillLayers(cells, style, x, z, ox, oz, layerOf);
        pushSurfaceFan(top, style, f, y, 255, l, layoutUv(cells, style, ox, z));
      }
      if (!fans.length) continue;
      // a soft light line along the outline (only the previewed squares' own outline)
      for (const e of cs.edges) {
        const mine = set.has(k) || cs.fills.length > 0;
        if (!mine) continue;
        const w = 0.035;
        const i = edge.pos.length / 3;
        const pts: [XZ, number][] = [
          [[e.a[0] - e.na[0] * w, e.a[1] - e.na[1] * w], 0],
          [[e.b[0] - e.nb[0] * w, e.b[1] - e.nb[1] * w], 0],
          [e.b, 200],
          [e.a, 200],
        ];
        for (const [[px, pz], a] of pts) {
          edge.pos.push(px, y + 0.004, pz);
          edge.col.push(255, 255, 255, a);
        }
        edge.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    const mk = (pos: number[], idx: number[], col: number[]) => {
      if (!idx.length) return;
      const m = new pc.Mesh(this.device);
      m.setPositions(pos);
      m.setNormals(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)));
      m.setColors32(col);
      m.setIndices(idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      return m;
    };
    const tm = top.idx.length ? surfaceMesh(this.device, top) : mk(plain.pos, plain.idx, plain.col);
    const em = mk(edge.pos, edge.idx, edge.col);
    for (const [m, material] of [
      [tm, mat],
      [em, line],
    ] as const) {
      if (!m) continue;
      const e = new pc.Entity('path-preview-part');
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(m, material)], castShadows: false, receiveShadows: false });
      this.root.addChild(e);
      this.parts.push(e);
    }
  }

  private clear() {
    for (const e of this.parts) {
      for (const mi of e.render?.meshInstances ?? []) mi.mesh?.destroy();
      e.destroy();
    }
    this.parts = [];
  }

  hide() {
    if (!this.root.enabled && !this.parts.length) return;
    this.root.enabled = false;
    this.key = '';
    this.shown = 0;
    this.clear();
    holdSurfaceLayers('path-preview', undefined);
  }
}
