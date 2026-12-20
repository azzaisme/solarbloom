# Settlement compatibility · [#1021](https://github.com/azzaisme/solarbloom/issues/1021)

Part of [the terrain work](https://github.com/azzaisme/solarbloom/issues/1009) for [the island redesign](https://github.com/azzaisme/solarbloom/issues/1007).

## Decision

Keep each settlement on its original generator. Save format 8 supports the Old City (generation 5) and the island study (generation 6). New campaign games still start on 5. The earlier pre-v8 fresh-start policy is unchanged.

| Approach | Effect on a settlement |
| --- | --- |
| Keep the original layout | Rebuild terrain from the saved seed and ground generation, then apply the existing deltas. Addresses, networks and paid placements stay together. This requires retaining the original generator. |
| Replay coordinates on the island | Deterministic, but the late fixture's reservoir at (56, −61) goes from four tiles at level 4 to stairs at levels 15.75 and 15.25. Its footprint fails the build check. |
| Relocate conflicting footprints | Would require a stable ordering and a search for legal pads, then rerouting paths, pipes, wires and actors, rechecking ownership and quests, and refusing unresolved conflicts. No such conversion ships here. |

The original v8 ground layer already carries the generation. The next successful save writes an additional `layoutKey` of `ground/<generation>/<seed>`. It catches accidental changes to either field. It cannot detect a hand-edited legacy file which already named another supported layout before its first keyed save. Keep generation IDs stable when changing geography.

The reader checks for one unambiguous ground layer, a supported generator, an integer seed and agreement with the key when present. A mismatch stops before simulation, sketch import or autosave. A [headerless slot](layout-slot.png) stays occupied. A [stale current header](layout-warning.png) still encounters the guard at load time. A running game also checks the original grid seed and generation before packing dirty chunks.

## Coordinate and reward inventory

| Saved data | Dependency |
| --- | --- |
| Seed, layers, layer origins, generation, pond and dig exceptions | Terrain, slope, ownership, set pieces and procedural plots. Heights are regenerated. |
| Packed tiles indexed by layer and chunk | Cell offsets store changed ground, bloom, plants, growth, cleared obstructions and transitions. Unvisited chunks can remain packed. |
| Laid paths, directions, unpaid cells, edging, decorations and plot choices | Local cell and edge keys, plot anchors, rotation, occupancy and refund eligibility. |
| Machines, including buildings, cores, upgrades and stores | Stable IDs, layers, anchors, footprints, charge and in-flight production. Occupancy is rebuilt. |
| Water levels, pipes, power cells, pole lighting and wires | Body anchors, pipe coordinates, machine and endpoint IDs. Connectivity is derived. |
| Progression, areas, gates, links, caches, piles, pages and Keeper tasks | District and authored object IDs, fog, delivered quantities and target locations. |
| Backpack, store, blueprints, unlocks, cat claims and firsts | Existing balances and reward history must survive without replaying completion events. |
| Bloombot, drones, Keeper tending and cat activity | Layer-local positions, facing, targets, home IDs and timers. A valid spawn also needs a reachable objective. |

## Evidence

The three [fixtures](../../../tests/fixtures/layout) are synthetic v8 snapshots saved by commit `bae0559d` with seed 7. They contain no player data. The compatibility suite opens each three times with a new simulation, checks paths to the fountain, Pylon and the observatory respectively, checks every occupied machine square and compares saved tile bytes, inventory, gate state, actors and rewards. The established gardens include a laid path, pump, reservoir, pipe run, wired solar panel and charger. The late one also contains the summit reservoir. The tests compare plain and compressed round trips with a fixed wall clock after the first key is added.

Run `node_modules/.bin/vitest run --mode full tests/island-saves.test.ts tests/save*.test.ts tests/stability.test.ts tests/oldcity-salvage.test.ts` from the project root.

## Backup, recovery and rollback

1. Before trying any future conversion, close the game and other tabs. Copy the complete slot family outside the live profile, including the primary, header, previous snapshot and backups. Preserve exact bytes, including any `SB4z:` prefix. Keep a separate copy of the profile for photos and Tide's sketches.
2. On desktop and Steam Deck, copy the user data folder. Linux normally uses `~/.config/Solarbloom/` with `saves/solarbloom.save.N.sav` and its companions. In a browser, back up the site's local storage entries starting with `solarbloom.save.N` plus the IndexedDB databases `solarbloom.photos` and `solarbloom.sketches`. Use the same browser profile and origin for recovery.
3. Test on a disposable copy. Keep the original intact until a compatible build can load, save, reopen, and verify placements, connections, objectives and inventory. Never change the generation or remove the key to bypass a warning.
4. For an incompatible layout, return to the title and use the matching build. For a damaged write, the asynchronous loader tries the slot's previous snapshot and attempts to archive the unreadable primary. Storage limits can prevent backups, and normal rotation keeps at most three. A previous snapshot can predate recent progress.
5. On failed conversion or verification, close the test build, keep its output separate for diagnosis, and restore the entire original slot family and associated media from the external copy. Open it in the build that created it. Check the last objective, position and buildings before resuming. An older build that predates the island guard may misread generation 6.
