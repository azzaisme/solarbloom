import { describe, expect, it } from 'vitest';
import { SurfaceBuild, surfaceCell, styleTextureUrls, type SurfaceCells, type SurfaceSolidSink, type SurfaceStyle, type XZ } from '../src/rendering/GroundSurface';
import { PAVING_SURFACES, laidSurface, restoredSurface, setRestoredPaving, surfaceStyle } from '../src/rendering/SurfaceStyles';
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
  const solid = (): SurfaceSolidSink & { tris: number } => ({ grey: 0, tris: 0, tri() { this.tris++; } });

  it('builds one textured mesh per style, a lip and soft edges along the outline only', () => {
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
    const g = sb.topGeo('test-pave')!;
    for (let i = 0; i < g.pos.length / 3; i++) {
      expect(g.uv[i * 2]).toBeCloseTo(g.pos[i * 3] / PAVE.scale, 6);
      expect(g.uv[i * 2 + 1]).toBeCloseTo(g.pos[i * 3 + 2] / PAVE.scale, 6);
    }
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
  it('has the first ten styles, each with three looks in the build', () => {
    expect(PAVING_SURFACES.map((s) => s.id)).toEqual(['sandstone-slabs', 'crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles', 'granite-setts', 'terracotta-tiles', 'slate', 'stepping-stones', 'timber-decking']);
    for (const s of PAVING_SURFACES) expect(styleTextureUrls(s), s.id).toHaveLength(3);
  });

  it('a laid footpath wears its style on any ground; restored city paving wears the area style', () => {
    const t = { x: 0, z: 0, laid: 'footpath', ground: 'polluted', feature: 'paving' } as TileData;
    expect(laidSurface(t)?.id).toBe('sandstone-slabs');
    expect(laidSurface({ ...t, ground: 'restored' } as TileData)?.id).toBe('sandstone-slabs');
    expect(laidSurface({ ...t, laidStyle: 'cobbles' } as TileData & { laidStyle: string })?.id).toBe('cobbles');
    expect(laidSurface({ ...t, laid: 'road' } as TileData)).toBeUndefined();
    setRestoredPaving((tile) => (tile.x > 5 ? 'slate' : undefined));
    expect(restoredSurface({ x: 9, z: 0 } as TileData)?.id).toBe('slate');
    expect(restoredSurface({ x: 0, z: 0 } as TileData)?.id).toBe('sandstone-slabs');
    setRestoredPaving(() => undefined);
    expect(surfaceStyle('nope')).toBeUndefined();
  });

  it('markers stand on a laid path at the same height on dead and green ground', () => {
    const grid = { peek: () => undefined };
    const dead = { laid: 'footpath', feature: 'paving', ground: 'polluted' } as TileData;
    const green = { ...dead, ground: 'restored' } as TileData;
    expect(pavingOverlayLift(grid, dead)).toBe(pavingOverlayLift(grid, green));
    expect(pavingOverlayLift(grid, dead)).toBeGreaterThan(RESTORED_PATH_LIFT);
  });
});
