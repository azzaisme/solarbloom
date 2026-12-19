import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('checks every public file and rejects post-build edits, source maps and test hooks', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'solarbloom-receipt-'));
  const script = fileURLToPath(new URL('../scripts/opengame-receipt.mjs', import.meta.url));
  const run = (action: string) => spawnSync(execPath, [script, action], { cwd, encoding: 'utf8' });
  try {
    mkdirSync(join(cwd, 'dist/assets'), { recursive: true });
    const asset = join(cwd, 'dist/assets/game.js');
    writeFileSync(join(cwd, 'dist/index.html'), '<script src="./assets/game.js"></script>');
    writeFileSync(asset, 'start()');
    const valid = run('write');
    expect(valid.status, valid.stderr).toBe(0);
    expect(valid.stdout).toContain('2 files');
    expect(run('verify').status).toBe(0);
    writeFileSync(asset, 'other()');
    const edit = run('verify');
    expect(edit.status).toBe(1);
    expect(edit.stderr).toContain('assets/game.js');
    writeFileSync(asset, 'window.solarbloom = game');
    const hook = run('write');
    expect(hook.status).toBe(1);
    expect(hook.stderr).toContain('debug marker');
    writeFileSync(asset, 'start()');
    writeFileSync(asset + '.map', '{}');
    const map = run('write');
    expect(map.status).toBe(1);
    expect(map.stderr).toContain('Source map in package');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
