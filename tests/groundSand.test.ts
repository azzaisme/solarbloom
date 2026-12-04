import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stylesOfType, variantAt } from '../src/data/ground';
import { REGIONS } from '../src/data/oldcity';

const root = resolve(__dirname, '..');
const sand = stylesOfType('sand');

/** A PNG's width and height, from its header. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/** The mean colour of an 8-bit RGB or RGBA PNG (klad's renders), decoded here: no image library in the repo. */
function pngMean(path: string): [number, number, number] {
  const b = readFileSync(path);
  const [w, h] = pngSize(path);
  const type = b[25];
  expect([b[24], b[28]], `${path}: 8-bit, not interlaced`).toEqual([8, 0]);
  const ch = type === 6 ? 4 : type === 2 ? 3 : 0;
  expect(ch, `${path}: RGB or RGBA`).toBeGreaterThan(0);
  const idat: Buffer[] = [];
  for (let o = 8; o < b.length; ) {
    const len = b.readUInt32BE(o);
    if (b.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const row = w * ch;
  const px = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const v = raw[y * (row + 1) + 1 + i];
      const a = i >= ch ? px[y * row + i - ch] : 0;
      const up = y ? px[(y - 1) * row + i] : 0;
      const c = y && i >= ch ? px[(y - 1) * row + i - ch] : 0;
      const p = a + up - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      px[y * row + i] = (v + pred) & 255;
    }
  }
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += ch) for (let k = 0; k < 3; k++) sum[k] += px[i + k];
  return sum.map((v) => v / (w * h)) as [number, number, number];
}

/** #917: the sand and gravel styles. */
describe('sand and gravel styles', () => {
  it('has the eleven styles; park gravel and golden sand are there from the start (owner, 1 Dec)', () => {
    expect(sand.map((s) => s.id)).toEqual(['park-gravel', 'golden-sand', 'shell-sand', 'pea-gravel', 'crushed-granite', 'river-pebbles', 'bark-chips', 'shingle', 'decomposed-granite', 'red-scoria', 'white-quartz']);
    expect(sand.filter((s) => 'start' in s.unlock).map((s) => s.id)).toEqual(['park-gravel', 'golden-sand']);
  });

  it('each has five klad looks at 256 px, painted from a bundle committed beside it', () => {
    for (const s of sand) {
      expect(s.textures).toHaveLength(5);
      for (const t of s.textures) {
        const png = resolve(root, t);
        expect(existsSync(png), t).toBe(true);
        expect(pngSize(png), t).toEqual([256, 256]);
        expect(existsSync(png.replace(/\.png$/, '.klad/doc.json')), `${t} bundle`).toBe(true);
      }
      expect(new Set(s.textures.map((t) => readFileSync(resolve(root, t)).toString('base64'))).size, `${s.id} looks differ`).toBe(5);
    }
  });

  it('the styles with clear relief have a gentle normal map per look, made from a klad height map of the same marks', () => {
    const bumpy = ['pea-gravel', 'crushed-granite', 'river-pebbles', 'bark-chips', 'shingle', 'red-scoria', 'white-quartz'];
    expect(sand.filter((s) => s.normals?.length).map((s) => s.id)).toEqual(bumpy);
    for (const s of sand.filter((x) => x.normals?.length)) {
      expect(s.normals).toHaveLength(s.textures.length);
      expect(s.bump, s.id).toBeUndefined(); // the default, gentle bump (owner: "not too much")
      s.normals!.forEach((n, i) => {
        expect(n).toBe(s.textures[i].replace(/\.png$/, '-normal.png'));
        expect(pngSize(resolve(root, n)), n).toEqual([128, 128]);
        const height = resolve(root, s.textures[i].replace(/\.png$/, '-height.png'));
        expect(pngSize(height), `${s.id} height ${i}`).toEqual([128, 128]);
        expect(existsSync(height.replace(/\.png$/, '.klad/doc.json')), `${s.id} height ${i} bundle`).toBe(true);
      });
    }
  });

  it('no two side-by-side squares of a patch show the same look', () => {
    for (const s of sand)
      for (let x = -30; x < 30; x++)
        for (let z = -30; z < 30; z++) {
          expect(variantAt(s, x, z)).not.toBe(variantAt(s, x + 1, z));
          expect(variantAt(s, x, z)).not.toBe(variantAt(s, x, z + 1));
        }
  });

  it('shows on the map in the colour its looks average to, so a patch reads the same near and far', () => {
    for (const s of sand) {
      const means = s.textures.map((t) => pngMean(resolve(root, t)));
      const mean = [0, 1, 2].map((k) => means.reduce((a, m) => a + m[k], 0) / means.length);
      const map = [1, 3, 5].map((i) => parseInt(s.mapColour.slice(i, i + 2), 16));
      const dist = Math.hypot(...map.map((v, k) => v - mean[k]));
      expect(dist, `${s.id} map ${s.mapColour} vs looks (${mean.map(Math.round).join(', ')})`).toBeLessThan(8);
    }
  });

  it('blends softly into the ground round it, 2 m to a repeat', () => {
    for (const s of sand) expect([s.id, s.edge, s.scale]).toEqual([s.id, 'soft', 2]);
  });

  it('costs what the owner chose: soft sands Sand, gravel and pebbles Stone, bark chips Timber, 1 per 4 squares', () => {
    const cost = Object.fromEntries(sand.map((s) => [s.id, s.cost && `${s.cost.item}/${s.cost.per}`]));
    expect(cost).toEqual({
      'park-gravel': 'stone/4', 'golden-sand': 'sand/4', 'shell-sand': 'sand/4', 'pea-gravel': 'stone/4', 'crushed-granite': 'stone/4',
      'river-pebbles': 'stone/4', 'bark-chips': 'timber/4', shingle: 'stone/4', 'decomposed-granite': 'sand/4', 'red-scoria': 'stone/4', 'white-quartz': 'stone/4',
    });
  });

  it('unlocks through play: the beach gives shell sand, and every unlock names a real place, house level or Keeper step', () => {
    expect(sand.find((s) => s.id === 'shell-sand')!.unlock).toEqual({ restore: 'beach' });
    const areaTypes = ['park', 'street', 'plaza', 'market', 'reservoir', 'grove', 'rooftops', 'beach', 'downtown'];
    const regions: string[] = REGIONS.map((r) => r.id);
    for (const s of sand) {
      const u = s.unlock;
      if ('restore' in u) expect(areaTypes, s.id).toContain(u.restore);
      else if ('house' in u) expect(u.house >= 1 && u.house <= 4, s.id).toBe(true);
      else if ('keeper' in u) {
        expect(regions, s.id).toContain(u.keeper);
        // the conductor's split: sand takes the request2 step of the first seven regions
        expect([u.keeper, u.step], s.id).toEqual([regions.indexOf(u.keeper) < 7 ? u.keeper : 'not one of the first seven', 'request2']);
      } else expect('start' in u, s.id).toBe(true);
    }
  });

  it('takes one request2 Keeper step in each of the first seven regions', () => {
    const steps = sand.flatMap((s) => ('keeper' in s.unlock ? [s.unlock.keeper] : [])).sort();
    expect(steps).toEqual(REGIONS.slice(0, 7).map((r) => r.id).sort());
  });

  it('names read as plain words', () => {
    for (const s of sand) expect(s.name).toMatch(/^[A-Z][a-z]+( [a-z]+)*$/);
  });
});
