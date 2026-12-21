import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEEPER_STORIES } from '../src/data/keepers';

/** The script's table of the Keepers' observations ("# The Keepers' observations"): keeper → when → line. */
function scriptObservations(): Record<string, Record<string, string>> {
  const md = readFileSync('docs/story/script.md', 'utf8');
  const from = md.indexOf("# The Keepers' observations");
  const to = md.indexOf('\n# ', from + 1);
  const out: Record<string, Record<string, string>> = {};
  for (const m of md.slice(from, to).matchAll(/^\| (\w+) \| (day|night|rain|snow) \| (.+) \|$/gm)) (out[m[1].toLowerCase()] ??= {})[m[2]] = m[3];
  return out;
}

describe('#1086 the Keepers\' observations: the script and the game agree', () => {
  it('every observation the game has is in the script, word for word, and the script has no others', () => {
    const script = scriptObservations();
    const game: Record<string, Record<string, string>> = {};
    for (const [id, k] of Object.entries(KEEPER_STORIES)) if (k.observations) game[id] = { ...k.observations } as Record<string, string>;
    expect(Object.keys(game).length).toBeGreaterThanOrEqual(10);
    expect(script).toEqual(game);
  });

  it("the owner's picks of 21 Dec 2026 are the ones in the game", () => {
    const o = (id: string) => KEEPER_STORIES[id].observations as Record<string, string>;
    expect(o('tide')).toEqual({
      day: "Tide's going out.",
      night: 'Listen. You can hear the lock from here.',
      rain: "Rain on the sea. Can't tell where one stops.",
      snow: 'Never seen snow on the sand before. ...Nor have the crabs.',
    });
    expect(o('gable').day).toBe("I've fixed six roofs this week. The seventh can wait till it stops raining. ...It hasn't rained.");
    expect(o('fern').night).toBe("I leave the glasshouse door open a crack at night. It's warmer in there than you'd think.");
    // nothing the screen can't show: no spider, pear, sketch, swallow, feather or moth on a finger
    const all = Object.values(KEEPER_STORIES).flatMap((k) => Object.values(k.observations ?? {}));
    for (const gone of ['spider', 'pear for myself', 'sketch', 'swallow', 'feather', 'landed on my finger', 'white pencil']) expect(all.join(' ')).not.toContain(gone);
  });
});
