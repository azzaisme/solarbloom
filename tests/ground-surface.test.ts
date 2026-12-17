import { describe, expect, it } from 'vitest';
import { sandstoneNormal, finishSandstone, cellLayers, layoutUv, registerSurfaceLayout, SurfaceBuild, surfaceCell, surfaceLayer, surfaceLayersUsed, styleNormalUrl, surfacePatch, surfaceRun, styleTextureUrls, SURFACE_FILES, SURFACE_NONE, SURFACE_FILL, fillLayers, holdSurfaceLayers, pushSurfaceFan, setSurfaceClock, SURFACE_ARRAY_CAP, SURFACE_MEMORY_BUDGET, surfaceLookLayer, surfaceMemoryWorstCase, surfaceSheets, isSurfaceFlat, surfaceRoomForFlat, SURFACE_FLAT, type SurfaceCells, type SurfaceSolidSink, type SurfaceStyle, type XZ } from '../src/rendering/GroundSurface';
import { PAVING_916, laidSurface, restoredSurface, setRestoredPaving } from '../src/rendering/SurfaceStyles';
import { DEFAULT_STYLE, GROUND_STYLES, groundStyle, isGroundStyle, variantAt } from '../src/data/ground';
import { RESTORED_PAVING } from '../src/data/restoredPaving';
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
    // +x and -x the same style (their looks), +z and -z nothing (no blend), and no diagonal neighbours
    expect(l.nb).toEqual([layerOf(STYLE, 2, 0), layerOf(STYLE, 0, 0), SURFACE_NONE, SURFACE_NONE]);
    expect(l.dg).toEqual([SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE]);
    // a terrace step up, and another style beside it: no blend
    expect(cellLayers(w, STYLE, 2, 0, layerOf).nb[0]).toBe(SURFACE_NONE);
    expect(cellLayers(w, STYLE, 3, 0, layerOf).nb[0]).toBe(SURFACE_NONE);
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
        expect(g.col.slice(i * 4, i * 4 + 2)).toEqual([cx < 3 ? layerOf(STYLE, cx + 1, 0) : SURFACE_NONE, cx > 0 ? layerOf(STYLE, cx - 1, 0) : SURFACE_NONE]);
        expect(g.dg.slice(i * 4, i * 4 + 4)).toEqual([SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE]);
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
      // the start style, or restoring its Old City region (but terracotta and basketweave brick, which a Keeper step
      // gives since the Terraces and the Observatory came back in softer stone, owner 16 Dec)
      if (id === DEFAULT_STYLE.paving) expect(s.unlock).toEqual({ start: true });
      else if (id === 'terracotta-tiles' || id === 'basketweave-brick') expect(Object.keys(s.unlock)).toEqual(['keeper', 'step']);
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
    surfaceLayer(groundStyle('terracotta-tiles'), 40, 40);
    expect(surfaceLayersUsed().paving.normal).toBe(before);
    // a relief style no other test has drawn yet; all its looks share its one normal map
    for (let x = 0; x < 6; x++) surfaceLayer(groundStyle('timber-decking'), x, 90);
    expect(surfaceLayersUsed().paving.normal).toBe(before + 1);
  });
});

it('shares the generated relief for repeated sandstone tiles', () => {
  const style = groundStyle('garden-slabs');
  const before = surfaceLayersUsed().paving?.normal ?? 0;
  for (let x = 0; x < 60; x++) surfaceLayer(style, x, 25);
  expect(surfaceLayersUsed().paving.normal).toBe(before + 3);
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

/**
 * The shader's blend (SURFACE_DIFFUSE_PS getAlbedo), written again in TypeScript over brightness only: a look's
 * colour is `tone(layer)`. It must stay in step with the GLSL; these tests check that what it computes has no step
 * where squares meet.
 */
const BAND = 0.1;
const WOBBLE = 0.35;
const tone = (l: number) => 0.2 + 0.13 * l;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wOf = (p: number, q: number, d: number) => smooth(-BAND, BAND, Math.min(BAND, Math.max(-BAND, WOBBLE * (q - p))) - d);
function shade(c: SurfaceCells, layerOf: (s: SurfaceStyle, x: number, z: number) => number, px: number, pz: number): number {
  const x = Math.floor(px);
  const z = Math.floor(pz);
  const s = c.style(x, z)!;
  const l = cellLayers(c, s, x, z, layerOf);
  const fx = px - x;
  const fz = pz - z;
  const dx = Math.min(fx, 1 - fx);
  const dz = Math.min(fz, 1 - fz);
  const a = tone(l.own);
  const nearX = dx < 2 * BAND;
  const nearZ = dz < 2 * BAND;
  if (!nearX && !nearZ) return a;
  const sx = fx > 0.5;
  const sz = fz > 0.5;
  const lb = nearX ? (sx ? l.nb[0] : l.nb[1]) : SURFACE_NONE;
  const lc = nearZ ? (sz ? l.nb[2] : l.nb[3]) : SURFACE_NONE;
  const ld = nearX && nearZ ? (sz ? (sx ? l.dg[0] : l.dg[1]) : sx ? l.dg[2] : l.dg[3]) : SURFACE_NONE;
  const hb = lb !== SURFACE_NONE;
  const hc = lc !== SURFACE_NONE;
  const hd = ld !== SURFACE_NONE;
  let b = hb ? tone(lb) : a;
  let cc = hc ? tone(lc) : a;
  let d = hd ? tone(ld) : a;
  if (!hd) d = hb && hc ? (b + cc) / 2 : hb ? b : hc ? cc : a;
  if (!hb) b = a;
  if (!hc) cc = a;
  const wx0 = nearX ? wOf(a, b, dx) : 0;
  const wx1 = nearX ? wOf(cc, d, dx) : 0;
  const r0 = a + (b - a) * wx0;
  const r1 = cc + (d - cc) * wx1;
  const wz = nearZ ? wOf(r0, r1, dz) : 0;
  return r0 + (r1 - r0) * wz;
}

describe('corners blend the four squares round them (#916 review)', () => {
  const S: SurfaceStyle = { ...PAVE, id: 'test-corner' };
  // every square a different look
  const layerOf = (_s: SurfaceStyle, x: number, z: number) => x + 2 * z + 1;

  it('a cell knows its four diagonal neighbours (none where there is no square of its style at its height)', () => {
    const w = world(['##', '##'], S);
    const l = cellLayers(w, S, 0, 0, layerOf);
    expect(l.dg).toEqual([layerOf(S, 1, 1), SURFACE_NONE, SURFACE_NONE, SURFACE_NONE]);
    expect(cellLayers(w, S, 1, 1, layerOf).dg).toEqual([SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, layerOf(S, 0, 0)]);
  });

  it('a 2×2 patch has no step anywhere along its inner edges, right into the middle corner', () => {
    const w = world(['##', '##'], S);
    let worst = 0;
    for (let i = 0; i <= 200; i++) {
      const t = i / 200; // 0..1 along the edge, through the corner at 1
      const along = 0.75 + t * 0.5;
      worst = Math.max(worst, Math.abs(shade(w, layerOf, 1 - 1e-6, along) - shade(w, layerOf, 1 + 1e-6, along)));
      worst = Math.max(worst, Math.abs(shade(w, layerOf, along, 1 - 1e-6) - shade(w, layerOf, along, 1 + 1e-6)));
    }
    expect(worst).toBeLessThan(1e-3);
  });

  it('an edge with no square beside it never blends, and the band ends without a step', () => {
    const w = world(['##', '#.'], S);
    // the open side of (1, 0) toward +z: its own look right up to the edge
    expect(shade(w, layerOf, 1.6, 0.999)).toBeCloseTo(tone(layerOf(S, 1, 0)), 6);
    // where the corner band meets the edge band: no step
    for (const z of [0.15, 0.9]) expect(Math.abs(shade(w, layerOf, 0.8 - 1e-6, z) - shade(w, layerOf, 0.8 + 1e-6, z))).toBeLessThan(1e-3);
  });
});

describe('inner-corner fills shade between both arms (#916 review)', () => {
  const S: SurfaceStyle = { ...PAVE, id: 'test-fill' };
  const layerOf = (_s: SurfaceStyle, x: number, z: number) => (x === 0 ? 3 : z === 0 ? 1 : 2);

  it('a fill takes its x arm look and its z arm look, and is marked as a fill', () => {
    // an L round open cell (1, 1): its x arm (0, 1), its z arm (1, 0)
    const w = world(['##', '#.'], S);
    const l = fillLayers(w, S, 1, 1, 0, 0, layerOf);
    expect(l.fill).toBe(true);
    expect(l.own).toBe(layerOf(S, 0, 1));
    expect(l.nb).toEqual([layerOf(S, 1, 0), layerOf(S, 1, 0), layerOf(S, 1, 0), layerOf(S, 1, 0)]);
    const g = { pos: [], uv: [], uv1: [], col: [], dg: [], idx: [] } as Parameters<typeof pushSurfaceFan>[0];
    pushSurfaceFan(g, S, { o: [1, 1], rim: [[1, 1.2], [1.2, 1]] }, 0, 255, l);
    expect(g.uv1[0]).toBe(l.own + SURFACE_FILL);
  });

  it("in the game, an L-bend's fill comes from its two arms", () => {
    const w = world(['##', '#.'], S);
    const sb = new SurfaceBuild(w, layerOf);
    for (let z = -1; z <= 2; z++) for (let x = -1; x <= 2; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
    const g = sb.topGeo('paving')!;
    const fills = [];
    for (let i = 0; i < g.uv1.length / 2; i++) if (g.uv1[i * 2] >= SURFACE_FILL) fills.push([g.uv1[i * 2] - SURFACE_FILL, g.col[i * 4]]);
    expect(fills.length).toBeGreaterThan(0);
    for (const [own, z] of fills) expect([own, z]).toEqual([layerOf(S, 0, 1), layerOf(S, 1, 0)]);
  });
});

describe('texture memory (#916 review)', () => {
  const MiB = 1024 * 1024;

  it('every ground array at its cap stays within the 68 MiB budget', () => {
    expect(SURFACE_MEMORY_BUDGET).toBe(68 * MiB);
    // sand, soil and grass fit 4 styles of 5 looks, each look with its own normal map
    for (const t of ['sand', 'soil', 'grass'] as const) expect([SURFACE_ARRAY_CAP.colour[t], SURFACE_ARRAY_CAP.normal[t]]).toEqual([20, 20]);
    expect(surfaceMemoryWorstCase()).toBeLessThanOrEqual(SURFACE_MEMORY_BUDGET);
    // paving colour is the big one: 48 looks of 384², with mips (#922: 28 of 512² before, in about the same memory)
    expect(SURFACE_ARRAY_CAP.colour.paving).toBe(48);
    expect(surfaceMemoryWorstCase() / MiB).toBeCloseTo(66.3, 1);
  });

  it('#922: the whole restored world and a garden of more styles all keep their own looks (none drawn flat)', () => {
    let now = 5e8; // earlier than the tests after it, so the looks it touched are old to them
    setSurfaceClock(() => now);
    try {
      // every paving style the world swaps to on restoration (data/restoredPaving): the park, the backstreets, the
      // lanes, each Old City region, each area type: all on screen at once, as from the Old City overview
      const world = [...new Set([RESTORED_PAVING.parkPlaza, RESTORED_PAVING.parkWalks, RESTORED_PAVING.backstreets, RESTORED_PAVING.lanes, ...Object.values(RESTORED_PAVING.regions), ...Object.values(RESTORED_PAVING.types)])];
      // and a player's garden in among it: the paving styles with the most looks and extra sheets (stripes, kerbs,
      // medallions) the world doesn't use, as many as the cap leaves room for
      const cost = (id: string) => groundStyle(id).textures.length + surfaceSheets(groundStyle(id)).length;
      const worldLooks = world.reduce((n, id) => n + cost(id), 0);
      const garden = GROUND_STYLES.filter((s) => s.type === 'paving' && !world.includes(s.id))
        .map((s) => s.id)
        .sort((a, b) => cost(b) - cost(a));
      const room = SURFACE_ARRAY_CAP.colour.paving - worldLooks;
      const fits: string[] = [];
      for (const id of garden) if (fits.reduce((n, g) => n + cost(g), 0) + cost(id) <= room) fits.push(id);
      expect(worldLooks).toBeLessThanOrEqual(SURFACE_ARRAY_CAP.colour.paving);
      // 34 looks for the world leave 14: the two heaviest garden styles (a brick-edged gravel and a stone rosette, 13 looks)
      expect(fits.length).toBeGreaterThanOrEqual(2);
      expect(fits.reduce((n, g) => n + cost(g), 0)).toBeGreaterThanOrEqual(room - 2);
      const held = new Map<string, Set<number>>();
      for (const id of [...world, ...fits]) {
        const s = groundStyle(id);
        const set = new Set<number>();
        // a 16 × 16 patch shows every look (and a stripe, kerb or medallion where the style has one)
        for (let x = 0; x < 16; x++)
          for (let z = 0; z < 16; z++) {
            const l = surfaceLayer(s, x, z);
            expect(isSurfaceFlat(l), `${id} drew flat`).toBe(false);
            set.add(l);
          }
        held.set(id, set);
      }
      // no two styles share a layer
      const all = [...held.values()].flatMap((s) => [...s]);
      expect(new Set(all).size).toBe(all.length);
      holdSurfaceLayers('chunk:world', new Map([['paving', new Set(all)]]));
      expect(surfaceLayersUsed().paving.colour).toBeLessThanOrEqual(SURFACE_ARRAY_CAP.colour.paving);
      holdSurfaceLayers('chunk:world', undefined);
    } finally {
      now += 60_000;
      setSurfaceClock(() => performance.now());
    }
  });

  it('a big catalogue (40 paving styles of 4 looks, as #923 brings) never takes more layers than the cap', () => {
    const many: SurfaceStyle[] = Array.from({ length: 40 }, (_, i) => ({ ...groundStyle('cobbles'), id: `test-many-${i}`, textures: ['a/0.png', 'a/1.png', 'a/2.png', 'a/3.png'] }));
    for (const s of many)
      for (let x = 0; x < 12; x++)
        for (let z = 0; z < 4; z++) {
          // a layer of the array, or (past the cap) the style's flat colour
          const l = surfaceLayer(s, x, z);
          expect(l < SURFACE_ARRAY_CAP.colour.paving || isSurfaceFlat(l)).toBe(true);
        }
    expect(surfaceLayersUsed().paving.colour).toBeLessThanOrEqual(SURFACE_ARRAY_CAP.colour.paving);
  });

  it('a look nobody holds gives its layer to a new one; a held look keeps it', () => {
    let now = 1e9;
    setSurfaceClock(() => now);
    try {
      const soil = (i: number): SurfaceStyle => ({ ...PAVE, type: 'soil', id: `test-soil-${i}`, textures: ['a/0.png'] });
      const cap = SURFACE_ARRAY_CAP.colour.soil;
      const layers = Array.from({ length: cap }, (_, i) => surfaceLayer(soil(i), 0, 0));
      expect(new Set(layers).size).toBe(cap);
      // a chunk draws the first half
      holdSurfaceLayers('chunk:test', new Map([['soil', new Set(layers.slice(0, cap / 2))]]));
      // every look was just asked for, so none can go yet: a new style draws flat in its map colour for now
      expect(isSurfaceFlat(surfaceLayer(soil(100), 0, 0))).toBe(true);
      expect(surfaceLookLayer(soil(100), 0)).toBeUndefined();
      now += 60_000;
      const fresh = surfaceLayer(soil(101), 0, 0);
      expect(layers.slice(cap / 2)).toContain(fresh);
      expect(surfaceLookLayer(soil(0), 0)).toBe(layers[0]);
      // the chunk is dropped: its looks may go too
      holdSurfaceLayers('chunk:test', undefined);
      now += 60_000;
      for (let i = 200; i < 200 + cap; i++) surfaceLayer(soil(i), 0, 0);
      expect(surfaceLookLayer(soil(0), 0)).toBeUndefined();
    } finally {
      setSurfaceClock(() => performance.now());
    }
  });

  it('12 more paving looks than the cap held at once: the first cap-full get their own layers, the rest draw flat in their map colour, never another style’s look', () => {
    let now = 5e9;
    setSurfaceClock(() => now);
    try {
      const cap = SURFACE_ARRAY_CAP.colour.paving;
      const N = cap + 12;
      const hex = (i: number) => `#${(0x203040 + i * 0x030201).toString(16).padStart(6, '0')}`;
      const big: SurfaceStyle[] = Array.from({ length: N }, (_, i) => ({ ...PAVE, id: `test-held-${i}`, textures: ['a/0.png'], mapColour: hex(i) }));
      // a town with all of them in view: each chunk asks for its looks, then holds them
      const layers = big.map((s) => surfaceLayer(s, 0, 0));
      holdSurfaceLayers('chunk:town', new Map([['paving', new Set(layers)]]));
      const real = layers.filter((l) => !isSurfaceFlat(l));
      const flat = layers.filter(isSurfaceFlat);
      expect(real.length).toBe(cap);
      expect(new Set(real).size).toBe(cap); // no two styles share a look
      expect(real.every((l) => l >= 0 && l < cap)).toBe(true);
      expect(flat.length).toBe(N - cap);
      expect(new Set(flat).size).toBe(flat.length); // each flat style its own colour
      expect(flat.every((l) => l >= SURFACE_FLAT)).toBe(true);
      // asked again (a rebuild), nothing changes and nothing throws
      expect(big.map((s) => surfaceLayer(s, 0, 0))).toEqual(layers);
      // nothing to spare while the town holds them all
      now += 60_000;
      expect(surfaceRoomForFlat('paving')).toBe(false);
      // the town is left: the flat styles can take layers on the next rebuild
      holdSurfaceLayers('chunk:town', undefined);
      expect(surfaceRoomForFlat('paving')).toBe(true);
      const late = big[N - 1];
      const l = surfaceLayer(late, 0, 0);
      expect(isSurfaceFlat(l)).toBe(false);
      expect(surfaceLookLayer(late, 0)).toBe(l);
    } finally {
      setSurfaceClock(() => performance.now());
    }
  });

  it('4 sand styles of 5 looks in view each show the right look on every square; a 5th draws flat in its map colour', () => {
    let now = 9e9;
    setSurfaceClock(() => now);
    try {
      const files = groundStyle('cobbles').textures;
      const sand = (i: number): SurfaceStyle => ({ ...SAND, id: `test-sand5-${i}`, textures: [0, 1, 2, 3, 4].map((v) => files[v % files.length]), mapColour: `#c0b0${(0x80 + i).toString(16)}` });
      const styles = [0, 1, 2, 3, 4].map(sand);
      expect(styleTextureUrls(styles[0]).length).toBe(5);
      const held = new Set<number>();
      const seen = new Map<string, Map<number, number>>();
      for (const s of styles) {
        const looks = new Map<number, number>();
        for (let x = 0; x < 16; x++)
          for (let z = 0; z < 16; z++) {
            const l = surfaceLayer(s, x, z);
            held.add(l);
            const v = variantAt(s as never, x, z) % 5;
            if (looks.has(v)) expect(looks.get(v)).toBe(l); // a look keeps its layer
            looks.set(v, l);
          }
        seen.set(s.id, looks);
      }
      holdSurfaceLayers('chunk:sand5', new Map([['sand', held]]));
      // the first four: 5 different looks each, each its own layer, no layer shared between styles
      const all: number[] = [];
      for (const s of styles.slice(0, 4)) {
        const looks = seen.get(s.id)!;
        expect(looks.size).toBe(5);
        for (const [v, l] of looks) {
          expect(isSurfaceFlat(l)).toBe(false);
          expect(surfaceLookLayer(s, v)).toBe(l);
          all.push(l);
        }
      }
      expect(new Set(all).size).toBe(20);
      // the fifth: flat on every square, never one of the others' looks or its own look 0 everywhere
      const fifth = [...seen.get(styles[4].id)!.values()];
      expect(new Set(fifth).size).toBe(1);
      expect(isSurfaceFlat(fifth[0])).toBe(true);
      expect(surfaceLookLayer(styles[4], 0)).toBeUndefined();
      holdSurfaceLayers('chunk:sand5', undefined);
    } finally {
      setSurfaceClock(() => performance.now());
    }
  });
});

it('warms sandstone and deepens the joints consistently across reloads', () => {
  const paint = () => {
    const px = new Uint8Array([225, 212, 195, 255, 180, 160, 144, 170]);
    finishSandstone(px, 2);
    return px;
  };
  const px = paint();
  expect(px).toEqual(paint());
  expect(px[0] - px[2]).toBeGreaterThan(30);
  expect(px[1] - px[5]).toBeGreaterThan(52);
  expect([px[3], px[7]]).toEqual([255, 170]);
});

it('gives sandstone joints opposing bevels across a repeating edge and leaves broad faces flat', () => {
  const px = new Uint8Array(5 * 5 * 4).fill(220);
  for (let y = 0; y < 5; y++) px[y * 20 + 1] = 140;
  sandstoneNormal(px, 5);
  expect(px[4]).toBeLessThan(100);
  expect(px[16]).toBeGreaterThan(156);
  expect(Array.from(px.slice(8, 12))).toEqual([128, 128, 255, 255]);
  expect(px[5]).toBe(128);
});
