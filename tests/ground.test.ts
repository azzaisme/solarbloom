import { describe, expect, it } from 'vitest';
import { BUMP_RANGE, DEFAULT_BUMP, DEFAULT_STYLE, GROUND_STYLES, GROUND_TYPES, groundNormals, groundStyle, groundTextures, isGroundStyle, normalFor, stylesOfType, variantAt, type GroundStyle } from '../src/data/ground';

const withTextures = (n: number, id = `test-${n}`): GroundStyle => ({ id, type: 'paving', name: 'Test', textures: groundTextures(id, n), scale: 2, edge: 'soft', mapColour: '#888888', unlock: { start: true } });

/** #915: the ground style catalogue (data/ground). */
describe('ground styles', () => {
  it('each type has its default, there from the start; ids are unique and not the old save keys', () => {
    for (const type of GROUND_TYPES) {
      const s = groundStyle(DEFAULT_STYLE[type]);
      expect([s.id, s.type, s.unlock]).toEqual([DEFAULT_STYLE[type], type, { start: true }]);
      expect(stylesOfType(type)).toContain(s);
    }
    const ids = GROUND_STYLES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    // old saves keep `footpath`, `grass` and `road` lists: no style may take those names
    for (const old of ['footpath', 'grass', 'road']) expect(isGroundStyle(old)).toBe(false);
    for (const s of GROUND_STYLES) {
      expect(s.id).toMatch(/^[a-z0-9-]+$/);
      expect(s.mapColour).toMatch(/^#[0-9a-f]{6}$/);
      expect(s.scale).toBeGreaterThan(0);
      expect(s.name.trim()).toBe(s.name);
    }
  });

  it('looks a style up by id, and an unknown id falls back to the paving default', () => {
    expect(groundStyle('park-lawn').type).toBe('grass');
    expect(groundStyle('no-such-style').id).toBe(DEFAULT_STYLE.paving);
    expect(isGroundStyle('no-such-style')).toBe(false);
    expect(isGroundStyle(undefined)).toBe(false);
  });

  it('finds styles added at run time, and forgets removed ones, even when the list keeps its length', () => {
    const a = withTextures(2, 'test-added-a');
    const b = withTextures(2, 'test-added-b');
    GROUND_STYLES.push(a);
    expect(groundStyle(a.id)).toBe(a);
    GROUND_STYLES.splice(GROUND_STYLES.indexOf(a), 1, b);
    expect([groundStyle(b.id), isGroundStyle(a.id)]).toEqual([b, false]);
    GROUND_STYLES.splice(GROUND_STYLES.indexOf(b), 1);
    expect(isGroundStyle(b.id)).toBe(false);
  });
});

describe('variantAt: which texture a square shows', () => {
  it('is 0 for a style with one texture or none', () => {
    expect(variantAt(withTextures(0), 3, 4)).toBe(0);
    expect(variantAt(withTextures(1), -7, 12)).toBe(0);
  });

  it('is a stable function of the position: the same square always shows the same look', () => {
    const s = withTextures(6);
    const a = [...Array(40)].map((_, i) => variantAt(s, i * 7 - 90, i * 3 - 50));
    const b = [...Array(40)].map((_, i) => variantAt({ ...s, textures: [...s.textures] }, i * 7 - 90, i * 3 - 50));
    expect(a).toEqual(b);
    // pinned, so a change to the hash (which would reshuffle every laid path in every save) shows up here
    expect([variantAt(s, 0, 0), variantAt(s, 1, 0), variantAt(s, 10, -4), variantAt(s, -33, 21)]).toMatchSnapshot();
  });

  it('stays in range and uses every texture about as often', () => {
    for (const n of [2, 3, 4, 5, 8]) {
      const s = withTextures(n);
      const seen = new Array(n).fill(0);
      for (let x = -40; x < 40; x++) for (let z = -40; z < 40; z++) {
        const v = variantAt(s, x, z);
        expect(Number.isInteger(v) && v >= 0 && v < n).toBe(true);
        seen[v]++;
      }
      const even = 6400 / n;
      for (const c of seen) expect(Math.abs(c - even) / even).toBeLessThan(0.25);
    }
  });

  it('with three or more looks, a square never shares a look with any of its four edge neighbours (60 by 60)', () => {
    const styles = [...[3, 4, 5, 6, 7, 9].map((n) => withTextures(n)), ...GROUND_STYLES.filter((s) => s.textures.length >= 3)];
    for (const s of styles) {
      let clashes = 0;
      for (let x = -30; x < 30; x++) for (let z = -30; z < 30; z++) {
        const v = variantAt(s, x, z);
        clashes += +(v === variantAt(s, x + 1, z)) + +(v === variantAt(s, x, z + 1));
      }
      expect(clashes, `${s.id}: squares sharing a look with an edge neighbour`).toBe(0);
    }
  });

  it('a straight one-wide run has no neighbour repeats and no short repeating pattern', () => {
    for (const n of [3, 4, 6]) {
      const s = withTextures(n);
      // runs along x and along z, at many places (a run crosses the walks' 12-square restarts)
      for (let k = -20; k < 20; k += 3) {
        for (const along of ['x', 'z'] as const) {
          const run = [...Array(36)].map((_, i) => (along === 'x' ? variantAt(s, k * 5 + i, k) : variantAt(s, k, k * 5 + i)));
          for (let i = 1; i < run.length; i++) expect(run[i]).not.toBe(run[i - 1]);
          // not periodic with any period up to 6 (ABCABC… or ABAB… all the way along)
          for (let p = 1; p <= 6; p++) expect(run.some((v, i) => i + p < run.length && v !== run[i + p]), `${n} looks, period ${p} along ${along} at ${k}`).toBe(true);
        }
      }
      // and a long run does not repeat itself: its 12-square stretches are nearly all different
      for (const along of ['x', 'z'] as const) {
        const at = (i: number) => (along === 'x' ? variantAt(s, i, 7) : variantAt(s, 7, i));
        const stretches = new Set([...Array(30)].map((_, k) => [...Array(12)].map((_, i) => at(k * 12 + i - 200)).join('')));
        expect(stretches.size, `${n} looks along ${along}`).toBeGreaterThan(25);
      }
    }
  });

  it('two styles with the same number of textures do not share a pattern', () => {
    const a = withTextures(5, 'style-a');
    const b = withTextures(5, 'style-b');
    let same = 0;
    for (let x = 0; x < 30; x++) for (let z = 0; z < 30; z++) same += +(variantAt(a, x, z) === variantAt(b, x, z));
    expect(same / 900).toBeLessThan(0.4);
  });
});

describe('relief: normal maps and bump (#916)', () => {
  it('groundNormals names the one normal map at its usual path, and every look uses it', () => {
    expect(groundNormals('cobbles')).toEqual(['assets/raw/textures/ground/cobbles/normal.png']);
    const s: GroundStyle = { ...withTextures(4, 'test-relief'), normals: groundNormals('test-relief') };
    for (let n = 0; n < 4; n++) expect(normalFor(s, n)).toBe('assets/raw/textures/ground/test-relief/normal.png');
  });

  it('look n uses normals[n % length]; a style without normals is flat', () => {
    const s: GroundStyle = { ...withTextures(4, 'test-two'), normals: ['a.png', 'b.png'] };
    expect([0, 1, 2, 3].map((n) => normalFor(s, n))).toEqual(['a.png', 'b.png', 'a.png', 'b.png']);
    expect(normalFor(withTextures(3), 0)).toBeUndefined();
  });

  it('every style with relief keeps bump in its range (unset: the usual)', () => {
    expect(DEFAULT_BUMP).toBeGreaterThanOrEqual(BUMP_RANGE[0]);
    expect(DEFAULT_BUMP).toBeLessThanOrEqual(BUMP_RANGE[1]);
    for (const s of GROUND_STYLES) {
      if (s.bump === undefined) continue;
      expect(s.bump, s.id).toBeGreaterThanOrEqual(BUMP_RANGE[0]);
      expect(s.bump, s.id).toBeLessThanOrEqual(BUMP_RANGE[1]);
    }
  });
});
