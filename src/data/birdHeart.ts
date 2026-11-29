/**
 * #689 (E27.5): at the Great Bloom a flock of songbirds flies in through the world in two trails, one from each side,
 * and draws a heart in the sky. Times are seconds. The heart is placed on screen (shares of the screen, clear of the
 * HUD), then hung in the world there, at the fountain's distance; the trails' sizes are shares of its width.
 */
export const BIRD_HEART = {
  /** birds in the heart (even: one half from each side): enough for a solid outline; songbirds, on their flying clip */
  birds: 36,
  /** after the bloom fires: its rings and fanfare go first, then the flock comes in */
  delay: 1.2,
  /** the trails' flight: from far off to the whole heart drawn (the leaders meeting at its top dip) */
  flyIn: 4.6,
  /** the trails slow to rest over this last share of it */
  ease: 0.35,
  /**
   * each trail's swoop in, as shares of the heart's width (W) and height (H): it starts `out` W to its side, `below` H
   * under the heart's middle and `behind` W further from the camera, dips `dip` H on its way in, and comes up into the
   * heart's point from `lead` W below it, the two trails `cross` W apart in depth as they pass there
   */
  approach: { out: 2.6, below: 0.05, behind: 1.6, dip: 0.3, lead: 0.5, cross: 0.25 },
  /** the heart holds this long: every bird stays in its place, bobbing gently and flapping slowly */
  hold: 3.2,
  /** the bob in place while it holds: how far (a share of the heart's height) and how often (a second) */
  bob: { size: 0.01, hz: 0.8 },
  /** breaking away: each bird sweeps out and up off screen over this long */
  breakAway: 2.4,
  /** reduced motion: no flight across the screen; the birds fade (grow) into place, hold gently and fade out */
  calm: { fadeIn: 0.6, hold: 2.4, fadeOut: 0.6 },
  /** wing beats a second: flying in and breaking away, then gliding in the heart */
  flap: { fly: 2.1, glide: 0.9 },
  /** the most a bird banks into a turn (degrees) */
  bank: 42,
  /**
   * where the heart sits: a third of the screen wide (at most this share of its height tall), centred, as high as it
   * goes clear of the HUD cards, the bloom message, the prompt and Bloombot (`gap` pixels clear); only if it must does
   * it move aside (up to `aside` of the screen's width: on the Deck at UI 150% the objective card is half the screen)
   * and then shrink
   */
  box: { width: 0.34, maxHeight: 0.56, top: 0.04, lowest: 0.8, gap: 14, aside: 0.22 },
  /** each bird's wingspan, as a share of the space between neighbours in the heart */
  span: 0.95,
  /** the songbird's length as a share of its wingspan (the model is fitted by its longest side) */
  length: 0.85,
  /** how strongly the stand-in gulls (before the songbird model loads) glow their own colour */
  glow: 0.25,
  /**
   * the heart's distance from the camera (world units): the fountain's (`near` … `far`), or `fallback` with none; its
   * width there (`width`: at least, at most); lifted until every point of it is `clearance` above the ground, and if
   * that lifts it off the screen or behind the HUD, pushed up to `push` further off until it fits
   */
  depth: { fallback: 16, near: 9, far: 30, width: [4, 6], clearance: 2.5, push: 45 },
  /** the sparkle each flying bird leaves behind on its trail: one every so often (seconds), its colour, size and life */
  sparkle: { every: 0.06, hex: '#ffe9a8', size: 0.07, life: 1.1 },
} as const;
