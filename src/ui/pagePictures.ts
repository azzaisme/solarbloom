/**
 * #982: the pictures on the maker's pages (his drawing of Bloombot), as the build serves them. assets/raw is not
 * copied into the build, so each picture comes in through Vite, which hashes it and gives its served URL.
 */
const URLS = import.meta.glob('../../assets/raw/story/pages/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

/** A page picture's served URL, by its name (data/journal JournalPage.picture), or undefined when there is none. */
export function pagePicture(name: string): string | undefined {
  return URLS[`../../assets/raw/story/pages/${name}.png`];
}
