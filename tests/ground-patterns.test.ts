import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { layoutUv, patchWide, stripCell, SurfaceBuild, SURFACE_FILES, SURFACE_NONE, surfaceLayerIn, type SurfaceCells, type SurfaceSolidSink, type SurfaceStyle } from '../src/rendering/GroundSurface';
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

  it('the build swaps the stripe look in on those squares only (and neighbours blend into it)', () => {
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
      if (g.uv1[i * 2] !== 7) continue;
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
      if (g.uv1[i * 2] === 7 && g.pos[i * 3 + 2] === 0 && g.pos[i * 3] >= 1 && g.pos[i * 3] <= 3) expect(Math.abs(g.uv[i * 2])).toBeCloseTo(g.pos[i * 3] / 0.22, 5);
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
