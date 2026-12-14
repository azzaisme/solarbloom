/**
 * #981: a line too long for the conversation box is read in pages, as in any game. Pure: `fits` says whether some
 * words fit the box (the box measures them). Pages break at the end of a sentence where they can, else between
 * words; no word changes, and the pages joined with a space are the line.
 */
export function splitPages(text: string, fits: (s: string) => boolean): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const whole = words.join(' ');
  if (!words.length || fits(whole)) return [whole];
  // sentences: a word ending in . ! ? or … (with any closing quote or bracket after it) ends one
  const sentences: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (/[.!?…]["'”’)\]]*$/.test(w)) {
      sentences.push(cur);
      cur = [];
    }
  }
  if (cur.length) sentences.push(cur);
  const pages: string[] = [];
  let page: string[] = [];
  const close = () => {
    if (page.length) pages.push(page.join(' '));
    page = [];
  };
  for (const s of sentences) {
    if (fits([...page, ...s].join(' '))) {
      page.push(...s);
      continue;
    }
    close();
    if (fits(s.join(' '))) {
      page = [...s];
      continue;
    }
    // one sentence longer than a page: between words
    for (const w of s) {
      if (page.length && !fits([...page, w].join(' '))) close();
      page.push(w);
    }
  }
  close();
  return pages;
}
