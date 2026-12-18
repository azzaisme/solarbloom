/**
 * Story #980: where the words of a spoken line fall in its recording. Pure.
 *
 * Nothing here holds a time: a line's subtitles and world cues are placed by where their words come in the line,
 * as a share of the recording's real length (read off the file as it plays). A new take of a line, faster or slower,
 * keeps its subtitles in step without anything being retimed by hand.
 */

/** How long he rests after a mark, in letters' worth of speech. */
const PAUSE: Record<string, number> = { ',': 4, ';': 5, ':': 5, '.': 9, '?': 9, '!': 9, '…': 9 };

/** A stretch of a line as speech: a letter each, and the rest he takes at each mark. */
export function speechWeight(text: string): number {
  let w = 0;
  for (const ch of text) w += /\s/.test(ch) ? 0.5 : 1 + (PAUSE[ch] ?? 0);
  return w;
}

/** How far through a line (0 to 1) he is as he reaches the letter at `index`. */
export function speechShare(text: string, index: number): number {
  const all = speechWeight(text);
  if (!(all > 0)) return 0;
  return Math.min(1, speechWeight(text.slice(0, Math.max(0, index))) / all);
}

/** How far through a line he is as he reaches `words` (copied from the line); 0 when they are not in it. */
export function shareOfWords(text: string, words: string | undefined): number {
  if (!words) return 0;
  const i = text.indexOf(words);
  return i < 0 ? 0 : speechShare(text, i);
}

/** How many letters of a line he has reached `share` of the way through it (0 to 1): the other way round. */
export function lettersAtShare(text: string, share: number): number {
  if (share <= 0) return 0;
  if (share >= 1) return text.length;
  const want = speechWeight(text) * share;
  let w = 0;
  let i = 0;
  for (const ch of text) {
    w += /\s/.test(ch) ? 0.5 : 1 + (PAUSE[ch] ?? 0);
    if (w > want) break;
    i += ch.length;
  }
  return i;
}

/** About how long a line takes to say (seconds): only for a line with no recording to ask. */
export function speechSeconds(text: string): number {
  return Math.max(1.5, speechWeight(text) / 17);
}

/**
 * A line as the subtitles it is read in: as many words as fit (`fits`: two lines at the text size in use), broken at
 * the end of a sentence where it can be, else after a comma, else between words. No word changes, and the parts
 * joined with a space are the line.
 */
export function splitSubtitles(text: string, fits: (s: string) => boolean): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const whole = words.join(' ');
  if (!words.length || fits(whole)) return [whole];
  // sentences, each in its clauses (a word ending in a comma, a semicolon or a colon ends one)
  const ends = (w: string, re: RegExp) => re.test(w);
  const group = (ws: string[], re: RegExp): string[][] => {
    const out: string[][] = [];
    let cur: string[] = [];
    for (const w of ws) {
      cur.push(w);
      if (ends(w, re)) {
        out.push(cur);
        cur = [];
      }
    }
    if (cur.length) out.push(cur);
    return out;
  };
  const parts: string[] = [];
  let part: string[] = [];
  const close = () => {
    if (part.length) parts.push(part.join(' '));
    part = [];
  };
  const take = (ws: string[]) => fits([...part, ...ws].join(' '));
  for (const sentence of group(words, /[.!?…]["'”’)\]]*$/)) {
    if (take(sentence)) {
      part.push(...sentence);
      continue;
    }
    close();
    if (take(sentence)) {
      part = [...sentence];
      continue;
    }
    for (const clause of group(sentence, /[,;:]["'”’)\]]*$/)) {
      if (take(clause)) {
        part.push(...clause);
        continue;
      }
      close();
      if (take(clause)) {
        part = [...clause];
        continue;
      }
      // a clause too long for one subtitle: the fewest that hold it, each about as long as the others (never a
      // full one and then two stray words)
      const chunks = evenChunks(clause, fits);
      for (const c of chunks.slice(0, -1)) parts.push(c.join(' '));
      part = chunks[chunks.length - 1];
    }
    // a sentence's last subtitle is not shared with the next sentence's first words
    close();
  }
  close();
  return parts;
}

/** Words in the fewest runs that each fit, evened out by length. */
function evenChunks(ws: string[], fits: (s: string) => boolean): string[][] {
  const greedy: string[][] = [[]];
  for (const w of ws) {
    const cur = greedy[greedy.length - 1];
    if (cur.length && !fits([...cur, w].join(' '))) greedy.push([w]);
    else cur.push(w);
  }
  const n = greedy.length;
  if (n < 2) return greedy;
  const target = ws.join(' ').length / n;
  const even: string[][] = [[]];
  for (const w of ws) {
    const cur = even[even.length - 1];
    const len = cur.join(' ').length;
    // on to the next run once this one has its share (the last run takes what is left)
    if (cur.length && even.length < n && len + (w.length + 1) / 2 > target) even.push([w]);
    else cur.push(w);
  }
  return even.every((c) => fits(c.join(' '))) ? even : greedy;
}

/**
 * Which subtitle is on screen `share` of the way through the line (0 to 1): each one shows from the moment he
 * reaches its first word until he reaches the next one's.
 */
export function subtitleAt(parts: readonly string[], share: number): number {
  if (parts.length < 2) return 0;
  const line = parts.join(' ');
  let from = 0;
  let on = 0;
  for (let i = 0; i < parts.length; i++) {
    if (speechShare(line, from) <= share + 1e-9) on = i;
    from += parts[i].length + 1;
  }
  return on;
}

/** The stretch of the line (shares, 0 to 1) each subtitle is on screen for. */
export function subtitleSpans(parts: readonly string[]): { from: number; to: number }[] {
  const line = parts.join(' ');
  const starts: number[] = [];
  let from = 0;
  for (const p of parts) {
    starts.push(speechShare(line, from));
    from += p.length + 1;
  }
  return parts.map((_, i) => ({ from: starts[i], to: i + 1 < parts.length ? starts[i + 1] : 1 }));
}
