# Decisions on the island

The island is a restoration sandbox. A run starts on the jetty, opens the park, wakes Keepers and culminates in the Great Bloom. Afterward the player can finish friendships, gardens and machines. An empty battery costs time and a walk home. It never erases work.

* At the jetty, salvage the crate and decide how to split Scrap between the fountain and a first power network. The card introduces power when charge runs low.
* At a newly pruned hedge, meet the local Keeper or keep exploring. The marker leads to a sleeping robot, then finds material for the waking gift if necessary. The gift uses the largest eligible stack.
* A pinned request determines which region to work in. Prioritize gathering or use supplies already carried. After the named patch and local works, remaining green ground counts toward the landmark. Show a reachable tile and the outstanding count. Send a delivery to its actual recipient.
* A prepared tile makes a good next pulse. A detour to a charger or a meal lets the player keep working. The low-charge hint takes priority and the request resumes afterward.

Opening regression targets for new, regular and practiced walkers are first salvage in 15 seconds and a Keeper awake within 25, 20 and 15 simulated minutes respectively. No walker may be stranded. Vary decision time, when to sprint and whether to prioritize prepared soil. These are generous failure limits for scripted routes. Do not tune game difficulty from them without comparing against human play.

## Opening checks

The profiled walkers follow the starting hint and take the crate before leaving the jetty. The original route ignored the hint and left the crate until after the park. The following ranges are in simulated seconds, on island seeds 7, 21 and 52, rounded to the nearest second.

| Walker | First salvage | First solar panel | Fountain awake | First Keeper awake | Longest idle | Stranded |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| New | 1 | 33 | 161–162 | 203–208 | 0 | 0 |
| Regular | 1 | 21 | 109 | 141–142 | 0 | 0 |
| Practiced | 1 | 19 | 81 | 107–108 | 0 | 0 |

All nine openings succeeded. Repeat with `npx vitest run --mode full --maxWorkers=1 tests/island-pace.test.ts`. The walkers resolve travel time from legal paths and move the pose to each endpoint. They do not simulate camera aim or navigation errors. The separate market handoff tests stage intermediate states. The existing full island campaign test fixes daylight and disables decay, so it is a progression check only. No human timing, natural Great Bloom win or balance calibration is claimed here.
