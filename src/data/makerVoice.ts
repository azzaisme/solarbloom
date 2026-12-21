// #984: the maker's voice. He reads every journal page aloud when it's found (and again from the Journal), and his
// four notes in the park. The recordings are numbered as the script numbers them (docs/story/script.md, "Voice: the
// maker" · V01–V33); the words of each are in assets/raw/audio/voice/maker-take1/lines.txt, and
// tests/maker-voice.test.ts keeps every page's text the same as its recording, word for word.
//
// V01–V06 (the intro's narration) and V07 (the first page, read at the jetty) belong to the intro (#980): they come
// from its own take (assets/raw/audio/voice/maker/), and the Journal reads V07 from it when the first page is read
// again. In a scene, the maker's lines are played by the runner's voice (#980's Narration); this is the Journal's.
// A line with no recording in the build is simply silent, so a scene can name one before it exists.

import { FIRST_PAGE } from './journal';

/** The recording each journal page is read with (the first page's, V07, comes with the intro). */
export const PAGE_VOICE: Record<string, string> = {
  [FIRST_PAGE]: 'V07',
  'p-park-2': 'V08',
  'p-mastRow-1': 'V09',
  'p-mastRow-2': 'V10',
  'p-oldMarket-1': 'V11',
  'p-oldMarket-2': 'V12',
  'p-saltwind-1': 'V13',
  'p-saltwind-2': 'V14',
  'p-elderGrove-1': 'V15',
  'p-elderGrove-2': 'V16',
  'p-cistern-1': 'V17',
  'p-cistern-2': 'V18',
  'p-clockPlaza-1': 'V19',
  'p-clockPlaza-2': 'V20',
  'p-terraces-1': 'V21',
  'p-terraces-2': 'V22',
  'p-glasshouse-1': 'V23',
  'p-glasshouse-2': 'V24',
  'p-observatory-1': 'V25',
  'p-observatory-2': 'V26',
  'p-spireHeights-1': 'V27',
  'p-spireHeights-2': 'V28',
  'p-bloom': 'V29',
};

export type ParkNoteId = 'fountain' | 'fountainAwake' | 'workbench' | 'shed';

/**
 * His four notes in the park (script section 4 and scene 6), in his handwriting and read aloud. `text` is what the
 * note shows; `spoken` is set where his voice says something else: on the fountain's tag the note names the key
 * ("Press {interact} beside the fountain…") and he says "Stand beside the fountain…" (approved by the owner).
 */
export const PARK_NOTES: Record<ParkNoteId, { voice: string; title: string; text: string; spoken?: string }> = {
  fountain: {
    voice: 'V30',
    title: 'His tag on the fountain',
    text: "This is the park's fountain, and it's been dry for years. To mend it, bring Scrap for the broken pipes and Seeds for the flower beds round the rim. You'll dig both out of the glinting piles of rubble and broken flower pots around the park. Press {interact} beside the fountain to see how many it needs and to hand them in. Then wake up the dead ground all around it until it's green, and the water will run again.",
    spoken:
      "This is the park's fountain, and it's been dry for years. To mend it, bring Scrap for the broken pipes and Seeds for the flower beds round the rim. You'll dig both out of the glinting piles of rubble and broken flower pots around the park. Stand beside the fountain to see how many it needs and to hand them in. Then wake up the dead ground all around it until it's green, and the water will run again.",
  },
  fountainAwake: {
    voice: 'V31',
    title: 'His tag on the fountain, turned over',
    text: "You did it, little one, the fountain's running! Now, past the dead hedges around the park you'll find my old friends, the Keepers. They're robots who used to look after this city, one for each part of it. They'll be asleep at their posts by now, and stiff as old gates. Follow the lights past the hedges, stand close to a sleeping robot and give it a pulse, and it'll tell you what it needs to wake up.",
  },
  workbench: {
    voice: 'V32',
    title: 'His note on the workbench',
    text: "This is my workbench, for making the things you can't dig up. Once the fountain's running, look for sandy dig spots on the beach. Dig Sand out of them, bring it here, and you can turn it into Glass. Mind your fingers.",
  },
  shed: {
    voice: 'V33',
    title: 'His note on the shed door',
    text: "This is my old shed. I slept in here when I worked late, which was most nights. If you patch it up with Scrap from the rubble piles, and Timber from the driftwood piles down on the beach, you'll have a roof over your head and somewhere to sleep at night.",
  },
};

/** Every recording this ticket ships: V08–V33 (V24 as its two takes). */
export const MAKER_LINES: readonly string[] = [...Array.from({ length: 26 }, (_, i) => `V${String(i + 8).padStart(2, '0')}`)];

/**
 * A line recorded as more than one take, and the silence between them (seconds). V24, the bridge he never finished:
 * "Finish it before winter." Then a pause, and older, slower: "Next winter, then."
 */
export const MAKER_TAKES: Record<string, { takes: string[]; gap: number }> = {
  V24: { takes: ['V24a', 'V24b'], gap: 1.6 },
};

/** The audio assets a recording plays, in order (ids under assets/audio), and the pause between them. */
export function makerClips(line: string): { clips: string[]; gap: number } {
  const t = MAKER_TAKES[line];
  return { clips: (t?.takes ?? [line]).map((c) => `voice/maker/${c}`), gap: t?.gap ?? 0 };
}

/** The recording a journal page is read with, if it has one. */
export function pageVoice(page: string): string | undefined {
  const note = noteOf(page);
  return note ? PARK_NOTES[note].voice : PAGE_VOICE[page];
}

/** His notes in the park, in the order they're met: the fountain's tag (and its back, once it wakes), the workbench, the shed. */
export const NOTE_IDS: readonly ParkNoteId[] = ['fountain', 'fountainAwake', 'workbench', 'shed'];

/** A note's id in the Journal ("note:workbench"), beside the pages' own ids. */
export function noteKey(id: ParkNoteId): string {
  return `note:${id}`;
}

/** The note a Journal id names, if it is one of his notes. */
export function noteOf(key: string): ParkNoteId | undefined {
  const id = key.startsWith('note:') ? (key.slice(5) as ParkNoteId) : undefined;
  return id && id in PARK_NOTES ? id : undefined;
}
