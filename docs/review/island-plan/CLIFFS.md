# Observatory cliffs · #1020

These PlayCanvas stills isolate the generation 6 terrain with fixed lighting. The review page builds nine chunks directly from seed 7. It opens the gates and leaves the ground polluted until the restored view is requested. It bypasses campaign progression, weather, the HUD and post-processing.

| Summit | Polluted | Restored |
| --- | --- | --- |
| Previous renderer, 9bedba6d | [Dry](old-dead.png) | [Bloomed](old-restored.png) |
| Layered cliffs | [Dry](cliff-dead.png) | [Bloomed](cliff-restored.png) |
| Distant chunks | [Dry](cliff-far.png) | [Bloomed](cliff-far-restored.png) |

Run the Vite development server and open `/docs/review/island-plan/cliffs.html`. Add `?restored`, `?far` or `?far&restored` for the other current views. The [mixed view](cliff-mixed-restored.png) uses `?mixed&restored` to put a detail boundary at z = −64. Compare the ledge profiles, root positions and planter bases on both sides. The distant tier simplifies leaves, top dressing and shadows.

The cameras frame only the summit test patch. The blue space beyond it marks the end of the review mesh.
