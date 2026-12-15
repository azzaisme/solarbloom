# Solarbloom · OpenGame audit

## Run locally

From the repository root, use Node with the project dependencies, FFmpeg and Playwright Chromium. Set `CHROMIUM` to a system Chromium executable if needed. The browser run uses a disposable profile and the normal test-enabled Vite build. It never opens a player's slots.

```sh
npx skills list -a codex
npm run audit:opengame
npm run audit:opengame:browser
npm run test:full -- --testTimeout 150000
```

The 43 Codex project skills in [.agents/skills](../../../.agents/skills) match the 43 names from OpenGame CLI 0.13.28. [skills-lock.json](../../../skills-lock.json) pins the upstream revision. A sparse checkout needs to include that directory and lockfile. If rebuilding the installation from scratch, `npx skills add opengamehq/opengame -a codex --yes` installs the latest versions. The CLI may separately warn that automatic installation in the user's home failed on a read-only host. Project discovery was checked independently. No global installation, account, upload or publication is needed.

## Opening HUD at 640 × 400

| Before | After |
| --- | --- |
| ![Salvage prompt covering the goal](before.png) | ![Prompt and navigation in separate corners](after.png) |

The first capture showed the salvage action obscuring two resource counts and the map covering the navigation button. The compact landscape layout moves the action to the lower right, keeps the counters and navigation visible and omits the optional reward line. The browser verified the objective, map, charge and action bounds in the second capture. This check only covers the opening state at default UI scale.

## Findings

- **Package and assets.** The CLI found no blockers in 841 files. One license URL now uses HTTPS. Six apparent missing files were logical paving texture keys. GroundSurface resolves these through Vite's file map. The keys now use the same constructor as the other paving variants. The asset check inspects headers for 512 PNG and 4 WebP images, checks 271 binary glTF containers and their dependencies, and fully decodes 47 Ogg streams. It checks for silence and invalid samples. Listening and inspecting each animation remain manual.
- **Download.** The 151 MiB unpacked export still triggers a size advisory. The title requested 5,438,844 bytes. Through the visible island the browser requested 46,764,118 bytes across 234 files, below the 50 MB guideline. The browser checks unique requested paths against the sizes of the uncompressed files. These figures exclude repeat requests, protocol overhead and compression. External links point to asset credits. An opening run does not cover every optional asset.
- **Decorations.** The OpenGame scene helper found bench and cat bench seats floating 23 cm above ground in the distant fallback. Both now keep their legs and connect backrests to their seats. Four hanging light types use the light catalogue's line flag. The check visits 46 floor decoration types in four rotations at two detail levels. It measures aggregate fallback bounds in separate bays and verifies occupied cells with Walker. All eight passes caught the planted defects and found no remaining violations. This does not test individual GLB triangles, mixed prop placements or the entire island. See [island routes and picking](../island-plan/ISLAND7.md) for separate coverage.
- **World and simulation.** More space around grove centres restores distinct clusters in the starting area. Tree growth tracks planted trees and decay registers saved tiles on chunk load. Both avoid walking the loaded world during a tick. The plot refusal uses plain language. Island materials now share named palette colours.
- **Tests.** Three older checks had drifted from the game. The economy test wakes the sleeping companion before measuring its work. The 500-area simulation enables the mainland inside that test and restores the original flag afterwards. Decoration checks distinguish wall art from floor art. The wall suite draws each wall piece separately. The playable mainland stays closed.
- **Startup and controls.** A WebGL 2 check runs before opening or replacing a garden. Chromium verified the recovery dialog with WebGL 2 disabled. Software rendering now defers hidden draws until shader warmup. On Low it also limits render scale and shadow resolution. Hardware rendering retains the existing presets. The browser audit opens Settings, returns to Play, starts a fresh island via the slot hook, checks opening HUD bounds and measures movement and frame intervals over 30 animation frames. The configured 30 fps target is a review target. Software results do not predict hardware performance.

## Review scope

These skills include design guides and production workflows. They do not provide 43 executable tests.

| Guides | Evidence or scope |
| --- | --- |
| All-in-one, router, production, quality bar, verification | Workflow, reproducible checks, captures and limitations here |
| CLI, deploy, assets, loading, performance, stability | Local build, missing graphics support, requested assets, cold launch, movement and frame samples |
| Accessibility, front end, game feel, mobile | Keyboard and Settings, short landscape layout, bindings, controller glyphs, focus and contrast tests. No physical touch or gamepad run |
| Scene audit, world physics, maps, depth | Decoration sample, island routes, campaign, save and progression tests |
| Audio, characters, look, lighting, capture | Shipped asset checks, animation, palette and lighting suites and opening screenshots. No independent art or listening sign-off |
| API, SDK, jam | No creator account integration, publishing or jam entry requested |
| Multiplayer, enemies, weapons, rhythm | Outside the current single-player gardening mechanics |
| Brush stroke, low-poly realism, lo-fi 3D, retro 3D, retro cel, retro PC | Alternative visual directions. No matching filter pair or reference reel for their comparison tools |
| Trailer and montage planning, making and review | No trailer or montage deliverable under review |

## Results on this host

The production build, local CLI packaging, asset audit and decoration audit passed. The full Vitest run passed 2,547 tests across 258 files. Two conditional cases in e23-gentle-failure were skipped.

**Browser performance failed.** Chromium on a two-CPU cloud host with software graphics reached the visible island after 93 seconds. Holding W moved Bloombot 5.68 world units with zero page errors. The 95th percentile interval was 4,800 ms over 30 frames, above the 33.3 ms budget. Other runs ranged up to 13,150 ms under shared CPU load. These samples are too variable to attribute any speedup to a single change. The browser command exits nonzero on this result. Repeat on desktop GPU and Steam Deck before drawing release conclusions. No physical device was available here.
