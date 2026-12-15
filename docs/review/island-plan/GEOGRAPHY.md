# Solarbloom · Island field review

See the [subsequent implementation review](DELIVERY.md) for current coast, route, mill and release evidence.

[Island epic #1007](https://github.com/azzaisme/solarbloom/issues/1007) · [Coast study](README.md) · [Save compatibility](SAVES.md)

This is an opt-in development build. Use a disposable browser profile on the development server and open `/?slot=2&island=1` with an empty slot. An occupied slot loads its own settlement. Omit the island flag for the original generation. Avoid the `new` flag, which clears the selected slot. Keep earlier generation 6 experiments separate because the pilot terrain itself has changed.

## District review

[Old Market before](districts/market-before.jpg) · [Restored market](districts/market-restored-walk.jpg) · [Six-second stair crossing](districts/market-crossing.mp4)

![Old Market, Elder Grove and Solar Spire from left to right through three stages](districts/progression.jpg)

Each row runs from polluted to partly restored to restored. Old Market has a through route to the western booths. Their striped canopies and produce return as nearby ground recovers. In Elder Grove the landmark now uses the existing branching giant tree. At Solar Spire and Mast Row the collectors follow daylight. The Glasshouse and Terraces distinguish restored beds from watered beds. Clock Plaza tracks game time on the tower faces. The summit paths trace a star chart.

The crossing clip uses a scripted camera over the restored market at 15 frames per second. It shows the geometry along the ascent. Playback speed does not measure game performance.

## The spring

[First pass](falls-before.jpg) · [Before smooth shading](falls-faceted.jpg) · [Dry bed](districts/falls-dead-walk.jpg) · [Partly restored](districts/falls-partial-walk.jpg) · [Restored from above](districts/falls-restored-above.jpg)

![Restored spring and plunge pool](districts/falls-restored-walk.jpg)

The Cistern brings back the water. A pulse on each bank brings back the moss, wildflowers and trailing vines. The same moss fringe follows natural cliff edges around the island. The spring opens into a six-tile-wide pool before narrowing to the mill race.

## Saltwind

[Stacked prototype](arch-before.jpg) → [carved opening](arch-cut.jpg) → [first dunes](arch-dunes.jpg) → [integrated base](districts/landing-restored-walk.jpg)

![Saltwind in bloom](districts/landing-restored-walk.jpg)

The two walkable columns at x 4 and 5 connect the sand to the boardwalk. The piers occupy x 3 and 6 at z 38–40. The crown is scenery. Building inside the opening is disabled. [Reverse view](districts/landing-restored-reverse.jpg) · [View from the water](districts/landing-restored-water.jpg)

The bay skerries are scenery. The existing movement challenge remains separate from those rocks. No new drops, fish spawns or collectible placements were added to the skerries. The eastern sea cave, a walkable upper arch and tide-dependent outcrop routes are still open design work.

## District captures

The PlayCanvas harness builds real terrain chunks at seed 7 with the gates open. The three columns hold the camera fixed and set eligible tiles to polluted, partly restored or restored. The harness omits player characters, UI and post-processing. Some views include landmark models via LANDMARKS=1. Distant cutoffs show the limits of the captured chunks. These are terrain studies. The camera is above and behind the approach for the walking views.

| District | Angle | Dead | Partial | Restored |
|---|---|---|---|---|
| Saltwind | walk | [View](districts/landing-dead-walk.jpg) | [View](districts/landing-partial-walk.jpg) | [View](districts/landing-restored-walk.jpg) |
| Saltwind | above | [View](districts/landing-dead-above.jpg) | [View](districts/landing-partial-above.jpg) | [View](districts/landing-restored-above.jpg) |
| Fountain Park | walk | [View](districts/park-dead-walk.jpg) | [View](districts/park-partial-walk.jpg) | [View](districts/park-restored-walk.jpg) |
| Fountain Park | above | [View](districts/park-dead-above.jpg) | [View](districts/park-partial-above.jpg) | [View](districts/park-restored-above.jpg) |
| Elder Grove | walk | [View](districts/grove-dead-walk.jpg) | [View](districts/grove-partial-walk.jpg) | [View](districts/grove-restored-walk.jpg) |
| Elder Grove | above | [View](districts/grove-dead-above.jpg) | [View](districts/grove-partial-above.jpg) | [View](districts/grove-restored-above.jpg) |
| Old Market | walk | [View](districts/market-dead-walk.jpg) | [View](districts/market-partial-walk.jpg) | [View](districts/market-restored-walk.jpg) |
| Old Market | above | [View](districts/market-dead-above.jpg) | [View](districts/market-partial-above.jpg) | [View](districts/market-restored-above.jpg) |
| Mast Row | walk | [View](districts/mast-dead-walk.jpg) | [View](districts/mast-partial-walk.jpg) | [View](districts/mast-restored-walk.jpg) |
| Mast Row | above | [View](districts/mast-dead-above.jpg) | [View](districts/mast-partial-above.jpg) | [View](districts/mast-restored-above.jpg) |
| Eastern flume | walk | [View](districts/spillway-dead-walk.jpg) | [View](districts/spillway-partial-walk.jpg) | [View](districts/spillway-restored-walk.jpg) |
| Eastern flume | above | [View](districts/spillway-dead-above.jpg) | [View](districts/spillway-partial-above.jpg) | [View](districts/spillway-restored-above.jpg) |
| Cistern | walk | [View](districts/basin-dead-walk.jpg) | [View](districts/basin-partial-walk.jpg) | [View](districts/basin-restored-walk.jpg) |
| Cistern | above | [View](districts/basin-dead-above.jpg) | [View](districts/basin-partial-above.jpg) | [View](districts/basin-restored-above.jpg) |
| Terraces | walk | [View](districts/farm-dead-walk.jpg) | [View](districts/farm-partial-walk.jpg) | [View](districts/farm-restored-walk.jpg) |
| Terraces | above | [View](districts/farm-dead-above.jpg) | [View](districts/farm-partial-above.jpg) | [View](districts/farm-restored-above.jpg) |
| Glasshouse | walk | [View](districts/glass-dead-walk.jpg) | [View](districts/glass-partial-walk.jpg) | [View](districts/glass-restored-walk.jpg) |
| Glasshouse | above | [View](districts/glass-dead-above.jpg) | [View](districts/glass-partial-above.jpg) | [View](districts/glass-restored-above.jpg) |
| Clock Plaza | walk | [View](districts/clock-dead-walk.jpg) | [View](districts/clock-partial-walk.jpg) | [View](districts/clock-restored-walk.jpg) |
| Clock Plaza | above | [View](districts/clock-dead-above.jpg) | [View](districts/clock-partial-above.jpg) | [View](districts/clock-restored-above.jpg) |
| Spire Heights | walk | [View](districts/spire-dead-walk.jpg) | [View](districts/spire-partial-walk.jpg) | [View](districts/spire-restored-walk.jpg) |
| Spire Heights | above | [View](districts/spire-dead-above.jpg) | [View](districts/spire-partial-above.jpg) | [View](districts/spire-restored-above.jpg) |
| Observatory | walk | [View](districts/summit-dead-walk.jpg) | [View](districts/summit-partial-walk.jpg) | [View](districts/summit-restored-walk.jpg) |
| Observatory | above | [View](districts/summit-dead-above.jpg) | [View](districts/summit-partial-above.jpg) | [View](districts/summit-restored-above.jpg) |
| Spring | walk | [View](districts/falls-dead-walk.jpg) | [View](districts/falls-partial-walk.jpg) | [View](districts/falls-restored-walk.jpg) |
| Spring | above | [View](districts/falls-dead-above.jpg) | [View](districts/falls-partial-above.jpg) | [View](districts/falls-restored-above.jpg) |
| Mill | walk | [View](districts/mill-dead-walk.jpg) | [View](districts/mill-partial-walk.jpg) | [View](districts/mill-restored-walk.jpg) |
| Mill | above | [View](districts/mill-dead-above.jpg) | [View](districts/mill-partial-above.jpg) | [View](districts/mill-restored-above.jpg) |

### Reduced detail

The following captures force the distant mesh at the same camera position. This makes the simplified foliage, ground markers and rock silhouettes easy to inspect. The two drops and moss remain visible. Some plants still appear as flat patches at this setting.

| View | Spring | Mill |
|---|---|---|
| Approach | [View](districts/falls-far-restored-walk.jpg) | [View](districts/mill-far-restored-walk.jpg) |
| Above | [View](districts/falls-far-restored-above.jpg) | [View](districts/mill-far-restored-above.jpg) |

## Routes

[North-up comparison](north.png) · [Angled comparison](angled.png) · [Route replay](route.mp4)

![Measured paths and height profile](route.png)

The gold line follows Walker to the summit. The replay traces that line in both directions. Lighter lines show independent paths from the Landing with gates already open. Times divide route length by walking speed and exclude pauses, wading penalties, ability use and puzzle time. The diagram uses tile heights. Cyan includes dry water beds. The boat, fountain, tram pass and summit are the main sightlines.

| Destination | Approximate walking time | Gate or requirement |
|---|---:|---|
| Mast Row | 31 s | Prune |
| Old Market | 23 s | Prune |
| Saltwind Beach | 7 s | Prune at Sea Lock |
| Elder Grove | 30 s | Prune |
| Cistern Basin | 43 s | Hover |
| Clock Plaza | 34 s | Sea Lock bridge |
| The Terraces | 39 s | Climb |
| Glasshouse Gardens | 41 s | Bridge repair |
| Observatory Hill | 59 s | Glide |
| Spire Heights | 62 s | Climb |
| Fountain | 14 s | No upgrade |
| Summit | 58 s | Glide |

## Water and machines

Waking the Cistern feeds a spring beneath the western ridge. The visible channel follows the existing Saltwind canal. The spring starts at level 3, drops to 1 and drops again at the mill to sea level. The front advances over the existing 40-second rush. Save time and the Cistern's clearing timestamp determine progress. Reduced motion advances the visible front immediately once there is supply. The banks still require a pulse.

The eastern spillway runs from (57, 47) to the existing pond at (64, 47). The moving front uses the same supply as the spring. It creates no extra water. The cliff hides part of the channel from the approach. [View from above](districts/spillway-restored-above.jpg)

[Damaged mill](districts/mill-dead-walk.jpg) · [Repaired without water](districts/mill-repaired-walk.jpg) · [Running mill](districts/mill-restored-walk.jpg)

Bloom the bank at (−4, 22) to repair the mill. Its visual drive follows supply and stops on depletion. The wheel grants no resources. The simulation still meters water through pumps, reservoirs and pipes. The two-level farm test pumps from a restored garden pond to a planter on the higher terrace, removes the power source, reloads and tests a new wire. A flat control checks power, water and inventory against the hillside setup.

## Performance sample

Chromium with SwiftShader, 720 × 432, fixed sunlight, identical cameras and restored terrain in each pair. Each sample builds the district once and renders six frames. The table omits the cold frame from the median. Times measure CPU submission plus WebGL finish calls. Browser timing and JS heap are approximate and exclude GPU memory. Build time includes initial tile generation and synchronous mesh construction. The two-core host also ran render captures. These are single terrain samples without live gameplay or landmark models. They cannot establish a frame budget on a player device.

| Scene | Layout | Detail | Build ms | Median ms | Draws | JS heap MiB |
|---|---|---|---:|---:|---:|---:|
| falls | legacy | far | 1892 | 3.7 | 16 | 95 |
| falls | island | far | 2197 | 1.2 | 18 | 207 |
| falls | legacy | near | 3441 | 4.8 | 25 | 210 |
| falls | island | near | 4902 | 3.0 | 27 | 250 |
| market | legacy | far | 1953 | 1.9 | 9 | 61 |
| market | island | far | 2097 | 1.5 | 20 | 82 |
| market | legacy | near | 2793 | 1.4 | 45 | 194 |
| market | island | near | 3962 | 3.6 | 43 | 143 |
| summit | legacy | far | 1769 | 1.0 | 7 | 56 |
| summit | island | far | 2042 | 2.3 | 17 | 94 |
| summit | legacy | near | 4861 | 1.3 | 31 | 126 |
| summit | island | near | 3987 | 1.9 | 28 | 155 |

## Verification

The 1280 × 800 camera check projects the ground at six positions in Old Market, Elder Grove and the summit, then picks it back through the game picker. The market ramp at (25, 10) and the grove ledge at (−19, 7) originally selected nearer ground. The island camera now lifts over obstructions on the sightline to the ground at the tracked position. The repeatable harness covers four headings in exploration and build views, 48 checks in total. It excludes actors, hedge and canopy geometry and physical controller input.

The broader regression run passed 509 of 511 tests. Both failures in `tests/cozy.test.ts` also occurred at `f7929658`. The existing plot prompt differs from the expected wording and the garden plot model uses 17,130 triangles against a 6,000 triangle limit. After the camera adjustment all 91 focused camera, island, picking and daylight tests passed.

## Remaining release checks

- The automatic route test opens each gate without charging the player. It proves pre-unlock exclusion and post-unlock return, with no inventory grind. A complete player campaign with all Keeper requests, companion recovery, charge costs and the locked Long Causeway is still outstanding.
- District heights, circulation and planting have a first pass. Long-range views in cloud cover and full map annotations still need attention.
- The Cistern feeds the western spring through a shared simulation rule. Check the sound mix and continuity at the eastern pond and western outlet during play.
- Test the actual chase camera, photo mode, aim and mega pulse through the arch, ridge turns and bridge on mouse and Steam Deck. The map replay does not exercise camera input.
- Repeat the performance route on desktop hardware and Steam Deck, including streaming, both quality presets and battery use. Follow [the rollback checklist](SAVES.md) on a disposable slot. Existing generation 5 settlements keep their original geography.

## Reproduce from repository root

```sh
node docs/review/island-plan/capture-districts.mjs
ONLY=falls,mill FAR=1 PHASE=restored node docs/review/island-plan/capture-districts.mjs
LANDMARKS=1 ONLY=grove,market,spire CROSSING=1 node docs/review/island-plan/capture-districts.mjs
ONLY=mill PHASE=repaired node docs/review/island-plan/capture-districts.mjs
node docs/review/island-plan/check-camera.mjs
node docs/review/island-plan/bench.mjs
node_modules/.bin/esbuild docs/review/island-plan/network.ts --bundle --platform=node --outfile=/tmp/network.cjs
node /tmp/network.cjs > /tmp/network.json
node docs/review/island-plan/routes.mjs /tmp/network.json
node_modules/.bin/vitest run --mode full tests/island-*.test.ts
```

The capture scripts use Chromium at `/usr/bin/chromium`. The map replay needs FFmpeg. Set `ONLY=landing` for a focused render.
