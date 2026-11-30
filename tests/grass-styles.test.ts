// #919: the grass styles for the Grass tool. Each is a catalogue entry (data/ground) with its klad looks on disk, free
// to lay, opened through play; six open at Keeper steps (request2 and settled for the last three regions' Keepers).
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { DEFAULT_STYLE, GROUND_FEATURE, stylesOfType } from '../src/data/ground';
import { Sim } from '../src/gameplay/Sim';
import { bannedIn } from '../src/ui/words';

const grass = stylesOfType('grass');

describe('grass styles (#919)', () => {
  it('ten of them, the park lawn first and there from the start', () => {
    expect(grass.length).toBe(10);
    expect(grass[0].id).toBe(DEFAULT_STYLE.grass);
    expect(grass[0].unlock).toEqual({ start: true });
  });

  it('each has five klad looks on disk, with its .klad drawing beside each; relief styles have their height and normal maps', () => {
    for (const s of grass) {
      expect(s.textures.length, s.id).toBe(5);
      for (const t of s.textures) {
        expect(existsSync(t), t).toBe(true);
        expect(existsSync(t.replace(/\.png$/, '.klad')), t).toBe(true);
      }
      for (const n of s.normals ?? []) {
        expect(existsSync(n), n).toBe(true);
        expect(existsSync(n.replace(/normal\.png$/, 'height.png')), n).toBe(true);
        expect(existsSync(n.replace(/normal\.png$/, 'height.klad')), n).toBe(true);
      }
    }
  });

  it('grass costs nothing to lay', () => {
    for (const s of grass) expect(s.cost, s.id).toBeUndefined();
  });

  it('six open at Keeper steps: request2 and settled for Fern, Vega and Atlas (the last three regions)', () => {
    const keeper = grass.flatMap((s) => ('keeper' in s.unlock ? [`${s.unlock.keeper}:${s.unlock.step}`] : []));
    expect(keeper.sort()).toEqual(['glasshouse:request2', 'glasshouse:settled', 'observatory:request2', 'observatory:settled', 'spireHeights:request2', 'spireHeights:settled']);
    // the rest by place or the house growing
    for (const s of grass.slice(1)) if (!('keeper' in s.unlock)) expect('restore' in s.unlock || 'house' in s.unlock, s.id).toBe(true);
  });

  it('names in plain words', () => {
    for (const s of grass) expect(bannedIn(s.name), s.id).toEqual([]);
  });

  it('every style lays as lawn and is locked until play opens it, with a plain reason', () => {
    const sim = new Sim(createInitialState(7));
    sim.areas.clear(PARK, true);
    const t = sim.areas.tiles(PARK).find((q) => !sim.paths.layProblem(DEFAULT_STYLE.grass, GROUND, q.x, q.z))!;
    for (const s of grass.slice(1)) {
      expect(sim.paths.isOpen(s.id), s.id).toBe(false);
      expect(sim.paths.lockText(s.id).length, s.id).toBeGreaterThan(0);
    }
    expect(sim.paths.lay(DEFAULT_STYLE.grass, GROUND, t.x, t.z)).toBeTruthy();
    expect([t.feature, t.laid, t.laidStyle]).toEqual([GROUND_FEATURE.grass, 'grass', DEFAULT_STYLE.grass]);
  });
});
