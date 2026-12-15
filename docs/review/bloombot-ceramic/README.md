# Bloombot · Ceramic shell

![Visor at full charge, 35% and empty](after-charge.png)

From left to right, the battery is full, at 35% and empty.

These PlayCanvas captures use the game's character renderer, face sheet and animation player under the loading screen lights. Both models use the same camera and idle pose. The pulse view isolates the hands and speaker with the world effects hidden.

| View | Previous | Ceramic |
|---|---|---|
| Front | ![Previous front](before-front.png) | ![Ceramic front](after-front.png) |
| Side | ![Previous side](before-side.png) | ![Ceramic side](after-side.png) |
| Back | ![Previous pack](before-back.png) | ![Canvas pack with rolled mat](after-back.png) |

| Surprised | Pulse |
|---|---|
| ![Surprised face](after-surprised.png) | ![Echo palms](after-pulse.png) |

The new model keeps the original skeleton, twelve clips and seven visor frames. The eyes fade from green through amber to red as charge falls. The trim stays cyan. The restoration effects stay green.

The mesh has 21,776 triangles. The GLB grew from 1,063,288 to 1,338,964 bytes. Check frame time on Steam Deck and the fit of late upgrades in motion before release.

[Model pipeline](../../art/bloombot-pipeline.md)
