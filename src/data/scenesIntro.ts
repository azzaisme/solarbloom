// Story epic #971, #980: the intro, from New garden to the first page, as two scenes (shapes in
// src/story/SceneTypes.ts). Every word is the approved script's (docs/story/script.md, "The intro"), copied word for
// word; a test keeps them the same as the script and as the recording list (assets/raw/audio/voice/maker/lines.txt).
//
// 1. `intro-panels`: the four painted panels (#979), each with its narration (V01–V04).
// 2. `intro-world`: the camera in the real world: shots A–B (the island, the dead park, V05), C–D (the jetty,
//    Bloombot wakes, V06) and the start of E (Bloombot finds the page under its arm). When it ends the page is read,
//    which plays scene 3 (`first-page`, data/scenesMain: the page on screen, V07) and hands over control (shot F).
//
// The maker narrates; his words show as subtitles (`narrated`). What happens in the world on each beat is a cue
// (app/IntroWorld plays them). Scene ids are kept forever: saves remember scenes by them.

import { LANDING } from './oldcity';
import type { SceneDef } from '../story/SceneTypes';

/** The intro's two scenes, in order. A held press in either skips both and goes straight to the first page. */
export const INTRO_PANELS_ID = 'intro-panels';
export const INTRO_WORLD_ID = 'intro-world';

/** Where the in-world shots happen: ground cells (data/oldcity). */
export const INTRO_SPOTS = {
  /** out over the bay south-west of the jetty, where the boat comes in from (clear of the sandbar due south) */
  sea: { x: 2, z: 60 },
  /** the top of the beach: the stone steps up into the park (PARK_SET.ramps) */
  beachSteps: { x: 8, z: 14 },
  /** the dry fountain in the middle of the park (two cells square from 7, 7) */
  fountain: { x: 7, z: 7 },
  /** the beach just east of the jetty */
  beach: { x: 12, z: 44 },
  /**
   * where Bloombot stands once it has climbed out: on the jetty's planks, one tile in from the boat's side (the west
   * edge's tile is under the rope rail, whose posts stand at x ≈ 7.5: src/rendering/Bridges.ts JETTY_MODEL_POSTS)
   */
  ashore: { x: LANDING.jetty.x + 1, z: LANDING.jetty.z + 1 },
};

/** The world cues, in the order they play (app/IntroWorld). */
export const INTRO_CUES = {
  /** shot A: low over the sea, following the boat's lantern; the island ahead */
  sea: 'intro-sea',
  /** shot B: rising over Saltwind Beach and up the stone steps into the dead park; a sparrow at the dry fountain */
  park: 'intro-park',
  /** shot C: back down the beach to the jetty; the boat comes in */
  jetty: 'intro-jetty',
  /** the boat bumps against the jetty and stops; its lantern goes out */
  bump: 'intro-bump',
  /** shot D: close on Bloombot in the boat; its eyes flicker on */
  close: 'intro-close',
  /** Bloombot sits up and looks round */
  rise: 'intro-rise',
  /** Bloombot climbs onto the jetty */
  climb: 'intro-climb',
  /** shot E: close, over Bloombot's shoulder, as it finds the page */
  page: 'intro-page',
} as const;

/** Script part 1: the painted panels. */
export const INTRO_PANELS: SceneDef = {
  id: INTRO_PANELS_ID,
  num: '1',
  title: 'The painted panels',
  intro: true,
  trigger: { on: 'manual' },
  frame: {
    actors: [],
    note: "The maker tells it. His voice runs over four painted panels. His words show as subtitles at the bottom of the screen as he says them (the only text in the intro).",
  },
  steps: [
    {
      kind: 'say',
      id: 'city',
      speaker: 'maker',
      narrated: true,
      panel: 1,
      voice: 'V01',
      text: 'See that island? There used to be a city there, and it ran all night, every night, pumping water up out of the ground until the ground had none left.',
    },
    {
      kind: 'say',
      id: 'fog',
      speaker: 'maker',
      narrated: true,
      panel: 2,
      voice: 'V02',
      text: 'When the water ran out, a grey fog came up out of the dry basin in the middle of the city and settled in the streets. The people left a few at a time. The robots who looked after the city kept working until they fell asleep where they stood.',
    },
    {
      kind: 'say',
      id: 'workshop',
      speaker: 'maker',
      narrated: true,
      panel: 3,
      voice: 'V03',
      text: 'I left as well, after a while. The robots here always called me the maker, because I built them and mended them. I went back to my workshop across the bay on the mainland, and there I built one last little robot, and that robot is you.',
    },
    {
      kind: 'say',
      id: 'boat',
      speaker: 'maker',
      narrated: true,
      panel: 4,
      voice: 'V04',
      text: "The morning tide will carry your boat over to the island. I've tucked a note under your arm that tells you where to start, so don't lose it.",
    },
  ],
};

/** Script part 2: in the world, shots A to E. */
export const INTRO_WORLD: SceneDef = {
  id: INTRO_WORLD_ID,
  num: '2',
  title: 'The boat reaches the island',
  intro: true,
  trigger: { on: 'scene.ended', scene: INTRO_PANELS_ID },
  frame: {
    actors: ['bloombot'],
    look: INTRO_SPOTS.beachSteps,
    note: "The panels dissolve into the real game, in the same dawn colours. Bloombot's model, the jetty and the beach are the real ones. Nothing is drawn only for the intro except the panels.",
  },
  steps: [
    {
      kind: 'act',
      id: 'sea',
      actor: 'bloombot',
      cue: INTRO_CUES.sea,
      seconds: 4,
      act: { note: "Shot A. Low over the sea, fog on the water, following the boat's lantern. The fog thins ahead. The island's outline comes out of it." },
    },
    {
      kind: 'say',
      id: 'island',
      speaker: 'maker',
      narrated: true,
      voice: 'V05',
      text: "There's the island. It's all dry and dead now, and very quiet, but the ground there still remembers how to grow. You'll see.",
      // shot B as he says it: the dead orange-red ground, the dead hedges, the dry fountain; the sparrow finds no water
      cues: [{ cue: INTRO_CUES.park, at: "It's all dry" }],
    },
    {
      kind: 'act',
      id: 'landfall',
      actor: 'bloombot',
      cue: INTRO_CUES.jetty,
      seconds: 3.4,
      act: { note: 'Shot C. Back down the beach to the jetty. The boat comes in.' },
    },
    {
      kind: 'say',
      id: 'wake',
      speaker: 'maker',
      narrated: true,
      voice: 'V06',
      text: "Little one? Wake up. You've reached the island.",
      // the boat bumps against the jetty and stops, the lantern goes out; then close on Bloombot as its eyes come on
      cues: [{ cue: INTRO_CUES.bump }, { cue: INTRO_CUES.close, at: 'Wake up' }],
    },
    {
      kind: 'act',
      id: 'rise',
      actor: 'bloombot',
      cue: INTRO_CUES.rise,
      seconds: 4.4,
      act: {
        chirp: 'sleepy',
        eyes: 'sleepy',
        gestures: [
          { name: 'look', at: INTRO_SPOTS.sea },
          { name: 'look', at: INTRO_SPOTS.beach },
        ],
        note: 'Shot D. Eyes flicker on. Sleepy beep. Bloombot sits up, looks round at the sea, the beach and the fog.',
      },
    },
    {
      kind: 'act',
      id: 'ashore',
      actor: 'bloombot',
      cue: INTRO_CUES.climb,
      // long enough for the whole climb out (IntroWorld INTRO_CLIMB: two tries, a tumble, standing up)
      seconds: 5.6,
      act: { note: 'Then climbs onto the jetty: slides back once, gets over the side on the second try, tumbles onto the planks, stands up, arms out, and walks along to the middle.' },
    },
    {
      kind: 'act',
      id: 'notice',
      actor: 'bloombot',
      cue: INTRO_CUES.page,
      seconds: 2.6,
      act: {
        chirp: 'question',
        gestures: [{ name: 'tilt' }, { name: 'lookSelf' }],
        note: 'Shot E. Close, over Bloombot\'s shoulder. Bloombot notices the folded page under its arm. Question chirp, head tilt. Unfolds it. The page opens on screen and he reads it (scene 3).',
      },
    },
  ],
};

export const INTRO_SCENES: readonly SceneDef[] = [INTRO_PANELS, INTRO_WORLD];

/** Every recorded line the intro and the first page play, in order (fetched ahead so each starts on its cue). */
export const INTRO_VOICE = ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07'];

/**
 * Kept on this device (localStorage) once the intro has been seen or skipped: the title then asks before playing it
 * for another new garden.
 */
export const INTRO_SEEN_KEY = 'solarbloom.introSeen';

/** Is this one of the intro's scenes? */
export function isIntroScene(id: string | undefined): boolean {
  return id === INTRO_PANELS_ID || id === INTRO_WORLD_ID;
}
