# itch.io page art

Every picture and clip for the Solarbloom itch.io page, shot in the 0.1.36 release (the redesigned island) from the
follow camera with the HUD off, except `10-pulsing-dead-ground.jpg`, which shows the game being played. The restored
shots come from an island earned in play: the campaign test plays a new garden from the landing to the Great Bloom,
all ten landmarks awake. The dead shots come from a new garden. Both are in spring.

To make them again, see the top of [capture-itch.mjs](capture-itch.mjs). It runs every step through the heavy lock.

## Banner and cover

| File | Size | KB | What it shows |
| --- | --- | ---: | --- |
| `banner-1920x480.jpg` | 1920 × 480 | 213 | The Solarbloom title and "Bring a dead island back to life" over Bloombot on the tidal shelf at golden hour, the dock and the bay behind |
| `banner-3840x960.jpg` | 3840 × 960 | 548 | The same, at twice the size |
| `cover-630x500.jpg` | 630 × 500 | 111 | The title over Bloombot on the steps up to the restored park, the fountain and bandstand in blossom behind |
| `cover-1260x1000.jpg` | 1260 × 1000 | 306 | The same, at twice the size |

## Screenshots (1920 × 1080)

| File | KB | What it shows |
| --- | ---: | --- |
| `01-spring.jpg` | 635 | The spring: the waterfall off the western ridge into its plunge pool, the willow, mossy banks |
| `02-saltwind-mill.jpg` | 714 | The Saltwind mill at golden hour: its wheel turning under the falls and the mill race running past Bloombot |
| `03-sea-cave-and-shelf.jpg` | 602 | The sea cave's arch and the tidal shelf, reeds and flowers on the sand, the jetty on the left |
| `04-causeway-at-dusk.jpg` | 411 | Early dusk at the Long Causeway: Bloombot on the approach under a pink sky, lamps lit along the causeway and the path, flowers, blossom and birds, the ruined mainland skyline across the water |
| `05-elder-tree.jpg` | 847 | Elder Grove awake: the Elder Tree and the grove in blossom, the Great Greenhouse dome behind |
| `06-summit-garden.jpg` | 520 | The summit garden: the Sky Observatory and the star chart inlaid in the brick, solar panels on the hilltop |
| `07-solar-spire.jpg` | 503 | The Solar Spire over Spire Square, the terraces in flower |
| `08-mast-row.jpg` | 615 | Mast Row at golden hour: the Signal Mast above the terraced street, solar panels on the roofs |
| `09-market-at-night.jpg` | 540 | Moonlit night in the Old Market: blue light, lamp posts and lanterns lit among the stalls and planters |
| `10-pulsing-dead-ground.jpg` | 562 | The game being played (HUD on): Bloombot pulsing dead park ground, the goal card, charge and minimap showing |

## Before and after (the same view of the park, from the south steps)

| File | Size | KB | What it shows |
| --- | --- | ---: | --- |
| `before.jpg` | 1920 × 1080 | 514 | A new garden: orange-red earth, worn cream pavers, a dry fountain, dead hedges and scattered junk |
| `after.jpg` | 1920 × 1080 | 766 | The earned island: grass and flowers, blossom trees, the fountain running, the pond full |
| `before-after.jpg` | 1920 × 540 | 363 | The two side by side, labelled Before and After |
| `before-after-2x.jpg` | 3840 × 1080 | 1094 | The same, at twice the size |

## How the island comes back: four looping clips

Each is about 4.5 seconds, played in the real game (E to salvage and wake, Space to pulse) and recorded with the world
slowed so no frame is dropped. The GIF is for the page (itch.io descriptions show images, not video), the WebM a
sharper copy at 1280 wide, and the JPEG a still from the clip.

| Clip | GIF | WebM | Still | What it shows |
| --- | --- | ---: | --- | --- |
| Salvage scrap | `salvage.gif` 480 × 270, 2901 KB | `salvage.webm` 596 KB | `salvage.jpg` 1280 × 720 | Bloombot on the landing jetty rummaging through a crate three times until it is gone, parts flying out |
| Pulse dead ground to grass | `pulse.gif` 480 × 270, 2340 KB | `pulse.webm` 1432 KB | `pulse.jpg` 1280 × 720 | Two wide pulses in the dead park: the wave, petals, and the ground turning to grass with flowers |
| Wake a Keeper | `keeper.gif` 480 × 270, 2262 KB | `keeper.webm` 2319 KB | `keeper.jpg` 1280 × 720 | Moss dozing on its seat in Elder Grove; Bloombot pulses it, it stirs, and with scrap in hand Bloombot wakes it: it gets up, eyes lit, and faces Bloombot (the camera held close from the side) |
| Grow crops with water and power | `crops.gif` 480 × 270, 2426 KB | `crops.webm` 2386 KB | `crops.jpg` 1280 × 720 | Planters beside the mill race with solar panels and a wind turbine; sunflowers, corn, tomatoes and pumpkins grow from seed to ripe (a time-lapse) |

## Files that make them

- `capture-itch.mjs`: the capture script (stills, clips, banner and cover layout, test angles)
- `itch-clips.mjs`: the four clips
- `itch-frames.py`: scales the stills, turns clip frames into GIF, WebM and still
