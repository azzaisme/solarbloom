# #979 panel 3 (the workshop)

**Status (paused 14 Dec):** the klad paint-over below was rejected (murky, reads as a filter). The owner's direction now is the plain render, then an AI image-to-image restyle, then klad touch-ups. The plain render is done (`panel-3-render-v2-1920x1200.jpg`, scene in `tools/intro-sets/workshop.ts`). The restyle is on hold until the owner is ready. The notes below describe the earlier paint-over attempt.

## Earlier paint-over attempt

Branch `story-panels-979`, commit 9e2f3b1c (not pushed yet; PR #997 still shows the old 2D panels).

## Images (full size)
Worktree: `C:\Users\AaronAnnuscheit\Desktop\solar-bloom\.claude\worktrees\friendly-tu-872559`
- `docs/review/979-intro-panels/panel-3-3d-1920x1200.jpg`: the whole panel
- `docs/review/979-intro-panels/panel-3-3d-1920x1080.jpg`: as a 16:9 screen shows it
- `docs/review/979-intro-panels/panel-3-3d-deck-1280x800.jpg`: Steam Deck
- `docs/review/979-intro-panels/panel-3-3d-render-vs-paint.jpg`: the 3D render beside the klad paint-over

## How it's made
1. **3D set** in PlayCanvas (`tools/intro-sets/workshop.ts`, rendered by `node tools/intro-sets/shoot.mjs 3 --layers`).
   - Game models: the real Bloombot (doze pose, visor dark, glow turned down), the workbench (with its own angled lamp), the keepsakes, the towers, the Clock Tower, the Signal Mast and the old causeway. A recoloured pigeon stands in for the sparrow.
   - New pieces: the room, the four-pane window (frame now faded sage green, to match #982's outside), the chair, the cloth draped over Bloombot, the page of drawings, the pencil, the sea and the island.
   - Lighting: a warm lamp key, cool moonlight, a cool rim light on Bloombot, fog on the distant island, depth of field, bloom, SSAO, vignette and a grade.
2. **Full paint-over in klad** (`assets/tools/klad_intro_paintover.py 3 --layers`).
   - The render goes in as the underpainting. Painted accents go under the brushwork: the lamp's warm haze, moonlight shafts and the causeway sinking into the bay.
   - The brushwork follows the user's idea: **brush size grows with distance from the camera**, using the set's depth layers:
     - Bloombot and the chair: 12 to 2 px
     - the room: 24 to 6 px
     - the bay and island: 40 to 10 px
     - the sky: 64 to 16 px
   - On top: the bulb's glow, dust in the lamp beam and a contrast grade.
3. **Depth layers** for #980's parallax: sky, far, middle, subject and near, each painted over the same way. They are transparent WebPs next to the flat panel.

## Size
- Flat panel: 73 KB WebP.
- The five layers together: about 150 KB.
- klad sources: about 29 MB for the panel and its layers, held back from git until the direction is approved.

## Known weak spots
- Bloombot's head is lit dimly. The lamp mostly lights the cloth and the bench.
- The moonlight shafts are faint.
- The empty chair is cropped at the right edge.
- The island reads as pale misty towers rather than a dark skyline.
