// #984: what a story scene sounds like besides its words: a short designed sting as it opens, and for the big
// scenes a piece of the score.
//
// The score is one piece at a time (docs/audio/AUDIO_DIRECTION.md, rule 4), and it stays that way: a scene never
// lays a second piece over the one playing. It asks the MusicDirector for one of the game's own pieces (the same
// human-performed recordings, already in the build), which fades in over whatever was playing and then plays
// through as any piece does. So the scene's music is the game's music, chosen for the moment.

/** The stings (designed in Sfx, the mallet-and-pad palette). */
export type StingId =
  /** a journal page is found: three soft notes, like a page turning over */
  | 'page'
  /** a Keeper wakes: a small rising phrase, a light coming on */
  | 'wake'
  /** a Keeper becomes a friend: a warm chord that settles */
  | 'friends'
  /** something big happens in front of them (water returns, the garden climbs): a phrase that opens upward */
  | 'wonder'
  /** the fog's story: two low notes falling, and air */
  | 'hush';

export const STING_IDS: readonly StingId[] = ['page', 'wake', 'friends', 'wonder', 'hush'];

/** The pieces a scene can ask for (ids in src/audio/MusicDirector.ts MUSIC). */
export const SCENE_PIECES = {
  /** the intro, and anything told quietly: a short, still harp sarabande */
  still: 'music/bach-sarabande-harp',
  /** water coming back, a garden climbing: warm, flowing harp */
  wonder: 'music/tournier-calme-harp',
  /** the fog's story: a slow, hushed quartet adagio */
  fog: 'music/haydn-lark-adagio-quartet',
  /** a Keeper who is a friend now: a songful piano */
  friends: 'music/schubert-andante-piano',
  /** the Great Bloom: the warmest and most hopeful piece in the game */
  bloom: 'music/dvorak-romanza-quartet',
} as const;

export interface SceneSound {
  sting?: StingId;
  /** the piece to play under the scene (an id in MUSIC) */
  music?: string;
}

/** Scenes that have their own sound, by id (the rest go by what triggers them). */
export const SCENE_SOUND: Record<string, SceneSound> = {
  // #980's intro: the painted panels, then the boat over the sea. One quiet harp piece under both (it plays on from
  // the panels into the world, never starting again), and his voice over it
  'intro-panels': { music: SCENE_PIECES.still },
  'intro-world': { music: SCENE_PIECES.still },
  // his pages and notes are his voice: nothing over them
  'first-page': {},
  'the-drawing': {},
  // Tide mumbling in their sleep: only Tide's own sound
  'tide-asleep': {},
  'fog-dry-basin': { sting: 'hush', music: SCENE_PIECES.fog },
  'fog-basin-fills': { sting: 'wonder', music: SCENE_PIECES.wonder },
  'broken-bridge': {},
  'great-bloom': { sting: 'wonder', music: SCENE_PIECES.bloom },
};

/** The trigger of a scene, as far as its sound goes (story/SceneTypes SceneTrigger, by shape). */
export interface SoundTrigger {
  on: string;
  step?: number;
}

/** What a scene sounds like: its own entry, or what its trigger gives every scene of its kind. */
export function sceneSound(scene: { id: string; trigger: SoundTrigger }): SceneSound {
  const own = SCENE_SOUND[scene.id];
  if (own) return own;
  switch (scene.trigger.on) {
    case 'keeper.woke':
      return { sting: 'wake' };
    case 'keeper.friend':
      return { sting: 'friends', music: SCENE_PIECES.friends };
    case 'landmark.woke':
      return { sting: 'wonder' };
    case 'fountain.step':
      return { sting: 'wonder', music: SCENE_PIECES.wonder };
    default:
      return {};
  }
}
