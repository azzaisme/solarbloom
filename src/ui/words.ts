/**
 * E22.10 (#348): plain words and few numbers. Every player-facing string written for the game lives here,
 * with the list of words the screen does not use under them (docs/E22_CONTROLS_UI.md, "Plain words, few
 * numbers"). tests/bloombot-words.test.ts scans these strings, and the HUD's text, for them.
 *
 * Writing rules: a verb and a thing a new player already knows; no abbreviations; a region or Keeper by name;
 * one sentence per card or toast. A count only for things gathered or restored by hand, as "12 of 20".
 */

/**
 * A banned phrase's name, its words joined here: the text pass reads this file's own literals, and a phrase written
 * whole would flag the very list that bans it.
 */
const phrase = (...words: string[]) => words.join(' ');

/**
 * #978 (owner, 7 Dec 2026): "tap" is a banned input verb only as an input instruction: next to a key, button, screen,
 * mouse or click word, a single-letter key ("tap E"), a key placeholder ("tap {interact}"), "to continue" or
 * "anywhere". Bloombot tapping something in the world ("Tap the broken glass") is plain words. Case matters for the
 * single-letter key, so "Tap a cracked pane" is not read as a key (nor "A tap of a hammer", nor "I tap").
 */
const TAP = /\b[Tt]ap(?:s|ped|ping)?\b/.source;
/** a key, button or screen word, a single-letter key (not "A" or "I"), or a key placeholder ({interact}) */
const INPUT = /(?:\b(?:[Kk]eys?|[Bb]uttons?|[Ss]creens?|[Mm]ouse|[Tt]riggers?|[Cc]lick(?:s|ed|ing)?|[Tt]ouch(?:pad|screen)?|[Ss]ticks?)\b|\b[B-HJ-Z]\b(?!['’])|\{[A-Za-z]+\})/.source;
/** the little words between a verb and its thing ("tap on the button", "tap the A button") */
const FILLER = /(?:[\s,]+(?:the|a|an|on|your|any|or|and|with|at|of|again|[A-Z])\b)*[\s,]+/.source;
export const TAP_INPUT = new RegExp(
  [
    // tap, then the input ("tap E", "tap the button", "taps on the screen", "tap {pulse}")
    `${TAP}${FILLER}${INPUT}`,
    // the input, then tap ("the screen, tap", "{interact} or tap", "E, tap")
    `${INPUT}${FILLER}(?:\\w+[\\s,]+){0,1}${TAP}`,
    // tap to go on, tap anywhere
    `${TAP}\\s+(?:to\\s+(?:continue|skip|start|open|close|go on)|anywhere)\\b`,
  ].join('|'),
);

/** Words (and patterns) never on screen, each with what to say instead where there is one. */
export const BANNED: readonly { word: string; re: RegExp; instead?: string }[] = [
  { word: 'rate', re: /\brates?\b/i },
  { word: '/min', re: /\/\s*min\b/i },
  { word: '/s', re: /\/\s*s\b/i },
  { word: phrase('per', 'second'), re: /\bper second\b/i },
  { word: 'cap', re: /\bcaps?\b/i },
  { word: 'overflow', re: /\boverflow(s|ed|ing)?\b/i },
  { word: phrase('reward', 'at'), re: /\breward at\b/i },
  { word: 'frontier', re: /\bfrontiers?\b/i },
  { word: 'sealed', re: /\bsealed\b/i },
  { word: 'specialty', re: /\bspecialt(y|ies)\b/i },
  { word: 'permit', re: /\bpermits?\b/i },
  { word: 'tier', re: /\btiers?\b/i },
  { word: 'combo', re: /\bcombos?\b/i },
  { word: 'multiplier', re: /\bmultipliers?\b/i },
  { word: '×N', re: /[×x]\s?\d+(\.\d+)?\b|\b\d+(\.\d+)?\s?×/ },
  { word: 'buff', re: /\bbuffs?\b/i },
  { word: 'Frenzy', re: /\bfrenzy\b/i },
  { word: phrase('full', 'bloom'), re: /\bfull[- ]bloom\b/i, instead: 'in flower' },
  { word: 'biomass', re: /\bbiomass\b/i, instead: 'Greens' },
  { word: 'node', re: /\bnodes?\b/i },
  { word: 'seam', re: /\bseams?\b/i },
  { word: 'old-city', re: /\bold[- ]city\b/i },
  { word: 'classic', re: /\bclassic\b/i },
  // Text pass (the golden rule, docs/design/PLAIN_WORDS.md): system words a player was never shown
  { word: 'tile', re: /\btiles?\b/i, instead: 'ground' },
  { word: 'chain', re: /\bchains?\b/i, instead: 'the flowers spread' },
  { word: 'grid', re: /\bgrid\b/i, instead: 'power lines' },
  { word: 'network', re: /\bnetworks?\b/i, instead: 'power lines' },
  { word: 'stack', re: /\bstacks?\b/i, instead: "can't carry any more" },
  { word: 'cache', re: /\bcaches?\b/i, instead: 'a buried box' },
  { word: 'radius', re: /\bradius\b/i, instead: 'nearby' },
  { word: 'zone', re: /\bzones?\b/i, instead: 'around it' },
  { word: 'superstructure', re: /\bsuperstructures?\b/i, instead: 'a big machine' },
  { word: 'merge', re: /\bmerg(e|es|ed|ing)\b/i, instead: 'join' },
  { word: 'hotbar', re: /\bhotbar\b/i, instead: 'the build bar' },
  { word: 'debug', re: /\bdebug\b/i },
  { word: 'overlay', re: /\boverlays?\b/i, instead: 'view' },
  { word: 'restoration', re: /\brestorations?\b/i, instead: 'turning green' },
  { word: 'role', re: /\broles?\b/i, instead: 'job' },
  { word: phrase('in', 'range'), re: /\b(in|out of) range\b/i, instead: 'nearby' },
  { word: 'recharge', re: /\brecharg(e|es|ed|ing)\b/i, instead: 'rests for a moment' },
  { word: 'click', re: /\b(click|clicks|clicked|clicking)\b/i, instead: 'press' },
  { word: 'tap', re: TAP_INPUT, instead: 'press' },
  { word: 'N s', re: /\b\d+(\.\d+)?\s?s\b/, instead: 'a few seconds' },
  { word: 'Interact', re: /\bInteract\b/, instead: '{interact}' },
  { word: phrase('as', 'usual'), re: /\bas usual\b/i },
];

/** The banned words in a piece of text (empty when it reads plainly). Markup is ignored. */
export function bannedIn(text: string): string[] {
  const plain = text.replace(/<[^>]*>/g, ' ');
  return BANNED.filter((b) => b.re.test(plain)).map((b) => b.word);
}

/** A rate written as "/" ("+71/min", "3/s"). */
export const RATE_SLASH = /[+−-]?\d[\d.,]*\s*[kKmMbB]?\s*(?:[a-zA-Z]+\s*)?\/\s*(min|s|sec|second|minute|h|hour)\b/;

/**
 * Rewrites game text where a plain word exists (biomass → Greens, full bloom → in flower) and
 * drops rates and multipliers ("+71/min", "×3"). Text that would still need a banned word is left for E21 to
 * hide (Frenzy, tiers, merges belong to classic play).
 */
export function plainWords(text: string): string {
  return text
    .replace(/\bbiomass\b/g, 'Greens')
    .replace(/\bBiomass\b/g, 'Greens')
    .replace(/\bfull[- ]bloom\b/gi, 'in flower')
    .replace(new RegExp(`\\s*(·\\s*)?${RATE_SLASH.source}`, 'g'), '')
    .replace(/\s*[×x]\d+(\.\d+)?\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** The resources' names on screen (biomass is "Greens"). */
export const RESOURCE_NAME = { energy: 'Energy', water: 'Water', biomass: 'Greens' } as const;

/**
 * A line that names a control as `{interact}` (an Action in braces), filled with the player's own key or button.
 * The goal card and the hint line use it, so a card line can say what to press without knowing the device.
 */
export const withKeys = (text: string, keyFor: (a: never) => string) => text.replace(/\{(\w+)\}/g, (_, a: string) => keyInWords(keyFor(a as never)));

/**
 * #991: a key's name as it reads in a sentence. A mouse button is named as one ("press the left mouse button"), never
 * by its key label ("press Left mouse"); keys and pad buttons keep their own names.
 */
export const keyInWords = (label: string) => label.replace(/^(Left|Right|Middle) mouse$/, (_, b: string) => `the ${b.toLowerCase()} mouse button`);

/**
 * Text pass (the golden rule: say which key, and what the player will see): any string from anywhere (a Keeper's
 * line, a refusal, a machine card) may say "Press {pulse}" or "hold {interact}"; the HUD fills in the player's own
 * key or pad button as it draws. Only real action names are replaced, so other braces pass through untouched.
 */
export function fillKeys(text: string, keyFor: (a: string) => string, isAction: (a: string) => boolean): string {
  return text.indexOf('{') < 0 ? text : text.replace(/\{(\w+)\}/g, (m, a: string) => (isAction(a) ? keyInWords(keyFor(a)) : m));
}

/** Old-city strings: the objective card, the gauges, the prompt's refusals, the menu and the loading tips. */
export const WORDS = {
  /** #620: Bloombot grows (a short moment when it happens) */
  bloombot: {
    learned: { prune: 'Bloombot can prune through the dead hedges now', hover: 'Bloombot can hover over deep water now', climb: 'Bloombot can climb onto the roofs now', glide: 'Bloombot can glide down from the roofs now' } as Record<string, string>,
    upgraded: (name: string, level: number, max: number) => `Bloombot got better: ${name}, level ${level} of ${max}`,
    /** E25 (#626): a move's second level, from the workshop */
    levelTwo: { prune: 'Bloombot can pry open heavy vault doors now', hover: 'Bloombot can hover far out over the sea now', climb: 'Bloombot can climb low walls with no ladder now', glide: 'Bloombot can glide much further now' } as Record<string, string>,
    /** #622: the park reached a milestone */
    park: (name: string, does: string) => `The park helped Bloombot grow: ${name}<small>${does}</small>`,
    /** #625: a Keeper woke and taught Bloombot its knack */
    knack: (keeper: string, name: string, does: string) => `${keeper} taught Bloombot a knack: ${name}<small>${does}</small>`,
    /** #624 Lucky pulse: what a pulse turned up (already in the backpack) */
    lucky: (n: number, what: string) => `Lucky! The pulse dug up ${n} ${what}`,
  },
  objective: {
    restore: 'Bring the park back to life around the fountain',
    flower: 'Get the park in flower round the fountain',
    build: (thing: string) => `Build a ${thing} in the park`,
    plant: (thing: string) => `Plant a ${thing} in the park`,
    wakeFountain: 'Wake the fountain',
    wake: (landmark: string, region: string) => `Wake the ${landmark} in the ${region}`,
    clear: (region: string) => `Bring the ${region} back to life`,
    explore: 'The island is yours to explore',
    /**
     * #605: the fountain's next step as the goal: step 1 wakes it; later steps go by their own name, the one the
     * fountain's panel shows ("Light on the roofs"), always one line. `nextLead` says what that name is.
     */
    fountain: (step: number, name: string) => (step === 1 ? 'Wake the fountain' : name),
    /** #620: before the move line on a later step, so its name reads as the fountain's */
    nextLead: "The fountain's next step.",
    /** #605: the goal when everything it wants is there */
    fountainReady: (step: number) => (step === 1 ? 'The fountain has everything now. Walk up and press {interact} to wake it.' : 'The fountain has everything now. Walk up and press {interact}.'),
    /** #605: what the step brings, in a few plain words (said as what comes after, so it never reads as a task) */
    /** #620: each step names the move it teaches (the verb the Bloombot page names it by) and what it's for */
    /**
     * #983 (script section 4): why each fountain step matters, then the move it teaches. Step 1's is about the park
     * (the hedge waits for its own moment, scene 6); steps 3 to 5 were approved with #983.
     */
    why: {
      prune: 'The fountain waters the whole park. Mend the fountain and the park can grow again.',
      hover: 'The old pump under the fountain sends water out into the streets. Bloombot learns to hover over deep water.',
      climb: "Its water sends ivy up the lamp posts round the park. Bloombot learns to climb, up ladders and onto the roofs.",
      glide: 'The fountain lights up gold. Bloombot learns to glide from the edge of a roof across gaps too wide to walk.',
      bloom: 'The maker planned this before he left: the whole island comes back into flower at once.',
    },
    /** #983 (audit 6): the card's step while the park greens towards the fountain's first step */
    greenPark: (have: number, need: number) => `Press {pulse} to wake the dead ground around the fountain, so the birds and bees have somewhere to land (${have} of ${need} patches green).`,
    /** #983 (audit 14): a Keeper's patch, restored by hand */
    patchLeft: (patch: string, left: number) => `Press {pulse} to bring ${patch} back to life · ${left} ${left === 1 ? 'patch' : 'patches'} left`,
    /** #983 (audit 13): after the first prune, until a Keeper is awake, the card stays on the robot past the hedge */
    wakeRobot: 'Wake the robot past the hedge',
    wakeRobotWhy: (where: string, side: string) => `Another robot like Bloombot is asleep in ${where}, past the hedge on the ${side} side of the park`,
    wakeRobotNext: 'Stand close to the sleeping robot and press {pulse} to stir them.',
    /** #983 (audit 8): the early Solar Panel, under the fountain's step, never in place of it */
    earlySolar: 'You can build this later: a Solar Panel, with a Charger beside it (a little pad Bloombot sits on to refill its Charge), lets Bloombot recharge anywhere in the sun. Open Build with {buildMenu} and look under Power.',
    /** #605: after the fountain wakes, until the first prune: the goal is the hedge nearest bloombot */
    /** the region's name isn't known yet: the hedge is what the player can see */
    prune: 'Prune through the hedge',
    pruneWhy: 'Another robot like Bloombot is asleep on the other side',
    pruneNext: 'Hold {interact} at the green glow in the hedge to prune a way through.',
    /** #hedge-line: the hedge's lock waits on the ground on Bloombot's side ('a third', 'the park') */
    pruneGreen: (share: string, place: string) => `Bring ${share} of ${place} back to life, then hold {interact} at the green glow in the hedge.`,
    /** #605 / #608: the park's part of a fountain step */
    park: 'Park',
    landmarks: 'Landmarks awake',
    /** #605: the card's button that points the way */
    showWhere: 'Show me where',
    /** #613: resting at home (the fountain or the house), shown while it charges */
    charging: 'Charging up',
    /** #784: meditating at a Charger with no power just now, by what it waits for (ChargerSystem.waitingFor) */
    chargerWaits: {
      /** night or heavy cloud on its panels */
      sun: 'The charger is waiting for sunshine',
      /** nothing on its line makes power: say what to build */
      panel: 'The charger needs a Solar Panel right beside it',
      wind: 'The charger is waiting for the wind',
      power: 'The charger is waiting for power',
    },
    /** #605: Show me where with nowhere to point */
    nowhere: 'Nothing to point at just now',
    /** a count, only for things gathered or restored by hand */
    count: (n: number, of: number) => `${n} of ${of}`,
  },
  /** #632: Show me where's trail, when it can't go all the way: what stops it, and what to do about it */
  trail: {
    stops: 'The path stops here',
    hidden: "Bloombot can't get any further this way yet. The card at the top says what to do next.",
    water: "The water's too deep to wade here. Bloombot learns to hover over water at the fountain later on.",
    level: "That's up on a roof, and Bloombot can't get up there from here yet. The card at the top says what to do next.",
    blocked: 'Something is in the way. Walk a little closer and press Show me where again.',
    /** a shut way in that bloombot can open already */
    openNow: 'Walk up close: Bloombot can open the way now.',
  },
  gauges: {
    energy: 'Energy',
    water: 'Water',
    low: (what: string) => `${what} is running low`,
  },
  refused: {
    backpackFull: 'Backpack full',
    tooFar: 'Too far: walk closer',
    needs: (what: string) => `Needs ${what}`,
  },
  /** #782: decorating, from the fountain's first step */
  decor: {
    /** the first decoration, a gift: what it is, then how to put it down (the key named) */
    gift: (icon: string, name: string) =>
      `${icon} A gift for the house: ${name}<small>Press {buildMenu} and the build menu opens right on the gift. Set the piece down on green ground by the house, as many as you like: they’re free.</small>`,
    /** #852: a piece for the room, given with a level of the house ("the cottage") */
    houseGift: (icon: string, name: string, house: string) =>
      `${icon} Something for the ${house}: ${name}<small>Press {buildMenu} and the build menu opens right on the gift. Set the piece down inside, or anywhere you like; they’re free.</small>`,
    /** #852: a piece for the room, handed over by a Keeper as they wake */
    keeperGift: (icon: string, name: string, keeper: string) =>
      `${icon} ${keeper} gave you a ${String(name).toLowerCase()}<small>Press {buildMenu} and the build menu opens right on the gift. Put down as many as you like: they’re free.</small>`,
    /** #852: several at once (a save already past them): one toast names them all */
    gifts: (list: readonly string[] | string) => {
      const names = [list].flat().map(String);
      return `🏡 New things for the house: ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]}<small>Press {buildMenu} to find them in the build menu, marked New. They’re free to place.</small>`;
    },
  },
  /** #782: the house grows */
  house: {
    /** the fountain's first step: the house can be mended now */
    canMend: "🏡 The maker's old shed in the park can be mended now<small>Walk up to the front wall, beside the door, and press {interact} to see what the shed needs.</small>",
    /** Go home (the Home's gift): Bloombot is on its doorstep */
    home: '🏡 Home again<small>Bloombot is on its own doorstep.</small>',
    /** a level reached: its name, what it brings, and that there is an inside to go into */
    grew: (name: string, gives: string, decor: number, first = false, goHome = false) =>
      `🏡 Bloombot’s house is a ${String(name).toLowerCase()} now<small>${first ? 'Walk up to the door and press {interact} to go inside. ' : ''}${gives}, and room inside for ${decor} decorations.${goHome ? ' Press {menu} and choose Go home.' : ''}</small>`,
    /** #862: decorations the house's new rooms had no free floor for (they are back in the build menu) */
    handedBack: (list: readonly string[] | string) => {
      const names = [list].flat();
      return `🏡 ${names.length === 1 ? `Your ${String(names[0]).toLowerCase()} was` : `${names.length} of your decorations were`} in the way of the house’s new furniture<small>${names.length === 1 ? 'It’s' : `${names.join(', ')}: they’re`} back in your build menu, ready to put down again.</small>`;
    },
    /** what a level brings, as one line ("A bed, a storage chest, a radio by the window") */
    gives: (gives: readonly string[] | string) => [gives].flat().map((g, i) => (i ? g[0].toLowerCase() + g.slice(1) : g)).join(', '),
  },
  toasts: {
    controlsReset: 'The controls changed in this update, so your own keys are back to the defaults.',
    saved: 'Saved',
    padLost: 'The controller was disconnected',
    noRequests: 'No requests to pin yet',
  },
};

/** E22.12: one plain line under the loading bar, from these twenty. `{pulse}` and the like become the player's own keys (Loading.ts). */
export const TIPS: readonly string[] = [
  'Glowing crates contain Scrap. Look for the salvage prompt when you get close.',
  'The words at the bottom of the screen show what {interact} will do right now.',
  'Press {pulse} on dead ground to turn it green.',
  'Press {pulse} on green ground again and it bursts into flower.',
  'Press {backpack} to open your backpack: what you carry, your requests and your journal.',
  'Press {map} to see every place you have woken.',
  'Running low on Charge? Stand still by the fountain for a moment and it fills up again.',
  'When your Charge runs low, press {eat} for a snack.',
  'Choose a request in your backpack and it stays at the top of the screen.',
  'Press {buildMenu} to open the build menu: machines, storage and decorations.',
  'While you build, press {rotate} to turn a piece before you put it down.',
  'Each place has a landmark to wake. Its Keeper will tell you what it needs.',
  'Wake the old drone on the lamp in the park. It follows Bloombot and helps turn the ground green.',
  'Hold {interact} beside a glinting pile to dig out what is inside.',
  'The game pauses while the menu or the backpack is open.',
  'Every key and button can be changed in Settings.',
  'Settings can make the text bigger and the colours stronger.',
  'Photo mode is in the menu.',
  'Wake a landmark and the places next to it come into view.',
  'There is no rush: the island waits for you.',
];
