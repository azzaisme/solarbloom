# Old City Island · From peaks to sea

[Walk the valley before and after bloom](valley/README.md)

[Compare the four 3D blockouts and ramp measurements](BLOCKOUT.md)

[Island redesign #1007](https://github.com/azzaisme/solarbloom/issues/1007) · [Landform study #1015](https://github.com/azzaisme/solarbloom/issues/1015) · [Restored island before this study](../sunlit-gardens/island-courtyards.png)

From the fountain, look north through the low saddle between the Solar Spire and the Observatory. Walk south to see the water between the two headlands. The shortest route to the beach stays gentle. The biggest climbs sit beyond the first districts.

![North-up relief, sea level, contour bands and proposed drainage](terrain.png)

## District ownership · [#1018](https://github.com/azzaisme/solarbloom/issues/1018)

![Old Market and Clock Plaza before and after per-tile ownership](ownership.png)

Run `npm run dev` and open `/docs/review/island-plan/ownership.html`. The page runs two temporary simulations with the same seed. Hover over a square to compare its owners, click to restore eligible ground, toggle fog on the second district and reload the simulation in memory. Changing the selected pair resets both simulations. No save slot is opened.

The island study uses ground generation 6. Regular games and existing generation 5 saves retain their original borders pending #1021. Five test boundaries exchange 144 tiles across 17 mixed chunks. The four neighbours of the starting park, all landmark and Keeper patch footprints, and every gate stay in place. A signed offset moves a boundary by a whole number of tiles along each row or column. For overlapping claims, the lexicographically lowest district ID wins. Only shared tile edges count for adjacency.

`areaOfCell` resolves the owner. `areasInChunk` lists every owner for streaming. A district’s chunk list is coverage, so counting all its chunks in full would double-count shared ground. The grid comparison reports restorable totals, which can also change when ownership affects generated obstacles. The study leaves height, water geometry and the final island-wide perimeter for the following tickets.

## Reading the island

Each grid square spans 16 cells. The top left cell is (−96, −96), the bottom right (111, 111). Sea level is zero. The contour interval is two design bands. The existing game uses levels 0–4. The 0–16 study leaves vertical scale open for the [angled blockout #1016](https://github.com/azzaisme/solarbloom/issues/1016). Do not multiply these bands by the existing step height without testing the slopes.

The white dashed lines divide four proposed catchments. The two outer slopes shed water directly into coves. The western interior stream drops into a wooded gorge, passes under the Glasshouse bridge and meets the bay west of the Landing. The eastern stream starts below the Observatory, descends through the Clock lock and enters the Cistern. Reserve a waterfall above the basin and a slower reach to the south cape. These are design paths. Test continuous downhill flow and the spillway in #1040.

Keep the Landing at (8.5, 45.5). Let Saltwind curl around it, with the sandbar and old pier still offshore. Cut a sea arch into the western headland and a cave below the eastern cliffs. The Long Causeway stays at x 104–146, z 7–8. The eastern end continues beyond this sheet. Preserve its broken span and unlock condition.

![Current and proposed coastlines, district edges, gates, landmarks and build patches](anchors.png)

## Where each place begins

Gate numbers match the second plate. Coordinates give the first cell of each landmark. The plots show the named restoration patches. The outlined park reserves the starting district, including paths and other occupied cells. Coloured lines describe proposed shared edges. Dotted rectangles show current chunk bounds. Outlying backstreets remain unassigned in this study. Final tile ownership belongs to #1018.

| Gate | Place and landmark | Build area | Proposed edge and local relief |
|---|---|---|---|
| — | Fountain Park · fountain (7, 7) | Starting park | Shelter the lawn between the western ravine and the curved market street. Keep a level first build site. |
| 01 | Mast Row · Signal Mast (18, −26) | Tram stop | Follow the uphill street north to the tram shelf below the ridge. |
| 02 | Old Market · Market Hall (32, 14) | Market square | Step the street down towards the lock river. Keep stalls on a broad bench. |
| 03 | Saltwind Beach · Sea Lock (−6, 40) | Boardwalk | Bend the street around the low dunes. Keep the gate on the final approach to the lock. |
| 04 | Elder Grove · Elder Tree (−20, −4) | Ring of stumps | Taper the grove between the stream gorge and a dry ravine beside the park. |
| 05 | Cistern Basin · Old Cistern (56, 48) | Spillway | Set the water gate at the river bend where the southern ravine opens out. |
| 06 | Clock Plaza · Clock Tower (64, 4) | Plaza | Cross the river by the lock bridge to a rounded high terrace. Descend east to the causeway. |
| 07 | The Terraces · Rooftop Core (6, −52) | Roof garden | Cut planted shelves into the north face above the Mast Row ridge. |
| 08 | Glasshouse Gardens · Great Greenhouse (−50, −10) | Nursery beds | Hang gardens on the west wall of the gorge above the bridge. |
| 09 | Observatory Hill · Sky Observatory (60, −66) | Hilltop | Follow the spur east of the saddle. Keep the glide gate clear of the river source. |
| 10 | Spire Heights · Solar Spire (−50, −66) | Spire Square | Climb the western ridge to the cliff above the sea stacks. |

## Save review

**No saved coordinate moves are proposed.** Keep existing saves on their original terrain pending #1021. Applying the new outline to an old save in place could submerge buildings or strand Bloombot. The largest cut removes rectangular outer corners. Review the cost of losing that build space before approving the outline.

| Comparison against main at 271330b | Cells |
|---|---:|
| Current non-sea cells inside proposed sea, excluding retained decks | 7,955 |
| Current non-sea cells inside proposed channels | 769 |
| Current sea cells inside proposed land | 119 |

[Cell review CSV](review.csv) contains the first two sets. It samples cell centres against the proposed coast and a 1.25-cell radius around each river. Current non-sea includes inland water. The water flag covers authored regional water and undrained regional ponds only. Blank anchors can still hold player structures, paths, collectibles or other authored content. This is a footprint comparison, not a scan of player saves or a slope clearance test.

The coastline misses all ten gate footprints, eleven landmark footprints, ten plots, the starting park, jetty, on-sheet causeway and authored movement islands and roofs. The channels intersect **six Glasshouse gate cells, four Clock gate cells and six Cistern gate cells**. Preserve the two bridge decks and the hover crossing at those coordinates. Check approaches, bypasses and height differences in the blockout. Do not move a gate to make the river fit.

## Reproduce

Run from the repository root with project dependencies installed and Python 3 with NumPy, SciPy and Matplotlib available.

```sh
node_modules/.bin/esbuild docs/review/island-plan/snapshot.ts --bundle --platform=node --outfile=/tmp/island.cjs
node /tmp/island.cjs > /tmp/island.json
python3 docs/review/island-plan/plan.py /tmp/island.json
```

The snapshot reads the game layout. The Python script owns the proposed shapes, checks protected cells and writes both plates and the CSV. No game data is written.
