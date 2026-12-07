/**
 * Story #976: a stand-in `ScenePerformer` until #978 brings Bloombot's real chirps and gestures. It uses what
 * Bloombot can already do: its painted faces, its short acts (greet, look, listen, reach) and its cheer, and it
 * turns the two of them to face each other. Keepers only get the little wave they already give when they speak.
 * A gesture it has nothing for is skipped.
 */
import type { ActId } from '../data/botActs';
import type { BotFace } from '../rendering/BloombotVisuals';
import { actSeconds } from './SceneRunner';
import type { Act, ActorId, GestureName, SceneDef } from './SceneTypes';

export interface StandInHost {
  /** Bloombot's face for a while */
  face(f: BotFace, seconds: number): void;
  /** one of Bloombot's short acts (#628) */
  act(id: ActId): void;
  /** Bloombot's cheer clip (a hop); its length in seconds */
  cheer(): number;
  /** Bloombot turns to face an actor (a Keeper) */
  faceActor(actor: ActorId): void;
}

/** The act each gesture borrows (undefined: none yet). */
const GESTURE_ACT: Partial<Record<GestureName, ActId>> = {
  nod: 'listen',
  tilt: 'listen',
  leanIn: 'listen',
  still: 'listen',
  look: 'look',
  turn: 'look',
  shrug: 'look',
  shake: 'look',
  wave: 'greet',
  bow: 'greet',
  point: 'reach',
  pat: 'reach',
  holdOut: 'reach',
  hug: 'reach',
};

const EYES: Record<NonNullable<Act['eyes']>, BotFace> = { happy: 'happy', sleepy: 'tired', worried: 'sad' };
const CHIRP_FACE: Record<string, BotFace> = { hello: 'happy', question: 'surprised', trill: 'happy', coo: 'content', warble: 'sad', sleepy: 'tired', determined: 'content', gasp: 'surprised', puff: 'tired' };

export class StandInPerformer {
  constructor(private host: StandInHost) {}

  begin(scene: SceneDef) {
    const keeper = scene.frame.actors.find((a) => a !== 'bloombot');
    if (keeper) this.host.faceActor(keeper);
  }

  perform(actor: ActorId, act: Act): number {
    const secs = actSeconds(act);
    if (actor !== 'bloombot') return secs;
    const face = act.eyes ? EYES[act.eyes] : act.chirp ? CHIRP_FACE[act.chirp] : undefined;
    if (face) this.host.face(face, secs);
    const g = act.gestures?.[0];
    if (g?.name === 'hop') return Math.max(secs, this.host.cheer());
    const id = g && GESTURE_ACT[g.name];
    if (id) this.host.act(id);
    return secs;
  }
}
