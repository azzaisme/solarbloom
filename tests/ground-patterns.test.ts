import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cellLayers, holdSurfaceLayers, isSurfaceFlat, kerbFrame, kerbFrameCode, KERB_DIV, KERB_TURNS, layoutUv, patchWide, setSurfaceClock, stripCell, SurfaceBuild, SURFACE_ARRAY_CAP, SURFACE_FILES, SURFACE_NONE, surfaceKerbLayer, surfaceLayer, surfaceLayerIn, surfaceLookLayer, surfaceRingOf, surfaceStripLayer, turnSlope, type SurfaceCells, type SurfacePatchMemo, type SurfaceSolidSink, type XZ, type SurfaceStyle } from '../src/rendering/GroundSurface';
import { groundStyle } from '../src/data/ground';

/**
 * #923: paving laid over a whole patch (rendering/GroundSurface): rings round a patch's middle, a stripe down the middle
 * of a wide path, and a painted brick kerb.
 */

const RINGS: SurfaceStyle = { id: 'test-rings', type: 'paving', textures: [], scale: 2, edge: 'soft', layout: 'rings', rings: { centre: 'c.png', rows: 8 } };
const STRIP: SurfaceStyle = { id: 'test-strip', type: 'paving', textures: [], scale: 2, edge: 'soft', layout: 'strip', strip: { textures: ['s0.png'] } };
const KERB: SurfaceStyle = { id: 'test-kerb', type: 'paving', textures: [], scale: 2, edge: 'kerb', kerb: { textures: ['k0.png'], width: 0.22, colour: '#a95b43' } };

/** A little world from a picture: '#' the style, '.' open ground. Row 0 is z = 0. */
function world(rows: string[], style: SurfaceStyle): SurfaceCells {
  const at = (x: number, z: number) => rows[z]?.[x] ?? '.';
  return { style: (x, z) => (at(x, z) === '#' ? style : undefined), open: (x, z) => at(x, z) === '.', level: () => 0 };
}

/** The cells of a picture that show the stripe, as a picture ('S' stripe, '#' plain, '.' none). */
function stripes(rows: string[]): string[] {
  const w = world(rows, STRIP);
  return rows.map((r, z) => [...r].map((ch, x) => (ch !== '#' ? '.' : stripCell(w, STRIP, x, z) ? 'S' : '#')).join(''));
}

const solid = (): SurfaceSolidSink => ({ grey: 0, tri() {} });

function build(rows: string[], style: SurfaceStyle, base = () => 1, sheets = { kerb: () => 7, strip: () => 9 }) {
  const w = world(rows, style);
  const sb = new SurfaceBuild(w, base, sheets);
  for (let z = -1; z <= rows.length; z++) for (let x = -1; x <= rows[0].length; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
  return sb.topGeo('paving')!;
}

const png = (path: string): [number, number] => {
  const b = readFileSync(path);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('a stripe down the middle of a wide path (#923)', () => {
  it('runs down the middle square of a path three or more wide, the lower of two middles', () => {
    expect(stripes(['########', '########', '########'])).toEqual(['########', 'SSSSSSSS', '########']);
    expect(stripes(['########', '########', '########', '########'])).toEqual(['########', 'SSSSSSSS', '########', '########']);
    expect(stripes(['########', '########', '########', '########', '########'])).toEqual(['########', '########', 'SSSSSSSS', '########', '########']);
  });

  it('turns with the path: a path along z has its stripe in the middle column', () => {
    expect(stripes(['###', '###', '###', '###', '###'])).toEqual(['#S#', '#S#', '#S#', '#S#', '#S#']);
  });

  it('leaves narrow paths and square patches plain', () => {
    expect(stripes(['########', '########'])).toEqual(['########', '########']);
    expect(stripes(['########'])).toEqual(['########']);
    expect(stripes(['###', '###', '###'])).toEqual(['###', '###', '###']);
  });

  it('the build swaps the stripe look in on those squares only', () => {
    const w = world(['#####', '#####', '#####'], STRIP);
    const pick = surfaceLayerIn(w, () => 1, () => 9);
    expect([0, 1, 2].map((z) => pick(STRIP, 2, z))).toEqual([1, 9, 1]);
    // a style that isn't 'strip' never shows it
    expect(surfaceLayerIn(world(['###', '###', '###', '###'], RINGS), () => 1, () => 9)(RINGS, 1, 1)).toBe(1);
    const g = build(['#####', '#####', '#####'], STRIP);
    for (let i = 0; i < g.pos.length / 3; i++) {
      const [x, z] = [g.pos[i * 3], g.pos[i * 3 + 2]];
      if (x % 1 === 0.5 && z % 1 === 0.5) expect(g.uv1[i * 2], `${x},${z}`).toBe(Math.floor(z) === 1 ? 9 : 1);
    }
  });
});

describe('the stripe keeps a clean line (#923 review)', () => {
  it('a stripe square and a field square beside it never blend; along the stripe, and across the field, they do', () => {
    const w = world(['#####', '#####', '#####'], STRIP);
    const pick = surfaceLayerIn(w, () => 1, () => 9);
    // the stripe (z = 1): its +x and -x neighbours are stripe; +z and -z are field, so none
    const st = cellLayers(w, STRIP, 2, 1, pick);
    expect(st.own).toBe(9);
    expect(st.nb).toEqual([9, 9, SURFACE_NONE, SURFACE_NONE]);
    expect(st.dg).toEqual([SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE]);
    // a field square (z = 0): its field neighbours blend, the stripe across +z doesn't
    const fl = cellLayers(w, STRIP, 2, 0, pick);
    expect(fl.own).toBe(1);
    expect(fl.nb).toEqual([1, 1, SURFACE_NONE, SURFACE_NONE]);
    // a style that isn't 'strip' still blends with every same-style neighbour
    const plain = cellLayers(world(['#####', '#####', '#####'], RINGS), RINGS, 2, 1, () => 1);
    expect(plain.nb).toEqual([1, 1, 1, 1]);
  });
});

describe('rings round a patch (#923)', () => {
  it("lays uv from the patch's middle, in sheets, each patch round its own middle", () => {
    const w = world(['###...##', '###...##', '###.....'], RINGS);
    const uv = layoutUv(w, RINGS, 0, 0);
    // the 3 x 3 patch's middle is (1.5, 1.5)
    expect(uv(1.5, 1.5)).toEqual([0, 0]);
    expect(uv(3.5, 1.5)).toEqual([1, 0]);
    const other = layoutUv(w, RINGS, 6, 0);
    // the 2 x 2 patch's middle is (7, 1)
    expect(other(7, 1)).toEqual([0, 0]);
    expect(other(5, 1)).toEqual([-1, 0]);
  });

  it('a whole build lays every vertex of a patch from the same middle', () => {
    const g = build(['####', '####', '####', '####'], RINGS);
    for (let i = 0; i < g.pos.length / 3; i++) {
      expect(g.uv[i * 2]).toBeCloseTo((g.pos[i * 3] - 2) / 2, 6);
      expect(g.uv[i * 2 + 1]).toBeCloseTo((g.pos[i * 3 + 2] - 2) / 2, 6);
    }
  });

  it('a 40 x 40 rosette: every chunk (16 x 16) it crosses lays its rings from the one middle, shared memo or not', () => {
    const rows = Array.from({ length: 40 }, () => '#'.repeat(40));
    for (const shared of [true, false]) {
      const memo: SurfacePatchMemo = new Map();
      const w: SurfaceCells = { ...world(rows, RINGS), patches: shared ? memo : undefined };
      for (let cz = 0; cz < 3; cz++)
        for (let cx = 0; cx < 3; cx++) {
          const sb = new SurfaceBuild(w, () => 1, { kerb: () => 7, strip: () => 9 });
          for (let z = cz * 16; z < cz * 16 + 16; z++) for (let x = cx * 16; x < cx * 16 + 16; x++) if (sb.touches(x, z)) sb.cell(x, z, 0, 255, solid());
          const g = sb.topGeo('paving')!;
          for (let i = 0; i < g.pos.length / 3; i++) {
            expect(g.uv[i * 2]).toBeCloseTo((g.pos[i * 3] - 20) / 2, 6);
            expect(g.uv[i * 2 + 1]).toBeCloseTo((g.pos[i * 3 + 2] - 20) / 2, 6);
          }
        }
      // shared: the patch was found once, every one of its 1600 squares filed under the same answer
      if (shared) {
        expect(memo.size).toBe(1600);
        expect(new Set(memo.values()).size).toBe(1);
        expect([...memo.values()][0].centre).toEqual([20, 20]);
      }
    }
  });

  it('re-lays across the patch when one square changes (rings and stripes; the usual tiling does not)', () => {
    expect(patchWide(RINGS)).toBe(true);
    expect(patchWide(STRIP)).toBe(true);
    expect(patchWide(KERB)).toBe(false);
    expect(patchWide(undefined)).toBe(false);
  });
});

describe('a painted brick kerb (#923)', () => {
  it('lays a textured band along the outline, its own look, the texture running along it and across from the outline in', () => {
    const g = build(['####', '####'], KERB);
    let band = 0;
    for (let i = 0; i < g.pos.length / 3; i++) {
      if (Math.round(g.uv1[i * 2]) !== 7) continue;
      band++;
      const [x, z] = [g.pos[i * 3], g.pos[i * 3 + 2]];
      const v = g.uv[i * 2 + 1];
      // across: 0 on the outline, 1 a band's width in
      expect(Math.abs(v) < 1e-9 || Math.abs(v - 1) < 0.35, `v ${v} at ${x},${z}`).toBe(true);
      // no neighbours on any side, so the band never blends into the gravel
      expect([...g.col.slice(i * 4, i * 4 + 4)]).toEqual([SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE]);
    }
    expect(band).toBeGreaterThan(0);
    // a straight stretch runs in world terms: along z = 0, u is x over the band's width
    for (let i = 0; i < g.pos.length / 3; i++)
      if (Math.round(g.uv1[i * 2]) === 7 && g.pos[i * 3 + 2] === 0 && g.pos[i * 3] >= 1 && g.pos[i * 3] <= 3) expect(Math.abs(g.uv[i * 2])).toBeCloseTo(g.pos[i * 3] / 0.22, 5);
  });

  it("its relief turns with it: the frame sent on uv1 is the band's own u and v, on x- and z-running sides, near and far", () => {
    // every band triangle: work out from its three corners which way u and v run on the ground, and check the frame
    // the shader reads (the fraction on uv1.x) says the same
    const g = build(['#####', '#####', '#####', '#####'], KERB);
    const seen = new Set<number>();
    for (let t = 0; t < g.idx.length; t += 3) {
      const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]];
      if (Math.round(g.uv1[a * 2]) !== 7) continue;
      const code = Math.round((g.uv1[a * 2] - 7) * KERB_DIV) - 1;
      expect(code).toBeGreaterThanOrEqual(0);
      // the GPU holds uv1 as a 32-bit float: it still reads back the same code
      expect(Math.round((Math.fround(g.uv1[a * 2]) - 7) * KERB_DIV) - 1).toBe(code);
      seen.add(code);
      for (const j of [b, c]) expect(g.uv1[j * 2]).toBe(g.uv1[a * 2]);
      // the gradient of u and of v over the ground, from the triangle
      const P = (i: number) => [g.pos[i * 3], g.pos[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]];
      const [p, q, r] = [P(a), P(b), P(c)];
      const [x1, z1, x2, z2] = [q[0] - p[0], q[1] - p[1], r[0] - p[0], r[1] - p[1]];
      const det = x1 * z2 - x2 * z1;
      const grad = (k: number): XZ => {
        const [d1, d2] = [q[k] - p[k], r[k] - p[k]];
        return [(d1 * z2 - d2 * z1) / det, (x1 * d2 - x2 * d1) / det];
      };
      const unit = (v: XZ): XZ => [v[0] / Math.hypot(...v), v[1] / Math.hypot(...v)];
      const f = kerbFrame(code);
      const [gu, gv] = [unit(grad(2)), unit(grad(3))];
      // the frame is the band's own to within half a step of the KERB_TURNS angles (a stretch round a curve runs at
      // any angle): u and v each within that angle, and v on the same side of u
      const within = Math.cos(Math.PI / KERB_TURNS) - 1e-9;
      expect(gu[0] * f.u[0] + gu[1] * f.u[1], `u ${gu} vs ${f.u}`).toBeGreaterThanOrEqual(within);
      expect(gv[0] * f.v[0] + gv[1] * f.v[1], `v ${gv} vs ${f.v}`).toBeGreaterThanOrEqual(within);
    }
    // four sides: along x and along z, each with the band in from both ways
    const sides = new Set([...seen].map((c) => `${kerbFrame(c).u.map(Math.round)}|${kerbFrame(c).v.map(Math.round)}`));
    expect(sides.size).toBeGreaterThanOrEqual(4);
  });

  it('the frame code reads back as it was written, and turns a slope onto the ground the way the shader does', () => {
    for (let k = 0; k < KERB_TURNS; k++) {
      const a = (k / KERB_TURNS) * Math.PI * 2;
      const u: XZ = [Math.cos(a), Math.sin(a)];
      for (const side of [1, -1]) {
        const v: XZ = [-u[1] * side, u[0] * side];
        const f = kerbFrame(kerbFrameCode(u, v));
        expect(f.u[0]).toBeCloseTo(u[0], 9);
        expect(f.u[1]).toBeCloseTo(u[1], 9);
        expect(f.v[0]).toBeCloseTo(v[0], 9);
        expect(f.v[1]).toBeCloseTo(v[1], 9);
      }
    }
    // a band along z (u = +z), its inside toward -x (v = -x): a slope rising along the texture's u rises along +z,
    // one along its v rises toward -x
    const f = kerbFrame(kerbFrameCode([0, 1], [-1, 0]));
    const [ax, az] = turnSlope(1, 0, f);
    expect([Math.round(ax), Math.round(az)]).toEqual([0, 1]);
    const [bx, bz] = turnSlope(0, 1, f);
    expect([Math.round(bx), Math.round(bz)]).toEqual([-1, 0]);
    // the plain frame (u +x, v +z) leaves a slope as it is, as on every other surface
    const [px, pz] = turnSlope(0.3, -0.2, kerbFrame(kerbFrameCode([1, 0], [0, 1])));
    expect(px).toBeCloseTo(0.3, 12);
    expect(pz).toBeCloseTo(-0.2, 12);
  });

  it('a plain kerb stays flat stone (no textured band)', () => {
    const g = build(['####', '####'], { ...KERB, kerb: undefined });
    for (let i = 0; i < g.pos.length / 3; i++) expect(g.uv1[i * 2]).toBe(1);
  });
});

describe("#923's patch styles in the catalogue", () => {
  it('name their layouts and extra sheets, painted, on disk and in the build', () => {
    const rosette = groundStyle('stone-rosette');
    const circles = groundStyle('brick-circles');
    const striped = groundStyle('striped-setts');
    const edged = groundStyle('brick-edged-gravel');
    expect([rosette.layout, circles.layout, striped.layout]).toEqual(['rings', 'rings', 'strip']);
    expect(edged.kerb?.textures).toHaveLength(4);
    const colour = [rosette.rings!.centre, circles.rings!.centre, ...striped.strip!.textures, ...edged.kerb!.textures];
    const relief = [rosette.rings!.centreNormal!, circles.rings!.centreNormal!, striped.strip!.normal!, edged.kerb!.normal!];
    for (const f of colour) expect(png(f), f).toEqual([512, 512]);
    for (const f of relief) expect(png(f), f).toEqual([256, 256]);
    for (const f of [...colour, ...relief]) expect(SURFACE_FILES, f).toContain(f.split('/').slice(-2).join('/'));
  });
});

describe('a patch style takes all its layers or goes flat as a whole (#923 review)', () => {
  const cap = SURFACE_ARRAY_CAP.colour.paving;
  /** Holds `n` one-look paving styles in a chunk, leaving the rest of the array to spare; returns the holder. */
  function fill(n: number, tag: string): string {
    const layers = new Set<number>();
    for (let i = 0; i < n; i++) layers.add(surfaceLayer({ id: `test-fill-${tag}-${i}`, type: 'paving', textures: ['a/0.png'], scale: 2, edge: 'soft' }, 0, 0));
    expect(layers.size).toBe(n);
    expect([...layers].some(isSurfaceFlat)).toBe(false);
    holdSurfaceLayers(`chunk:${tag}`, new Map([['paving', layers]]));
    return `chunk:${tag}`;
  }
  /** a layer number off uv1.x: the fill offset and the kerb frame taken off */
  const layerAt = (u: number) => {
    const l = Math.round(u);
    return l >= 128 ? l - 128 : l;
  };

  it('a rosette (4 looks and a medallion): four layers spare, every square flat; five, every square ringed', () => {
    let now = 2e10;
    setSurfaceClock(() => now);
    try {
      const rosette = groundStyle('stone-rosette');
      const layersOf = () => {
        const out: number[] = [];
        for (let z = 0; z < 6; z++) for (let x = 0; x < 6; x++) out.push(surfaceLayer(rosette, x, z));
        return out;
      };
      const holder = fill(cap - 4, 'r4');
      const flat = layersOf();
      expect(flat.every(isSurfaceFlat)).toBe(true);
      expect(new Set(flat).size).toBe(1);
      expect(surfaceLookLayer(rosette, 0)).toBeUndefined();
      // the chunk build draws the whole patch flat too (never half ringed)
      const sb = new SurfaceBuild(world(Array.from({ length: 6 }, () => '######'), rosette));
      for (let z = 0; z < 6; z++) for (let x = 0; x < 6; x++) sb.cell(x, z, 0, 255, solid());
      const geo = sb.topGeo('paving')!;
      for (let i = 0; i < geo.uv1.length; i += 2) expect(isSurfaceFlat(layerAt(geo.uv1[i]))).toBe(true);
      // a layer frees (the chunk is left, time passes): the next rebuild gives every look its layer, each ringed
      holdSurfaceLayers(holder, undefined);
      now += 60_000;
      fill(cap - 5, 'r5');
      const real = layersOf();
      expect(real.some(isSurfaceFlat)).toBe(false);
      expect(new Set(real).size).toBe(4);
      const centre = surfaceRingOf('paving', real[0]);
      expect(centre).toBeGreaterThanOrEqual(0);
      expect(real).not.toContain(centre);
      for (const l of new Set(real)) expect(surfaceRingOf('paving', l)).toBe(centre);
      holdSurfaceLayers('chunk:r5', undefined);
      now += 60_000;
    } finally {
      setSurfaceClock(() => performance.now());
    }
  });

  it('a stripe and a painted kerb (4 looks and 4 sheets each): seven spare, flat, the kerb flat in its own brick colour; eight, all real', () => {
    let now = 4e10;
    setSurfaceClock(() => now);
    try {
      for (const id of ['striped-setts', 'brick-edged-gravel']) {
        const s = groundStyle(id);
        fill(cap - 7, `${id}-7`);
        const own = surfaceLayer(s, 0, 0);
        expect(isSurfaceFlat(own)).toBe(true);
        if (s.strip) expect(surfaceStripLayer(s, 0, 0)).toBe(own);
        if (s.kerb) {
          const k = surfaceKerbLayer(s, 0, 0);
          expect(isSurfaceFlat(k)).toBe(true);
          expect(k).not.toBe(own);
        }
        holdSurfaceLayers(`chunk:${id}-7`, undefined);
        now += 60_000;
        fill(cap - 8, `${id}-8`);
        const real = [0, 1, 2, 3].map((x) => surfaceLayer(s, x * 7, x * 3));
        expect(real.some(isSurfaceFlat)).toBe(false);
        const extra = s.strip ? surfaceStripLayer(s, 0, 0) : surfaceKerbLayer(s, 0, 0);
        expect(isSurfaceFlat(extra)).toBe(false);
        expect(real).not.toContain(extra);
        holdSurfaceLayers(`chunk:${id}-8`, undefined);
        now += 60_000;
      }
    } finally {
      setSurfaceClock(() => performance.now());
    }
  });
});
