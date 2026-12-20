# The quiet river · [#1017](https://github.com/azzaisme/solarbloom/issues/1017)

[Watch the 22-second traversal](traversal.mp4?raw=true) · [North-up plan](../README.md) · [Height comparisons](../BLOCKOUT.md) · [High tile study](../TILES.md)

Bloombot arrives at a dead valley. Let the player see exactly what a pulse can do at the fountain, then find something it cannot fix alone. Grass can fill the spillway while the riverbed stays cracked and dry. Bringing back the river needs Sluice.

![Rows show dead, partly bloomed and restored. Columns follow Saltwind, the fountain and the channel.](storyboard.jpg)

## Storyboard

| Time | What changes | What stays out of reach |
|---|---|---|
| 0–6 s | Walk inland from the Saltwind jetty between dead trees on bare soil. The dry fountain and Observatory frame the climb. | Both the valley and the channel start dead. Only the sea has water. |
| 6–9 s | Bloom the park and its approach. Grass and tree canopies replace dead ground and branches. The fountain starts running locally. | The market road and river are still dry. |
| 9–15 s | Bloom the market road, then green the spillway as Bloombot reaches the bank. | The exposed bed makes the missing water obvious even after the ground blooms. |
| 15–22 s | Help Sluice wake the Old Cistern. Water appears upstream, cascades down the rock shelves and passes Bloombot. | The skyline and far bank remain dormant. Further unlocks belong to their own regions. |

Use the existing [Sluice requests](../../../../src/data/oldcity.ts) for the story beat. Free the valves with gears, pulse the spillway, then repair the Cistern with clay and copper. The clip compresses these actions into captions and timed state changes. It does not award progression or spend resources.

## Terrain decisions

* Retain the high study's 0–16 bands at 1.2 tiles each. The summit tops out at 19.2 tiles. Follow the jetty at (8,45) up three levels to Fountain Park, turn east around the fountain and climb a fourth level to the bank at (46,8). The test route spans 75 horizontal tiles.
* Follow the tidal shelf into the valley. Use the curved street between the fountain and market, then the channel as the eastern border. Keep the Observatory on the ridge at (60,−66). The prototype uses rectangular reveal groups for timing only. Region ownership and gates stay unchanged.
* Keep fountain circulation local. Tie river flow to the Cistern repair. The Old Cistern is downstream of this camera. A remote release at the headwaters is a proposed story connection that still needs a clear visual or dialogue cue.

## Open questions

The study stages the original game models on simplified terrain. It uses a guided camera, preset bloom groups and a timed water front. The channel follows the terrain mask. Its shelves can create uphill reaches and exposed seams. Verify continuous source-to-sea drainage, physical crossings and the route back before adopting this layout. Test free camera collisions, building shelves, save compatibility and Steam Deck performance separately.

## Run the review

From the repository root with project dependencies installed, run `npm run dev` and open `/docs/review/island-plan/valley/`. Choose **Story** to replay the reveal. Use the slider and three state buttons to compare one position, or **Walk** to traverse a selected state. This page starts a separate PlayCanvas application. It never boots the campaign or reads a save.

The cropped terrain is checked in. To regenerate it, create the height array using [the blockout instructions](../BLOCKOUT.md#rebuild-the-study), then run `python3 docs/review/island-plan/valley/export.py`. To rebuild the evidence with Chromium, Playwright, FFmpeg and ImageMagick installed, run the following from the project root.

```sh
d=docs/review/island-plan/valley
node "$d/capture.mjs"
node "$d/capture.mjs" --clip
bash "$d/evidence.sh"
```
