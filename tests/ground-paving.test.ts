import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GROUND_STYLES, KEEPER_UNLOCK_STEPS, isGroundStyle, stylesOfType } from '../src/data/ground';
import { MORE_PAVING } from '../src/data/groundPaving';
import { KEEPERS, REGIONS } from '../src/data/oldcity';
import { MATERIALS } from '../src/data/salvage';
import { bannedIn } from '../src/ui/words';

/** A PNG's width and height, from its header. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString('latin1'), path).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/** #916's first ten paving styles: #923 adds to them and must not repeat one. */
const FIRST_TEN = ['garden-slabs', 'crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles', 'granite-setts', 'terracotta-tiles', 'slate', 'stepping-stones', 'timber-decking'];
const GROUPS = ['Stone', 'Brick', 'Clay and glaze', 'Timber', 'Mixed', 'Patterns'];
/** The steps of a Keeper's story that give paving (owner, 30 Nov); sand, soil and grass take request2 and settled. */
const PAVING_STEPS = ['request1', 'landmark', 'friend'];

/** #923: the paving catalogue grown to about 40 styles (data/groundPaving). */
describe('more paving (#923)', () => {
  it('adds 32 paving styles to the catalogue, none of them one of #916 first ten', () => {
    expect(MORE_PAVING).toHaveLength(32);
    const ids = new Set(MORE_PAVING.map((s) => s.id));
    expect(ids.size).toBe(32);
    for (const s of MORE_PAVING) {
      expect(s.type, s.id).toBe('paving');
      expect(isGroundStyle(s.id), s.id).toBe(true);
      expect(GROUND_STYLES.filter((q) => q.id === s.id), s.id).toHaveLength(1);
      expect(FIRST_TEN, s.id).not.toContain(s.id);
    }
    // with #916's ten (the sandstone slabs among them), 42 paving styles can be laid
    for (const id of FIRST_TEN) expect(isGroundStyle(id), id).toBe(true);
    expect(stylesOfType('paving')).toHaveLength(42);
  });

  it('every style has a plain, unique name, a build-menu group and a map colour', () => {
    expect(new Set(MORE_PAVING.map((s) => s.name)).size).toBe(32);
    for (const s of MORE_PAVING) {
      expect(s.name, s.id).toMatch(/^[A-Z][a-z ,'-]+$/i);
      expect(bannedIn(s.name), s.id).toEqual([]);
      expect(bannedIn(s.group!), s.id).toEqual([]);
      expect(GROUPS, s.id).toContain(s.group);
      expect(s.mapColour, s.id).toMatch(/^#[0-9a-f]{6}$/);
    }
    for (const g of GROUPS) expect(MORE_PAVING.some((s) => s.group === g), g).toBe(true);
  });

  it('repeats every 1, 2 or 4 m, so squares meet the pattern at its joints', () => {
    for (const s of MORE_PAVING) expect([1, 2, 4], s.id).toContain(s.scale);
  });

  it('costs one of its material for every 4 squares', () => {
    for (const s of MORE_PAVING) {
      expect(s.cost, s.id).toBeDefined();
      expect(s.cost!.per, s.id).toBe(4);
      expect(MATERIALS[s.cost!.item], s.id).toBeDefined();
    }
  });

  it('has four klad looks at 512 px, painted and on disk', () => {
    for (const s of MORE_PAVING) {
      expect(s.textures, s.id).toHaveLength(4);
      s.textures.forEach((t, n) => {
        expect(t).toBe(`assets/raw/textures/ground/${s.id}/${n}.png`);
        expect(pngSize(t), t).toEqual([512, 512]);
      });
    }
  });

  it('styles with relief have a 256 px normal map from their height map; glazed and polished ones are flat', () => {
    const flat = MORE_PAVING.filter((s) => !s.normals).map((s) => s.id).sort();
    expect(flat).toEqual(['blue-white-tiles', 'fish-scale', 'marble-chequer', 'small-mosaic', 'star-and-cross']);
    for (const s of MORE_PAVING) {
      if (!s.normals) continue;
      expect(s.normals, s.id).toEqual([`assets/raw/textures/ground/${s.id}/normal.png`]);
      expect(pngSize(s.normals[0]), s.id).toEqual([256, 256]);
      expect(pngSize(`assets/raw/textures/ground/${s.id}/height.png`), s.id).toEqual([256, 256]);
    }
  });

  it('every Keeper gives paving three times, waking, its patch turned green and becoming friends, each once', () => {
    const got = new Map<string, string>();
    for (const s of GROUND_STYLES) {
      const u = s.unlock;
      if (s.type !== 'paving' || !('keeper' in u)) continue;
      expect(KEEPER_UNLOCK_STEPS, s.id).toContain(u.step);
      expect(PAVING_STEPS, s.id).toContain(u.step);
      const key = `${u.keeper}:${u.step}`;
      expect(got.get(key), `${key} given twice`).toBeUndefined();
      got.set(key, s.id);
    }
    expect(KEEPERS).toHaveLength(10);
    for (const k of KEEPERS) {
      expect(REGIONS.some((r) => r.id === k.region), k.region).toBe(true);
      for (const step of PAVING_STEPS) expect(got.get(`${k.region}:${step}`), `${k.region}:${step}`).toBeDefined();
    }
    expect(got.size).toBe(30);
  });

  it('the paving-catalogue e2e topic (tests/e2e/checks/paving-catalogue.mjs) lays and photographs every style, in catalogue order', () => {
    const src = readFileSync('tests/e2e/checks/paving-catalogue.mjs', 'utf8');
    const list = src.slice(src.indexOf('export const STYLES = ['), src.indexOf('];', src.indexOf('export const STYLES = [')));
    expect([...list.matchAll(/'([a-z-]+)'/g)].map((m) => m[1])).toEqual(MORE_PAVING.map((s) => s.id));
  });

  it('the rest open by restoring their region (the Old Market, and the softened Terraces and Observatory) or growing the house', () => {
    const other = MORE_PAVING.filter((s) => !('keeper' in s.unlock));
    // owner, 16 Dec: the Terraces and the Observatory come back in rose flagstones and bluestone, which their
    // restoration now unlocks (terracotta and basketweave brick took over the Keeper steps these two had)
    expect(other.map((s) => [s.id, s.unlock])).toEqual([
      ['market-slabs', { restore: 'oldMarket' }],
      ['rose-flagstones', { restore: 'terraces' }],
      ['blue-flagstones', { restore: 'observatory' }],
      ['cream-soldier-bond', { house: 2 }],
    ]);
    expect(REGIONS.some((r) => r.id === 'oldMarket')).toBe(true);
  });
});
