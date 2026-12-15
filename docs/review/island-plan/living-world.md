# How the island responds

[Cross the pond and brush through grass](props/living-walk.mp4) · [Build a solar panel](props/living-after.mp4) · [Compare the previous build effect](props/living-before.mp4)

| Solar panel | Parts in flight | Assembly | Power-up |
|---|---|---|---|
| Before | ![](props/living-before-14.jpg) | ![](props/living-before-24.jpg) | ![](props/living-before-35.jpg) |
| After | ![](props/living-after-14.jpg) | ![](props/living-after-24.jpg) | ![](props/living-after-35.jpg) |

| Pond | Shore | Lawn |
|---|---|---|
| ![](props/living-walk-14.jpg) | ![](props/living-walk-24.jpg) | ![](props/living-walk-35.jpg) |

## What to look for in play

- Walk out of the park pond. Each planted foot disturbs the surface under it. Look behind Bloombot as the grass springs back. Bricks and wooden bridges stay clear of debris.
- Watch rain break into droplets against the ground and walk across settled snow. The low graphics and fewer-particles options skip rain impacts.
- Approach a resting butterfly, a bird or a swimming fish. Butterflies lift before choosing another flower. Wandering animals can take a short detour with space and terrain checks, then resume their usual routes.
- Dig, sow, nurture and harvest. Soil scatters and bounces, growing trees shake off leaves, and ripe planters shed petals. Mixed harvests show distinct items.
- Construct and dismantle a machine. Parts land before the shell unfolds. Nearby dismantles send loose parts back toward Bloombot. Watch the workbench for completed components and try opening a stash.
- Give a Keeper a gift or deliver to the house or fountain. Watch for cargo leaving a courier and for droplets at a reservoir's overflow tiles.

The game applies inventory and machine changes immediately. Motion is illustrative. Builds show a sample from the first recipe ingredient. Loose pickups and deliveries share a pool of 16 objects, with up to eight outbound. Fewer particles lowers the counts. Reduced motion disables these new flights, bursts, grass contact and animal reactions.

## Capture

Run `node docs/review/island-plan/capture-living.mjs` with Chromium and FFmpeg installed. The harness renders the game models at 20 fps in seed 7. The market comparison stages both versions of the build effect directly using the same camera and lighting. The park walk uses a scripted path, the character's footfall callbacks and the game's vegetation shaders. Neither clip includes HUD input or save progression.
