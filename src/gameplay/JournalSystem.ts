import { GROUND } from '../core/GameState';
import { onJetty, regionOfCell, seaCell, setPieceAt } from '../core/OldCityLayout';
import { FIRST_PAGE, JOURNAL, LAST_PAGE, PAGES } from '../data/journal';
import { PARK_NOTES, type ParkNoteId } from '../data/makerVoice';
import { TIERS } from '../data/salvage';
import type { Sim } from './Sim';

/**
 * E23.9.1 (#402): the maker's journal. Its pages stand on posts in the park and in every region (data/oldcity),
 * so each stage of the story is only reachable once bloombot gets that far. Reading a post keeps the page in the
 * journal (`salvage.pages`); his last page comes with the Great Bloom (the last fountain tier).
 */
export class JournalSystem {
  constructor(private sim: Sim) {
    sim.bus.on('fountain.tier', ({ tier }) => {
      if (tier >= TIERS.length) this.read(LAST_PAGE);
    });
  }


  /** The page on its post on a ground cell, if any (read or not: a read page can be read again). */
  pageAt(x: number, z: number): string | undefined {
    const sp = setPieceAt(x, z);
    if (sp?.kind !== 'page' || !PAGES[sp.id]) return undefined;
    if (sp.region && this.sim.areas.fog(sp.region) === 'hidden') return undefined;
    return sp.id;
  }

  /**
   * #975: whether bloombot should be handed his first page here: it has not read it, and it stands on the sand of
   * Saltwind Beach, off the jetty's planks (a new game: the moment it steps off the jetty; an older save on the beach
   * that never read it: where it stands). Never on a roof, in the park or anywhere else, so a save past the beach
   * loads as it was and the page waits on its post at the jetty.
   */
  firstPageDue(roofId: string, x: number, z: number): boolean {
    if (roofId !== GROUND || this.found(FIRST_PAGE) || !this.sim.state.salvage) return false;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    return regionOfCell(cx, cz)?.id === 'saltwind' && !onJetty(cx, cz) && !seaCell(cx, cz);
  }

  found(id: string): boolean {
    return !!this.sim.state.salvage?.pages.includes(id);
  }

  /** Keeps a page in the journal. True the first time. */
  read(id: string): boolean {
    const sv = this.sim.state.salvage;
    if (!sv || !PAGES[id] || sv.pages.includes(id)) return false;
    sv.pages.push(id);
    this.sim.bus.emit('journal.page', { id });
    return true;
  }

  /**
   * #984: has bloombot read this note of his in the park? The fountain's tag counts as read once the fountain has
   * woken (whoever woke it has stood at its rim; an older save past it never had a note to read), and its back, the
   * tag turned over (V31), is read in the fountain's own scene, so it is found when the fountain wakes.
   */
  noteFound(id: ParkNoteId): boolean {
    const sv = this.sim.state.salvage;
    if (!sv) return false;
    if ((id === 'fountain' || id === 'fountainAwake') && sv.tier >= 1) return true;
    return !!sv.notes?.includes(id);
  }

  /** #984: keeps a note in the journal. True the first time. */
  readNote(id: ParkNoteId): boolean {
    const sv = this.sim.state.salvage;
    if (!sv || !PARK_NOTES[id] || this.noteFound(id)) return false;
    (sv.notes ??= []).push(id);
    return true;
  }

  /** Pages found, out of all of them. */
  count(): { found: number; total: number } {
    return { found: JOURNAL.filter((p) => this.found(p.id)).length, total: JOURNAL.length };
  }
}
