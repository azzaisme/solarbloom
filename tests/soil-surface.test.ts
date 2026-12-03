import { describe, expect, it } from 'vitest';
import { GROUND_STYLES, groundStyle, SOIL_ROWS_LAYOUT } from '../src/data/ground';
import { SURFACE_DIFFUSE_PS, SURFACE_NORMAL_PS, SurfaceBuild, type SurfaceCells, type SurfaceGeo, type SurfaceSolidSink } from '../src/rendering/GroundSurface';
import { SURFACE_LIFT } from '../src/rendering/PavingSurface';
import { registerSoilRows, SOIL_ROW_STYLES, soilRowsLayout, soilRowsUv } from '../src/rendering/SoilRows';

/**
 * #918: farm soil through #916's surface renderer: rows lie the way each square was laid (turned squares swap their
 * normal map's x and y), and a raised bed's soil stands at the edging's bed height.
 */

const ROWS = groundStyle('farm-soil');
const FLAT = groundStyle('dark-compost');
const solid = (): SurfaceSolidSink => ({ grey: 0, tri() {} });

/** Every vertex of a top mesh: its world point, UV and tint (uv1.y). */
function verts(g: SurfaceGeo) {
  return Array.from({ length: g.pos.length / 3 }, (_, i) => ({ x: g.pos[i * 3], y: g.pos[i * 3 + 1], z: g.pos[i * 3 + 2], u: g.uv[i * 2], v: g.uv[i * 2 + 1], k: g.uv1[i * 2 + 1] }));
}

/** A row of soil squares along x (z = 0, x 0…n-1), of one style, with each square's way and lift. */
function bed(n: number, style = ROWS, lift?: (x: number) => number): SurfaceCells {
  return {
    style: (x, z) => (z === 0 && x >= 0 && x < n ? style : undefined),
    open: () => true,
    level: () => 0,
    ...(lift ? { lift: (x: number, z: number) => (z === 0 && x >= 0 && x < n ? lift(x) : 0) } : {}),
  };
}

function build(c: SurfaceCells, n: number, base = 0): SurfaceGeo {
  const sb = new SurfaceBuild(c, () => 0);
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= n; x++) if (sb.touches(x, z)) sb.cell(x, z, base, 255, solid());
  return sb.topGeo('soil')!;
}

describe('#918: soil rows through the surface renderer', () => {
  it('the soils with rows name the rows layout; the others lie as tiles', () => {
    expect([...SOIL_ROW_STYLES].sort()).toEqual(['farm-soil', 'raked-soil', 'seedling-rows']);
    for (const s of GROUND_STYLES.filter((q) => q.type === 'soil')) expect(s.layout, s.id).toBe(SOIL_ROW_STYLES.has(s.id) ? SOIL_ROWS_LAYOUT : undefined);
  });

  it('a square laid along x lies as the world does; one laid along z is turned a quarter and marked turned', () => {
    const x = soilRowsUv('x', 2);
    expect(x(3, 5)).toEqual([1.5, 2.5]);
    expect(x.turned).toBeFalsy();
    const z = soilRowsUv('z', 2);
    expect(z(3, 5)).toEqual([2.5, 1.5]);
    expect(z.turned).toBe(true);
    const layout = soilRowsLayout((cx) => (cx > 10 ? 'z' : 'x'));
    expect(layout({ style: ROWS, x: 11, z: 0 } as unknown as Parameters<typeof layout>[0]).turned).toBe(true);
    expect(layout({ style: ROWS, x: 4, z: 0 } as unknown as Parameters<typeof layout>[0]).turned).toBeFalsy();
  });

  it('registered with the game’s row directions, turned squares get turned UVs and a negative tint; the rest as ever', () => {
    // squares 0 and 1 run along x, 2 and 3 along z
    registerSoilRows((x) => (x >= 2 ? 'z' : 'x'));
    const g = build(bed(4), 4);
    const vs = verts(g);
    expect(vs.length).toBeGreaterThan(8);
    for (const p of vs) {
      // which square a vertex belongs to: tops are the squares' own fans (a vertex on the x = 2 seam can be either)
      if (Math.abs(p.x - 2) < 1e-6) continue;
      const turned = p.x > 2;
      expect(Math.abs(p.k), 'the tint keeps its size').toBeCloseTo(1, 6);
      expect(p.k < 0, `turned at x ${p.x}`).toBe(turned);
      expect(p.u).toBeCloseTo((turned ? p.z : p.x) / ROWS.scale, 6);
      expect(p.v).toBeCloseTo((turned ? p.x : p.z) / ROWS.scale, 6);
    }
  });

  it('a soil without rows never turns, whatever way it was laid', () => {
    registerSoilRows(() => 'z');
    for (const p of verts(build(bed(3, FLAT), 3))) {
      expect(p.k).toBeGreaterThan(0);
      expect(p.u).toBeCloseTo(p.x / FLAT.scale, 6);
    }
  });

  it('the shader reads the tint’s size, and swaps a turned texture’s normal x and y', () => {
    expect(SURFACE_DIFFUSE_PS).not.toMatch(/\* vUv1\.y/);
    expect(SURFACE_DIFFUSE_PS.match(/abs\(vUv1\.y\)/g)?.length).toBe(5); // #923's rings layout reads it too
    const swap = SURFACE_NORMAL_PS.indexOf('if (vUv1.y < 0.0) n.xy = n.yx;');
    expect(swap).toBeGreaterThan(0);
    // after every look's normal is blended, before it is turned into the world's frame
    expect(swap).toBeGreaterThan(SURFACE_NORMAL_PS.lastIndexOf('gsMix(n, b, c, d)'));
    expect(swap).toBeLessThan(SURFACE_NORMAL_PS.indexOf('dNormalW ='));
  });
});

describe('#918: a raised bed’s soil stands at the bed height', () => {
  it('a cell’s lift raises its soil top; unraised cells stay at the soil’s own lift', () => {
    registerSoilRows(() => 'x');
    const base = 0.5;
    const up = 0.11;
    const vs = verts(build(bed(4, FLAT, (x) => (x < 2 ? up : 0)), 4, base));
    for (const p of vs) {
      if (Math.abs(p.x - 2) < 1e-6) continue;
      expect(p.y, `at x ${p.x}`).toBeCloseTo(base + SURFACE_LIFT.soil + (p.x < 2 ? up : 0), 6);
    }
  });

  it('without a lift (no edging) soil lies as before', () => {
    for (const p of verts(build(bed(2, FLAT), 2, 0))) expect(p.y).toBeCloseTo(SURFACE_LIFT.soil, 6);
  });
});
