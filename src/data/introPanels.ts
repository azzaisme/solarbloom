// Story epic #971, #979: the intro's painted story panels, as data. Each panel is rendered from the game's own
// models (tools/intro-sets), repainted by the owner (assets/raw/intro-panels/restyle-kit), cut into depth layers
// (assets/tools/intro_panel_layers.py) and shipped from klad (assets/tools/intro_panel_ship.py); each .klad bundle
// next to its image is the source. What each panel shows, and the narration over it, is docs/story/script.md,
// "1. The painted panels" (approved 7 Dec 2026). #980 shows them in the intro (src/story/IntroArt.ts, which uses the
// depth layers where a panel has them); nothing here loads or shows anything.
//
// Loading: `url` is only a string. The browser fetches a panel when something sets it as an image's src, so the
// panels cost nothing at first load. Start fetching all four when the intro begins (the flat panels are about
// 580 KB together; the depth layers the intro drifts are about 750 KB).
//
// Size and fit: every panel is 1920 x 1200 (16:10), the Steam Deck's shape, so the Deck (1280 x 800) shows the
// whole picture. Show it to cover the screen, centred: a 16:9 screen loses 60 px (at 1920 wide) off the top and the
// bottom. Nothing that matters is painted in those bands.

/** The narration lines in the script that play over the panels (Voice: the maker). */
export type IntroVoiceLine = 'V01' | 'V02' | 'V03' | 'V04';

export interface IntroPanel {
  /** kept forever: the intro (#980) and its tests name panels by id */
  id: string;
  /** which of the script's four painted panels this is (docs/story/script.md, "Panel 1" to "Panel 4") */
  scriptPanel: 1 | 2 | 3 | 4;
  /** the script's title for the panel */
  title: string;
  /** the narration line said over it */
  voice: IntroVoiceLine;
  /** the shipped picture (WebP), as a URL Vite resolves; fetched only when used */
  url: string;
  /** the klad bundle it was painted in, from the repo root */
  source: string;
  /** where its subtitles go: at the top when the bottom of the painting holds what matters (panel 4: Bloombot's
   * face is low in the frame, and two lines at the bottom would cover it); the bottom otherwise */
  subtitles?: 'top';
}

/** The size every panel is painted and shipped at. */
export const INTRO_PANEL_SIZE = { width: 1920, height: 1200 } as const;

export const INTRO_PANELS: readonly IntroPanel[] = [
  {
    id: 'city-ran-all-night',
    scriptPanel: 1,
    title: 'The city that ran all night',
    voice: 'V01',
    url: new URL('../../assets/raw/story/panels/panel-1.webp', import.meta.url).href,
    source: 'assets/raw/story/panels/panel-1.klad',
  },
  {
    id: 'the-fog',
    scriptPanel: 2,
    title: 'The fog',
    voice: 'V02',
    url: new URL('../../assets/raw/story/panels/panel-2.webp', import.meta.url).href,
    source: 'assets/raw/story/panels/panel-2.klad',
  },
  {
    id: 'one-lamp',
    scriptPanel: 3,
    title: 'One lamp',
    voice: 'V03',
    url: new URL('../../assets/raw/story/panels/panel-3.webp', import.meta.url).href,
    source: 'assets/raw/story/panels/panel-3.klad',
  },
  {
    id: 'the-boat',
    scriptPanel: 4,
    title: 'The boat',
    voice: 'V04',
    url: new URL('../../assets/raw/story/panels/panel-4.webp', import.meta.url).href,
    source: 'assets/raw/story/panels/panel-4.klad',
    subtitles: 'top',
  },
];
