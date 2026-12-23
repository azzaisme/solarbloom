import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** The build's version (the Steam Deck release workflow stamps package.json with "0.1.<build>" first). */
const VERSION = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;

/** The commit this build is from, for crash reports (Crash.ts buildId); empty outside a git checkout. */
function commit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

/**
 * `npm test` runs this quick set: the smoke test (does the game work end to end?) plus the fast unit
 * files, in seconds. `npm run test:full` (`vitest run --mode full`) runs every test file, including the
 * long simulations (pacing bots, economy curves, soaks across areas), which take minutes.
 * A new test file joins the full suite automatically; add it here too if it is fast and core.
 */
const QUICK = [
  'smoke', 'advisor', 'grid', 'world', 'economy', 'placement', 'save-storage', 'save-v4', 'area-switches',
  'area-panel', 'fountain-reach', 'park-count', 'upgrades-city', 'feedback-phase4', 'playtest-metrics',
  'relay-city', 'no-growing-prices', 'look', 'wall-edges', 'palette-lint', 'icons', 'panel-icons', 'hud-contrast', 'look3-budget', 'roads', 'drone-roles',
  'bloombot-walk', 'bot-mood', 'bindings', 'padFocus', 'deck', 'framing', 'interact', 'pause', 'bloombot-words', 'glow-setting', 'glyphs', 'rebind', 'save-slots', 'backpack', 'charge', 'pulse-load', 'pulse-wash', 'unplaced-sfx', 'sfx-samples', 'rest', 'wildlife', 'seatbox', 'e23-models', 'farmland-art', 'keeper-seat', 'model-wait', 'visitor-models', 'visitor-sit-shape', 'bloombot-settle', 'bench-sit',
  // giant trees, and trees that grow over game days (26 Nov 2026)
  'giant-trees',
  // #956: the camera swings in behind bloombot only when it walks away from it
  'camera-recentre',
  // build mode from above: drag to lay a run or fill a patch, and footpaths and roads to lay (28 Nov 2026)
  'build-shape', 'laid-paths',
  // #915: ground styles you lay, as data
  'ground',
  // #919: lawn without the grid
  'lawn-grid', 'grass-styles',
  // #921: restored areas' paving styles
  'restored-paving',
  'restored-ground',
  // #923: 32 more paving styles: textures and normal maps on disk, every Keeper step given once
  'ground-paving',
  // #923: rings round a patch, a stripe down a wide path, a painted brick kerb
  'ground-patterns',
  // #916: laid ground as one surface (the shared ground surface renderer)
  'ground-surface',
  'ground-surface-chunks',
  // E21: the Old City
  'oldcity-data', 'oldcity-inventory', 'oldcity-salvage', 'oldcity-recipes', 'oldcity-map', 'island-ownership', 'island-streets', 'island-roads', 'island-height', 'island-cliffs', 'pond-weirs', 'island-saves', 'island-routes', 'island-river', 'island-farm', 'island-shore', 'oldcity-height', 'oldcity-island', 'oldcity-gates', 'oldcity-fountain', 'oldcity-panel', 'oldcity-models', 'oldcity-keepers', 'oldcity-bloombot-first',
  // #971: the world shows what the story says
  'landmark-pose', 'elder-pond', 'park-green', 'laid-paths-restored-green', 'tram-sign-face', 'scene-items',
  // #985: the script's cards, the park's milestone animals, the sea at the lock
  'keeper-cards', 'park-cheer', 'sea-lock-tide',
  // E23: a living world
  'crafting', 'crafting-bench', 'research', 'drone-fuel', 'automation',
  // E23.7: time, weather and salvage
  'clock', 'timers', 'photo-scene', 'photo-lens', 'photo-album', 'weather',
  // E23.3: the power grid
  'power-grid', 'power-wires', 'power-helpers', 'power-lights', 'moonlit-night', 'sun-moon', 'twilight-sky', 'sunlit-look',
  // E23.8: regions and the mainland
  'region-strengths', 'region-unlocks-e23',
  // E23.8.3: the mainland
  'mainland', 'island-release', 'mainland-steel',
  // E23.9: the story
  'journal', 'keepers-friends', 'keepers-arcs', 'keepers-tally', 'keepers-crops',
  // E23.4: the water network
  'water-levels', 'shoreline', 'fullscreen', 'water-fade', 'water-pipes', 'water-desal', 'water-overlay', 'water-surface', 'water-seams', 'water-disturbance', 'water-life', 'decay',
  'pipe-visuals', 'pipe-visuals-west',
  // E23.5: the farm
  'farm-items', 'farm-planters', 'farm-compost', 'farm-extras', 'fruit-trees',
  // E23.12: the Lucky Cat's rewards in the new loop (E23.1.4's one-meter check is tests/e2e/hud-one-meter.e2e.mjs)
  'lucky-cat-rewards', 'cat-decor', 'cat-secrecy', 'picker-internals', 'cat-sight-cpu', 'cat-sight-schedule',
  // E23.10: the proof
  'e23-gentle-failure', 'jetty-ropes',
  // E23 polish (#596): shaders warm behind the loading screen
  'shader-warmup',
  // #960: the loading bar weighted by real step times
  'loading-bar',
  // Phase 8: audio (the dead-to-living soundscape, mix, music, manifest)
  'audio',
  // E24: a clear path (the goal card, the guide's lines, the goal spot)
  'clear-path', 'goal-reachable', 'bloombot-levels', 'bloombot-page', 'park-growth', 'knacks', 'charging-order', 'bloombot-new-upgrades', 'bloombot-parts', 'move-levels',
  'first-time-text',
  'script-observations',
  // #1086: every lamp the light system builds, the park's old posts too
  'lamp-art',
  // #976: conversation scenes (the runner, the gate, the scene camera, the scene data)
  'scenes',
  // #979: the intro's painted panels (shipped small, with their klad sources)
  'intro-panels',
  // #984: the maker's voice against the pages' words, the Keepers' voice sounds, a scene's sound
  'maker-voice',
  // the load wheel takes the arrow keys and the d-pad (the Deck)
  'load-wheel-arrows',
  // E24 (#609): the way marked on the map and in the world
  'waymark',
  // #632: Show me where's trail along a walkable way
  'trail',
  // #628: Bloombot acts out each Interact verb
  'bot-acts', 'bot-turn', 'bot-moves',
  // #631: Bloombot's colour is green
  'bot-green',
  // #681: no distant skyline
  'skyline-off',
  // #687: nothing scattered hangs over the edge of the ground
  'edge-plants', 'shore', 'bridges',
  // #689: the Great Bloom's heart of birds
  'bird-heart',
  // #662: toasts that come together each get read; nothing lands under a Keeper's bubble
  'toast-queue',
  // E27.2 (#680): Bloombot gathers from and prunes the plant plots
  'plot-work',
  // P7-E27 (#713): the Bright Day calibration and the cloud ring
  'p7-lighting',
  // P7-E32 (#756): the ruined skyline's plan
  'p7-ruins',
  'planting-zones',
  // P7-E29 (#715): tree placement by zone, and the tree shapes' budgets and silhouettes
  'tree-placement',
  'p7-terrain', 'tile-markers',
  // #782: the first decoration, a gift at the fountain's first step
  'first-decor', 'house', 'house-rooms', 'house-grow-decor', 'house-dressing', 'house-kitchen', 'house-fireplace', 'house-move-furniture', 'house-decor-reload', 'build-drag', 'cooking',
  // #787: the regions' works (power, water, drones) and the unlock-order walk
  'region-works', 'seasons',
  // #842: furnishing the house (#849 pieces bigger than one square, #847 the tray's order)
  'decor-footprint', 'decor-tray', 'decor-furniture', 'decor-soft', 'decor-unlocks',
  // #920: edging along the edges of squares
  'edging',
  // #957: the camera's boom pulls in short of walls, hedges, forcefields, buildings and rubble
  'camera-boom',
  // #925: Stone and Sand dig spots, and what laying ground costs
  'dig-spots', 'ground-cost', 'dig-balance',
  // #843: the pieces hung on the house's walls
  'house-walls', 'house-walls-aim', 'birds', 'house-walls-photos', 'house-inside',
  // #977: the story's memory: scenes played, replies, older saves, journal replay
  'story-saves',
  // #978: Bloombot's chirps and gestures in story scenes, and the Keepers facing it
  'story-gestures',
  // #982: the main story's scenes, and the guide, beat shots, moves and gathering they need
  'story-main',
  // #989-#991: the first hour's fixes (the old drone's lamp, the hedge's words, the mouse button's name)
  'mouse-words', 'drone-lamp',
  // stability (8 Dec 2026): the frame guard, crash reports, sketches out of localStorage, the previous save
  'stability', 'runtime-watch', 'opengame-release', 'lamp-pool', 'keeper-guidance', 'interaction-clock',
  // #981: every Keeper's four scenes, word for word from the script, at their moments
  'keeper-scenes',
  // #983: the goal card says why each task matters
  'goal-reasons',
  // #981: the animals the Keepers' lines name are staged in their scenes
  'scene-animals',
  // #981: Sluice's spillway shower and its stream
  'shower',
  // #981: Fern's cold frame and its bee, the greenhouse's hinged panes, the Heart Seed's tin, the terrarium's lid
  'fern-staging',
  // #981: Vega's glow-worms at dusk, the observatory's dome and telescope, the buried boxes, the orrery's spin
  'observatory-staging',
  'spire-staging',
  // #980: the intro: its words against the script, subtitles on the recording's time, narrated lines, the panel slot
  'story-intro',
  // Bloombot's chirps and noises: the takes, and when it speaks
  'bot-voice',
  // #980 follow-up: the boat arrival: Bloombot rides inside the boat, jumps out in an arc, and the shots are full of life
  'intro-arrival',
  // #980 follow-up: the park side of the hedges grows only once the fountain flows
  'hedge-growth',
  // #980 follow-up: the jetty's posts and ropes, not its whole bounds, stand in the way of a scene camera
  'jetty-camera',
].map((name) => `tests/${name}.test.ts`);

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: true },
  define: {
    __APP_VERSION__: JSON.stringify(VERSION),
    __BUILD_ID__: JSON.stringify(commit()),
    // OpenGame publishes dist directly. Override local diagnostic flags even if inherited from the shell.
    ...(mode === 'opengame' ? {
      'import.meta.env.VITE_RELEASE': JSON.stringify('1'),
      'import.meta.env.VITE_MAINLAND_QUERY': JSON.stringify('0'),
    } : {}),
  },
  // Stability: source maps are written but not linked from the code (players never download them). The release
  // workflows move them out of dist/ and keep them with the run, so a crash report's stack can be read later.
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, sourcemap: mode === 'opengame' ? false : 'hidden' },
  // Benchmarks (tests/perf/*.perf.ts) run separately with `npm run test:perf`.
  // The soak (tests/soak/*.soak.ts) runs with `npm run test:soak`.
  test: {
    include: env.SOAK ? ['tests/soak/**/*.soak.ts'] : env.PERF ? ['tests/perf/**/*.perf.ts'] : mode === 'full' ? ['tests/**/*.test.ts'] : QUICK,
    environment: 'node',
    // Look 5: tests read styles.css as text (tokens, contrast, no emoji); Vitest stubs CSS to '' otherwise.
    css: { include: [/styles\.css/] },
  },
}));
