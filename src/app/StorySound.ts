import { keeperMood, KEEPER_VOICES, type KeeperMood } from '../data/keeperVoices';
import { sceneSound, type StingId } from '../data/sceneSound';
import type { Act, ActorId, SayStep, SceneDef, ScenePerformer, Speaker } from '../story/SceneTypes';

/** What StorySound asks of the game's sound (src/audio/Sfx.ts has all of it; tests give a recorder). */
export interface StorySfx {
  maker: { play(line: string): boolean; stop(): void };
  keeperVoice(keeper: string, mood: KeeperMood, o?: { soft?: boolean }): boolean;
  sting(id: StingId): void;
  sceneMusic(track: string): boolean;
  sceneMusicEnd(): void;
}

/** a line said in the Keeper's sleep: their sound comes softer and lower (script scene 4a, "with Tide's voice sound softer") */
const ASLEEP = /asleep|in (their|its) sleep|muffled/i;

/**
 * #984: a story scene's sound, laid over its acting. It wraps the scene runner's performer (#978's StoryPerformer:
 * chirps, gestures, the Keepers' poses) and passes everything through; on top of that:
 *
 * - a scene opens with its sting and, for the big scenes, asks the score for its piece (data/sceneSound);
 * - each line a Keeper says plays that Keeper's voice sound once, in the mood of the line (data/keeperVoices);
 * - the maker's lines in a scene are read by the scene runner's own voice (#980's Narration, which times the words by
 *   the recording); a page the Journal was reading when the scene began stops, so he is never heard twice at once;
 * - when the player moves on, skips, or the scene ends, the Journal's voice stops: nothing plays over the next line.
 *
 * The words are always on screen: the scene box shows every line whether or not it sounds.
 */
export class StorySound implements ScenePerformer {
  constructor(
    private inner: ScenePerformer,
    private sfx: StorySfx,
  ) {}

  begin(scene: SceneDef) {
    this.inner.begin?.(scene);
    this.sfx.maker.stop();
    const s = sceneSound(scene);
    if (s.sting) this.sfx.sting(s.sting);
    if (s.music) this.sfx.sceneMusic(s.music);
  }

  perform(actor: ActorId, act: Act): number {
    return this.inner.perform(actor, act);
  }

  /** #981: Bloombot still walking over for an act (the runner holds the act till it gets there) */
  moving(): boolean {
    return !!this.inner.moving?.();
  }

  said(speaker: Speaker, line?: SayStep) {
    this.inner.said?.(speaker, line);
    if (!(speaker in KEEPER_VOICES)) return; // (the maker's recording is the runner's: SceneHost.voice)
    this.sfx.keeperVoice(speaker, line ? keeperMood(line) : 'hello', { soft: ASLEEP.test(line?.manner ?? '') });
  }

  hush() {
    this.inner.hush?.();
    this.sfx.maker.stop();
  }

  stop() {
    this.inner.stop?.();
    this.sfx.maker.stop();
  }

  end(scene: SceneDef) {
    this.inner.end?.(scene);
    this.sfx.maker.stop();
    this.sfx.sceneMusicEnd();
  }
}
