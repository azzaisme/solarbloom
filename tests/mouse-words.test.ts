import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Action, Bindings, keyLabel } from '../src/app/Bindings';
import { PARK } from '../src/core/Areas';
import { createInitialState, isRestorable } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { padName } from '../src/ui/Glyphs';
import { CLICK, IDEAS } from '../src/ui/GuideLines';
import { objectiveSentence } from '../src/ui/ObjectiveCard';
import { oldCityHint } from '../src/ui/OldCityGuide';
import { fillKeys, keyInWords, withKeys } from '../src/ui/words';

/**
 * #991: the goal card and the guide name the mouse's left button the same way, "the left mouse button", never by its
 * key label ("Left mouse"); with a pad, the pad's own name for its button.
 */
const b = new Bindings();
/** What the card's keyFor gives (Game.hudKey): a key's label, or a pad button's name. */
const mouseKey = (a: Action) => keyLabel(b.keys[a][0] ?? '');
const padKey = (a: Action) => padName('xbox', b.pad[a]);

/** The park while it greens: the fountain has what it asked for, the old drone is up, and `n` patches are green. */
function greening(n: number) {
  const sim = new Sim(createInitialState(7));
  sim.state.salvage!.delivered = { scrap: 20, seeds: 6 };
  sim.state.oldDroneAwake = true;
  const tiles = sim.areas.tiles(PARK).filter((t) => isRestorable(t, sim.state.machines) && t.ground !== 'restored');
  for (const t of tiles.slice(0, n)) {
    t.ground = 'restored';
    t.bloom = 1;
    t.pollution = 0;
    sim.grid.touch(t);
  }
  return sim;
}

/** Every line on the goal card (its title and its next step) and the guide's hint, keys filled as the card fills them. */
function cardLines(sim: Sim, key: (a: Action) => string): string[] {
  const o = objectiveSentence(sim);
  const lines = [withKeys(o.text, key)];
  if (o.next) lines.push(withKeys(o.next, key));
  lines.push(oldCityHint(sim, sim.state.progression.tutorialStep, key).text);
  return lines;
}

describe('#991: the mouse button is named the same way on the card and in the guide', () => {
  it('Pulse is on the left mouse button by default, and the key label reads "Left mouse"', () => {
    expect(b.keys.pulse[0]).toBe('Mouse0');
    expect(mouseKey('pulse')).toBe('Left mouse');
  });

  it('a mouse button in a sentence is "the left mouse button"; keys and pad buttons keep their names', () => {
    expect(keyInWords('Left mouse')).toBe('the left mouse button');
    expect(keyInWords('Right mouse')).toBe('the right mouse button');
    expect(keyInWords('E')).toBe('E');
    expect(keyInWords('X')).toBe('X');
    expect(withKeys('Press {pulse} here.', mouseKey)).toBe('Press the left mouse button here.');
    expect(fillKeys('Press {pulse} here.', (a) => mouseKey(a as Action), () => true)).toBe('Press the left mouse button here.');
    expect(withKeys('Press {pulse} here.', padKey)).toBe(`Press ${padName('xbox', b.pad.pulse)} here.`);
  });

  it('the card while the park greens says "the left mouse button", as the guide does (the audit\'s 12 of 30)', () => {
    const sim = greening(12);
    const lines = cardLines(sim, mouseKey);
    expect(lines.join('\n')).toContain('Press the left mouse button to wake the grey ground around the fountain, so the birds and bees have somewhere to land (12 of 30 patches green).');
    const park = IDEAS.find((i) => i.id === 'park')!;
    expect(park.text(() => CLICK, sim)).toContain('Keep pressing the left mouse button around the fountain.');
    for (const l of lines) expect(l, l).not.toMatch(/Left mouse|Right mouse|\{\w+\}/);
  });

  it('with a pad, the card names the pad button', () => {
    const sim = greening(12);
    const pad = padName('xbox', b.pad.pulse);
    expect(pad).not.toBe('');
    expect(cardLines(sim, padKey).join('\n')).toContain(`Press ${pad} to wake the grey ground around the fountain`);
  });

  it('no goal card or guide line says "Left mouse", at any step of the first hour, with any key on the mouse', () => {
    // every action on the left mouse button, so any line that names any key is checked
    const allMouse = (_a: Action) => 'Left mouse';
    for (const n of [0, 2, 5, 12, 40]) {
      for (const sim of [greening(n), new Sim(createInitialState(7))]) {
        for (const l of cardLines(sim, allMouse)) expect(l, l).not.toMatch(/Left mouse/);
        for (const idea of IDEAS) {
          const text = idea.text(() => CLICK, sim);
          expect(text, idea.id).not.toMatch(/Left mouse|Click|\{\w+\}/);
        }
      }
    }
  });

  it('every guide line names its keys through the left mouse button rule (none prints "Click")', () => {
    // GuideLines' `btn` turns the CLICK sentinel into words; a bare k('…') would print "Click" for a key on the mouse
    const src = readFileSync('src/ui/GuideLines.ts', 'utf8');
    expect(src).not.toMatch(/\$\{k\('/);
  });
});
