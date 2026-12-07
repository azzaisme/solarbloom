import { newStory } from '../core/StoryMigration';
import type { StoryState } from '../core/types';
import { STORY_SCENES, type StoryScene } from '../data/storyScenes';
import type { Sim } from './Sim';

/** #977: a later line (or a line of chatter) that only shows when an earlier reply went a certain way. */
export interface ReplyWhen {
  /** the scene the reply was in */
  scene: string;
  /** the reply's step id in that scene */
  line: string;
  /** the choice that brings this line out */
  choice: string;
}

/** A line that may hang on a reply: plain words always show; `{ text, when }` shows only after that pick. */
export type StoryLine = string | { text: string; when: ReplyWhen };

const replyKey = (scene: string, line: string) => `${scene}/${line}`;

/**
 * #977: the story's memory, kept in the save (`GameState.story`): the scene runner's SceneMemory (#976). The runner asks
 * it whether a scene has played (a scene plays on its own once), tells it when one has, records the reply the player
 * picks, and keeps scenes triggered but not finished (so a reload plays them); later lines and Keeper chatter read the
 * pick back. Replies change words only: nothing here is read by the economy, rewards or
 * friendship. Played scenes can be watched again from the journal (ui/Backpack), which never changes what is saved.
 */
export class StoryLog {
  constructor(private sim: Sim) {}

  private get st(): StoryState {
    return (this.sim.state.story ??= newStory());
  }

  /** Has this scene played (or did the save pass it before the story could remember)? */
  hasPlayed(sceneId: string): boolean {
    return this.st.played.includes(sceneId);
  }

  /** The scene has played. Once only: false (and nothing changes) when it had already. */
  markPlayed(sceneId: string): boolean {
    if (this.hasPlayed(sceneId)) return false;
    this.st.played.push(sceneId);
    this.sim.bus.emit('story.played', { sceneId });
    return true;
  }

  /** Scene ids in the order they first played. */
  played(): readonly string[] {
    return this.st.played;
  }

  /** The played scenes the journal can show again, in script order (ids the story doesn't know are left out). */
  replayable(): StoryScene[] {
    return STORY_SCENES.filter((s) => this.hasPlayed(s.id));
  }

  /**
   * The player picked a reply. Once its scene has played the pick is fixed: a scene watched again from the journal
   * shows its choices again, but what really happened is what later lines remember. A scene cut off before its end
   * (a quit, a reload) plays again from the start, and its pick then may change. True when this pick was saved.
   */
  recordReply(sceneId: string, lineId: string, choiceId: string): boolean {
    const k = replyKey(sceneId, lineId);
    if (this.hasPlayed(sceneId) || this.st.replies[k] === choiceId) return false;
    this.st.replies[k] = choiceId;
    this.sim.bus.emit('story.replied', { sceneId, lineId, choiceId });
    return true;
  }

  /** The choice picked at a reply line, or undefined (not reached yet, or a save from before replies). */
  reply(sceneId: string, lineId: string): string | undefined {
    return this.st.replies[replyKey(sceneId, lineId)];
  }

  /** A scene was triggered: it waits to play (once; a scene already waiting keeps its first words). */
  queue(sceneId: string, vars: Record<string, string>): void {
    const p = (this.st.pending ??= []);
    if (!p.some((x) => x.id === sceneId)) p.push({ id: sceneId, vars: { ...vars } });
  }

  /** Scenes waiting to play, oldest first. */
  pending(): { id: string; vars: Record<string, string> }[] {
    return (this.st.pending ?? []).map((p) => ({ id: p.id, vars: { ...p.vars } }));
  }

  /** A scene no longer waits (it played to its end, or was skipped). */
  dequeue(sceneId: string): void {
    const p = this.st.pending;
    if (!p) return;
    this.st.pending = p.filter((x) => x.id !== sceneId);
    if (!this.st.pending.length) delete this.st.pending;
  }

  /** Does this reply-hung line show (plain lines always do)? */
  shows(line: StoryLine): boolean {
    return typeof line === 'string' || this.reply(line.when.scene, line.when.line) === line.when.choice;
  }

  /** The words of the lines that show, in order: plain lines, and reply-hung lines whose pick was made. */
  pick(lines: readonly StoryLine[]): string[] {
    return lines.filter((l) => this.shows(l)).map((l) => (typeof l === 'string' ? l : l.text));
  }
}
