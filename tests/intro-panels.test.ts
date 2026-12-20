// #979: the intro's painted panels are shipped as small WebP files, each with its klad source, one per panel the
// approved script lists, and none of them is pulled into the first load.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INTRO_PANEL_SIZE, INTRO_PANELS } from '../src/data/introPanels';

const ROOT = join(__dirname, '..');
/** All four together: what the intro fetches when it starts. */
const BUDGET_KB = 600;

/** Width and height from a WebP file's header (lossy VP8, lossless VP8L or extended VP8X). */
function webpSize(buf: Buffer): { width: number; height: number } {
  expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buf.toString('ascii', 8, 12)).toBe('WEBP');
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (kind === 'VP8X') return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  throw new Error(`unknown WebP chunk ${kind}`);
}

function fileOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
}

describe('intro panels (#979)', () => {
  it('has one panel for each painted panel in the approved script, in order', () => {
    const script = readFileSync(join(ROOT, 'docs/story/script.md'), 'utf8');
    const section = script.slice(script.indexOf('## 1. The painted panels'), script.indexOf('## 2. In the world'));
    const titles = [...section.matchAll(/\*\*Panel (\d): ([^.*]+)\.\*\*/g)].map((m) => ({ n: Number(m[1]), title: m[2] }));
    expect(titles.length).toBe(4);
    expect(INTRO_PANELS.map((p) => p.scriptPanel)).toEqual(titles.map((t) => t.n));
    INTRO_PANELS.forEach((p, i) => expect(p.title.toLowerCase()).toBe(titles[i].title.toLowerCase()));
    INTRO_PANELS.forEach((p, i) => {
      expect(p.voice).toBe(`V0${i + 1}`);
      expect(section).toContain(`· ${p.voice} ·`);
    });
    expect(new Set(INTRO_PANELS.map((p) => p.id)).size).toBe(INTRO_PANELS.length);
  });

  it('ships each panel as a WebP at 1920 x 1200, all four within the size budget', () => {
    let total = 0;
    for (const p of INTRO_PANELS) {
      const file = fileOf(p.url);
      expect(file.endsWith('.webp')).toBe(true);
      const buf = readFileSync(file);
      expect(webpSize(buf)).toEqual({ width: INTRO_PANEL_SIZE.width, height: INTRO_PANEL_SIZE.height });
      total += buf.length;
    }
    expect(total / 1024).toBeLessThan(BUDGET_KB);
  });

  it('keeps every panel’s klad source next to it', () => {
    for (const p of INTRO_PANELS) {
      const bundle = join(ROOT, p.source);
      expect(existsSync(join(bundle, 'doc.json'))).toBe(true);
      expect(statSync(join(bundle, 'strokes')).isDirectory()).toBe(true);
      expect(readdirSync(join(bundle, 'strokes')).length).toBeGreaterThan(0);
      const doc = JSON.parse(readFileSync(join(bundle, 'doc.json'), 'utf8')) as { width?: number; height?: number; canvas?: { width: number; height: number } };
      const size = doc.canvas ?? doc;
      expect([size.width, size.height]).toEqual([INTRO_PANEL_SIZE.width, INTRO_PANEL_SIZE.height]);
    }
  });

  it('is not part of the first load: only the panel data and the intro art slot (#980) refer to the pictures', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx|html|css)$/.test(name) && readFileSync(path, 'utf8').includes('story/panels/')) hits.push(path);
      }
    };
    walk(join(ROOT, 'src'));
    expect(hits.map((h) => h.replace(ROOT, '').replace(/\\/g, '/')).sort()).toEqual(['/src/data/introPanels.ts', '/src/story/IntroArt.ts']);
    // the art slot holds only URLs (a picture is fetched when its panel comes up), never the pictures themselves
    const slot = readFileSync(join(ROOT, 'src/story/IntroArt.ts'), 'utf8');
    expect(slot).toContain("query: '?url'");
  });
});
