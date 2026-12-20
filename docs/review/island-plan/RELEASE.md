# Island release audit

See the [subsequent implementation review](DELIVERY.md) for updated issue status, regression fixes and measurements.

**Hold release.** Six of 40 issues meet their checks on the review branch. The count includes the parent and seven sub-epics. Gameplay under test is `33e9d729`. Both main and testing pointed to `271330b3` during review. New games still use generation 5 by default. For an island trial use `?slot=2&island=1` only with an empty disposable slot.

## Release decisions

- [The causeway guard](../../../tests/island-release.test.ts) passes on both layouts. The game intentionally turns players back. The epic requires a playable mainland return. Resolve that scope before signing off.
- Preserve older settlements on generation 5. [Save and rollback checks](SAVES.md) passed with disposable early, mid and late fixtures, including repeated round trips and recovery from a truncated write. Unsupported layouts remain protected. No in-place terrain conversion was attempted. Repeat backup and restore on devices.
- Run an unassisted campaign from the boat through every gate and Keeper, the Cistern, hillside machines, summit descent and causeway. Compare identical routes on each layout with fixed weather, clouds, controller prompts and low and high graphics presets on desktop and Steam Deck. Log frame spikes during streaming, memory and draw counts.

## Test report

473 of 475 selected tests passed in 57 files. TypeScript and the Vite production build passed with a bundle size warning from Vite. Both failures in [cozy.test.ts](../../../tests/cozy.test.ts) were [also observed at f7929658](GEOGRAPHY.md). The plot message says “Turn all the ground…” where the test expects “Restore”. The garden uses 17,130 triangles against a 6,000 limit. Neither assertion was relaxed.

The [opening bot](../../../tests/oldcity-bot.ts) previously stopped restoring after tier one. It now checks living ground before attempting a hedge. All four runs reached the first Keeper with zero longest idle seconds. Times are simulated minutes and seconds.

| Layout | Seed | Salvage | Solar | Charger | Fountain | Hedge | Keeper |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Legacy | 7 | 1:03 | 1:08 | 1:10 | 1:23 | 1:37 | 1:49 |
| Legacy | 21 | 1:03 | 1:10 | 1:12 | 1:25 | 1:40 | 1:43 |
| Island | 7 | 1:02 | 1:07 | 1:09 | 1:22 | 1:36 | 1:47 |
| Island | 21 | 1:02 | 1:08 | 1:10 | 1:25 | 1:40 | 1:52 |

[Ten Keeper requests](../../../tests/island-keeper-release.test.ts) passed in one island save with reloads after delivery and patch restoration. The test checks a path from a fixed origin then places the bot at its end. Gate costs, inventory, restoration and district completion are assisted. [Friendship tests](../../../tests/keepers-arcs.test.ts) stage resources and works on both layouts.

[Camera samples](release-camera.json) matched all 48 target tiles across six positions, four headings and two modes at 1280 × 800. The check excludes actors, vegetation and physical input.

## Ticket review

All eleven districts have [overhead and walking views](GEOGRAPHY.md) at three stages. For every regional ticket also verify gate opening alone leaves the ground dead and local blooming preserves tile selection and access to Keepers, resources and gates.

| Ticket | Review | Evidence and remaining checks |
| --- | --- | --- |
| [#1007](https://github.com/azzaisme/solarbloom/issues/1007) | Open | The [district gallery](GEOGRAPHY.md) and [traversal](valley/traversal.mp4) cover visual evidence. Mainland access, full progression, continuous drainage and device checks remain open. |
| [#1008](https://github.com/azzaisme/solarbloom/issues/1008) | Verified | [Plan](README.md), [scale study](BLOCKOUT.md) and [valley](valley/README.md) completed. The high study chose 16 bands at 1.2 tiles. Production drainage and traversal remain separate work. |
| [#1009](https://github.com/azzaisme/solarbloom/issues/1009) | Open | Ownership and save compatibility pass. Surface agreement and cliff inspection remain. |
| [#1010](https://github.com/azzaisme/solarbloom/issues/1010) | Open | Shore and arch tests cover parts of the coast. Offshore access and cave traversal remain. |
| [#1011](https://github.com/azzaisme/solarbloom/issues/1011) | Open | Eleven sets of matched captures exist. Verify the local interactions below in gameplay. |
| [#1012](https://github.com/azzaisme/solarbloom/issues/1012) | Open | The [route map](route.png) and picker checks cover individual segments. Check progression, followers and wayfinding together. |
| [#1013](https://github.com/azzaisme/solarbloom/issues/1013) | Open | Channel drainage passes locally. Confirm the complete network and powered machinery. |
| [#1014](https://github.com/azzaisme/solarbloom/issues/1014) | Open | Farm tests cover supplied and interrupted networks. Construction previews and release checks remain. |
| [#1015](https://github.com/azzaisme/solarbloom/issues/1015) | Verified | [North-up contours and catchments](terrain.png), [anchors](anchors.png) and [coordinate review](review.csv) document existing and proposed boundaries, landmarks, gates and site risks. |
| [#1016](https://github.com/azzaisme/solarbloom/issues/1016) | Verified | [Four camera comparisons](BLOCKOUT.md) measure ramp costs, visibility and flat sites. The [tile study](TILES.md) records the taller alternative. |
| [#1017](https://github.com/azzaisme/solarbloom/issues/1017) | Verified | [Storyboard](valley/storyboard.jpg) and [clip](valley/traversal.mp4) cover all three states. [Notes](valley/README.md) distinguish blooming from Sluice releasing water. |
| [#1018](https://github.com/azzaisme/solarbloom/issues/1018) | Verified | [Ownership tests](../../../tests/island-ownership.test.ts) check unique coverage, neighbours, negative seams, narrow tips, mixed chunks, anchors and independent fog, counts and quest credit after reload. |
| [#1019](https://github.com/azzaisme/solarbloom/issues/1019) | Open | Height and picker tests cover stairs and crests. Compare feet, build surface and picking at the same bridge and ramp edges after reload. |
| [#1020](https://github.com/azzaisme/solarbloom/issues/1020) | Open | [Cliff comparisons](CLIFFS.md) and seam tests cover geometry. Inspect texture stretches, floating props, light leaks and moving detail transitions. |
| [#1021](https://github.com/azzaisme/solarbloom/issues/1021) | Verified | [Layout policy](SAVES.md) and [fixture tests](../../../tests/island-saves.test.ts) cover early, mid and late settlements, objectives, rewards, repeat saves and fallback. Keep existing coordinates on their original layout. |
| [#1022](https://github.com/azzaisme/solarbloom/issues/1022) | Open | Shore tests cover land and sea. Check foam, collision and minimap agreement across streamed headland corners. |
| [#1023](https://github.com/azzaisme/solarbloom/issues/1023) | Open | Offshore rocks are scenery. Verify accessible discoveries, safe returns and fish and reflection behaviour across water states. |
| [#1024](https://github.com/azzaisme/solarbloom/issues/1024) | Open | Western arch passage is tested. Verify upper traversal, eastern cave, follower clearance, shadows and targeting. |
| [#1025](https://github.com/azzaisme/solarbloom/issues/1025) | Open | [landing](districts/landing-partial-walk.jpg) · Bot reaches salvage and park. Check the boat to Sea Lock walk before upgrades and the local pool transition. |
| [#1026](https://github.com/azzaisme/solarbloom/issues/1026) | Open | [park](districts/park-partial-walk.jpg) · Bot completes the fountain and hedge. Check objective visibility, fence exits and solar tutorial readability in play. |
| [#1027](https://github.com/azzaisme/solarbloom/issues/1027) | Open | [grove](districts/grove-partial-walk.jpg) · Grove route tests cover paths. Check canopy occlusion and companion passage under the bridge. |
| [#1028](https://github.com/azzaisme/solarbloom/issues/1028) | Open | [market](districts/market-partial-walk.jpg) · Market tests cover stall access. Verify prompts, tile targeting and placement beside the stairs. |
| [#1029](https://github.com/azzaisme/solarbloom/issues/1029) | Open | [mast](districts/mast-partial-walk.jpg) · Verify ridge silhouette from below, wire visibility and tracking along the pass. |
| [#1030](https://github.com/azzaisme/solarbloom/issues/1030) | Open | [basin](districts/basin-partial-walk.jpg) · Verify basin inlet, outlet and escape route before and after water returns. |
| [#1031](https://github.com/azzaisme/solarbloom/issues/1031) | Open | [farm](districts/farm-partial-walk.jpg) · Farm tests compare stepped and flat supply. Walk the terraces and aim across the risers. |
| [#1032](https://github.com/azzaisme/solarbloom/issues/1032) | Open | [glass](districts/glass-partial-walk.jpg) · Check hanging gardens from below and interaction prompts along the cliff stairs. |
| [#1033](https://github.com/azzaisme/solarbloom/issues/1033) | Open | [clock](districts/clock-partial-walk.jpg) · Check clock operation, radial approaches and build footprints around the square. |
| [#1034](https://github.com/azzaisme/solarbloom/issues/1034) | Open | [Walker replay](route.mp4) shows paths and return with costs waived. Verify the intended ability order, travel times and full paid route. |
| [#1035](https://github.com/azzaisme/solarbloom/issues/1035) | Open | [spire](districts/spire-partial-walk.jpg) · Check the cliffside silhouette and camera on connections between levels. |
| [#1036](https://github.com/azzaisme/solarbloom/issues/1036) | Open | Route tests cover locked and open gates and reload points. Check fence gaps, bridge traps and travelling followers after fast travel. |
| [#1037](https://github.com/azzaisme/solarbloom/issues/1037) | Open | [summit](districts/summit-partial-walk.jpg) · Check landmark recognition through fog and clouds, drone clearance and descent. |
| [#1038](https://github.com/azzaisme/solarbloom/issues/1038) | Open | 48 terrain picks passed. Check normal and mega pulses, guidance and obstruction by props with mouse and controller in both directions. |
| [#1039](https://github.com/azzaisme/solarbloom/issues/1039) | Open | Compare map and north bearings at two junctions and compare early and late summit views. |
| [#1040](https://github.com/azzaisme/solarbloom/issues/1040) | Open | River tests trace channel cells to sea and eastern flume to pond. Document catchment levels, tributaries and lifts from the Cistern to both outlets. |
| [#1041](https://github.com/azzaisme/solarbloom/issues/1041) | Open | Dry, mid-flow reload, reduced motion and refill cases pass. Verify leaving, skipping and repeating the sequence without duplicate rewards. |
| [#1042](https://github.com/azzaisme/solarbloom/issues/1042) | Open | Fall seam and foam tests pass. Inspect bends, bridge audio, low flow, fish and pads through level transitions. |
| [#1043](https://github.com/azzaisme/solarbloom/issues/1043) | Open | Mill captures show dry and running states. Verify actual downstream machine output and interruption when supply fails. |
| [#1044](https://github.com/azzaisme/solarbloom/issues/1044) | Open | Exercise placement, rotation, relocation and removal with previews on mixed heights. Check foundations, tools and solar tracking from both directions. |
| [#1045](https://github.com/azzaisme/solarbloom/issues/1045) | Open | Farm supply tests cover interruptions. Check drone clearance and shortage recovery after reload with decay and Cozy Mode. |
| [#1046](https://github.com/azzaisme/solarbloom/issues/1046) | Open | Results below cover simulations and isolated scenes. A continuous campaign, real desktop and Steam Deck runs and live streaming measurements remain. |

## Isolated rendering measurements

[Raw samples](release-bench.jsonl) from Chromium with SwiftShader at 720 × 432. Each restored scene builds a chunk set once and draws six walking views. Times in milliseconds include the first frame and five subsequent frames. Draws refer to the last frame. Heap is approximate JavaScript memory. Other checks ran concurrently. Near and far select geometry detail only. The short software-rendered samples cannot establish GPU performance, device memory or live streaming hitches.

| Scene | Layout | Detail | Build | First | Warm median | Warm max | Draws | Heap MiB |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| falls | legacy | far | 3703.4 | 1522.3 | 1.3 | 8.4 | 16 | 136.3 |
| falls | island | far | 3125.8 | 1076.5 | 2.2 | 12.7 | 18 | 200.2 |
| falls | legacy | near | 4702.1 | 1221.7 | 7.4 | 39.9 | 25 | 311.6 |
| falls | island | near | 4643.3 | 1304.3 | 1.6 | 2.7 | 27 | 277.9 |
| market | legacy | far | 915.2 | 547.9 | 1.0 | 1.5 | 9 | 67.1 |
| market | island | far | 985.1 | 799.2 | 1.0 | 1.9 | 20 | 82.6 |
| market | legacy | near | 1631.6 | 740.8 | 1.4 | 10.9 | 45 | 202.6 |
| market | island | near | 1642.3 | 689.6 | 1.0 | 3.5 | 43 | 155.0 |
| summit | legacy | far | 967.2 | 312.2 | 0.9 | 2.5 | 7 | 58.1 |
| summit | island | far | 965.0 | 622.1 | 1.1 | 2.0 | 17 | 94.8 |
| summit | legacy | near | 1577.3 | 530.4 | 1.9 | 2.3 | 31 | 213.9 |
| summit | island | near | 1782.2 | 1676.4 | 3.6 | 3.9 | 28 | 170.9 |

## Reproduce from repository root in Bash

```bash
node_modules/.bin/vitest run --mode full --testTimeout 90000 tests/{island-*,save*,oldcity-*,automation,drone*,build-*,keepers-*,house,crafting*,living-world,prop-detail,mega-pulse,stability,bindings,padFocus,camera-*,look4-camera,region-works,cozy}.test.ts
node docs/review/island-plan/check-camera.mjs
node docs/review/island-plan/bench.mjs
```
