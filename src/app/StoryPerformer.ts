import type { StoryActors } from './StoryActors';
import { REST } from '../data/rest';
import { ROOF_TOWER } from '../data/spireTowers';
import { keeperById, regionById } from '../core/OldCityLayout';
import { heldItemModel } from '../data/sceneItems';
import { CHIRPS, GESTURES, KEEPER_POSES, type ChirpId, type Cue, type GestureFace, type GestureId, type KeeperPoseId, type LookTarget } from '../data/storyGestures';

/**
 * #978 for #976: the scene runner's performer (`ScenePerformer` in src/story/SceneTypes.ts) over StoryActors. The
 * shapes below are that interface's, written out here so this file stands on its own (TypeScript matches them by
 * shape): a scene step's `Act` is a chirp (said `times` times), gestures in order and Bloombot's eyes.
 *
 * Names map onto the gesture set (src/data/storyGestures.ts): the script's list as the runner names it, 'still' is
 * Bloombot freezing to listen, 'turn' turns it to face something; any id in GESTURES works as well. A Keeper's
 * gestures are its scene poses (KEEPER_POSES); 'look' and 'turn' turn its head and body to something. A name an
 * actor has nothing for is skipped, never an error.
 */
export type PerformerLookAt = string | { spot: string } | { x: number; z: number };
export interface PerformerAct {
  chirp?: string;
  times?: number;
  gestures?: { name: string; at?: PerformerLookAt; item?: string; stand?: PerformerLookAt; seat?: number }[];
  eyes?: 'happy' | 'sleepy' | 'worried';
  note?: string;
  visitor?: { kind: string; perch: string; seconds: number; from?: 'side' | 'behind'; count?: number; beat?: 'arrive' };
}
export interface PerformerScene {
  frame: { actors: string[] };
}

/** #982: Bloombot's moves (SceneTypes.MOVES): they move it, through `moves`, never as a gesture */
/** #981: the Keeper whose towers 'towers' names */
const ROOF_KEEPER = 'atlas';

const MOVE_NAMES = new Set(['float', 'hoverOut', 'climbPost', 'glideHop', 'walkToward', 'walkUp']);

/** the runner's gesture names that aren't ids of the set, and the gesture each is */
const ALIASES: Record<string, GestureId> = { still: 'freeze', turn: 'look' };
/** the Keepers' gestures (the runner's names) and the pose each is */
const KEEPER_ALIASES: Record<string, KeeperPoseId> = { holdOut: 'give', hug: 'give', bow: 'nod', leanIn: 'tilt', point: 'point', crouch: 'bend' };
const EYES: Record<NonNullable<PerformerAct['eyes']>, GestureFace> = { happy: 'happy', sleepy: 'tired', worried: 'sad' };

/** how high up a landmark is looked at (metres above Bloombot's feet): its top half, a mast or a tower */
const LANDMARK_LOOK_UP = 3;

export class StoryPerformer {
  /** the Keepers in the scene now (the first one's region gives { spot: 'landmark' }) */
  private keepers: string[] = [];
  /**
   * `spot` finds a named spot in the scene's place, as the runner knows it (#976: `game.story.spot`, a ground cell);
   * 'landmark' is the scene's Keeper's region landmark, looked at up its height. A spot nobody can place is looked
   * at as the speaker.
   */
  constructor(
    private actors: StoryActors,
    private spot: (name: string) => { x: number; z: number; y?: number } | undefined = () => undefined,
    /**
     * #982: plays one of Bloombot's moves (SceneTypes.MOVES: float, hoverOut, climbPost, glideHop, walkToward) toward
     * `at`, really moving it; returns its seconds. Without one, a move is skipped like any gesture nobody animates.
     */
    private moves?: (name: string, at?: PerformerLookAt, stand?: PerformerLookAt, seat?: number) => number,
    /** #982: an animal comes to Bloombot for a beat (SceneTypes Act.visitor); returns the seconds it comes and stays */
    private visitor?: (v: NonNullable<PerformerAct['visitor']>) => number,
    /** #981: is Bloombot walking now (a scene's walk over to a spot) */
    private walking?: () => boolean,
  ) {}

  begin(scene: PerformerScene) {
    const keepers = scene.frame.actors.filter((a) => a !== 'bloombot');
    this.keepers = keepers;
    if (keepers.length) this.actors.begin(keepers);
  }

  /** A line is said: a Keeper talks (and Bloombot turns to it); the maker's lines leave everyone as they are. */
  said(speaker: string) {
    if (speaker === 'maker') return;
    this.actors.speak(speaker);
  }

  /** One beat. Returns its seconds (Bloombot's whole part, in order; a Keeper's pose). */
  /** #981: Bloombot still walking for an act (StoryMoves' walk over to a spot) */
  moving(): boolean {
    return !!this.walking?.();
  }

  perform(actor: string, act: PerformerAct): number {
    if (actor === 'bloombot') {
      const comes = act.visitor ? (this.visitor?.(act.visitor) ?? 0) : 0;
      if (comes) return Math.max(comes, this.actors.play(this.cues(act)));
      // #982: a move (it goes somewhere) plays by itself, its chirp and eyes with it
      const move = act.gestures?.find((g) => MOVE_NAMES.has(g.name) || (g.name === 'sit' && g.seat !== undefined));
      if (move) {
        // #981: sitting onto a seat (the kerb by Atlas, the old bench): the walk to its front and back onto it is the
        // move (it sits in the seat's pose there), with what it holds in its lap (the lift dial)
        const onto = move.name === 'sit';
        if (onto && move.item) {
          const model = heldItemModel(move.item);
          if (model) this.actors.holdItem(model);
        }
        const secs = this.moves?.(onto ? 'sitOn' : move.name, move.at, move.stand, move.seat) ?? 0;
        const rest = this.cues({ ...act, gestures: act.gestures!.filter((g) => g !== move) });
        // #981: what it does after the move (walking up to the cold frame, then tapping its pane) waits for the move
        const after = act.gestures!.indexOf(move) < act.gestures!.length - 1;
        if (after && rest.length && secs > 0) return this.actors.play([{ wait: secs }, ...rest]);
        return Math.max(secs, rest.length ? this.actors.play(rest) : 0);
      }
      return this.actors.play(this.cues(act));
    }
    // #981: a Keeper's line may bring an animal too (it comes to Bloombot, as ever)
    let longest = act.visitor ? (this.visitor?.(act.visitor) ?? 0) : 0;
    for (const g of act.gestures ?? []) {
      const at = g.at !== undefined ? this.target(g.at) : undefined;
      if (g.name === 'look' || g.name === 'turn') {
        if (at) this.actors.perform(actor, { at });
        // #981: a look with nowhere given is up at the sky, the head tipped right back (Vega waking)
        else if (g.name === 'look') longest = Math.max(longest, this.actors.perform(actor, { pose: 'lookUp' }));
        continue;
      }
      // #981: a Keeper sitting on a bench seat (Atlas on the old bench, scene 52)
      if (g.name === 'sit' && at && typeof at === 'object' && 'x' in at) {
        longest = Math.max(longest, this.actors.sitKeeper(actor, at, g.seat ?? REST.benchSeat));
        continue;
      }
      const pose = (g.name in KEEPER_POSES ? g.name : KEEPER_ALIASES[g.name]) as KeeperPoseId | undefined;
      // #971: a keepsake it gives is in its hands (one with no model of its own: empty hands, as before)
      const item = heldItemModel(g.item);
      if (pose) longest = Math.max(longest, this.actors.perform(actor, { pose, at, ...(item ? { item } : {}) }));
    }
    return longest;
  }

  /** A skip: Bloombot stops what it is doing (the scene goes on). */
  stop() {
    this.actors.stop();
  }

  end() {
    this.keepers = [];
    this.actors.end();
  }

  /** An Act as Bloombot's cues: the chirp with the first gesture, the eyes on all of them. */
  cues(act: PerformerAct): Cue[] {
    const chirp = act.chirp && act.chirp in CHIRPS ? (act.chirp as ChirpId) : undefined;
    const face = act.eyes ? EYES[act.eyes] : undefined;
    const how = (act.times ?? 1) > 1 ? { twice: true } : undefined;
    const out: Cue[] = [];
    for (const g of act.gestures ?? []) {
      const id = (g.name in GESTURES ? g.name : ALIASES[g.name]) as GestureId | undefined;
      if (!id) continue;
      const cue: Cue = { gesture: id };
      // (#981: sitting onto a seat faces away from it, as the walk onto it left it: no turning to it)
      if (g.at !== undefined && g.seat === undefined) cue.at = this.target(g.at);
      if (g.seat !== undefined) Object.assign(cue, { seat: g.seat, hold: true });
      // turning on the spot with nowhere given: all the way round to what is behind it
      if (g.name === 'turn' && g.at === undefined) cue.at = 'away';
      if (face) cue.face = face;
      // #971: a keepsake taken into its hands for this gesture (the one the Keeper held out)
      const item = heldItemModel(g.item);
      if (item) cue.item = item;
      out.push(cue);
    }
    if (!out.length && (chirp || face)) out.push({ face });
    if (chirp) Object.assign(out[0], { chirp, ...(how ? { how } : {}) });
    return out;
  }

  /** `landmark`: the scene's Keeper's region landmark (the Signal Mast for Pylon), up its height */
  private landmark(name: string): { x: number; z: number; y: number } | undefined {
    // #981: Spire Heights' towers, up their height (Atlas pointing up at them from the avenue)
    if (name === 'towers' && this.keepers.includes(ROOF_KEEPER)) return { x: ROOF_TOWER.x + ROOF_TOWER.w / 2, z: ROOF_TOWER.z + ROOF_TOWER.d / 2, y: LANDMARK_LOOK_UP };
    if (name !== 'landmark') return undefined;
    const k = this.keepers.map((id) => keeperById(id)).find(Boolean);
    const l = k ? regionById(k.region)?.landmark : undefined;
    return l ? { x: l.x + 0.5, z: l.z + 0.5, y: LANDMARK_LOOK_UP } : undefined;
  }

  private target(at: PerformerLookAt): LookTarget {
    if (typeof at === 'string') return at === 'bloombot' ? 'bloombot' : { keeper: at };
    if ('spot' in at) {
      // the landmark up its height; any other spot the runner places (a ground cell: its middle)
      const c = this.landmark(at.spot) ? undefined : this.spot(at.spot);
      return this.landmark(at.spot) ?? (c ? { x: c.x + 0.5, z: c.z + 0.5, ...(c.y !== undefined ? { y: c.y } : {}) } : 'speaker');
    }
    // a ground cell: its middle
    return { x: at.x + 0.5, z: at.z + 0.5 };
  }
}
