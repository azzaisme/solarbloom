/**
 * Story #980: the art slot for the intro's painted panels (#979 paints them).
 *
 * A panel's art is whatever files are in `assets/raw/story/panels/` when the game is built:
 *
 * - `panel-3-sky.webp`, `-far`, `-middle`, `-subject`, `-near`: the five depth layers of a panel, back to front.
 *   The panel is shown in layers that drift against each other (parallax). A panel painted in fewer layers (two or
 *   more of those names) is shown in the ones it has.
 * - `panel-3.webp`: the flat panel, used when there are no layers.
 * - neither: the holding card (a dark warm frame; ui/IntroScreen draws it).
 *
 * So the finished art drops in by adding files: no code changes. Only URLs are held here; a picture is fetched when
 * its panel comes up (and the next one just ahead of it).
 */

/** The depth layers of a panel, back to front, and how far each drifts (0: stays put … 1: moves the most). */
export const PANEL_LAYERS = [
  { name: 'sky', depth: 0 },
  { name: 'far', depth: 0.22 },
  { name: 'middle', depth: 0.48 },
  { name: 'subject', depth: 0.72 },
  { name: 'near', depth: 1 },
] as const;

export interface PanelArt {
  /** back to front; one layer (depth 0.5) for a flat panel */
  layers: { url: string; depth: number }[];
  layered: boolean;
}

const FILES = import.meta.glob('../../assets/raw/story/panels/panel-*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

/** The files by name ("panel-3-sky" → URL). */
function byName(files: Record<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const m = /(panel-\d+(?:-[a-z]+)?)\.webp$/.exec(path);
    if (m) out.set(m[1], url);
  }
  return out;
}

/** The art for panel `n` out of a set of files, or undefined when there is none yet (the holding card shows). */
export function pickPanelArt(files: Record<string, string>, n: number): PanelArt | undefined {
  const f = byName(files);
  const layers = PANEL_LAYERS.flatMap((l) => {
    const url = f.get(`panel-${n}-${l.name}`);
    return url ? [{ url, depth: l.depth }] : [];
  });
  if (layers.length >= 2) return { layers, layered: true };
  const flat = f.get(`panel-${n}`);
  return flat ? { layers: [{ url: flat, depth: 0.5 }], layered: false } : undefined;
}

/** The art for panel `n` in this build. */
export function panelArt(n: number): PanelArt | undefined {
  return pickPanelArt(FILES, n);
}
