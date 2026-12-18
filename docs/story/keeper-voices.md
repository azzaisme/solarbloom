# The Keepers' voice sounds (#984)

Keepers speak in text. As each of their lines appears, that Keeper's own short sound plays once, the way Bloombot's
chirps belong to Bloombot. The sounds come from the script's table ("Keepers' voice sounds" in `script.md`). Each
Keeper has four: **hello** (a greeting, and the sound of any plain line), **pleased**, **thinking** and **sleepy**.
The game picks one from how the script says the line is said, or from the line itself (a question is thinking, an
exclamation is pleased, a line that trails in and out is sleepy). A line said in a Keeper's sleep plays softer and
lower.

They are designed sounds, written as notes in `src/data/keeperVoices.ts` and played by `Sfx.keeperVoice` with the
game's one palette: sine and triangle notes, felt-mallet knocks and shaped noise, all low-passed. No samples, no
generator and no paid service. Each time one plays it sits a touch higher or lower (3% at most), so two lines running
never sound stamped out.

## Each Keeper's sound, and why it fits

| Keeper | Sound | Why it fits | Hello | Pleased | Thinking | Sleepy |
|---|---|---|---|---|---|---|
| Pylon | A crackly radio blip, a bit loud | Pylon passed the Signal Mast's orders down the street for years, and the maker calls Pylon "a good robot, just loud". It's the sound of a radio keying on. | crackle, two blips going up, a tail of static | crackle, four quick blips climbing | a wash of static, a blip that dips, a blip that lifts | the static sinking, one low slow blip |
| Tally | A till's bright ding | Tally keeps the market's account books and counts everything. | the key going down, then the bell | the key and three bells going up (ka-ching) | three clicks, like counting on beads, then a bell that asks | one low soft bell |
| Tide | A low, slow bell under water | Tide is slow, sits by the sea and is the first voice in the game. The bell is muffled and wavers, as if the water were moving over it. | one low bell with water over it | two bells, the second a third higher, and a bubble | a lower bell that lifts a little, two bubbles | the lowest bell, coming in very slowly |
| Moss | A soft wooden hum | Moss looks after the wood, says "Mm" and is in no hurry. | a knock on wood and a short hum | two knocks and a hum that rises | one long level "Mmm" | a low hum that sinks away |
| Sluice | A quick nervous gurgle | Sluice minds the pipes, talks fast and says sorry a lot. It's water hurrying through a pipe. | five quick bubbles, up and down | bubbles climbing to a bright last one | a stammer: two bubbles, a stop, two lower, a note that sinks | two slow low bubbles |
| Tock | Two clipped ticks | Tock still winds the stopped clock every Sunday and says little. | tick, tock | tick, tock, tick, the last one higher | tick, then a late tock that falls | one low tock, and a fainter one a long while after |
| Gable | A cheerful tap of a hammer | Gable mends the roofs and is cheerful about it. | tap-tap, the second higher | three taps going up | a tap, a wait, a softer tap that droops | one dull tap, and the hammer put down |
| Fern | A tiny glass chime, quiet | Fern keeps the seeds warm under glass and is the quietest Keeper. It's a pane touched with a fingernail. | one high chime with a fainter one after | three chimes going up | a chime that lifts a little, and its echo | one lower chime, soft and long |
| Vega | An airy shimmer | Vega watches the sky from the hill. It's air and a few high notes with no edge to them. | rising air with three soft high notes | air rising further, four notes climbing | the air goes up and comes back down | air falling, one low note |
| Atlas | A deep, slow rumble | Atlas is the oldest and biggest, and slow to say anything. It's stone moving a long way down. | one deep rumble | a rumble that rises, then a second step up | a long level rumble, lower | the lowest rumble, slow in and sinking |

Fern plays quieter than the others and Pylon a little louder, as the script asks. Tide and Atlas have an octave
above their low notes so they still read on a laptop or a phone.

## Stings

Five short designed stings open the story's moments (`Sfx.sting`, chosen in `src/data/sceneSound.ts`):

| Sting | When | What it is |
|---|---|---|
| page | a journal page is found | paper, and three soft notes going up |
| wake | a Keeper wakes (their meeting scene opens) | a low note with a small phrase climbing out of it |
| friends | a Keeper becomes a friend | a warm chord, and its notes coming down one by one |
| wonder | water returns, a landmark's scene, the garden climbing | a phrase opening upward over a held note |
| hush | the fog's story | two low notes falling, and a breath of air |

## Scene music

The score stays one piece at a time. A big scene asks the score for one of the game's own recorded pieces, which
fades in over whatever was playing; when the scene ends the piece plays through like any other (or fades back to
silence where nothing has been restored yet). Nothing new is recorded or downloaded.

| Scene | Piece |
|---|---|
| The intro (`intro`, for #980) | Bach, Sarabande (harp) |
| Water returns, the pump turns, the garden climbs, light on the roofs, the basin fills | Tournier, Sonatine (harp) |
| The fog's story at the dry basin | Haydn, "Lark" Adagio (quartet) |
| A Keeper becomes a friend | Schubert, Andante (piano) |
| The Great Bloom | Dvořák, Romanza (quartet) |

## Listening

Recorded from the game's own output by the `story-sound` e2e check:

- `docs/audio/captures/story/keeper-<name>.ogg`: that Keeper's hello, pleased, thinking and sleepy, in that order.
- `docs/audio/captures/story/stings.ogg`: page, wake, friends, wonder, hush.

The maker's voice as the game plays it is in `assets/audio/voice/maker/` (`v08.ogg` to `v33.ogg`; the bridge page is
`v24a.ogg` then `v24b.ogg`, with a pause of 1.6 seconds between them set in `src/data/makerVoice.ts`).
