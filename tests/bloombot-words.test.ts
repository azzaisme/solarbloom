import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { FIRST_STEPS, oldCityHint } from '../src/ui/OldCityGuide';

/**
 * E20.2 (#285): the game speaks bloombot. Player-facing text never asks to tap or click a tile: bloombot walks up
 * and presses a key (or a pad button). Mouse words on HUD buttons and dev-only tools are not player instructions.
 */
const FILES = ['src/ui/Hud.ts', 'src/ui/AreaPanel.ts', 'src/gameplay/Advisor.ts', 'src/gameplay/ProgressionSystem.ts', 'src/gameplay/Milestones.ts', 'src/app/Game.ts', 'src/ui/OldCityGuide.ts', 'src/ui/OldCityPanel.ts', 'src/app/OldCity.ts', 'src/data/oldcity.ts', 'src/gameplay/KeeperSystem.ts', 'src/gameplay/LandmarkSystem.ts', 'src/gameplay/GateSystem.ts', 'src/gameplay/SalvageSystem.ts', 'src/data/works.ts', 'src/gameplay/RegionWorks.ts', 'src/ui/RegionProgress.ts'];
/** E21.12: the first fifteen minutes never speak of rates or upgrades either. */
const OLD_CITY_WORD = /\b(tap|taps|click|clicks|rate|rates|upgrade|upgrades|per second|\/s)\b/i;
const WORD = /\b(tap|taps|tapped|tapping|click|clicks|clicked|clicking)\b/i;
/** Code, not text: event names and DOM calls. */
const CODE = /^(click|pointerdown|tap)$|addEventListener|\.click\(/;

function literals(src: string): string[] {
  const out: string[] = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  for (let m = re.exec(src); m; m = re.exec(src)) out.push(m[1] ?? m[2] ?? m[3] ?? '');
  return out;
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

describe('E20.2: bloombot wording', () => {
  it('the Old City\'s first-fifteen-minutes hints never say tap, click, rates or upgrades', () => {
    const sim = new Sim(createInitialState(7));
    for (let step = 0; step <= FIRST_STEPS; step++) {
      const line = oldCityHint(sim, step, (a) => (a === 'pulse' ? 'E' : 'Q')).text;
      expect(line, line).not.toMatch(OLD_CITY_WORD);
    }
  });

  it('player-facing strings in the HUD, advisor, objectives and game never say tap or click', () => {
    const bad: string[] = [];
    for (const f of FILES) {
      let src: string;
      try {
        src = readFileSync(f, 'utf8');
      } catch {
        continue;
      }
      for (const s of literals(stripComments(src))) if (WORD.test(s) && !CODE.test(s.trim())) bad.push(`${f}: ${s.slice(0, 90)}`);
    }
    expect(bad).toEqual([]);
  });
});

/**
 * E22.10 (#348): plain words and few numbers. Every string written for the game (src/ui/words.ts) and every
 * string on the new UI pieces is free of the words the epic keeps off the screen, and of "/" used as a rate.
 * Game text that passes through `plainWords` loses biomass, full bloom, rates and ×N.
 */
describe('E22.10: plain words', () => {
  const strings = (v: unknown, out: string[] = []): string[] => {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') out.push(String((v as (...a: unknown[]) => unknown)('Pylon', 'Pipeworks')), String((v as (...a: unknown[]) => unknown)(12, 20)));
    else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out);
    return out;
  };

  it('words.ts holds no banned word and no rate', async () => {
    const { OWNER_OK } = await import('./helpers/ownerOk');
    const { WORDS, TIPS, RATE_SLASH, bannedIn } = await import('../src/ui/words');
    const all = [...strings(WORDS), ...TIPS];
    expect(TIPS.length).toBe(20);
    const bad = all.filter((s) => (bannedIn(s).length && !OWNER_OK.has(s)) || RATE_SLASH.test(s)).map((s) => `${s} (${bannedIn(s).join(', ')})`);
    expect(bad).toEqual([]);
  });

  it("the new UI pieces (prompt, menu, settings) use none of them either (the objective card's old-city words are in words.ts)", async () => {
    const { bannedIn } = await import('../src/ui/words');
    const bad: string[] = [];
    for (const f of ['src/ui/Menu.ts', 'src/ui/SettingsRows.ts', 'src/ui/SettingsScreen.ts', 'src/ui/Prompt.ts', 'src/app/Interact.ts'])
      for (const s of literals(stripComments(readFileSync(f, 'utf8')))) {
        // code identifiers ('menu', '#prompt', CSS classes) aren't on screen; sentences with a capital or a space are
        if (!/[A-Z ]/.test(s) || /^[#.[]/.test(s)) continue;
        if (bannedIn(s).length) bad.push(`${f}: ${s.slice(0, 80)} (${bannedIn(s).join(', ')})`);
      }
    expect(bad).toEqual([]);
  });

  it('rewrites game text into plain words', async () => {
    const { plainWords, bannedIn } = await import('../src/ui/words');
    expect(plainWords('Spend biomass on machines')).toBe('Spend Greens on machines');
    expect(plainWords('Grow tiles to full bloom')).toBe('Grow tiles to in flower');
    expect(plainWords('Energy +71/min')).toBe('Energy');
    expect(plainWords('Biomass 23 · +4.5/min')).toBe('Greens 23');
    expect(plainWords('Chain ×12 restored')).toBe('Chain restored');
    for (const s of ['Spend biomass', 'Energy 3/s', 'Full bloom']) expect(bannedIn(plainWords(s))).toEqual([]);
  });

  it('#610: a lock waiting on the fountain names the fountain step, never a tier', async () => {
    const { bannedIn } = await import('../src/ui/words');
    const { fountainLock } = await import('../src/gameplay/Crafting');
    const { unlockText } = await import('../src/ui/BuildCatalog');
    expect(fountainLock(1)).toBe('🔒 Wake the fountain first');
    expect(fountainLock(2)).toBe('🔒 Reach fountain step 2: The pump turns');
    expect(unlockText({ tier: 1 })).toBe('Wake the fountain');
    expect(unlockText({ tier: 3 })).toBe('Reach fountain step 3');
    const sim = new Sim(createInitialState(7));
    for (let t = 1; t <= 5; t++)
      for (const s of [fountainLock(t), unlockText({ tier: t }), sim.crafting.unlockLabel({ tier: t })]) {
        expect(s, s).not.toMatch(/\btier\b/i);
        expect(bannedIn(s), s).toEqual([]);
      }
  }, 30_000); // the first dynamic import of Crafting and BuildCatalog can take longer than the default 5 s

  it('#610: refusals and statuses bloombot shows use none of the banned words', async () => {
    const { bannedIn } = await import('../src/ui/words');
    const bad: string[] = [];
    const files = ['src/gameplay/BuildSystem.ts', 'src/gameplay/Crafting.ts', 'src/gameplay/RestorationSystem.ts', 'src/gameplay/SalvageSystem.ts', 'src/gameplay/DroneRoles.ts', 'src/gameplay/LandmarkSystem.ts', 'src/gameplay/KeeperSystem.ts', 'src/gameplay/WaterPipes.ts', 'src/gameplay/Cozy.ts', 'src/gameplay/GatherSystem.ts', 'src/gameplay/NightFinds.ts', 'src/ui/BuildCatalog.ts', 'src/ui/AreaPanel.ts', 'src/ui/Hotbar.ts'];
    for (const f of files)
      for (const lit of literals(stripComments(readFileSync(f, 'utf8')))) {
        // the words, not the code between ${ and } (a `t.tier` there is never on screen)
        let s = lit;
        for (let i = 0; i < 4; i++) s = s.replace(/\$\{[^{}]*\}/g, '');
        if (!/[A-Z ]/.test(s) || /^[#.[]/.test(s)) continue;
        if (bannedIn(s).length) bad.push(`${f}: ${s.slice(0, 80)} (${bannedIn(s).join(', ')})`);
      }
    expect(bad).toEqual([]);
  });

  it('bannedIn catches every banned word and the rate slash', async () => {
    const { bannedIn, BANNED } = await import('../src/ui/words');
    expect(bannedIn('Restore tiles 14/130 · reward at 20')).toEqual(['reward at', 'tile']);
    expect(bannedIn('+71/min')).toContain('/min');
    expect(bannedIn('Bloom Frenzy ×3 combo')).toEqual(expect.arrayContaining(['Frenzy', 'combo', '×N']));
    // #978: "click" and "tap" are two entries now (tap only as an input instruction)
    expect(BANNED.length).toBe(45);
  });
});

/**
 * #606 (E24): when something is in the way, the game says what to do, in plain words. No "tier" anywhere a player
 * reads it: the fountain's steps go by their place, the way its panel counts them ("Step 2").
 */
describe('#606: plain words when something is blocked', () => {
  it('every gate says what is in the way and what to do, and its clouds say where it is', async () => {
    const { bannedIn } = await import('../src/ui/words');
    const { REGIONS, gateText } = await import('../src/data/oldcity');
    const { PARK } = await import('../src/core/Areas');
    const sim = new Sim(createInitialState(7));
    sim.areas.clear(PARK, true); // the regions beside the park are revealed, each behind its gate
    for (const r of REGIONS) {
      const text = gateText(r.gate);
      expect(text, r.id).toMatch(/^[A-Z][^.]*\.\s[A-Z].*\.$/); // what is there. What to do.
      expect(bannedIn(text), text).toEqual([]);
      expect(text, text).not.toMatch(/—|\(fountain/);
      const why = sim.gates.problem(r.gate);
      if (why) expect(bannedIn(why), why).toEqual([]);
      if (sim.areas.sealed(r.id)) {
        const seal = sim.areas.sealText(r.id);
        expect(seal).toBe(`${r.name} is overgrown. ${r.gate.how}`);
        expect(bannedIn(seal), seal).toEqual([]);
      }
    }
    expect(bannedIn(sim.areas.sealText('bs_2_-1'))).toEqual([]);
  });

  it('a pry barricade tells a new player how to get Pry', async () => {
    const { REGIONS } = await import('../src/data/oldcity');
    const sim = new Sim(createInitialState(7));
    const elder = REGIONS.find((r) => r.id === 'elderGrove')!;
    expect(sim.gates.problem(elder.gate)).toBe('A dead hedge blocks the way. Wake the fountain and Bloombot will learn to prune a way through.');
  });

  it('a machine that waits on the fountain says which step, never "tier"', async () => {
    const { bannedIn } = await import('../src/ui/words');
    const { MACHINE_RECIPES } = await import('../src/data/crafting');
    const sim = new Sim(createInitialState(7));
    const labels = MACHINE_RECIPES.map((r) => sim.crafting.unlockLabel(r.unlock)).filter(Boolean);
    expect(labels).toContain('🔒 Reach fountain step 2: The pump turns');
    for (const l of labels) expect(bannedIn(l), l).toEqual([]);
    for (const r of MACHINE_RECIPES) {
      if (!r.builds) continue;
      const c = sim.build.check(r.builds, 'g', 8, 8);
      if (!c.ok) expect(bannedIn(c.reason ?? ''), `${r.builds}: ${c.reason}`).toEqual([]);
    }
  });

  it('no refusal a player can meet uses a banned word (pulse, build, salvage, gather, wake, craft)', () => {
    const files = ['src/gameplay/RestorationSystem.ts', 'src/gameplay/BuildSystem.ts', 'src/gameplay/SalvageSystem.ts', 'src/gameplay/GatherSystem.ts', 'src/gameplay/LandmarkSystem.ts', 'src/gameplay/NightFinds.ts', 'src/gameplay/Crafting.ts', 'src/gameplay/Research.ts', 'src/gameplay/GateSystem.ts', 'src/gameplay/AreaSystem.ts', 'src/gameplay/DroneRoles.ts', 'src/data/oldcity.ts', 'src/data/salvage.ts', 'src/app/OldCity.ts'];
    const bad: string[] = [];
    return import('../src/ui/words').then(({ bannedIn }) => {
      for (const f of files)
        for (const s of literals(stripComments(readFileSync(f, 'utf8')))) {
          // sentences only: code identifiers have no space and no capital
          if (!/[A-Z]/.test(s) || !/ /.test(s)) continue;
          const words = bannedIn(s.replace(/\$\{[^}]*\}/g, 'X'));
          if (words.length) bad.push(`${f}: ${s.slice(0, 90)} (${words.join(', ')})`);
        }
      expect(bad).toEqual([]);
    });
  });
});

/**
 * Text pass (the golden rule: a player doesn't know what they are doing, but they can see things;
 * docs/design/PLAIN_WORDS.md): every file with player text, not just a chosen few, is free of the banned words.
 * Developer-only tools are left out. Code strings (ids, events, classes, selectors) have no capital and no space.
 */
describe('Text pass: plain words everywhere a player reads', () => {
  const DEV = /(DevTools|LightPanel|RoadDebug|DebugLog|Metrics)\.ts$/;
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));

  it('no banned word in any player-facing string in src/ui, src/app, src/data or src/gameplay', async () => {
    const { bannedIn } = await import('../src/ui/words');
    const { OWNER_OK } = await import('./helpers/ownerOk');
    const bad: string[] = [];
    for (const f of ['src/ui', 'src/app', 'src/data', 'src/gameplay'].flatMap(files)) {
      if (DEV.test(f)) continue;
      for (const lit of literals(stripComments(readFileSync(f, 'utf8')))) {
        let s = lit;
        for (let i = 0; i < 4; i++) s = s.replace(/\$\{[^{}]*\}/g, ' ');
        s = s.replace(/<[^>]*>/g, ' ');
        // words a player reads: a space between two letters (code ids, events, classes and keys have none)
        if (!/[a-z] [a-z]/i.test(s) || /^[#.[]/.test(s.trim())) continue;
        const b = OWNER_OK.has(lit) ? [] : bannedIn(s);
        if (b.length) bad.push(`${f}: ${s.trim().slice(0, 90)} (${b.join(', ')})`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('#978: every "tap" a player reads is either an input instruction (banned) or one of the world taps reviewed here', async () => {
    const { bannedIn } = await import('../src/ui/words');
    // the old rule banned every tap; the new one lets through only Bloombot (or a Keeper) tapping a thing in the
    // world. Each string it lets through is listed here, so a new one has to be looked at before it ships.
    // #981: Fern's meeting reply (Bloombot taps the cold frame's cracked pane), its acting note, and Fern's later line about it
    // (#984: Gable's voice sound is a hammer's tap, as the script names it)
    const REVIEWED = ['A cheerful tap of a hammer', 'fern:Tap the broken glass', 'Tap the broken glass', 'Taps a cracked pane. Question chirp.', "You tapped that pane, remember? That's the one the bee came in through. So... thank you? I think?", "Um. The valves are the big taps that let the water into the basin, and they're rusted shut. I need 12 Gears to free them. Gears are little metal cogs, and you can dig them out of the glinting piles in Clock Plaza, the square with the big clock, east past the Old Market. Tock's the Keeper there, and... Tock might let you. Sorry."].sort();
    const through: string[] = [];
    for (const f of ['src/ui', 'src/app', 'src/data', 'src/gameplay'].flatMap(files)) {
      // (words.ts holds the rule's own pattern pieces)
      if (DEV.test(f) || f.endsWith('/words.ts')) continue;
      for (const lit of literals(stripComments(readFileSync(f, 'utf8')))) {
        if (!/[a-z] [a-z]/i.test(lit) || !/\b(tap|taps|tapped|tapping)\b/i.test(lit)) continue;
        if (!bannedIn(lit).includes('tap')) through.push(lit.trim());
      }
    }
    expect(through.sort()).toEqual(REVIEWED);
  });
});

describe('#978: "tap" is banned as an input instruction, not as something Bloombot does (owner, 7 Dec 2026)', () => {
  it('input uses still fail', async () => {
    const { bannedIn } = await import('../src/ui/words');
    for (const s of [
      'Tap E to pick it up',
      'tap the button to plant',
      'Taps on the screen move Bloombot',
      'Tap {interact} to wake them',
      'Press {pulse}, or tap the screen',
      'Tap anywhere to go on',
      'Tap to continue',
      'Tap a key to start',
      'Tap the A button',
      'tapping the mouse twice',
      'On the screen, tap twice',
      'Click the panel',
    ])
      expect(bannedIn(s), s).not.toEqual([]);
  });

  it("Bloombot tapping a thing in the world is plain words: Fern's reply and its later line", async () => {
    const { bannedIn } = await import('../src/ui/words');
    for (const s of [
      'Tap the broken glass',
      'Taps a cracked pane. Question chirp.',
      "You tapped that pane, remember? That's the one the bee came in through. So... thank you? I think?",
      'A cheerful tap of a hammer',
      'I tap the glass',
    ])
      expect(bannedIn(s), s).toEqual([]);
  });
});
