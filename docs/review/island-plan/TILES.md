# High island · Tile study

Using the full 19.2-tile rise gives Bloombot a mountain to climb. The valley gains waterfalls where the river drops a level. The trade-off is clearest at the Landing, where a retaining wall hides the first stretch of lawn. I would keep the summit height, widen the beach approach and bend the final staircase around the ridge to give players a view back across the island.

![Continuous and tiled high island](tiled/island.jpg)

## Follow the climb

The left frames use the previous smooth high study. The right frames use the same camera settings and player cells on stepped terrain. Both use Bloombot's idle rig at game scale. The additional oblique shots show how paths sit on the grid.

**The Landing** · The first rise is taller than Bloombot.

![Landing](tiled/landing.jpg)

**Fountain Park** · A level court lets the path skirt the fountain on the east.

![Fountain](tiled/fountain.jpg)

![Fountain court from above](tiled/court.jpg)

**River valley** · The channel drops over stepped rock. The second view shows a small crossing upstream on the summit route.

![River bank](tiled/valley.jpg)

![Crossing](tiled/river.jpg)

**Observatory** · Six short stair flights carry the last 7.2 tiles of rise. The final view looks southwest from the top.

![Final ascent](tiled/ascent.jpg)

![Summit](tiled/summit.jpg)

## What was tested

This is a disposable Blender model. It rounds the [high surface](BLOCKOUT.md) to bands 0–16 at 1.2 tiles per band. The proposed route and court override the rounding. The ground, water, trees, paving and buildings use simplified materials and geometry. The game world, region gates, saves and collision code are unchanged.

* The two-cell-wide lane runs from (8, 45) around the court to (10, 11), north to (10, −48), east to (56, −48) and up to (56, −63). It illustrates a possible crossing and climb, independent of unlock order.
* The [movement model](../../../src/core/Height.ts) uses three tiles per ramp and two per stair. The [renderer](../../../src/rendering/ChunkRenderer.ts) shows three and two treads per tile respectively. The study uses the same distinction between movement slope and visible risers.
* An independent edge-height check reaches all 314 lane cells, including 96 inclined cells and four crossing cells. The shortest orthogonal walk along the lane takes 156 moves. This checks the sample lane only. In-game navigation, progression, bridges, camera collision and placement remain untested.
* There are 8,130 overlapping flat 4 × 4 windows on dry terrain outside the lane and decks. This includes occupied ground and isolated shelves. The count measures geometry alone.

## Reproduce

Follow [the blockout setup](BLOCKOUT.md#rebuild-the-study) through generation of the height array. Render the smooth high baseline if absent. Run these commands from the project root.

```sh
d=docs/review/island-plan
python3 "$d/tiles.py"
blender -b -t 2 --python-exit-code 1 -P "$d/render.py" -- high
blender -b -t 2 --python-exit-code 1 -P "$d/render.py" -- tiles
bash "$d/tile-sheets.sh"
```
