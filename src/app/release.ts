/**
 * Stability: what a released build leaves out. The release workflows build with VITE_RELEASE=1; every other build
 * (the dev server, `npm run build` for the e2e and perf scripts) keeps the test hooks they drive the game with:
 * `?slot=N&new=1`, which opens (and clears) a slot without the title, and `window.solarbloom`, the game object.
 * Nothing a player runs needs either: the title opens gardens, and the shipped code never reads window.solarbloom.
 */
export const testHooks: boolean = import.meta.env.DEV || import.meta.env.VITE_RELEASE !== '1';
