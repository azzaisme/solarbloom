# Solarbloom mesh review

[Object list with code links](objects.md) · [Searchable inventory](index.html) · [Spreadsheet](meshes.csv) · [Scrap pickup clip](../island-plan/props/pickup.mp4)

## First pass through Old Market

Before on the left, after on the right. The upper pair uses the fallback rendering path in the original screenshot. The lower pair follows the same approach to the street.

![Scrap pile and roadside planting before and after](../island-plan/props/comparison.jpg)

The loaded rubble model had a separate problem with loose blocks hanging above the ground. Both paths now use the same motor casing, copper loops, angled vent, pipe, gear and nuts. The mesh shrinks with the remaining salvage. Other resource piles keep their authored models and have distinct procedural alternatives while loading. [Loaded model before](../island-plan/props/before-loaded-detail.jpg) · [Loaded model after](../island-plan/props/after-loaded-detail.jpg)

The review harness now loads prop models before building chunks when landmarks are enabled. The before image of the loaded model was captured before the surrounding paving texture had settled. The primary comparison above uses matching textured ground.

## Collection and planting

[Original particle arc](../island-plan/props/pickup-before.mp4) · [New pickup sequence](../island-plan/props/pickup.mp4)

| Pop | Landing | Pull |
|---|---|---|
| ![Loose parts](../island-plan/props/pickup.jpg) | ![Settled on the paving](../island-plan/props/pickup-land.jpg) | ![Flying into Bloombot](../island-plan/props/pickup-suction.jpg) |

Each piece tumbles, bounces and rests for at least 0.4 seconds before the pull begins. Collection still credits the inventory immediately. Up to four items per action and sixteen in flight share a bounded pool.

The clip uses the game renderer, Bloombot model and particle pool in a fixed seed 7 market scene. One successful salvage triggers the effect. The camera stays fixed and the demo keeps the terrain mesh static. It isolates the pickup animation from the normal chunk rebuild. The pack position follows Bloombot in the game. Reduced motion keeps a quiet glint at the source.

Restored verges now use blades, flower clusters and wind animation. Dune tufts use dry blades. Shrub pockets grow on restored path edges, in meadows and beneath trees. The additional plantings avoid landmark clearings, beach edges, ramps, occupied tiles and player paths. Market planters and restored courtyards have mixed plant heights.

## What to inspect next

| Priority | Visible objects | What to look for |
|---|---|---|
| 1 | Market stalls, fruit trays, fabric, benches, planters and drinking fountains | Flat awnings, identical produce, hard square rims and thick poles |
| 2 | Retaining walls, blank stair ends, rock shelves, broken masonry and dig sites | Repeated zigzags, abrupt joins and disconnected stones |
| 3 | Garden plots, reed beds, crop sprouts, rooftop grasses and distant trees | Cones, flat discs, uniform spacing and abrupt changes at distance |
| 4 | Street furniture, gates, posts, drains, lookouts and journal stands | Simple substitutes that appear when assets are unavailable |
| 5 | Farm machines, bird boxes, compost bins, rooftop equipment, pipes and wires | Plain housings, floating fasteners and missing supports |
| 6 | House furnishings, decorations, drone attachments, wildlife and visitor accessories | Check the assembled silhouette before replacing individual parts |

## Reading the inventory

The scan covers 379 tracked TypeScript files under src and 395 tracked GLB files. It records 1,403 direct primitive references, 719 helper calls, 215 template calls, 12 selectors or variable shape calls, and all 491 GLB mesh definitions. The CSV includes the path, line, column or mesh index, and a short code excerpt or node and material names. Download the HTML and open it locally to filter the list without a server.

Counts describe references and mesh definitions. A single loop can draw many instances and one detailed model can include many simple parts. The scan cannot judge the finished silhouette of a composite mesh, spot every shape baked into a larger mesh, or identify all custom shader geometry. Pending, retired and distant assets have separate labels. Triangle counts of 120 or less are an inspection aid. Effects, selection overlays, internal parts and distant models can be intentionally simple.

## Reproduce

Run from the repository root with Chromium, FFmpeg and the project dependencies installed.

```sh
node scripts/mesh-audit.mjs
node docs/review/island-plan/capture-props.mjs
node_modules/.bin/vitest run --mode full tests/prop-detail.test.ts tests/planting-zones.test.ts tests/look3-budget.test.ts
```
