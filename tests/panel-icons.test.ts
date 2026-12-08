import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A panel icon is a CSS mask (.pn-ic.i-<name>). A name with no rule draws a solid square in the text colour: the
// pause menu's Go home showed a black box that way. Every name the UI asks for must have its shape.
const UI = join(__dirname, '../src/ui');
const files = readdirSync(UI);
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(UI, f), 'utf8')).join('\n');
const ts = files.filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(UI, f), 'utf8'));

const asked = new Set<string>();
for (const src of ts) {
  if (!/from '\.\/PanelShell'/.test(src) && !/export const icon = /.test(src)) continue;
  for (const m of src.matchAll(/\bicon\('([a-z][a-zA-Z0-9-]*)'/g)) asked.add(m[1]);
}
// the pause menu picks its icons from a table
const menu = readFileSync(join(UI, 'Menu.ts'), 'utf8').match(/const ICON[^=]*=\s*\{([^}]*)\}/);
for (const m of menu?.[1].matchAll(/:\s*'([a-z][a-zA-Z0-9-]*)'/g) ?? []) asked.add(m[1]);

describe('panel icons', () => {
  it('finds the icons the UI asks for', () => {
    expect(asked.size).toBeGreaterThan(10);
    expect(asked.has('home')).toBe(true);
  });

  it('every icon the UI asks for has its shape in the CSS', () => {
    const missing = [...asked].filter((n) => !css.includes(`.i-${n} `) && !css.includes(`.i-${n},`) && !css.includes(`.i-${n}{`));
    expect(missing).toEqual([]);
  });
});
