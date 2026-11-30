import { describe, expect, it } from 'vitest';
import { cellLayers, layoutUv, registerSurfaceLayout, SurfaceBuild, surfaceCell, surfaceLayer, surfaceLayersUsed, styleNormalUrl, surfacePatch, surfaceRun, styleTextureUrls, SURFACE_FILES, type SurfaceCells, type SurfaceSolidSink, type SurfaceStyle, type XZ } from '../src/rendering/GroundSurface';
import { PAVING_916, laidSurface, restoredSurface, setRestoredPaving } from '../src/rendering/SurfaceStyles';
import { DEFAULT_STYLE, groundStyle, isGroundStyle, variantAt } from '../src/data/ground';
import { pavingOverlayLift, RESTORED_PATH_LIFT } from '../src/rendering/PavingSurface';
import type { TileData } from '../src/core/types';

/**
 * #916: the shared ground surface (rendering/GroundSurface). Laid ground is one surface cut to the laid shape:
 * no square edges inside it, rounded outer corners, filled inner corners, a waist where squares touch at a corner.
 */

const PAVE: SurfaceStyle = { id: 'test-pave', type: 'paving', textures: [], scale: 3, edge: 'soft' };
const SAND: SurfaceStyle = { id: 'test-sand', type: 'sand', textures: [], scale: 3, edge: 'soft' };

/** A little world from a picture: '#' paving, 's' sand, 'M' a machine (closed), '.' open ground. Row 0 is z = 0. */
function world(rows: string[], style = PAVE): SurfaceCells & { at: (x: number, z: number) => string } {
  const at = (x: number, z: number) => rows[z]?.[x] ?? '.';
  return {
    at,
    style: (x, z) => (at(x, z) === '#' ? style : at(x, z) === 's' ? SAND : undefined),
    open: (x, z) => at(x, z) === '.',
    level: () => 0,
  };
}

const W = (rows: string[]) => {
  const w = world(rows);
  const cells: [number, number][] = [];
  for (let z = -1; z <= rows.length; z++) for (let x = -1; x <= Math.max(...rows.map((r) => r.length)); x++) cells.push([x, z]);
  return { w, cells };
};

/** A solid sink that counts its triangles. */
const solid = (): SurfaceSolidSink & { tris: number } => ({ grey: 0, tris: 0, tri() { this.tris++; } });

/** Area of a fan (its rim around its centre). */
function fanArea(o: XZ, rim: XZ[]): number {
  let a = 0;
  for (let i = 1; i < rim.length; i++) a += ((rim[i - 1][0] - o[0]) * (rim[i][1] - o[1]) - (rim[i - 1][1] - o[1]) * (rim[i][0] - o[0])) / 2;
  return Math.abs(a);
}

/** Every outline segment drawn across the given rows, and the surface's total area. */
function survey(rows: string[]) {
  const { w, cells } = W(rows);
  let area = 0;
  let outline = 0;
  const segs: { a: XZ; b: XZ; na: XZ }[] = [];
  for (const [x, z] of cells) {
    const c = surfaceCell(w, x, z);
    if (c.top) area += fanArea(c.top.fan.o, c.top.fan.rim);
    for (const f of c.fills) area += fanArea(f.fan.o, f.fan.rim);
    for (const e of c.edges) {
      outline += Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      segs.push(e);
    }
  }
  return { area, outline, segs };
}

/** Is there an outline segment lying along a line between two squares inside the surface? */
const insideEdge = (segs: { a: XZ; b: XZ }[], test: (p: XZ) => boolean) => segs.some((s) => test([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]));

const QUARTER = 1 - Math.PI / 4; // the corner piece a quarter circle of radius 0.5 cuts from a 0.5 square, × 4 … per corner: 0.25·QUARTER
const CORNER_CUT = 0.25 * QUARTER;

describe('ground surface shape (#916)', () => {
  it('a single square is a round pad: every corner rounded, its outline a circle', () => {
    const { area, outline } = survey(['#']);
    expect(area).toBeCloseTo(1 - 4 * CORNER_CUT, 1);
    expect(outline).toBeCloseTo(Math.PI, 1);
  });

  it('a straight run of 10 is one path: no edge between its squares, rounded ends', () => {
    const { area, outline, segs } = survey(['##########']);
    expect(area).toBeCloseTo(10 - 4 * CORNER_CUT, 1);
    expect(outline).toBeCloseTo(18 + Math.PI, 1);
    // nothing drawn on the lines between squares (x = 1 … 9) inside the run
    expect(insideEdge(segs, ([x, z]) => z > 0.05 && z < 0.95 && Math.abs(x - Math.round(x)) < 1e-6 && x > 0.5 && x < 9.5)).toBe(false);
  });

  it('a 90° corner: the outer corner rounds off, the inner corner fills in', () => {
    const { w } = W(['##', '.#']);
    // the crook (0, 1) fills the corner between (0, 0) and (1, 1)
    const crook = surfaceCell(w, 0, 1);
    expect(crook.fills).toHaveLength(1);
    expect(crook.fills[0].fan.o).toEqual([1, 1]);
    // the corner square (1, 0) rounds its outer corner (+x, −z) only
    const corner = surfaceCell(w, 1, 0);
    const rim = corner.top!.fan.rim;
    expect(rim.some(([x, z]) => x === 2 && z === 0)).toBe(false);
    expect(rim.some(([x, z]) => x === 1 && z === 1)).toBe(true); // the inner corner stays square (the fill meets it)
  });

  it('a diagonal step (squares touching only at a corner) joins with a waist, not two round pads', () => {
    const { w } = W(['#.', '.#']);
    const a = surfaceCell(w, 0, 0);
    // the touching corner (1, 1) stays square, the others round
    expect(a.top!.fan.rim.some(([x, z]) => x === 1 && z === 1)).toBe(true);
    // both open squares beside the step fill their share of the waist
    expect(surfaceCell(w, 1, 0).fills).toHaveLength(1);
    expect(surfaceCell(w, 0, 1).fills).toHaveLength(1);
    // and no outline runs along the faces where the waist joins
    const { segs } = survey(['#.', '.#']);
    expect(insideEdge(segs, ([x, z]) => (Math.abs(x - 1) < 1e-6 && z > 0.5 && z < 1.5) || (Math.abs(z - 1) < 1e-6 && x > 0.5 && x < 1.5))).toBe(false);
  });

  it('a staircase from a diagonal drag reads as one band: every crook filled, no square corner sticking out', () => {
    const rows = ['##...', '.##..', '..##.', '...##'];
    const { w, cells } = W(rows);
    let fills = 0;
    for (const [x, z] of cells) fills += surfaceCell(w, x, z).fills.length;
    expect(fills).toBe(6); // three crooks on each side of the band
    const { segs } = survey(rows);
    // no outline along an inner face of the band
    expect(insideEdge(segs, ([x, z]) => w.at(Math.floor(x - 0.01), Math.floor(z)) === '#' && w.at(Math.floor(x + 0.01), Math.floor(z)) === '#' && Math.abs(x - Math.round(x)) < 1e-6)).toBe(false);
  });

  it('an S-bend, a T-junction and a crossing fill every crook and keep no inner edges', () => {
    for (const rows of [
      ['###..', '..#..', '..###'],
      ['#####', '..#..', '..#..'],
      ['..#..', '#####', '..#..'],
    ]) {
      const { w, cells } = W(rows);
      let fills = 0;
      for (const [x, z] of cells) fills += surfaceCell(w, x, z).fills.length;
      expect(fills).toBeGreaterThanOrEqual(2);
      const { segs } = survey(rows);
      const onGrid = (v: number) => Math.abs(v - Math.round(v)) < 1e-6;
      const inner = segs.filter((s) => {
        // a straight stretch on a line between two squares (curves lie inside a square, round its cut-off corner)
        if (!((onGrid(s.a[0]) && onGrid(s.b[0])) || (onGrid(s.a[1]) && onGrid(s.b[1])))) return false;
        const m: XZ = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
        const l = [m[0] - s.na[0] * 0.05, m[1] - s.na[1] * 0.05];
        const r = [m[0] + s.na[0] * 0.05, m[1] + s.na[1] * 0.05];
        // the outline separates surface (behind) from open ground (ahead)
        return w.at(Math.floor(r[0]), Math.floor(r[1])) === '#' && w.at(Math.floor(l[0]), Math.floor(l[1])) === '#';
      });
      expect(inner).toEqual([]);
    }
  });

  it('lifting a middle square leaves a gap with rounded ends, not a square hole', () => {
    const { w } = W(['#####.#####']);
    const left = surfaceCell(w, 4, 0).top!.fan.rim;
    expect(left.some(([x, z]) => x === 5 && (z === 0 || z === 1))).toBe(false); // both corners toward the gap are rounded
    expect(surfaceCell(w, 5, 0).fills).toEqual([]); // and the gap itself fills nothing
  });

  it('a path running up to a machine stays square against it (no curve cut under the machine)', () => {
    const { w } = W(['....M', '#####', '....M'].map((r) => r));
    const end = surfaceCell(w, 4, 1);
    // its +x side faces open ground on the x side but the machine above and below: corners stay square
    expect(end.top!.fan.rim.some(([x, z]) => x === 5 && z === 1)).toBe(true);
    expect(end.top!.fan.rim.some(([x, z]) => x === 5 && z === 2)).toBe(true);
    expect(surfaceCell(w, 4, 0).fills).toEqual([]);
  });

  it('two types meet square, and the higher (paving) never fills into a cell of another surface', () => {
    const w = world(['#s', 'ss']);
    expect(surfaceCell(w, 1, 0).fills).toEqual([]);
    expect(surfaceCell(w, 0, 0).top!.fan.rim.some(([x, z]) => x === 1 && z === 1)).toBe(true);
  });

  it('only cells at one height join and curve: a path over a terrace step keeps square ends there', () => {
    const rows = ['##.'];
    const w: SurfaceCells = { ...world(rows), level: (x) => (x >= 1 ? 1 : 0) };
    const a = surfaceCell(w, 0, 0).top!.fan.rim;
    expect(a.some(([x, z]) => x === 1 && z === 0)).toBe(true); // square against the higher cell
  });
});

describe('ground surface build (#916)', () => {

  it('builds one textured mesh per type, a lip and soft edges along the outline only', () => {
    const w = world(['###', '#..']);
    const sb = new SurfaceBuild(w);
    const s = solid();
    for (let z = -1; z <= 2; z++) for (let x = -1; x <= 3; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, s);
    const st = sb.stats();
    expect(Object.keys(st.styles)).toEqual(['test-pave']);
    expect(st.styles['test-pave']).toBeGreaterThan(20);
    expect(st.edgeTris).toBeGreaterThan(0);
    expect(s.tris).toBeGreaterThan(0);
    // texture coordinates are world metres over the style's scale: joints ignore the squares
    const g = sb.topGeo('paving')!;
    for (let i = 0; i < g.pos.length / 3; i++) {
      expect(g.uv[i * 2]).toBeCloseTo(g.pos[i * 3] / PAVE.scale, 6);
      expect(g.uv[i * 2 + 1]).toBeCloseTo(g.pos[i * 3 + 2] / PAVE.scale, 6);
      expect(g.uv1[i * 2 + 1]).toBe(1); // full tint
    }
  });

  it('two styles of one type share one mesh (one draw per type per chunk)', () => {
    const OTHER: SurfaceStyle = { ...PAVE, id: 'test-pave-2' };
    const w: SurfaceCells = { style: (x) => (x < 3 ? PAVE : x < 6 ? OTHER : undefined), open: () => true, level: () => 0 };
    const sb = new SurfaceBuild(w, () => 0);
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 7; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
    expect(Object.keys(sb.stats().styles).sort()).toEqual(['test-pave', 'test-pave-2']);
    expect(sb.topGeo('paving')).toBeDefined();
    expect(sb.topGeo('sand')).toBeUndefined();
  });
});

describe('looks per square (#922 texture plan)', () => {
  const STYLE = { ...PAVE, id: 'test-looks', textures: ['a/0.png', 'a/1.png', 'a/2.png'] };
  const layerOf = (s: SurfaceStyle, x: number, z: number) => variantAt({ ...s, textures: [...s.textures], normals: undefined, name: '', mapColour: '#000000', unlock: { start: true } }, x, z) + 10;

  it('each cell shows its variantAt look, and blends only into same-style neighbours at the same height', () => {
    const w: SurfaceCells = {
      style: (x, z) => (z === 0 && x >= 0 && x < 4 ? STYLE : x === 4 && z === 0 ? PAVE : undefined),
      open: () => true,
      level: (x) => (x === 3 ? 1 : 0),
    };
    const l = cellLayers(w, STYLE, 1, 0, layerOf);
    expect(l.own).toBe(layerOf(STYLE, 1, 0));
    // +x is the same style (its own look), -x the same style, +z and -z nothing (its own layer: no blend)
    expect(l.nb).toEqual([layerOf(STYLE, 2, 0), layerOf(STYLE, 0, 0), l.own, l.own]);
    // a terrace step up, and another style beside it: no blend
    expect(cellLayers(w, STYLE, 2, 0, layerOf).nb[0]).toBe(layerOf(STYLE, 2, 0));
    expect(cellLayers(w, STYLE, 3, 0, layerOf).nb[0]).toBe(layerOf(STYLE, 3, 0));
  });

  it('writes each vertex its cell look (uv1) and its neighbours (colour)', () => {
    const w = world(['####'], STYLE);
    const sb = new SurfaceBuild(w, layerOf);
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 4; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 200, solid());
    const g = sb.topGeo('paving')!;
    for (let i = 0; i < g.pos.length / 3; i++) {
      const x = g.pos[i * 3];
      if (x === 0.5 || x === 1.5 || x === 2.5) {
        // a cell's centre vertex
        const cx = Math.floor(x);
        expect(g.uv1[i * 2]).toBe(layerOf(STYLE, cx, 0));
        expect(g.uv1[i * 2 + 1]).toBeCloseTo(200 / 255, 6);
        expect(g.col.slice(i * 4, i * 4 + 2)).toEqual([cx < 3 ? layerOf(STYLE, cx + 1, 0) : layerOf(STYLE, cx, 0), cx > 0 ? layerOf(STYLE, cx - 1, 0) : layerOf(STYLE, cx, 0)]);
      }
    }
  });

  it('the game picks layers from the type array: a look keeps its layer, each look of a style gets one', () => {
    const s = groundStyle('cobbles');
    const seen = new Set<number>();
    for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) seen.add(surfaceLayer(s, x, z));
    expect(seen.size).toBe(3);
    expect(surfaceLayer(s, 5, 7)).toBe(surfaceLayer(s, 5, 7));
  });

  it('dresses the edge lightly: a few pebbles and tufts on a long run, all just outside the outline', () => {
    const w = world(['##############################']);
    const sb = new SurfaceBuild(w);
    const s = solid();
    const put: { kind: string; x: number; z: number }[] = [];
    const dress = {
      pebble: (x: number, _y: number, z: number) => put.push({ kind: 'pebble', x, z }),
      tuft: (x: number, _y: number, z: number) => put.push({ kind: 'tuft', x, z }),
      moss: (x: number, _y: number, z: number) => put.push({ kind: 'moss', x, z }),
      flower: (x: number, _y: number, z: number) => put.push({ kind: 'flower', x, z }),
    };
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 30; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, s, dress, 1);
    const edge = put.filter((p) => p.kind === 'pebble' || p.kind === 'tuft');
    expect(edge.length).toBeGreaterThan(1);
    expect(edge.length).toBeLessThan(30); // light: the odd one, not a hedge
    for (const p of edge) expect(p.z < 0.02 || p.z > 0.98 || p.x < 0.5 || p.x > 29.5).toBe(true);
  });
});

describe('paving styles (#916)', () => {
  it('has the first ten styles in the catalogue, each with three looks in the build', () => {
    for (const id of PAVING_916) {
      expect(isGroundStyle(id), id).toBe(true);
      const s = groundStyle(id);
      expect(s.type).toBe('paving');
      expect(s.textures, id).toHaveLength(3);
      expect(styleTextureUrls(s), id).toHaveLength(3);
      // the start style, or restoring its Old City region
      if (id === DEFAULT_STYLE.paving) expect(s.unlock).toEqual({ start: true });
      else expect(Object.keys(s.unlock)).toEqual(['restore']);
    }
    expect(PAVING_916).toHaveLength(10);
    expect(PAVING_916).toContain(DEFAULT_STYLE.paving);
  });

  it('laid paving wears its style on any ground', () => {
    const t = { x: 0, z: 0, laid: 'paving', laidStyle: DEFAULT_STYLE.paving, ground: 'polluted', feature: 'paving' } as TileData;
    expect(laidSurface(t)?.id).toBe(DEFAULT_STYLE.paving);
    expect(laidSurface({ ...t, ground: 'restored' } as TileData)?.id).toBe(DEFAULT_STYLE.paving);
    expect(laidSurface({ ...t, laidStyle: 'cobbles' })?.id).toBe('cobbles');
    expect(laidSurface({ ...t, laidStyle: 'no-such-style' })?.id).toBe(DEFAULT_STYLE.paving);
    expect(laidSurface({ ...t, laid: 'road' } as TileData)).toBeUndefined();
    // laid grass stays lawn (dead until pulsed, bloom, wilting, plants), drawn by the lawn path (#919), textures or not
    expect(laidSurface({ ...t, laid: 'grass', laidStyle: DEFAULT_STYLE.grass } as TileData)).toBeUndefined();
    const lawnWithLooks = { ...groundStyle(DEFAULT_STYLE.grass), id: 'test-lawn-looks', textures: ['x/0.png'] };
    expect(lawnWithLooks.type).toBe('grass');
    expect(laidSurface({ ...t, laid: 'grass', laidStyle: lawnWithLooks.id } as TileData)).toBeUndefined();
  });

  it('sand and soil laid on park lawn come out as sand and soil, not lawn (the style decides, not the feature)', () => {
    const lawn = { x: 0, z: 0, ground: 'restored', feature: 'lawn' } as TileData;
    // as #915 lays them: `laid` is the ground type, `laidStyle` the style
    const sand = laidSurface({ ...lawn, laid: 'sand', laidStyle: DEFAULT_STYLE.sand } as TileData);
    const soil = laidSurface({ ...lawn, laid: 'soil', laidStyle: DEFAULT_STYLE.soil } as TileData);
    expect(sand?.type).toBe('sand');
    expect(soil?.type).toBe('soil');
    // a square with no style yet takes its type's default; dead ground the same
    expect(laidSurface({ ...lawn, laid: 'soil' } as TileData)?.id).toBe(DEFAULT_STYLE.soil);
    expect(laidSurface({ ...lawn, ground: 'polluted', laid: 'sand', laidStyle: DEFAULT_STYLE.sand } as TileData)?.type).toBe('sand');
    // and they build into their own type's mesh, beside a paved run
    const at = (x: number) => (x < 3 ? sand : x < 6 ? soil : x < 9 ? groundStyle(DEFAULT_STYLE.paving) : undefined);
    const w: SurfaceCells = { style: (x, z) => (z === 0 ? at(x) : undefined), open: () => true, level: () => 0 };
    const sb = new SurfaceBuild(w, () => 0);
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 9; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
    expect(sb.topGeo('sand')).toBeDefined();
    expect(sb.topGeo('soil')).toBeDefined();
    expect(sb.topGeo('paving')).toBeDefined();
    expect(sb.topGeo('grass')).toBeUndefined();
  });

  it('restored city paving wears the area style', () => {
    setRestoredPaving((tile) => (tile.x > 5 ? 'slate' : undefined));
    expect(restoredSurface({ x: 9, z: 0 } as TileData).id).toBe('slate');
    expect(restoredSurface({ x: 0, z: 0 } as TileData).id).toBe(DEFAULT_STYLE.paving);
    setRestoredPaving(() => undefined);
  });

  it('markers stand on a laid path at the same height on dead and green ground', () => {
    const grid = { peek: () => undefined };
    const dead = { laid: 'paving', laidStyle: DEFAULT_STYLE.paving, feature: 'paving', ground: 'polluted' } as TileData;
    const green = { ...dead, ground: 'restored' } as TileData;
    expect(pavingOverlayLift(grid, dead)).toBe(pavingOverlayLift(grid, green));
    expect(pavingOverlayLift(grid, dead)).toBeGreaterThan(RESTORED_PATH_LIFT);
  });
});

describe('layouts: how a style lies (#923 extension point)', () => {
  it('a style names a registered layout, which gets its patch centre and run direction', () => {
    const RINGS: SurfaceStyle = { ...PAVE, id: 'test-rings', layout: 'test-rings' };
    const seen: { centre: XZ; run: XZ }[] = [];
    registerSurfaceLayout('test-rings', (ctx) => {
      const p = ctx.patch();
      seen.push({ centre: p.centre, run: ctx.run() });
      return (x, z) => [Math.hypot(x - p.centre[0], z - p.centre[1]), 0];
    });
    // a 3 × 3 patch: its centre is the middle of the middle square
    const w = world(['###', '###', '###'], RINGS);
    const sb = new SurfaceBuild(w, () => 0);
    for (let z = -1; z <= 3; z++) for (let x = -1; x <= 3; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) expect(s.centre).toEqual([1.5, 1.5]);
    const g = sb.topGeo('paving')!;
    for (let i = 0; i < g.pos.length / 3; i++) expect(g.uv[i * 2]).toBeCloseTo(Math.hypot(g.pos[i * 3] - 1.5, g.pos[i * 3 + 2] - 1.5), 6);
  });

  it('an unknown layout lies as tiles', () => {
    const w = world(['##'], { ...PAVE, layout: 'no-such-layout' });
    const uv = layoutUv(w, { ...PAVE, layout: 'no-such-layout' }, 0, 0);
    expect(uv(3, 6)).toEqual([1, 2]);
  });

  it('finds the run direction: along a straight run, the diagonal of a bend', () => {
    const w = world(['###', '..#']);
    expect(surfaceRun(w, PAVE, 1, 0)).toEqual([1, 0]);
    expect(surfaceRun(w, PAVE, 2, 1)).toEqual([0, 1]);
    const bend = surfaceRun(w, PAVE, 2, 0);
    expect(Math.hypot(bend[0], bend[1])).toBeCloseTo(1, 6);
    expect(Math.abs(bend[0])).toBeCloseTo(Math.SQRT1_2, 6);
    expect(surfacePatch(w, PAVE, 0, 0)).toHaveLength(4);
  });
});

describe('relief: normal maps for the styles that have it', () => {
  const RELIEF = ['crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles', 'granite-setts', 'slate', 'stepping-stones', 'timber-decking'];

  it('the styles with real relief have a painted normal map in the build; smooth ones have none', () => {
    for (const id of PAVING_916) {
      const s = groundStyle(id);
      if (RELIEF.includes(id)) expect(styleNormalUrl(s, 0), id).toBeTruthy();
      else expect(s.normals, id).toBeUndefined();
    }
  });

  it('a relief style takes a normal layer the first time it is used; a smooth one never does', () => {
    const before = surfaceLayersUsed().paving?.normal ?? 0;
    surfaceLayer(groundStyle('garden-slabs'), 40, 40);
    expect(surfaceLayersUsed().paving.normal).toBe(before);
    // a relief style no other test has drawn yet; all its looks share its one normal map
    for (let x = 0; x < 6; x++) surfaceLayer(groundStyle('timber-decking'), x, 90);
    expect(surfaceLayersUsed().paving.normal).toBe(before + 1);
  });
});

describe('ground files the game ships', () => {
  it('bundles the looks and normal maps, never a klad height map', () => {
    expect(SURFACE_FILES).toContain('cobbles/0.png');
    expect(SURFACE_FILES).toContain('cobbles/normal.png');
    expect(SURFACE_FILES.filter((f) => /height\.png$/.test(f))).toEqual([]);
  });

  it('a style with one normal map per look gives each look its own normal layer', () => {
    const before = surfaceLayersUsed().paving?.normal ?? 0;
    const s: SurfaceStyle = {
      ...groundStyle('crazy-paving'),
      id: 'test-normal-per-look',
      normals: ['crazy-paving/normal.png', 'herringbone-brick/normal.png', 'basketweave-brick/normal.png'],
    };
    expect([0, 1, 2].map((n) => styleNormalUrl(s, n))).toHaveLength(3);
    expect(new Set([0, 1, 2].map((n) => styleNormalUrl(s, n))).size).toBe(3);
    for (let x = 0; x < 40; x++) surfaceLayer(s, x, 120);
    expect(surfaceLayersUsed().paving.normal).toBe(before + 3);
  });
});
