/**
 * Story epic #971, #976: the data a conversation scene is made of, in the approved script's own shape
 * (`docs/story/script.md`, "How to read a scene"). Scenes are data: a content ticket adds a `SceneDef` to
 * `src/data/scenes.ts` and nothing else.
 *
 * - A scene has a **trigger** (what makes it play) and an **in frame** (who and what the camera shows), then its
 *   steps in order.
 * - Keepers speak in words (`say`). Bloombot never does: its part is a sound and a gesture (`act`).
 * - A **reply** shows two or three short choices. Bloombot acts the pick out and the Keeper answers it straight
 *   away. A later scene with that Keeper plays the matching **later** line (`callback`). Replies change words only.
 * - Text may hold `{interact}`, `{pulse}`, `{buildMenu}`, `{map}`, `{eat}` (the player's own key or button) and
 *   `{gift}` (filled in when a Keeper wakes; always the plural, counted form, see `giftWords`).
 *
 * Three small interfaces let the sibling tickets plug in without touching the runner:
 * - `SceneMemory` (#977): which scenes played, which reply was picked, a scene still to play after a reload.
 * - `ScenePerformer` (#978): Bloombot's chirps and gestures, a Keeper's pose and facing.
 * - the gate (`SceneGate` in SceneRunner): never in the middle of something.
 */

/**
 * Who can be in a scene: Bloombot, or a Keeper by its id (`pylon`, `tally`, … as in data/oldcity KEEPERS), or
 * `guide` (#982): in a scene with a `guide` list, the first of those Keepers Bloombot woke (`vars.guide`, picked when
 * the scene triggers). `castScene` puts the real id in its place before the scene plays.
 */
export type ActorId = 'bloombot' | KeeperActor;

/** #982: the stand-in for a scene's guide Keeper (see `SceneDef.guide`). */
export const GUIDE = 'guide';
/** A Keeper's id (kept a string so a content ticket never has to touch this file to add one). */
export type KeeperActor = string;

/** Who a line of words belongs to: a Keeper, or the maker (narration, his pages and notes, read aloud). */
export type Speaker = KeeperActor | 'maker';

/** Bloombot's sounds: one small set every scene draws from (script, "Bloombot's sounds"). #978 plays them. */
export type ChirpName =
  /** two quick notes going up: greeting, pleased */
  | 'hello'
  /** one note that bends up at the end */
  | 'question'
  /** a quick run of notes: delight or pride */
  | 'trill'
  /** low and round: comfort, sympathy, "I'm here" */
  | 'coo'
  /** a wobble down: unsure, sorry, a bit scared */
  | 'warble'
  /** one slow low note, eyes half shut */
  | 'sleepy'
  /** a short firm beep: ready, set on it (#978) */
  | 'determined'
  /** a gasp of a beep (scene 33) */
  | 'gasp'
  /** puffs, out of breath (scene 49) */
  | 'puff';

export const CHIRPS: readonly ChirpName[] = ['hello', 'question', 'trill', 'coo', 'warble', 'sleepy', 'determined', 'gasp', 'puff'];

/**
 * Gestures (script, "Bloombot's gestures"), plus the few a Keeper needs. #978 owns how each one looks; a gesture
 * an actor has no animation for is skipped, never an error.
 */
export type GestureName =
  | 'nod'
  | 'shake'
  | 'tilt'
  /** looks at `at` */
  | 'look'
  /** arm out, head turned the same way, toward `at` */
  | 'point'
  | 'wave'
  | 'hop'
  | 'shrug'
  | 'sit'
  | 'pat'
  /** holds out `item` (or both arms, to take something) */
  | 'holdOut'
  | 'leanIn'
  | 'stepBack'
  | 'bow'
  /** hugs `item` (a keepsake) or `at` */
  | 'hug'
  /** stands very still (listening) */
  | 'still'
  /** turns on the spot to face `at` (or all the way round with no `at`) */
  | 'turn'
  // #978's further gestures, for the script's other scenes
  | 'offerHand'
  | 'crouch'
  | 'holdUp'
  | 'heave'
  | 'tap'
  | 'peek'
  | 'pushAway'
  | 'takeHands'
  | 'freeze'
  /** looks down at itself (its own hands, the top of its head) */
  | 'lookSelf'
  | 'droop'
  /** #981: lifts the lid off `item` (the terrarium) and sets it down beside it */
  | 'lidOff'
  /** #981: holding `item` (the orrery) out in front, flicks its top round with one finger and watches it spin */
  | 'spin'
  // #982: Bloombot showing off a move the fountain just taught it (it really moves, and ends standing)
  /** lifts off, bobs in the air a moment, wobbles and drops back down (the pump turns) */
  | 'float'
  /** hovers out over the water at `at` and back, hopping on landing */
  | 'hoverOut'
  /** climbs halfway up the lamp post at `at`, looks out, and climbs down */
  | 'climbPost'
  /** hops off where it stands toward `at` and drifts a little way, arms out, before landing */
  | 'glideHop'
  /** walks a few steps toward `at` */
  | 'walkToward'
  /** #981: walks up beside a spot, the way round if it must (over to the plaza's flower) */
  | 'walkUp';

export const GESTURES: readonly GestureName[] = ['nod', 'shake', 'tilt', 'look', 'point', 'wave', 'hop', 'shrug', 'sit', 'pat', 'holdOut', 'leanIn', 'stepBack', 'bow', 'hug', 'still', 'turn', 'offerHand', 'crouch', 'holdUp', 'heave', 'tap', 'peek', 'pushAway', 'takeHands', 'freeze', 'lookSelf', 'droop', 'lidOff', 'spin', 'float', 'hoverOut', 'climbPost', 'glideHop', 'walkToward', 'walkUp'];

/** #982: the gestures that move Bloombot from where it stands (the scene's moves, never a Keeper's) */
export const MOVES: readonly GestureName[] = ['float', 'hoverOut', 'climbPost', 'glideHop', 'walkToward', 'walkUp'];

/** Bloombot's eyes: curved up when happy, drooping when sleepy (the battery mood still wins when low). */
export type Eyes = 'happy' | 'sleepy' | 'worried';

/** Something to look or point at: an actor, a named spot in the scene's place, or a ground cell. */
export type LookAt = ActorId | { spot: string } | { x: number; z: number };

export interface Gesture {
  name: GestureName;
  at?: LookAt;
  /** an item id, for holdOut / hug (a keepsake, a page) */
  item?: string;
  /**
   * #981: walkUp: the square to stand on beside `at` (left out: the open side nearest Bloombot). Fern's friends scene
   * has Bloombot on the cold frame's east side, so the frame is never between it and the camera
   */
  stand?: LookAt;
  /**
   * #981: sit: onto a seat this high (world units) at `at` (a point: the kerb by Atlas, the bench), walking to `stand`
   * first and sitting back onto it, facing away from it; left out, it sits on the ground where it stands. A Keeper
   * sitting at a point sits there on a bench seat (Atlas, scene 52).
   */
  seat?: number;
}

/**
 * One beat of acting: an optional sound and gestures played in order. `note` keeps the script's stage direction
 * word for word (it is never shown to the player: Bloombot has no words; it is there for #978 and reviewers).
 */
export interface Act {
  chirp?: ChirpName;
  /** how many times the chirp plays ("two quick chirps"); 1 when left out */
  times?: number;
  gestures?: Gesture[];
  eyes?: Eyes;
  note?: string;
  /**
   * #982: an animal comes to Bloombot for the beat (the sparrow that lands on its head in scene 5, the hedgehog at the
   * broken bridge), the resting visitors' own animals: `kind` a visitor id (data/wildlife), `perch` where it settles,
   * `seconds` how long it stays before it goes again; `from` the way it comes (`side`: along beside Bloombot, as on a
   * river bank; `behind`: from behind it, so a passer-by goes on ahead of it, across the mended bridge).
   * #981: `count` animals come at once (side by side); `beat: 'arrive'` ends the beat as they land, so they stay on
   * while the scene goes on (the butterflies Tally counts, the swallows at the tram stop). Any actor's act may bring
   * one: the animal always comes to Bloombot. Look or point at them with { spot: 'visitors' }.
   */
  visitor?: { kind: string; perch: string; seconds: number; from?: 'side' | 'behind'; count?: number; beat?: 'arrive' };
}

interface StepBase {
  /** unique inside its scene: replies are remembered by it, and tests and saves name steps by it */
  id: string;
  /** ° in the script: the line is already in the game word for word */
  existing?: boolean;
  /** #982: plays only when this Keeper is the scene's guide (the script's one-row-per-Keeper tables) */
  for?: KeeperActor;
}

/**
 * A line of words, shown with the speaker's name. #982: the maker's words (`speaker: 'maker'`) show as a page in his
 * hand, never with a name: he is never seen, only his writing.
 */
export interface SayStep extends StepBase {
  kind: 'say';
  speaker: Speaker;
  text: string;
  /** #982: the heading on the maker's page or note ("Start with the park") */
  title?: string;
  /** #982: the journal page this line is (data/journal): its text there is this text, word for word (a test checks) */
  page?: string;
  /** the script's (sleepy), (shouting down the empty street): how it is said, shown small beside the name */
  manner?: string;
  /** what the speaker does as they say it (a Keeper's pose or facing, #978) */
  act?: Act;
  /** #981: the camera eases to show this for the line (the Rooftop Core behind Gable as they say how to wake it), then
   * goes back to the scene's frame on the next beat, as an act's shot does */
  shot?: BeatShot;
  /** the maker's recording number (V01–V33): the line is said aloud as it shows (`SceneVoice` plays it) */
  voice?: string;
  /** #981: something in the world happens as the line is said (the plaza's flower starts to open), as ActStep.cue */
  cue?: string;
  /**
   * #980: narration, said over the picture (the intro). It shows as subtitles at the bottom of the screen, a couple of
   * lines at a time, each on screen for its share of the recording's real length, and the scene moves on by itself
   * when the recording ends. A press moves on to the next line at once.
   */
  narrated?: boolean;
  /** #980: the painted panel on screen while this is said (the script's panel number, 1–4) */
  panel?: number;
  /** #980: things that happen in the world while this is said (a narrated line only), in order */
  cues?: LineCue[];
}

/**
 * #980: a world cue inside a narrated line. `at` is the words it happens on, copied from the line ("It's all dry"):
 * it plays as he reaches them, placed by where they come in the line and the recording's real length. Left out: as
 * the line starts.
 */
export interface LineCue {
  cue: string;
  at?: string;
}

/**
 * #980: the maker's recorded lines (audio/Narration plays them). The runner starts a line's recording and reads how
 * far through it is, so subtitles keep the recording's own time and never a table's.
 */
export interface SceneVoice {
  /** starts a recording (and stops any other) */
  play(id: string): void;
  stop(): void;
  /**
   * the recording asked for last: `at` seconds in, and its real `length` once the file has said how long it is
   * (undefined while it loads). `ended`: it has played out. Undefined: nothing was asked for, or it has no recording
   */
  state(): { id: string; at: number; length?: number; ended: boolean } | undefined;
}

/** A beat with no words: Bloombot (or a Keeper) acts something out. */
export interface ActStep extends StepBase {
  kind: 'act';
  actor: ActorId;
  act: Act;
  /** #982: the camera eases to show this for the beat, then goes back to the scene's frame on the next one */
  shot?: BeatShot;
  /**
   * #982: something in the world happens on this beat (the basin filling, ivy climbing the lamp posts): the game
   * plays it as the beat starts. The change itself comes from the game's state, so a skipped scene still leaves the
   * world as it should be; the cue only shows it happening (again, in a replay).
   */
  cue?: string;
  /** #980: the beat lasts at least this long, seconds (a shot with no words: the boat coming in over the sea) */
  seconds?: number;
}

/**
 * #982: a camera beat. `look` is kept in view beside Bloombot (or, `wide`, the camera pulls well back over it: the
 * whole basin, the island's far side). `alone`: frame only the spot, not the speakers (a look along the causeway).
 */
export interface BeatShot {
  look: LookAt;
  wide?: boolean;
  alone?: boolean;
  /** how long the beat holds the shot at least, seconds (SCENE_TIMING.shotMin when left out) */
  seconds?: number;
  /** a shot of a spot alone: this much closer than the camera's farthest view (the ivy on a lamp post in scene 38, the window across the bay in 53); outdoors the farthest view is a long way out, so a scene's usual two-shot is about 14 */
  closer?: number;
  /** a shot of a spot alone: the side the camera looks from, as a bearing from the spot (degrees: 0 south, 90 east,
   * 180 north, 270 west); behind Bloombot when left out. The climb in scene 38 is seen from the side, so Bloombot
   * doesn't hide the post. */
  from?: number;
  /**
   * a close shot of a move (the climb in scene 38, the float in 23, the glide in 39): the camera comes down to the
   * mover's height and close in, on a longer lens, so the move shows against what is behind it
   */
  close?: {
    /** the camera's tilt over level, degrees (low: about the mover's height) */
    pitch: number;
    /** the lens, degrees from top to bottom of the view (narrower than the usual view: what is in frame fills more of it) */
    lens: number;
    /** how high over the ground the camera looks, at the spot (the middle of what it frames) */
    height: number;
    /** it stays on Bloombot through the move (left out: it holds on the spot) */
    follow?: boolean;
  };
}

/** One reply the player can pick (two or three per reply, plain short words). */
export interface ReplyChoice {
  /** remembered by this id (#977), so its wording can change without losing old saves' picks */
  id: string;
  /** the words on the button */
  label: string;
  /** Bloombot acts the pick out (no words, ever) */
  act: Act;
  /** the Keeper's answer, straight away */
  answer: SayStep[];
  /** the matching line a later scene plays (that scene has a `callback` step pointing back here) */
  later?: { scene: string; speaker: Speaker; text: string; /** #981: how the speaker says it (an animal it brings) */ act?: Act };
}

/** The player picks one of two or three replies. */
export interface ReplyStep extends StepBase {
  kind: 'reply';
  choices: ReplyChoice[];
}

/**
 * "(Reply line here if the player chose …)": plays the `later` line of whichever choice was picked at
 * `from.reply` in `from.scene`, if that choice's later line belongs to this scene. Nothing plays when no reply was
 * picked (the earlier scene was skipped, or the save is older than replies).
 */
export interface CallbackStep extends StepBase {
  kind: 'callback';
  from: { scene: string; reply: string };
}

export type SceneStep = SayStep | ActStep | ReplyStep | CallbackStep;

/**
 * What makes a scene play. A scene that triggers while the game is in the middle of something waits (see the gate)
 * and plays as soon as it can.
 */
export type SceneTrigger =
  /** a sleeping Keeper is handed five of the same thing and wakes (`{gift}` is filled in) */
  | { on: 'keeper.woke'; keeper: KeeperActor }
  /** the last patch of a Keeper's ground turns green (its second request done) */
  | { on: 'keeper.patch'; keeper: KeeperActor }
  /** a Keeper's landmark wakes */
  | { on: 'landmark.woke'; keeper: KeeperActor }
  /** the third gift a Keeper likes */
  | { on: 'keeper.friend'; keeper: KeeperActor }
  /** a fountain step is reached (1 = water returns … 5 = the Great Bloom) */
  | { on: 'fountain.step'; step: number }
  /** a journal page is read */
  | { on: 'page.read'; page: string }
  /**
   * Bloombot comes within `tiles` of a Keeper (or a ground cell). `asleep: true` only while that Keeper still
   * sleeps (scene 4a, Tide talking in their sleep). #982: with `w` and `d`, the cell is a box's corner and `tiles`
   * counts from the box's edge (inside it counts as there): Bloombot first reaches the rim of Cistern Basin's bowl.
   */
  | { on: 'near'; keeper?: KeeperActor; x?: number; z?: number; w?: number; d?: number; tiles: number; asleep?: boolean }
  /** #982: another scene ended (played to its end or skipped): "straight after scene 27" */
  | { on: 'scene.ended'; scene: string }
  /** started by code (the intro, tests) */
  | { on: 'manual' };

/** Who and what the camera shows. */
export interface SceneFrame {
  /** everyone the camera keeps in frame (Bloombot and the Keeper, usually) */
  actors: ActorId[];
  /** something else kept in view behind them if it fits (the landmark up the street) */
  look?: LookAt;
  /** the script's "in frame" note, word for word (for reviewers; never shown) */
  note?: string;
  /**
   * #981: where a patch or landmark scene meets, if not round Bloombot: the Keeper hurries to this spot instead (the
   * plaza's flower, which Tock is bent over in scene 30), and the scene plays there once Bloombot is near it
   */
  meet?: { spot: string };
  /**
   * #981: the square the Keeper stands on for a scene that meets at a spot (left out: the square beside the spot
   * across from Bloombot). Fern on the lawn below the Great Greenhouse: beside Bloombot, the greenhouse behind them both
   */
  meetKeeper?: { spot: string };
  /**
   * #981: the scene plays at dusk or after dark (script 46: Vega's glow-worms light up in the grass then). Triggered in
   * daylight, it waits for the evening; a replay from the journal doesn't wait.
   */
  dusk?: boolean;
}

export interface SceneDef {
  /** stable id, e.g. `meet-pylon`: saves remember scenes by it */
  id: string;
  /** the script's scene number ("7", "4a") */
  num: string;
  title: string;
  trigger: SceneTrigger;
  frame: SceneFrame;
  steps: SceneStep[];
  /**
   * #982: the scene's guide is the first of these Keepers Bloombot woke (`vars.guide`, picked when it triggers). The
   * frame, acts and looks say `guide`; a line with `for` plays only for its Keeper.
   */
  guide?: KeeperActor[];
  /**
   * #982: the scene's Keepers come to the fountain for it. `walkUp`: the guide walks up from the edge of the park on
   * its own side and stands beside the fountain; `ring`: every Keeper in the frame stands in a ring round it. They
   * walk home after.
   */
  gather?: 'walkUp' | 'ring';
  /**
   * #980: part of the intro (the painted panels, the boat's arrival). A press moves on to the next line; a held press
   * skips the whole intro and goes straight to the first page (app/StoryScenes). The camera is the shots' own.
   */
  intro?: boolean;
}

/** Words the game fills in at play time (`{gift}`), besides the player's keys. */
export type SceneVars = Record<string, string>;

/**
 * #977 owns this: which scenes have played, which reply was picked, and a scene that was triggered (or started) but
 * not finished, so a reload plays it again. `SceneRunner` ships an in-memory version (`MemorySceneMemory`).
 */
export interface SceneMemory {
  hasPlayed(sceneId: string): boolean;
  /** the scene ran to its end or was skipped: it never plays again from its trigger */
  markPlayed(sceneId: string): void;
  recordReply(sceneId: string, replyId: string, choiceId: string): void;
  /** the choice id picked at a reply, if any */
  reply(sceneId: string, replyId: string): string | undefined;
  /** a scene waiting to play (triggered, or cut off by a quit or reload), with the words it fills in */
  queue(sceneId: string, vars: SceneVars): void;
  /** scenes waiting, oldest first */
  pending(): { id: string; vars: SceneVars }[];
  dequeue(sceneId: string): void;
}

/**
 * #978 owns this: plays a chirp and gestures, and settles the actors for a scene (facing each other) and after it.
 * `perform` returns how long the beat takes, in seconds (the runner waits that long before moving on by itself,
 * unless the player moves on first). `stop` cuts anything still playing (a skip).
 */
export interface ScenePerformer {
  begin?(scene: SceneDef): void;
  perform(actor: ActorId, act: Act): number;
  /**
   * #981: Bloombot is still on its way somewhere for an act (walking over to the cold frame): the act holds on until it
   * gets there (up to SCENE_TIMING.walkMore longer), so the next line is never said with it still a way off
   */
  moving?(): boolean;
  /**
   * a line is said (a Keeper's voice sound plays once, never under Bloombot's). #984: `line` is the line itself
   * (its words with the game's fill-ins, how it is said, the maker's recording), for the sound that goes with it
   */
  said?(speaker: Speaker, line?: SayStep): void;
  /**
   * #984: the line being said is over (the player moved on to the next beat, or the scene ended or was skipped):
   * whatever was still sounding for it stops, so nothing plays over the next line
   */
  hush?(): void;
  stop?(): void;
  end?(scene: SceneDef): void;
}

/** `{gift}`: the plural, counted form of a material, as the script's table gives it ("Five {gift}"). */
export const GIFT_WORDS: Record<string, string> = {
  scrap: 'pieces of Scrap',
  seeds: 'Seeds',
  copper: 'bits of Copper',
  timber: 'lengths of Timber',
  glass: 'panes of Glass',
  clay: 'lumps of Clay',
  gears: 'Gears',
  sunstone: 'pieces of Sunstone',
  steel: 'bars of Steel',
  stone: 'blocks of Stone',
  sand: 'handfuls of Sand',
  biomass: 'bunches of Greens',
  compost: 'scoops of Compost',
  fertiliser: 'bags of Fertiliser',
};

/** `{gift}` for a material id; any other material reads as its backpack name (`name`). */
export function giftWords(material: string, name?: string): string {
  return GIFT_WORDS[material] ?? name ?? material;
}
