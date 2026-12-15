# Shape references by object

Each entry links to the first source line in its group. Counts show references within the same scope. The [full inventory](meshes.csv) includes helpers, selectors, template calls and individual imported meshes.

## botParts.ts · 30

| Object or function | Shape references |
|---|---|
| [`MOVE_MARK / prune / shape`](../../../src/data/botParts.ts#L60) | box |
| [`MOVE_MARK / hover / shape`](../../../src/data/botParts.ts#L61) | cylinder |
| [`MOVE_MARK / climb / shape`](../../../src/data/botParts.ts#L62) | cone |
| [`MOVE_MARK / glide / shape`](../../../src/data/botParts.ts#L63) | sphere |
| [`botParts`](../../../src/data/botParts.ts#L90) | sphere × 8, box × 7, capsule × 5, torus × 4 |
| [`botParts / lens`](../../../src/data/botParts.ts#L151) | torus, cylinder |

## botProps.ts · 30

| Object or function | Shape references |
|---|---|
| [`PROPS / bar / pieces / shape`](../../../src/data/botProps.ts#L39) | cylinder, box |
| [`PROPS / trowel / pieces / shape`](../../../src/data/botProps.ts#L49) | cylinder, box |
| [`PROPS / can / pieces / shape`](../../../src/data/botProps.ts#L58) | cylinder × 3, cone |
| [`PROPS / basket / pieces / shape`](../../../src/data/botProps.ts#L68) | cylinder, box × 2, sphere × 2 |
| [`PROPS / sack / pieces / shape`](../../../src/data/botProps.ts#L79) | sphere, cylinder |
| [`PROPS / wrench / pieces / shape`](../../../src/data/botProps.ts#L87) | box × 2 |
| [`PROPS / flower / pieces / shape`](../../../src/data/botProps.ts#L95) | cylinder, sphere × 2 |
| [`PROPS / page / pieces / shape`](../../../src/data/botProps.ts#L104) | box |
| [`PROPS / shell / pieces / shape`](../../../src/data/botProps.ts#L110) | cone |
| [`PROPS / spyglass / pieces / shape`](../../../src/data/botProps.ts#L116) | cylinder × 2 |
| [`PROPS / shears / pieces / shape`](../../../src/data/botProps.ts#L124) | cylinder × 3, box × 2 |
| [`PROPS / orb / pieces / shape`](../../../src/data/botProps.ts#L135) | sphere |

## Birds.ts · 3

| Object or function | Shape references |
|---|---|
| [`Birds`](../../../src/rendering/Birds.ts#L41) | sphere × 2 |
| [`Birds / wings`](../../../src/rendering/Birds.ts#L45) | box |

## BloombotVisuals.ts · 1

| Object or function | Shape references |
|---|---|
| [`BloombotVisuals / buildStandIn / type`](../../../src/rendering/BloombotVisuals.ts#L209) | capsule |

## Butterflies.ts · 3

| Object or function | Shape references |
|---|---|
| [`Butterflies / spawn`](../../../src/rendering/Butterflies.ts#L80) | box × 2, capsule |

## CatVisuals.ts · 18

| Object or function | Shape references |
|---|---|
| [`CatVisuals / show`](../../../src/rendering/CatVisuals.ts#L88) | torus × 2, box × 2, sphere × 6, cone × 3, cylinder × 2, capsule × 2 |
| [`CatVisuals / setHint`](../../../src/rendering/CatVisuals.ts#L151) | cylinder |

## ChunkRenderer.ts · 339

| Object or function | Shape references |
|---|---|
| [`ChunkRenderer / moveLand / ml.ground === 'sand'`](../../../src/rendering/ChunkRenderer.ts#L1272) | sphere × 4 |
| [`ChunkRenderer / moveLand`](../../../src/rendering/ChunkRenderer.ts#L1322) | box × 12, sphere |
| [`ChunkRenderer / terrace`](../../../src/rendering/ChunkRenderer.ts#L1440) | box × 5 |
| [`ChunkRenderer / terrace / piece`](../../../src/rendering/ChunkRenderer.ts#L1510) | box |
| [`ChunkRenderer / oldCityProp`](../../../src/rendering/ChunkRenderer.ts#L1603) | sphere, box × 2, cylinder × 3 |
| [`ChunkRenderer / oldCityProp / prop === 'shed'`](../../../src/rendering/ChunkRenderer.ts#L1652) | box × 6 |
| [`ChunkRenderer / workbench`](../../../src/rendering/ChunkRenderer.ts#L1674) | box × 12 |
| [`ChunkRenderer / works / lamp`](../../../src/rendering/ChunkRenderer.ts#L1702) | sphere × 2 |
| [`ChunkRenderer / works / status`](../../../src/rendering/ChunkRenderer.ts#L1705) | sphere |
| [`ChunkRenderer / works / junction`](../../../src/rendering/ChunkRenderer.ts#L1709) | box × 5, cylinder |
| [`ChunkRenderer / works / winch`](../../../src/rendering/ChunkRenderer.ts#L1721) | box × 2, cylinder × 4 |
| [`ChunkRenderer / works / motor / def.look === 'feed'`](../../../src/rendering/ChunkRenderer.ts#L1734) | box × 5, cylinder × 4, cone, sphere |
| [`ChunkRenderer / works / fountain`](../../../src/rendering/ChunkRenderer.ts#L1756) | cylinder × 7, sphere, box |
| [`ChunkRenderer / works / valve`](../../../src/rendering/ChunkRenderer.ts#L1770) | box × 3, cylinder × 5, sphere |
| [`ChunkRenderer / works / channel`](../../../src/rendering/ChunkRenderer.ts#L1785) | box × 6, sphere |
| [`ChunkRenderer / works / liftgear`](../../../src/rendering/ChunkRenderer.ts#L1800) | box, sphere |
| [`ChunkRenderer / works / liftgear / gear`](../../../src/rendering/ChunkRenderer.ts#L1802) | cylinder × 2, box |
| [`ChunkRenderer / works / liftgear / def.look === 'clockwork'`](../../../src/rendering/ChunkRenderer.ts#L1810) | cylinder × 3, box × 2 |
| [`ChunkRenderer / moveSpot`](../../../src/rendering/ChunkRenderer.ts#L1848) | box × 17, sphere × 2 |
| [`ChunkRenderer / ibeam`](../../../src/rendering/ChunkRenderer.ts#L1906) | box × 3 |
| [`ChunkRenderer / girders`](../../../src/rendering/ChunkRenderer.ts#L1934) | sphere |
| [`ChunkRenderer / ruin / kind === 'stain'`](../../../src/rendering/ChunkRenderer.ts#L1950) | sphere × 2 |
| [`ChunkRenderer / ruin`](../../../src/rendering/ChunkRenderer.ts#L1955) | sphere |
| [`ChunkRenderer / ruin / kind === 'frame'`](../../../src/rendering/ChunkRenderer.ts#L1962) | box × 4 |
| [`ChunkRenderer / ruin / kind === 'gantry'`](../../../src/rendering/ChunkRenderer.ts#L1984) | box × 6 |
| [`ChunkRenderer / warmupSamples`](../../../src/rendering/ChunkRenderer.ts#L2015) | box × 2 |
| [`ChunkRenderer / mill`](../../../src/rendering/ChunkRenderer.ts#L2089) | sphere × 2, box |
| [`ChunkRenderer / buildGround`](../../../src/rendering/ChunkRenderer.ts#L2297) | box × 4 |
| [`ChunkRenderer / farTile`](../../../src/rendering/ChunkRenderer.ts#L2547) | box × 2, cylinder |
| [`ChunkRenderer / roadMarks`](../../../src/rendering/ChunkRenderer.ts#L2690) | box × 4 |
| [`ChunkRenderer / roadMarks / at`](../../../src/rendering/ChunkRenderer.ts#L2710) | box |
| [`ChunkRenderer / landmark / plaza`](../../../src/rendering/ChunkRenderer.ts#L2751) | box, capsule, sphere × 3 |
| [`ChunkRenderer / landmark / market`](../../../src/rendering/ChunkRenderer.ts#L2758) | box, sphere × 3 |
| [`ChunkRenderer / landmark / canal`](../../../src/rendering/ChunkRenderer.ts#L2764) | cylinder, box, sphere × 3 |
| [`ChunkRenderer / landmark / reservoir`](../../../src/rendering/ChunkRenderer.ts#L2771) | cylinder × 3, sphere |
| [`ChunkRenderer / landmark / grove`](../../../src/rendering/ChunkRenderer.ts#L2777) | cylinder × 2, sphere × 2 |
| [`ChunkRenderer / landmark`](../../../src/rendering/ChunkRenderer.ts#L2789) | cylinder, box, sphere |
| [`ChunkRenderer / slabInto`](../../../src/rendering/ChunkRenderer.ts#L2875) | box × 5, disc |
| [`ChunkRenderer / cutWater`](../../../src/rendering/ChunkRenderer.ts#L2937) | box |
| [`ChunkRenderer / derelictBed`](../../../src/rendering/ChunkRenderer.ts#L3081) | box × 3 |
| [`ChunkRenderer / dressTile`](../../../src/rendering/ChunkRenderer.ts#L3132) | box, cylinder, sphere × 2 |
| [`ChunkRenderer / dressTile / t.feature === 'obstacle' && this.overWater(t)`](../../../src/rendering/ChunkRenderer.ts#L3145) | box, cylinder |
| [`ChunkRenderer / dressTile / t.blocked && t.prop === 'causeway-broken'`](../../../src/rendering/ChunkRenderer.ts#L3155) | box × 2 |
| [`ChunkRenderer / dressTile / polluted / f === 'paving' && !paintedDead(t)`](../../../src/rendering/ChunkRenderer.ts#L3226) | sphere |
| [`ChunkRenderer / dressTile / polluted / f === 'litter'`](../../../src/rendering/ChunkRenderer.ts#L3233) | sphere |
| [`ChunkRenderer / dressTile / polluted / f === 'road'`](../../../src/rendering/ChunkRenderer.ts#L3246) | box × 3 |
| [`ChunkRenderer / dressTile / polluted / f === 'road' / wx < 0.22 && f === 'obstacle'`](../../../src/rendering/ChunkRenderer.ts#L3265) | box, sphere |
| [`ChunkRenderer / dressTile / polluted / f === 'road' / f === 'litter' &#124;&#124; this.inPark`](../../../src/rendering/ChunkRenderer.ts#L3269) | sphere |
| [`ChunkRenderer / dressTile / growing / t.ground === 'growing'`](../../../src/rendering/ChunkRenderer.ts#L3283) | sphere |
| [`ChunkRenderer / surfaceDress / pebble`](../../../src/rendering/ChunkRenderer.ts#L3407) | sphere |
| [`ChunkRenderer / surfaceDress / moss`](../../../src/rendering/ChunkRenderer.ts#L3409) | sphere |
| [`ChunkRenderer / gardenBank`](../../../src/rendering/ChunkRenderer.ts#L3663) | sphere |
| [`ChunkRenderer / wallWet`](../../../src/rendering/ChunkRenderer.ts#L3730) | box × 2 |
| [`ChunkRenderer / postSleeve`](../../../src/rendering/ChunkRenderer.ts#L3754) | cylinder × 2 |
| [`ChunkRenderer / deckMeetsWater`](../../../src/rendering/ChunkRenderer.ts#L3785) | box, sphere × 2 |
| [`ChunkRenderer / plankBridge`](../../../src/rendering/ChunkRenderer.ts#L3810) | box |
| [`ChunkRenderer / shore`](../../../src/rendering/ChunkRenderer.ts#L4284) | sphere × 3 |
| [`ChunkRenderer / poolBanks`](../../../src/rendering/ChunkRenderer.ts#L4495) | sphere × 6 |
| [`ChunkRenderer / pergola / box`](../../../src/rendering/ChunkRenderer.ts#L4553) | box |
| [`ChunkRenderer / pergola`](../../../src/rendering/ChunkRenderer.ts#L4562) | box, cylinder × 2 |
| [`ChunkRenderer / restoredTile / f === 'paving' / f === 'road'`](../../../src/rendering/ChunkRenderer.ts#L4650) | box × 3 |
| [`ChunkRenderer / restoredTile`](../../../src/rendering/ChunkRenderer.ts#L4716) | sphere |
| [`ChunkRenderer / edges`](../../../src/rendering/ChunkRenderer.ts#L4768) | box × 2 |
| [`ChunkRenderer / building`](../../../src/rendering/ChunkRenderer.ts#L4858) | box × 14, cylinder |
| [`ChunkRenderer / gable`](../../../src/rendering/ChunkRenderer.ts#L4939) | box |
| [`ChunkRenderer / skyscraper`](../../../src/rendering/ChunkRenderer.ts#L4966) | box × 13, cylinder |
| [`ChunkRenderer / facade`](../../../src/rendering/ChunkRenderer.ts#L5032) | box × 14, sphere |
| [`ChunkRenderer / planterTree`](../../../src/rendering/ChunkRenderer.ts#L5113) | box × 6, cylinder |
| [`ChunkRenderer / benchDamage`](../../../src/rendering/ChunkRenderer.ts#L5143) | box × 6 |
| [`ChunkRenderer / prop / bench`](../../../src/rendering/ChunkRenderer.ts#L5164) | box × 7 |
| [`ChunkRenderer / prop / bandstand`](../../../src/rendering/ChunkRenderer.ts#L5184) | cylinder × 2, cone, sphere, box |
| [`ChunkRenderer / prop / lamp`](../../../src/rendering/ChunkRenderer.ts#L5206) | cylinder × 3, box × 2, sphere × 2 |
| [`ChunkRenderer / prop / barrel`](../../../src/rendering/ChunkRenderer.ts#L5217) | cylinder × 2 |
| [`ChunkRenderer / prop / bollard`](../../../src/rendering/ChunkRenderer.ts#L5221) | cylinder, sphere |
| [`ChunkRenderer / prop / pillar`](../../../src/rendering/ChunkRenderer.ts#L5225) | box × 2, sphere |
| [`ChunkRenderer / prop / post`](../../../src/rendering/ChunkRenderer.ts#L5230) | cylinder × 2 |
| [`ChunkRenderer / prop / stall`](../../../src/rendering/ChunkRenderer.ts#L5234) | box × 2, sphere |
| [`ChunkRenderer / prop / drain`](../../../src/rendering/ChunkRenderer.ts#L5239) | box × 2 |
| [`ChunkRenderer / prop`](../../../src/rendering/ChunkRenderer.ts#L5243) | cylinder × 3, sphere × 2 |

## Clouds.ts · 2

| Object or function | Shape references |
|---|---|
| [`Clouds / type`](../../../src/rendering/Clouds.ts#L40) | plane × 2 |

## CropVisuals.ts · 28

| Object or function | Shape references |
|---|---|
| [`CropVisuals / buildExtra / beehive`](../../../src/rendering/CropVisuals.ts#L209) | sphere × 2 |
| [`CropVisuals / buildExtra / fishPond`](../../../src/rendering/CropVisuals.ts#L225) | cylinder, sphere |
| [`CropVisuals / buildExtra / mushroomLog`](../../../src/rendering/CropVisuals.ts#L255) | cylinder, sphere |
| [`CropVisuals / buildExtra / wormBin`](../../../src/rendering/CropVisuals.ts#L261) | box |
| [`CropVisuals / buildExtra / birdBox`](../../../src/rendering/CropVisuals.ts#L268) | sphere × 2, cone |
| [`CropVisuals / buildExtra / batBox`](../../../src/rendering/CropVisuals.ts#L279) | sphere, box |
| [`CropVisuals / buildExtra / hedgehogHouse`](../../../src/rendering/CropVisuals.ts#L292) | sphere, cone |
| [`CropVisuals / buildExtra / butterflyGarden`](../../../src/rendering/CropVisuals.ts#L306) | box |
| [`CropVisuals / buildBin`](../../../src/rendering/CropVisuals.ts#L334) | sphere × 2, cone, cylinder |
| [`CropVisuals / buildDigester`](../../../src/rendering/CropVisuals.ts#L349) | cylinder |
| [`CropVisuals / build`](../../../src/rendering/CropVisuals.ts#L363) | box × 3, cylinder, cone × 2, sphere |
| [`CropVisuals / build / lk.ripe && PLANTER.stages > 3 && m.type === 'planter'`](../../../src/rendering/CropVisuals.ts#L393) | box |

## CultivatorVisuals.ts · 26

| Object or function | Shape references |
|---|---|
| [`cultivatorDock`](../../../src/rendering/CultivatorVisuals.ts#L29) | box × 5, cylinder × 2 |
| [`CultivatorVisuals / build / glow`](../../../src/rendering/CultivatorVisuals.ts#L82) | sphere × 2 |
| [`CultivatorVisuals / build`](../../../src/rendering/CultivatorVisuals.ts#L90) | capsule, torus, box × 5, sphere × 2, cylinder × 7, cone |

## DecorArt.ts · 190

| Object or function | Shape references |
|---|---|
| [`lineSample`](../../../src/rendering/DecorArt.ts#L80) | sphere, box |
| [`flowersRing`](../../../src/rendering/DecorArt.ts#L88) | sphere |
| [`ART / bench`](../../../src/rendering/DecorArt.ts#L95) | box × 3 |
| [`ART / lantern`](../../../src/rendering/DecorArt.ts#L101) | box × 3, cone |
| [`ART / pot`](../../../src/rendering/DecorArt.ts#L107) | cylinder, sphere × 2 |
| [`ART / flowerbed`](../../../src/rendering/DecorArt.ts#L113) | cylinder × 2 |
| [`ART / stones`](../../../src/rendering/DecorArt.ts#L120) | cylinder |
| [`ART / trough`](../../../src/rendering/DecorArt.ts#L123) | box × 2, sphere |
| [`ART / birdbath`](../../../src/rendering/DecorArt.ts#L128) | cylinder × 4, sphere |
| [`ART / lamppost`](../../../src/rendering/DecorArt.ts#L136) | cylinder, sphere |
| [`ART / solarlamppost`](../../../src/rendering/DecorArt.ts#L141) | cylinder, sphere, box × 3 |
| [`ART / pathlight`](../../../src/rendering/DecorArt.ts#L153) | cylinder × 3 |
| [`ART / solarstake`](../../../src/rendering/DecorArt.ts#L158) | cylinder, sphere, box × 2 |
| [`ART / uplight`](../../../src/rendering/DecorArt.ts#L165) | cylinder × 2 |
| [`ART / porchlight`](../../../src/rendering/DecorArt.ts#L169) | box × 3, cone |
| [`ART / tablelight`](../../../src/rendering/DecorArt.ts#L176) | cylinder × 4, cone |
| [`ART / glowpod`](../../../src/rendering/DecorArt.ts#L184) | cylinder × 2, sphere × 2 |
| [`ART / glasslanterns`](../../../src/rendering/DecorArt.ts#L197) | box × 2 |
| [`ART / bunting`](../../../src/rendering/DecorArt.ts#L202) | cylinder, box |
| [`ART / cratestack`](../../../src/rendering/DecorArt.ts#L206) | box × 2 |
| [`ART / barrel`](../../../src/rendering/DecorArt.ts#L211) | cylinder, sphere × 2 |
| [`ART / rug`](../../../src/rendering/DecorArt.ts#L217) | box × 4 |
| [`ART / topiary`](../../../src/rendering/DecorArt.ts#L224) | box × 2, sphere × 3 |
| [`ART / catstatue`](../../../src/rendering/DecorArt.ts#L231) | box, sphere × 2 |
| [`ART / catbench`](../../../src/rendering/DecorArt.ts#L238) | box × 3, cone |
| [`ART / catfountain`](../../../src/rendering/DecorArt.ts#L247) | cylinder × 4, sphere × 3, cone |
| [`ART / pawstones`](../../../src/rendering/DecorArt.ts#L257) | cylinder × 2 |
| [`ART / goldlantern`](../../../src/rendering/DecorArt.ts#L262) | box × 2, cone × 2 |
| [`ART / rainbowbunting`](../../../src/rendering/DecorArt.ts#L268) | cylinder, box × 2 |
| [`ART / armchair`](../../../src/rendering/DecorArt.ts#L275) | box × 7, sphere |
| [`ART / stool`](../../../src/rendering/DecorArt.ts#L287) | cylinder × 4 |
| [`ART / diningtable`](../../../src/rendering/DecorArt.ts#L297) | box × 5, cylinder × 3, sphere |
| [`ART / sidetable`](../../../src/rendering/DecorArt.ts#L310) | cylinder × 4, box, sphere |
| [`ART / bookshelf`](../../../src/rendering/DecorArt.ts#L321) | box × 5 |
| [`ART / coatstand`](../../../src/rendering/DecorArt.ts#L332) | cylinder × 4, box × 4, sphere |
| [`ART / roundrug`](../../../src/rendering/DecorArt.ts#L347) | cylinder × 4 |
| [`ART / hallrunner`](../../../src/rendering/DecorArt.ts#L355) | box × 5 |
| [`ART / bigrug`](../../../src/rendering/DecorArt.ts#L366) | box × 4, cylinder × 2 |
| [`ART / patternrug`](../../../src/rendering/DecorArt.ts#L376) | box × 5 |
| [`ART / floorlamp`](../../../src/rendering/DecorArt.ts#L387) | cylinder × 5 |
| [`ART / tablelamp`](../../../src/rendering/DecorArt.ts#L395) | cylinder × 5, sphere, box |
| [`ART / houseplant`](../../../src/rendering/DecorArt.ts#L405) | cylinder × 3, sphere |
| [`ART / pottedtree`](../../../src/rendering/DecorArt.ts#L413) | cylinder × 3, sphere |
| [`ART / cushions`](../../../src/rendering/DecorArt.ts#L421) | box × 3, sphere × 2 |
| [`ART / clock`](../../../src/rendering/DecorArt.ts#L430) | box × 6, sphere × 2, cylinder |

## DigSpots.ts · 30

| Object or function | Shape references |
|---|---|
| [`drawDigSpot / loose`](../../../src/rendering/DigSpots.ts#L32) | sphere, box |
| [`drawDigSpot / rubble`](../../../src/rendering/DigSpots.ts#L39) | cylinder × 2, box × 3, sphere |
| [`drawDigSpot / quarry`](../../../src/rendering/DigSpots.ts#L66) | box × 5, cylinder |
| [`drawDigSpot / paving`](../../../src/rendering/DigSpots.ts#L80) | box × 8 |
| [`drawDigSpot / spoil`](../../../src/rendering/DigSpots.ts#L100) | sphere × 2 |
| [`drawDigSpot / shore`](../../../src/rendering/DigSpots.ts#L108) | sphere × 3 |
| [`spade`](../../../src/rendering/DigSpots.ts#L119) | box × 2, cylinder |

## DroneVisuals.ts · 29

| Object or function | Shape references |
|---|---|
| [`fuelGlyph`](../../../src/rendering/DroneVisuals.ts#L156) | sphere × 2, cone, box × 4 |
| [`cargoBasket`](../../../src/rendering/DroneVisuals.ts#L177) | box × 5 |
| [`cargoBasket / goods`](../../../src/rendering/DroneVisuals.ts#L188) | sphere |
| [`DroneVisuals / add`](../../../src/rendering/DroneVisuals.ts#L349) | cone |
| [`DroneVisuals / add / beamCore`](../../../src/rendering/DroneVisuals.ts#L350) | cone |
| [`DroneVisuals / buildModel`](../../../src/rendering/DroneVisuals.ts#L492) | sphere, cylinder |
| [`DroneVisuals / buildClassic`](../../../src/rendering/DroneVisuals.ts#L610) | sphere × 6, cylinder × 3, box × 2 |
| [`DroneVisuals / buildClassic / eyes`](../../../src/rendering/DroneVisuals.ts#L620) | sphere |

## ElderGrove.ts · 14

| Object or function | Shape references |
|---|---|
| [`crossing`](../../../src/rendering/ElderGrove.ts#L44) | box × 3, cylinder × 4, sphere × 2 |
| [`elderGrove`](../../../src/rendering/ElderGrove.ts#L73) | box, sphere × 4 |

## FarmBodies.ts · 47

| Object or function | Shape references |
|---|---|
| [`compostBinBody`](../../../src/rendering/FarmBodies.ts#L15) | box × 8 |
| [`digesterBody`](../../../src/rendering/FarmBodies.ts#L36) | box × 2, cylinder × 5, sphere, torus |
| [`beehiveBody`](../../../src/rendering/FarmBodies.ts#L53) | box × 4 |
| [`fishPondBody`](../../../src/rendering/FarmBodies.ts#L62) | torus, cylinder, cone |
| [`orchardBody`](../../../src/rendering/FarmBodies.ts#L73) | cylinder |
| [`mushroomLogBody`](../../../src/rendering/FarmBodies.ts#L90) | cylinder × 2, box |
| [`wormBinBody`](../../../src/rendering/FarmBodies.ts#L97) | box × 2, cylinder |
| [`birdBoxBody`](../../../src/rendering/FarmBodies.ts#L104) | cylinder × 3, box × 2 |
| [`batBoxBody`](../../../src/rendering/FarmBodies.ts#L113) | cylinder, box × 3 |
| [`hedgehogHouseBody`](../../../src/rendering/FarmBodies.ts#L121) | sphere × 2, box |
| [`butterflyGardenBody`](../../../src/rendering/FarmBodies.ts#L128) | cylinder × 3, sphere |

## Fauna.ts · 59

| Object or function | Shape references |
|---|---|
| [`Fauna / makeKoi`](../../../src/rendering/Fauna.ts#L126) | sphere × 2, box |
| [`Fauna / makeRobot`](../../../src/rendering/Fauna.ts#L139) | sphereHi × 6, disc × 5, box, cylinder × 2 |
| [`Fauna / makeRobot / wheels`](../../../src/rendering/Fauna.ts#L158) | disc × 2 |
| [`Fauna / makeBird`](../../../src/rendering/Fauna.ts#L170) | sphere × 3, cone, box |
| [`Fauna / makeLocal / eye`](../../../src/rendering/Fauna.ts#L188) | sphere |
| [`Fauna / makeLocal / rabbits`](../../../src/rendering/Fauna.ts#L194) | sphere × 3, capsule |
| [`Fauna / makeLocal / pigeons`](../../../src/rendering/Fauna.ts#L205) | sphere × 3, cone, box |
| [`Fauna / makeLocal / ducks`](../../../src/rendering/Fauna.ts#L217) | sphere × 2, box |
| [`Fauna / makeLocal / frogs`](../../../src/rendering/Fauna.ts#L227) | sphere × 4 |
| [`Fauna / makeLocal / squirrels`](../../../src/rendering/Fauna.ts#L237) | sphere × 3, cone, capsule |
| [`Fauna / makeCat`](../../../src/rendering/Fauna.ts#L256) | sphere × 3, cone, box × 2, capsule |
| [`Fauna / showPond`](../../../src/rendering/Fauna.ts#L284) | cylinder, sphere |
| [`Fauna / makeMoth`](../../../src/rendering/Fauna.ts#L297) | sphere, box × 2 |
| [`Fauna / makeFirefly`](../../../src/rendering/Fauna.ts#L309) | sphere |

## FountainMark.ts · 1

| Object or function | Shape references |
|---|---|
| [`FountainMark`](../../../src/rendering/FountainMark.ts#L90) | sphere |

## GridRenderer.ts · 44

| Object or function | Shape references |
|---|---|
| [`paintSlab`](../../../src/rendering/GridRenderer.ts#L85) | box |
| [`GridRenderer / addRoof / slab`](../../../src/rendering/GridRenderer.ts#L204) | box |
| [`GridRenderer / clusterBuilding`](../../../src/rendering/GridRenderer.ts#L225) | box × 4 |
| [`GridRenderer / refresh / polluted`](../../../src/rendering/GridRenderer.ts#L312) | box × 3, cone × 2, sphere |
| [`GridRenderer / refresh / prepared`](../../../src/rendering/GridRenderer.ts#L333) | box, sphere × 2 |
| [`GridRenderer / refresh / growing`](../../../src/rendering/GridRenderer.ts#L345) | box, cone, sphere |
| [`GridRenderer / refresh / restored`](../../../src/rendering/GridRenderer.ts#L355) | box, cone, sphere × 11, cylinder × 8 |
| [`GridRenderer / refresh / restored / 0`](../../../src/rendering/GridRenderer.ts#L375) | sphere × 2 |
| [`GridRenderer / refresh / restored / 1`](../../../src/rendering/GridRenderer.ts#L380) | sphere × 2 |
| [`GridRenderer / refresh / restored / 2`](../../../src/rendering/GridRenderer.ts#L384) | sphere |

## Hologram.ts · 3

| Object or function | Shape references |
|---|---|
| [`Hologram / type`](../../../src/rendering/Hologram.ts#L100) | box × 2 |
| [`Hologram / build / type`](../../../src/rendering/Hologram.ts#L274) | box |

## HouseArt.ts · 135

| Object or function | Shape references |
|---|---|
| [`tbox`](../../../src/rendering/HouseArt.ts#L27) | box |
| [`gable`](../../../src/rendering/HouseArt.ts#L53) | box × 3 |
| [`window`](../../../src/rendering/HouseArt.ts#L78) | box × 5 |
| [`windowBox`](../../../src/rendering/HouseArt.ts#L87) | box, sphere × 2 |
| [`door`](../../../src/rendering/HouseArt.ts#L97) | box × 4, sphere |
| [`planks`](../../../src/rendering/HouseArt.ts#L106) | box |
| [`drawHouse`](../../../src/rendering/HouseArt.ts#L129) | box × 32 |
| [`drawGardenFence / side`](../../../src/rendering/HouseArt.ts#L234) | box × 3 |
| [`drawFlameTongue`](../../../src/rendering/HouseArt.ts#L285) | sphere × 2, cone × 2 |
| [`drawCoals`](../../../src/rendering/HouseArt.ts#L298) | sphere, box |
| [`furniture / f.id === 'bed'`](../../../src/rendering/HouseArt.ts#L314) | box × 6 |
| [`furniture / f.id === 'radio'`](../../../src/rendering/HouseArt.ts#L324) | box × 5 |
| [`furniture / f.id === 'chest'`](../../../src/rendering/HouseArt.ts#L332) | box × 4 |
| [`furniture / f.id === 'shelf'`](../../../src/rendering/HouseArt.ts#L341) | box × 3, sphere, cylinder |
| [`furniture / f.id === 'stove'`](../../../src/rendering/HouseArt.ts#L354) | box × 6, cylinder × 2, sphere |
| [`furniture / f.id === 'counter'`](../../../src/rendering/HouseArt.ts#L374) | sphere × 2, cylinder × 2 |
| [`furniture / f.id === 'table'`](../../../src/rendering/HouseArt.ts#L396) | cylinder × 2, sphere |
| [`furniture / f.id === 'fireplace'`](../../../src/rendering/HouseArt.ts#L411) | box × 4, cylinder × 2, cone |
| [`furniture / f.id === 'nook'`](../../../src/rendering/HouseArt.ts#L449) | box × 8, cylinder × 4, sphere |
| [`furniture`](../../../src/rendering/HouseArt.ts#L477) | box × 5, cylinder, sphere |
| [`drawRoom`](../../../src/rendering/HouseArt.ts#L512) | box × 4, sphere |
| [`roomWindow / axis === 'z'`](../../../src/rendering/HouseArt.ts#L643) | box × 4 |
| [`roomWindow`](../../../src/rendering/HouseArt.ts#L649) | box × 4 |

## HouseInterior.ts · 2

| Object or function | Shape references |
|---|---|
| [`HouseInterior / hang / sink / bulb`](../../../src/rendering/HouseInterior.ts#L282) | sphere |
| [`HouseInterior / clockHands / hand / type`](../../../src/rendering/HouseInterior.ts#L370) | box |

## HouseRadio.ts · 5

| Object or function | Shape references |
|---|---|
| [`buildRadio`](../../../src/rendering/HouseRadio.ts#L27) | box × 2, cylinder × 3 |

## IslandCliffs.ts · 1

| Object or function | Shape references |
|---|---|
| [`islandCliff / box`](../../../src/rendering/IslandCliffs.ts#L173) | box |

## IslandDistricts.ts · 32

| Object or function | Shape references |
|---|---|
| [`repeater`](../../../src/rendering/IslandDistricts.ts#L13) | cylinder × 4, box, sphere × 2 |
| [`districtDetail / area === 'mastRow' && x >= 12 && x <= 24`](../../../src/rendering/IslandDistricts.ts#L54) | box × 3 |
| [`districtDetail`](../../../src/rendering/IslandDistricts.ts#L65) | box × 10, sphere × 2, cylinder × 3 |
| [`districtDetail / area === 'clockPlaza' && t.feature === 'paving'`](../../../src/rendering/IslandDistricts.ts#L108) | cylinder × 2, box, sphere |
| [`districtDetail / area === 'observatory' && t.feature === 'paving'`](../../../src/rendering/IslandDistricts.ts#L157) | cylinder, box, sphere |

## IslandFalls.ts · 3

| Object or function | Shape references |
|---|---|
| [`spillway`](../../../src/rendering/IslandFalls.ts#L285) | box × 2, sphere |

## IslandGardens.ts · 13

| Object or function | Shape references |
|---|---|
| [`islandGarden / area === 'saltwind' && lane && z >= 16 && z < 45 && (z < 36 &#124;&#124; z > 37)`](../../../src/rendering/IslandGardens.ts#L27) | box |
| [`islandGarden / area === 'saltwind' && z >= 36 && z <= 37 && x >= -3 && x <= 9`](../../../src/rendering/IslandGardens.ts#L36) | box, cylinder × 2 |
| [`islandGarden / area === 'saltwind'`](../../../src/rendering/IslandGardens.ts#L59) | box × 3 |
| [`islandGarden / area === 'saltwind' / area === 'clockPlaza' &#124;&#124; area === 'spireHeights' &#124;&#124; area === 'mastRow'`](../../../src/rendering/IslandGardens.ts#L65) | box × 2, sphere |
| [`islandGarden`](../../../src/rendering/IslandGardens.ts#L92) | cylinder, sphere × 2 |

## IslandShore.ts · 13

| Object or function | Shape references |
|---|---|
| [`shoreRock`](../../../src/rendering/IslandShore.ts#L12) | sphere × 5 |
| [`apron`](../../../src/rendering/IslandShore.ts#L192) | sphere × 4 |
| [`shoal`](../../../src/rendering/IslandShore.ts#L278) | sphere × 3, cylinder |

## MachineVisuals.ts · 40

| Object or function | Shape references |
|---|---|
| [`coneMesh`](../../../src/rendering/MachineVisuals.ts#L178) | cone |
| [`solarPanel / cells`](../../../src/rendering/MachineVisuals.ts#L194) | box |
| [`solarPanel`](../../../src/rendering/MachineVisuals.ts#L195) | box × 2 |
| [`MachineVisuals / superModel`](../../../src/rendering/MachineVisuals.ts#L883) | box × 2 |
| [`MachineVisuals / playBuild / pad`](../../../src/rendering/MachineVisuals.ts#L1054) | box |
| [`MachineVisuals / solar`](../../../src/rendering/MachineVisuals.ts#L1114) | box |
| [`MachineVisuals / pollinator`](../../../src/rendering/MachineVisuals.ts#L1199) | box |
| [`MachineVisuals / fountain`](../../../src/rendering/MachineVisuals.ts#L1483) | cylinder × 12, box × 9, sphere × 8 |
| [`MachineVisuals / basin`](../../../src/rendering/MachineVisuals.ts#L1638) | box |
| [`MachineVisuals / cistern`](../../../src/rendering/MachineVisuals.ts#L1669) | box |

## NightFindVisuals.ts · 8

| Object or function | Shape references |
|---|---|
| [`NightFindVisuals / def.kind === 'glowplant' / s`](../../../src/rendering/NightFindVisuals.ts#L45) | cylinder |
| [`NightFindVisuals / def.kind === 'glowplant'`](../../../src/rendering/NightFindVisuals.ts#L48) | sphere |
| [`NightFindVisuals / def.kind === 'glowplant' / def.kind === 'dewcap'`](../../../src/rendering/NightFindVisuals.ts#L56) | cylinder, sphere × 2 |
| [`NightFindVisuals / def.kind === 'glowplant' / def.kind === 'dewcap' / def.kind === 'driftglass' / p`](../../../src/rendering/NightFindVisuals.ts#L66) | box × 2 |
| [`NightFindVisuals / def.kind === 'glowplant' / def.kind === 'dewcap' / def.kind === 'driftglass'`](../../../src/rendering/NightFindVisuals.ts#L76) | sphere |

## OldMarket.ts · 18

| Object or function | Shape references |
|---|---|
| [`tradingBooth`](../../../src/rendering/OldMarket.ts#L29) | box × 10, sphere × 3, cylinder × 2 |
| [`orchard`](../../../src/rendering/OldMarket.ts#L83) | cylinder × 3 |

## Overlays.ts · 4

| Object or function | Shape references |
|---|---|
| [`Overlays`](../../../src/rendering/Overlays.ts#L78) | box × 3 |
| [`Overlays / showOutline`](../../../src/rendering/Overlays.ts#L235) | box |

## PlotArt.ts · 92

| Object or function | Shape references |
|---|---|
| [`drawFar`](../../../src/rendering/PlotArt.ts#L77) | box × 2, sphere |
| [`waiting`](../../../src/rendering/PlotArt.ts#L96) | box × 7 |
| [`bed`](../../../src/rendering/PlotArt.ts#L111) | box × 2 |
| [`clippings`](../../../src/rendering/PlotArt.ts#L132) | box |
| [`ring`](../../../src/rendering/PlotArt.ts#L146) | box |
| [`table`](../../../src/rendering/PlotArt.ts#L161) | cylinder × 4, cone |
| [`stall`](../../../src/rendering/PlotArt.ts#L172) | box × 3, sphere |
| [`water`](../../../src/rendering/PlotArt.ts#L179) | box × 2 |
| [`ART / orchard`](../../../src/rendering/PlotArt.ts#L201) | cylinder, sphere |
| [`ART / cafe`](../../../src/rendering/PlotArt.ts#L209) | box × 2 |
| [`ART / playground`](../../../src/rendering/PlotArt.ts#L219) | box × 7 |
| [`ART / arbour`](../../../src/rendering/PlotArt.ts#L238) | box × 5 |
| [`ART / meadow`](../../../src/rendering/PlotArt.ts#L282) | cylinder |
| [`ART / parklet`](../../../src/rendering/PlotArt.ts#L286) | box × 2, cylinder |
| [`ART / bikes`](../../../src/rendering/PlotArt.ts#L306) | box × 6 |
| [`ART / splash`](../../../src/rendering/PlotArt.ts#L322) | cylinder × 3, box, sphere |
| [`ART / bandstand`](../../../src/rendering/PlotArt.ts#L333) | cylinder, box, cone × 2 |
| [`ART / mooring`](../../../src/rendering/PlotArt.ts#L343) | box × 3, cylinder, sphere |
| [`ART / stalls`](../../../src/rendering/PlotArt.ts#L353) | box |
| [`ART / crates`](../../../src/rendering/PlotArt.ts#L363) | box |
| [`ART / reeds`](../../../src/rendering/PlotArt.ts#L376) | cone, capsule |
| [`ART / dipping`](../../../src/rendering/PlotArt.ts#L381) | cylinder × 3, box |
| [`ART / picnic`](../../../src/rendering/PlotArt.ts#L388) | box × 3, cylinder |
| [`ART / hut`](../../../src/rendering/PlotArt.ts#L396) | cone × 2, box |
| [`ART / greenhouse`](../../../src/rendering/PlotArt.ts#L406) | box × 12 |

## Pollinators.ts · 10

| Object or function | Shape references |
|---|---|
| [`Pollinators / make / kind === 'moth'`](../../../src/rendering/Pollinators.ts#L83) | sphere × 2, box |
| [`Pollinators / make / kind === 'moth' / kind === 'bee' &#124;&#124; kind === 'hoverfly'`](../../../src/rendering/Pollinators.ts#L93) | sphere × 2, box × 2 |
| [`Pollinators / make / kind === 'moth' / kind === 'bee' &#124;&#124; kind === 'hoverfly' / kind === 'leaf'`](../../../src/rendering/Pollinators.ts#L103) | sphere |
| [`Pollinators / make / kind === 'moth' / kind === 'bee' &#124;&#124; kind === 'hoverfly' / kind === 'leaf' / kind === 'treeLeaf'`](../../../src/rendering/Pollinators.ts#L107) | sphere × 2 |

## PowerLines.ts · 2

| Object or function | Shape references |
|---|---|
| [`PowerLines / showPreview`](../../../src/rendering/PowerLines.ts#L93) | box |
| [`PowerLines / cable`](../../../src/rendering/PowerLines.ts#L136) | cylinder |

## PowerOverlay.ts · 2

| Object or function | Shape references |
|---|---|
| [`PowerOverlay / bar`](../../../src/rendering/PowerOverlay.ts#L217) | box |
| [`PowerOverlay / bar / fill`](../../../src/rendering/PowerOverlay.ts#L218) | box |

## Shapes.ts · 1

| Object or function | Shape references |
|---|---|
| [`stoneShape`](../../../src/rendering/Shapes.ts#L236) | sphere |

## Surfaces.ts · 8

| Object or function | Shape references |
|---|---|
| [`slab`](../../../src/rendering/Surfaces.ts#L103) | box |
| [`thrivingExtras`](../../../src/rendering/Surfaces.ts#L451) | sphere × 2 |
| [`zonedPlanting`](../../../src/rendering/Surfaces.ts#L629) | sphere |
| [`zonedPlanting / zone === 'flower_garden' && fam.main(0)(0) === 'sunflower' && h < 0.18`](../../../src/rendering/Surfaces.ts#L669) | sphere × 2 |
| [`beachDressing`](../../../src/rendering/Surfaces.ts#L722) | sphere × 2 |

## Terrain.ts · 20

| Object or function | Shape references |
|---|---|
| [`showcaseFall`](../../../src/rendering/Terrain.ts#L84) | sphere × 6, box × 9 |
| [`rockyWall / slab`](../../../src/rendering/Terrain.ts#L186) | box |
| [`rockyWall`](../../../src/rendering/Terrain.ts#L201) | box × 2, sphere × 2 |

## Vfx.ts · 1

| Object or function | Shape references |
|---|---|
| [`Vfx / e`](../../../src/rendering/Vfx.ts#L301) | box |

## Visitors.ts · 65

| Object or function | Shape references |
|---|---|
| [`make / eyes`](../../../src/rendering/Visitors.ts#L698) | sphere |
| [`make / wings`](../../../src/rendering/Visitors.ts#L703) | sphere, box |
| [`make / bird`](../../../src/rendering/Visitors.ts#L711) | sphere × 3, cone, box |
| [`make / swallowtail`](../../../src/rendering/Visitors.ts#L740) | capsule, sphere |
| [`make / bumblebee`](../../../src/rendering/Visitors.ts#L756) | sphere × 3 |
| [`make / magpie`](../../../src/rendering/Visitors.ts#L774) | box |
| [`make / owl`](../../../src/rendering/Visitors.ts#L785) | sphere × 5, cone |
| [`make / hedgehog`](../../../src/rendering/Visitors.ts#L816) | sphere × 3, cone |
| [`make / squirrel`](../../../src/rendering/Visitors.ts#L836) | sphere × 3, cone, capsule |
| [`make / fox`](../../../src/rendering/Visitors.ts#L864) | sphere × 5, cone × 2, capsule |
| [`make / fawn`](../../../src/rendering/Visitors.ts#L900) | sphere × 5, cone, capsule |
| [`make / badger`](../../../src/rendering/Visitors.ts#L935) | sphere × 2, capsule, cone, box |
| [`make / heron`](../../../src/rendering/Visitors.ts#L964) | capsule × 2, sphere × 2, cone, box |
| [`make / frog`](../../../src/rendering/Visitors.ts#L995) | sphere × 4 |
| [`make / otter`](../../../src/rendering/Visitors.ts#L1020) | capsule, sphere × 4, cone |

## WallArt.ts · 17

| Object or function | Shape references |
|---|---|
| [`drawWallPiece / box`](../../../src/rendering/WallArt.ts#L77) | box |
| [`drawWallPiece / wallshelf`](../../../src/rendering/WallArt.ts#L108) | cylinder × 2, sphere |
| [`drawWallPiece / pennant`](../../../src/rendering/WallArt.ts#L117) | box |
| [`drawWallPiece / mirror`](../../../src/rendering/WallArt.ts#L123) | sphere × 3 |
| [`drawWallPiece / wallclock`](../../../src/rendering/WallArt.ts#L129) | sphere × 2 |
| [`drawWallPiece / hangingplant`](../../../src/rendering/WallArt.ts#L146) | box, cylinder × 2, sphere × 2 |
| [`drawWallPiece / stringlights`](../../../src/rendering/WallArt.ts#L178) | sphere |
| [`drawWallPiece / curtains`](../../../src/rendering/WallArt.ts#L187) | sphere |

## WallPics.ts · 1

| Object or function | Shape references |
|---|---|
| [`PicBuilder / add`](../../../src/rendering/WallPics.ts#L32) | quad |

## ProgressRings.ts · 2

| Object or function | Shape references |
|---|---|
| [`ProgressRings / ring / s`](../../../src/rendering/transitions/ProgressRings.ts#L47) | box |
| [`ProgressRings / ring / icon`](../../../src/rendering/transitions/ProgressRings.ts#L50) | cylinder |

## TransitionRenderer.ts · 11

| Object or function | Shape references |
|---|---|
| [`TransitionRenderer / buildTile`](../../../src/rendering/transitions/TransitionRenderer.ts#L417) | box |
| [`TransitionRenderer / restorePieces / f === 'water'`](../../../src/rendering/transitions/TransitionRenderer.ts#L443) | box, cylinder |
| [`TransitionRenderer / restorePieces`](../../../src/rendering/transitions/TransitionRenderer.ts#L463) | box × 2, cylinder × 2, sphere × 3 |
| [`TransitionRenderer / restorePieces / f === 'paving'`](../../../src/rendering/transitions/TransitionRenderer.ts#L475) | sphere |

## Imported meshes with at most 120 triangles

This includes intentional low-detail models and small parts of detailed objects.

| File | Mesh | Triangles | Group |
|---|---|---:|---|
| [bloom-relay.glb](../../../assets/raw/models/final/bloom-relay.glb) | crystal | 80 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | hour_front | 44 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | minute_front | 84 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | hour_right | 44 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | minute_right | 84 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | hour_back | 44 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | minute_back | 84 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | hour_left | 44 | Final asset |
| [clock-tower.glb](../../../assets/raw/models/final/clock-tower.glb) | minute_left | 84 | Final asset |
| [crop-beans.lod1.glb](../../../assets/raw/models/final/crop-beans.lod1.glb) | Mesh_0 | 73 | Distant asset |
| [crop-flowers.lod1.glb](../../../assets/raw/models/final/crop-flowers.lod1.glb) | Mesh_0 | 118 | Distant asset |
| [crop-lavender.lod1.glb](../../../assets/raw/models/final/crop-lavender.lod1.glb) | Mesh_0 | 108 | Distant asset |
| [crop-mint.lod1.glb](../../../assets/raw/models/final/crop-mint.lod1.glb) | Mesh_0 | 73 | Distant asset |
| [crop-moonflower.lod1.glb](../../../assets/raw/models/final/crop-moonflower.lod1.glb) | Mesh_0 | 110 | Distant asset |
| [crop-potato.lod1.glb](../../../assets/raw/models/final/crop-potato.lod1.glb) | Mesh_0 | 73 | Distant asset |
| [crop-pumpkin.lod1.glb](../../../assets/raw/models/final/crop-pumpkin.lod1.glb) | Mesh_0 | 77 | Distant asset |
| [crop-radish.lod1.glb](../../../assets/raw/models/final/crop-radish.lod1.glb) | Mesh_0 | 82 | Distant asset |
| [crop-rice.lod1.glb](../../../assets/raw/models/final/crop-rice.lod1.glb) | Mesh_0 | 73 | Distant asset |
| [crop-sea-kale.glb](../../../assets/raw/models/final/crop-sea-kale.glb) | Mesh_0.001 | 74 | Final asset |
| [crop-sea-kale.lod1.glb](../../../assets/raw/models/final/crop-sea-kale.lod1.glb) | Mesh_0 | 74 | Distant asset |
| [crop-sunflower.lod1.glb](../../../assets/raw/models/final/crop-sunflower.lod1.glb) | Mesh_0 | 73 | Distant asset |
| [crop-sweetcorn.lod1.glb](../../../assets/raw/models/final/crop-sweetcorn.lod1.glb) | Mesh_0 | 111 | Distant asset |
| [lamp-post.glb](../../../assets/raw/models/final/lamp-post.glb) | light | 16 | Final asset |
| [lantern.glb](../../../assets/raw/models/final/lantern.glb) | glass | 108 | Final asset |
| [planter-bed.glb](../../../assets/raw/models/final/planter-bed.glb) | soil | 28 | Final asset |
| [planter-pot.glb](../../../assets/raw/models/final/planter-pot.glb) | soil | 24 | Final asset |
| [planter-trough.glb](../../../assets/raw/models/final/planter-trough.glb) | soil | 28 | Final asset |
| [planter-trough.lod1.glb](../../../assets/raw/models/final/planter-trough.lod1.glb) | planter-trough_lod1 | 88 | Distant asset |
| [pollinator-garden.glb](../../../assets/raw/models/final/pollinator-garden.glb) | soil | 36 | Final asset |
| [stone-block.lod1.glb](../../../assets/raw/models/final/stone-block.lod1.glb) | stone-block_lod1 | 88 | Distant asset |
| [assembler.glb](../../../assets/raw/models/pending/assembler.glb) | glass | 32 | Pending or retired |
| [assembler.glb](../../../assets/raw/models/pending/assembler.glb) | inside | 12 | Pending or retired |
| [assembler.glb](../../../assets/raw/models/pending/assembler.glb) | plate | 60 | Pending or retired |
| [assembler.lod1.glb](../../../assets/raw/models/pending/assembler.lod1.glb) | glass | 24 | Pending or retired |
| [assembler.lod1.glb](../../../assets/raw/models/pending/assembler.lod1.glb) | inside | 12 | Pending or retired |
| [assembler.lod1.glb](../../../assets/raw/models/pending/assembler.lod1.glb) | plate | 24 | Pending or retired |
| [assembler.lod1.glb](../../../assets/raw/models/pending/assembler.lod1.glb) | arm-left | 94 | Pending or retired |
| [assembler.lod1.glb](../../../assets/raw/models/pending/assembler.lod1.glb) | arm-right | 94 | Pending or retired |
| [fence-hedge-post.lod1.glb](../../../assets/raw/models/pending/fence-hedge-post.lod1.glb) | fence-hedge-post_lod1 | 60 | Pending or retired |
| [fence-picket-gate.glb](../../../assets/raw/models/pending/fence-picket-gate.glb) | frame | 106 | Pending or retired |
| [fence-picket-post.lod1.glb](../../../assets/raw/models/pending/fence-picket-post.lod1.glb) | fence-picket-post_lod1 | 28 | Pending or retired |
| [fence-picket-run.lod1.glb](../../../assets/raw/models/pending/fence-picket-run.lod1.glb) | fence-picket-run_lod1 | 120 | Pending or retired |
| [fence-pipe-run.lod1.glb](../../../assets/raw/models/pending/fence-pipe-run.lod1.glb) | fence-pipe-run_lod1 | 116 | Pending or retired |
| [fence-stone-post.lod1.glb](../../../assets/raw/models/pending/fence-stone-post.lod1.glb) | fence-stone-post_lod1 | 48 | Pending or retired |
| [fence-willow-gate.glb](../../../assets/raw/models/pending/fence-willow-gate.glb) | frame | 48 | Pending or retired |
| [forecast-board.lod1.glb](../../../assets/raw/models/pending/forecast-board.lod1.glb) | vane | 90 | Pending or retired |
