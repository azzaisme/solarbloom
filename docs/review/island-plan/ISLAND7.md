# Island 7 · Fresh-game verification

Review for #1046, #1014 and #1007. Start the dev server and open `/?slot=2&island=1` in a fresh browser profile. The new layout remains opt-in. The owner excluded previous saves from release criteria. No migration, deletion or rollback is required for this review.

## From landing to Great Bloom

The [campaign test](../../../tests/island-campaign.test.ts) passed on seed 7. One fresh economy paid for every gate, Keeper request, regional works project, landmark and fountain upgrade. The route used salvage, crafting, solar power, drone hubs, job assignments, a condenser, pumping and pipes. At the Cistern, water reached the sea before a save round trip and remained there on reload. All ten landmarks were awake and all ten works running at tier 5. After the summit and final fountain delivery, Bloombot reached the last playable tile at (103, 7). The mainland remains deliberately closed.

**Fixed in Elder Grove.** Bloombot could reach the Keeper but a ledge cut off the ring of stumps. The [bridge landing](../../../src/core/IslandRelief.ts) now continues into that patch. The [route regression](../../../tests/island-routes.test.ts) checks every Keeper patch tile against the walkable network.

After the opening, the test logged 3,788 pulses and 492 salvage actions by the summit. It uses Cozy Mode, constant solar input, accelerated time and Walker path endpoints. It writes the pose as the game controller would, verifies the saved coordinates on reload and checks that the tile is walkable. This checks progression and costs. It does not measure playtime, physical movement, spawn placement on reload or default decay balance.

## Matched views

| Camera | Dry | Restored |
| --- | --- | --- |
| North | [Before](districts/island-dead-north.jpg) | [After](districts/island-restored-north.jpg) |
| Angled | [Before](districts/island-dead-angled.jpg) | [After](districts/island-restored-angled.jpg) |

The overviews stage the same island with gates open and distant terrain detail. [Summit return](districts/summit-return.mp4) · [River](districts/river.mp4) · [Mill crest](districts/crest.mp4) · [Market crossing](districts/market-crossing.mp4)

All [96 camera checks](camera-96.json) passed at 1280 × 800 in walking and building views. The photo camera returned to its original pose. The sealed-area cloud wall in the original ticket has since become a hedge. The [Deck](districts/gate-deck.jpg) and [keyboard](districts/gate-keys.jpg) captures stage the Mast Row hedge with the game's prompt, bindings and refusal text. The harness checks card bounds at 1280 × 800. Physical input, automatic prompt selection and sky clouds in the full scene still need review.

## Rendering measurements

[Raw measurements](island7-streaming.jsonl) from Chromium with SwiftShader, 720 × 432, fixed sunlight and identical camera stops in each fresh layout. Generation 5 provides a rendering baseline. Each stop streams terrain and renders four frames with water effects and synchronous pixel readback. Warm is the median of the last three. Slice is the longest chunk update. Heap is JavaScript memory after the stop, subject to garbage collection. These samples exclude the main game loop and HUD.

| Stop | Detail | Gen | First ms | Warm ms | Slice ms | Last draws | Heap MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| falls | low | 6 | 552.4 | 7.9 | 980.2 | 54 | 237.7 |
| market | low | 6 | 4108.5 | 2.7 | 41.7 | 78 | 190.4 |
| summit | low | 6 | 3224.2 | 2.8 | 61.5 | 48 | 232.2 |
| falls | low | 5 | 571.0 | 2.9 | 812.4 | 45 | 190.4 |
| market | low | 5 | 4063.7 | 2.3 | 39.3 | 80 | 158.9 |
| summit | low | 5 | 2260.4 | 2.1 | 48.0 | 52 | 219.9 |
| falls | high | 6 | 539.4 | 3.6 | 868.6 | 56 | 225.0 |
| market | high | 6 | 4309.5 | 2.1 | 53.8 | 78 | 187.2 |
| summit | high | 6 | 3451.7 | 3.0 | 43.0 | 48 | 248.3 |
| falls | high | 5 | 507.2 | 2.3 | 849.2 | 45 | 198.3 |
| market | high | 5 | 4135.1 | 2.7 | 40.0 | 80 | 168.5 |
| summit | high | 5 | 2868.7 | 4.0 | 41.3 | 52 | 127.1 |

All queues emptied. The market took **4.31 seconds** on its first high-detail render, compared with 4.14 seconds on the baseline. The longest island update took **980 ms** at the falls. Profile both on hardware before rollout. A three-frame median under software rendering cannot predict gameplay FPS.

## Release status

The production build passed with a large bundle warning. 756 tests across 79 selected suites passed, plus the campaign. Earlier results and checks by district are in [Delivery](DELIVERY.md).

The [fresh browser startup check](boot-check.mjs) did not confirm a visible island within five minutes at 800 × 500 on low detail with SwiftShader. The host has no hardware GPU. Recheck startup on a hardware browser before release.

Keep #1046 open for physical desktop and Steam Deck traversal, controller targeting and placement on slopes, live water audio and transitions, weather and sky visibility, battery and full-scene frame pacing. The automated campaign stops at the closed causeway. A mainland round trip would require changing the game design.

## Reproduce from the repository root

Run the browser scripts separately with Playwright and Chromium at /usr/bin/chromium.

```bash
node_modules/.bin/vitest run --mode full --testTimeout 90000 tests/{island-*,oldcity-*,automation,drone*,build-*,keepers-*,house,crafting*,living-world,prop-detail,mega-pulse,stability,bindings,padFocus,camera-*,look4-camera,region-works,cozy,water-*,pipe-visuals*,deck,glyphs,pulse-*,decay,power-*,look3-budget,*photo*,*cloud*,*gamepad*,*controller*}.test.ts
npm run build
node docs/review/island-plan/check-camera.mjs
ONLY=island PHASE=dead,restored node docs/review/island-plan/capture-districts.mjs
node docs/review/island-plan/gate-check.mjs
node docs/review/island-plan/streaming.mjs
node docs/review/island-plan/boot-check.mjs
```
