# Saltwind to the summit

Review branch for [#1007](https://github.com/azzaisme/solarbloom/issues/1007). The earlier [release audit](RELEASE.md) is a snapshot from before these changes. Try the island in a **new disposable browser profile** with `/?slot=2&island=1` on the development server. The standard layout and mainland policy are unchanged.

## Island 3 · Saltwind

| View | Earlier layout | Neglected | Restored |
| --- | --- | --- | --- |
| Eastern cave | [Before](districts/grotto-before-walk.jpg) | [Dry](districts/grotto-dead-walk.jpg) | [In bloom](districts/grotto-restored-walk.jpg) |
| Inland mouth | [Before](districts/grotto-before-reverse.jpg) | [Dry](districts/grotto-dead-reverse.jpg) | [In bloom](districts/grotto-restored-reverse.jpg) |
| From the bay | [Before](districts/grotto-before-water.jpg) | [Dry](districts/grotto-dead-water.jpg) | [In bloom](districts/grotto-restored-water.jpg) |
| From above | [Before](districts/grotto-before-above.jpg) | [Dry](districts/grotto-dead-above.jpg) | [In bloom](districts/grotto-restored-above.jpg) |
| Shelf | [Before](districts/shelf-before-walk.jpg) | [Dry](districts/shelf-dead-walk.jpg) | [In bloom](districts/shelf-restored-walk.jpg) |
| Shelf from above | [Before](districts/shelf-before-above.jpg) | [Dry](districts/shelf-dead-above.jpg) | [In bloom](districts/shelf-restored-above.jpg) |

From the jetty, take the eastern side of the beach through (11, 44) to reach the seven shelf cells. Both columns at x 11–12 lead back to sand. The shelf stays above the surf through the Cistern sequence. The game has no separate tidal clock. Offshore skerries remain scenery, with no rewards placed there. The original sandbar and climbing challenge retain their own rules.

The existing western arch has walking columns 4 and 5. The new eastern passage uses 11 and 12, across rows 38–40. Side piers block movement. Construction is excluded throughout both passages. The crowns are scenery. Use the boardwalk to reach the ridge. A second walkable floor over the same cells would require distinct support for targeting and movement. [Walker checks](../../../tests/island-routes.test.ts) cover returns, closed gates, the cave and shelf, and buddy recovery after travel and reload.

## Island 5 · Wayfinding

[Early summit study](districts/summit-dead-vista.jpg) · [Restored summit study](districts/summit-restored-vista.jpg) · [Route diagram](route.png)

The summit images use one review camera with distant meshes and atmospheric haze. They stage the districts in both conditions with the map open. They do not test locked-region fog. In play, hidden cells suppress new wayfinding labels. The overview anchors labels at the actual terrain height. The minimap points north and shares uphill bearings with the overview. Check the westward climb from Elder Grove and the northward market stairs against their physical slopes. Closed crossings use barricades and open bridges use a plank symbol.

[Keeper movement](../../../src/gameplay/KeeperSystem.ts) rechecks the next tile and cancels unreachable tending jobs. Tests send a visiting Keeper through the timber crossing and eastern cave in both directions. The buddy drone is the travelling follower. Keepers retain their existing visiting and garden routines.

## Island 6 · Watershed

Read this table alongside the [terrain contours](terrain.png) and [original catchment plan](README.md). Each level is 1.2 tiles. Waking the Old Cistern releases the two springs through the existing aquifer rule. The two freshwater bodies retain separate volume accounting. There is no surface stream running uphill from the deep pond to the ridge.

| Segment | Levels | Water destination |
| --- | --- | --- |
| Western spring at (−3, 13) to the pool at (−3, 16) | 3 → 1 | Side cells drain into the central channel. |
| Mill fall at (−3, 22) through the Sea Lock to z 48 | 1 → 0 | The canal drains into the sea. Saltwater cannot supply the wheel. |
| Repaired bank at (−4, 22) via (−4, 25) to (−9, 25) | 0 → 0 | The wheel diverts freshwater to beds at x −9 and −8, z 24 and 25. |
| Eastern spillway at (57, 47) through (64, 47) | 2 → 0 | The deep pond stores water. The spillway adds no duplicate supply. |
| Terrace pump at (8, −41) to planter at (10, −48) | 7 → 8 | **Powered lift** on the independent farm pond. Loss of electricity stops pumping. |

[Damaged](districts/mill-garden-dead-walk.jpg) · [Repaired but dry](districts/mill-garden-repaired-walk.jpg) · [Running](districts/mill-garden-restored-walk.jpg) · [Overhead](districts/mill-garden-restored-above.jpg)

Restore the mill bank separately. The garden is supplied once the water front reaches the mill and the canal exceeds the normal dry threshold. One withdrawal debits the canal once. Fields outside these four cells use their normal sources. A pipe remains a fallback. The wheel produces no items, electricity or additional water. Cozy Mode protects the flowers from neglect when supply fails.

[River tests](../../../tests/island-river.test.ts) trace every active channel cell to sea, verify the eastern lip meets its pond, and exercise the wheel through interruption, overflow, reload and decay. [Farm tests](../../../tests/island-farm.test.ts) compare the lift with a flat control.

## Reproduce the views

Run these commands from the repository root with Node, Playwright and Chromium installed. Before images were captured on the earlier terrain.

```sh
ONLY=grotto,shelf PHASE=dead,restored node docs/review/island-plan/capture-districts.mjs
PANORAMA=1 LANDMARKS=1 ONLY=summit PHASE=dead,restored node docs/review/island-plan/capture-districts.mjs
ONLY=mill-garden PHASE=dead,repaired,restored node docs/review/island-plan/capture-districts.mjs
```
