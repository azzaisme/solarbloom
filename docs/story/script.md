# Solarbloom: the story script

Draft for the owner to approve (issue #973, epic #971). Nothing here is built yet. Comment on any line you want changed.

The whole story in the order a player meets it: the intro, the first hour, each ring, every Keeper's four scenes, the fog, and the Great Bloom. It builds on what the game already says (`src/data/journal.ts`, `src/data/keepers.ts`, `src/data/oldcity.ts`). Names, regions, landmarks, amounts and rewards are the game's own. Lines marked ° are already in the game word for word; everything else is new or reworded.

**The maker's voice, at a glance:** 33 lines to record (V01–V33): six of intro narration, the 23 journal pages (each read aloud when found), and his four notes in the park (V30–V33). About 1,050 words, roughly 8½ minutes spoken at an unhurried pace. The intro narration is about 115 words (just under a minute) and the first page about 65 words (25–30 seconds). Every line is tagged **Voice: the maker** with its number, so the recording list can be pulled with a search for that tag; the full list is in "The maker's pages, read aloud" near the end.

**Recording notes (for #984):** the maker's ElevenLabs voice ID is `0lp4RIz96WD1RUtvEu3Q`. Nothing is recorded until the owner approves the script. The owner chose to voice all 33 lines, the four park notes included (7 Dec 2026).

## How to read a scene

Each scene gives its **trigger** (what makes it play), **in frame** (who and what the camera shows), then the lines in order. Keepers speak in words. Bloombot never does: its part is in italics, as a sound and a gesture.

`{pulse}` and `{interact}` stand for the player's own key or button, as the game writes them today.

**Bloombot's sounds** (for #978 and #984, so every scene draws from one small set):

- *hello chirp*: two quick notes going up. Greeting, pleased.
- *question chirp*: one note that bends up at the end.
- *happy trill*: a quick run of notes. Delight, pride.
- *soft coo*: low and round. Comfort, sympathy, "I'm here".
- *worried warble*: a wobble down. Unsure, sorry, a bit scared.
- *sleepy beep*: one slow low note, eyes half shut.

**Bloombot's gestures:** nod, shake of the head, head tilt, look (at a named thing), point (arm out, head turned the same way), wave, hop, shrug, sit, pat, hold out (an item), lean in, step back, bow. Eyes curve up when happy and droop when sleepy.

**Keepers' voice sounds.** Keepers' lines are text only, with no recorded speech. As each line appears, its Keeper's short voice sound plays once: a little sound that is theirs, the way Bloombot's chirps are Bloombot's. Suggested sounds, for #984:

| Keeper | Voice sound |
|---|---|
| Pylon | A crackly radio blip, a bit loud |
| Tally | A till's bright ding |
| Tide | A low, slow bell under water |
| Moss | A soft wooden hum |
| Sluice | A quick nervous gurgle |
| Tock | Two clipped ticks |
| Gable | A cheerful tap of a hammer |
| Fern | A tiny glass chime, quiet |
| Vega | An airy shimmer |
| Atlas | A deep, slow rumble |

The sound plays once per line, never under Bloombot's own sounds; in a scene with several Keepers their lines (and sounds) come one at a time. Everyone calls the maker "the maker", as the journal does, and mostly just "he".

**Replies.** At a reply, two or three short choices show at the bottom of the screen in plain words. The player picks one; Bloombot acts it out (no words, ever); the Keeper answers straight away. The game remembers the pick, and a later scene with that Keeper plays the matching line. Every reply has a "later" line, and no reply changes anything but words: no materials, no rewards, no friendship points. There is no wrong answer; each one shows a different side of Bloombot.

## Scene list

| # | Scene | Plays when |
|---|---|---|
| 1 | Intro: painted panels | New garden |
| 2 | Intro: in the world | Straight after the panels |
| 3 | The first page, at the jetty | End of the intro |
| 4 | The first hour: why each new thing matters | As each one first comes up |
| 4a | Tide talks in their sleep | First time Bloombot passes Tide by the beach steps |
| 5 | The drawing (the second page) | Reading the post by the fountain |
| 6 | Water returns (ring 1 opens) | The player wakes the fountain (step 1) |
| 7–22 | Pylon, Tally, Tide, Moss: four scenes each | Ring 1, any order |
| 23 | The pump turns (ring 2 opens) | Fountain step 2 |
| 24 | The fog's story, part one: the dry basin | First look into Cistern Basin |
| 25–36 | Sluice, Tock, Gable: four scenes each | Ring 2, any order |
| 37 | The fog's story, part two: the basin fills | The Old Cistern wakes |
| 38 | The garden climbs (ring 3 opens) | Fountain step 3 |
| 39 | Light on the roofs (the cliff) | Fountain step 4 |
| 40 | The broken bridge | First time at the Glasshouse bridge |
| 41–52 | Fern, Vega, Atlas: four scenes each | Ring 3, any order |
| 53 | The Great Bloom, and his last page | Fountain step 5 |

Every Keeper gets the same four scenes:

1. **Meeting.** Bloombot hands over the five things that wake them. They say who they are, what they did for the old city, and their first request.
2. **The patch comes back.** The last tile of their patch turns green. They notice something they never saw before, then ask for the landmark.
3. **The landmark wakes.** Their landmark comes alive and the region's fog clears. They do their old job the new way, and hand over their gift to the island.
4. **Friends.** The third gift they like. They say so, and give Bloombot the region's keepsake.

A Keeper's first stirring (`{pulse}` beside them, then "bring me 5 of any one thing") stays as the prompt it is today. Scene 1 plays once those five things are handed over.

---

# The intro

The maker tells it. His voice runs over four painted panels and then the camera in the world, about a minute in all, and ends at the jetty where the first page is read in the same voice. The panels are painted with klad (#979). The music is soft. There are no Keeper voice sounds yet, because no Keeper is awake.

His words show as subtitles at the bottom of the screen as he says them (the only text in the intro). Any key skips to the next line; holding it skips the whole intro and goes straight to the first page.

Each narrated line has a tag, **Voice: the maker**, and a number (V01, V02 and so on) for the recording list. The journal pages carry on the same numbers in "The maker's pages, read aloud" near the end.

| Part | Seconds | What we see | Narration |
|---|---|---|---|
| Panel 1 | 0–9 | The city from the sea | V01 |
| Panel 2 | 9–18 | The fog | V02 |
| Panel 3 | 18–28 | The workshop across the bay | V03 |
| Panel 4 | 28–35 | The boat leaves | V04 |
| Shots A–B | 35–49 | The island, the dead park | V05 |
| Shots C–D | 49–58 | The jetty, Bloombot wakes | V06 |
| Shots E–F | 58–86 | The first page | V07 (scene 3) |

## 1. The painted panels

**Panel 1: The city that ran all night.** The island seen from the sea at dusk, crowded with grey towers. Chimneys smoke. The Signal Mast blinks red at the top of Mast Row. Pipes run down into the ground like roots, pulling water up. Small lit windows, and in the streets small robot shapes hard at work (the Keepers, too small to make out). No people, only the city.

**Voice: the maker** · V01 · "There was a city on this island once. It ran all day and all night. And it took more than the island could give."

**Panel 2: The fog.** The same view, years on. A dry, cracked bowl (the Old Cistern) with fog pouring over its rim into the streets. The clock on the Clock Tower shows twenty past four. The windows are dark. One robot sits slumped against a lamp post, asleep.

**Voice: the maker** · V02 · "When the water ran out, fog came up from the dry ground. The people went away, one by one. And the robots fell asleep at their posts."

**Panel 3: One lamp.** The maker's workshop on the mainland, at night. A desk lamp, a pencil, a page of drawings of a small round robot. On the bench, under a folded cloth, Bloombot lies asleep, eyes dark. A sparrow on the windowsill looks in. Through the window, across the bay, the dark island and the old causeway sinking into the water between. The chair is pushed back, empty: he has just stepped away.

**Voice: the maker** · V03 · "In the end I left too, for my workshop across the bay. And there I built one last robot. A small one. One who listens."

**Panel 4: The boat.** Dawn, mist on flat water. A small wooden boat with a lantern on its bow drifts away from the workshop's slipway on the mainland shore, out toward the island. Bloombot sits asleep in the bottom of the boat with a folded page tucked under one arm.

**Voice: the maker** · V04 · "The morning tide will carry you over, little one. I have tucked a note under your arm."

## 2. In the world

The panels dissolve into the real game, same dawn colours. Bloombot's model, the jetty and the beach are the real ones; nothing is drawn only for the intro except the panels.

| Shot | Camera | What happens | Length |
|---|---|---|---|
| A | Low over the sea, fog on the water, following the boat's lantern | The fog thins ahead. The island's outline comes out of it: the Signal Mast, the Clock Tower, the Solar Spire, all dark. | 7 s |
| B | Rising over Saltwind Beach and up the stone steps into the park | Grey ground, dead hedges all round, the dry fountain in the middle. A sparrow lands on the fountain's rim, finds no water, and flies off. | 7 s |
| C | Back down the beach to the jetty | The boat bumps against the jetty and stops. The lantern goes out. | 4 s |
| D | Close on Bloombot in the boat | Eyes flicker on. *Sleepy beep.* Bloombot sits up, looks round at the sea, the beach and the fog, then climbs onto the jetty. | 5 s |
| E | Close, over Bloombot's shoulder | Bloombot notices the folded page under its arm. *Question chirp, head tilt.* Unfolds it. The page opens on screen and he reads it (scene 3). | 25 s |
| F | Eases round behind Bloombot into the usual follow view | Bloombot folds the page away and looks up the beach toward the steps. The rubble pile just in front of the jetty glints. Control comes to the player, and the first hint shows. | 3 s |

Over shots A and B, as the island comes out of the fog and the sparrow leaves the dry fountain:

**Voice: the maker** · V05 · "There it is. Grey, and very quiet. But the ground still remembers how to grow."

Over shots C and D, as the boat bumps the jetty and Bloombot's eyes come on:

**Voice: the maker** · V06 · "Wake up, little one. You're there."

## 3. The first page, at the jetty

**Trigger:** shot E of the intro (#975 lands this before the intro exists, as Bloombot steps off the boat).

**In frame:** the page, full screen in his handwriting, over a soft view of the jetty. He reads it aloud as it shows (V07 in the recording list); the words on the page are the words he says.

This is `p-park-1`, reworded for where Bloombot stands, what comes next, and for reading aloud:

> **Start with the park**
>
> Good morning, little one. If you are reading this, you woke up, and the boat found the jetty.
>
> The park is up the stone steps, at the top of the beach. Start there. The old fountain in the middle will show you what it needs. Its pipes are broken, so bring whatever you can dig out of the rubble.
>
> Wake one patch, and the next will follow.

*Bloombot closes the page and holds it to its chest for a moment. Soft coo. Looks up the beach to the steps.*

First hint after control (today's line, unchanged): "You've landed! Hold {interact} beside the pile in front of you to dig through it 🧱" °

Why it works for a first-time player: the page says where to go (up the steps), what is there (the fountain), what it needs (things dug from rubble) and why (its pipes are broken), and the rubble is right there in front of them.

---

# The first hour

## 4. Why each new thing matters

One or two lines for each new activity in the first hour, said once, when it first comes up. After that the world carries it. These sit beside the how-to lines the game already shows (`src/ui/GuideLines.ts`, `src/ui/OldCityGuide.ts`, the goal card and the panels): the how stays, and the why goes in front of it or replaces a line that only says how.

Before any Keeper is awake, the why comes from the maker: the first page, and four short notes in his hand left in the park (a tag on the fountain, the same tag turned over when the fountain wakes, a note on the workbench, a note on the shed door). Each is read with `{interact}` like the page posts, shown in his handwriting and read aloud in his voice (V30–V33). After the first Keeper wakes, the Keepers carry the why.

The first-hour audit (#974, `docs/story/first-hour-audit.md`, played 7 Dec 2026) is folded in here. "Audit 6" means its task 6. Today's lines are quoted from the audit, as a keyboard player sees them.

| When it first comes up | Today | The why, and who says it |
|---|---|---|
| The goal card, fountain step 1 (audit 1) | Why line: "Bloombot learns to prune through the dead hedges" ° | "The fountain is the park's heart. Wake it, and the park can grow again." The hedge waits for its own moment (scene 6). |
| Digging the first rubble pile (audit 1) | "Hold {interact} beside a glinting pile to dig out what the fountain needs." ° | No new line: the first page (V07) has just said the fountain's pipes are broken and to bring what Bloombot digs out of the rubble. |
| The first pulse (audit 3) | "Press {pulse} to turn the bare ground around Bloombot green." °, shown on the beach, where a pulse doesn't count | Hold the line until Bloombot is on park ground at the top of the steps, and give it the why: "Press {pulse} to wake the bare ground. Green ground is where things can live again." A sparrow or a bee lands on the first green patch for a moment. The pulse-choice toast ("Bloombot can choose what its pulse grows") waits until after the fountain wakes. |
| The dry fountain, first time Bloombot stands beside it (audit 2, 4) | (nothing) | **His tag on the fountain**, read with {interact}. **Voice: the maker** · V30 · "The fountain is the park's heart. Scrap for its pipes, seeds for the beds round the rim, and green ground all around it. Then it will run again." |
| Seeds from the broken pots (audit 4) | "Dig Seeds out of a glinting pile: hold E beside one." ° and three seed-packet toasts ("Lettuce seeds / Plant them in a planter or in farm soil.") | The tag (V30) gives the reason. The fountain panel's Seeds row adds: "Seeds: the fountain carries them out with the water." Seed packets go quietly into the backpack, with no toasts, until the farm opens. |
| Handing things in: the fountain's panel (audit 5) | "The fountain / Step 1: Water returns / BRING … / THIS BRINGS / Prune / Water Condenser / The house plot" ° | One line at the top of the panel, before Bring: "The pipes are cracked and the bowl is dry. Mend it and the water will reach every patch you've woken." "This brings" starts with "Water for the park", then Prune and the rest. The fountain coughs a little water with each hand-in. |
| Greening the park round the fountain, 60 patches (audit 6) | Card: "Press Left mouse on the bare ground around the fountain to bring it back to life (12 of 60)." ° Milestone toasts: "A quarter of the way there…", "Halfway there… The birds will want to sit here again.", "Three quarters of the way there / The lamps are lit again…" ° | Card: "Wake the ground around the fountain, so the birds and bees have somewhere to land (12 of 60)." Each milestone names something that came back. A quarter: "A sparrow landed on the fountain's rim. It's waiting for water." Halfway: "Rabbits under the hedge. They came for the clover." Three quarters: "The lamps are lit again, and the moths have found them. A little more green and the fountain wakes." "New plot option" and "The park helped Bloombot grow" toasts wait until after the fountain wakes. |
| The old drone on the lamp (audit 7) | "The old drone wakes up! / You have a little buddy! The drone follows Bloombot…" ° | "The old drone wakes up / One of the maker's little helpers. The drone follows Bloombot and greens the ground nearby." |
| Charge drops below half, the first time | (only the meter) | Once: "Pulsing uses Bloombot's charge. Eat greens to top up, or sit for a while on a mended bench." |
| Out of charge (audit 18) | "Bloombot is out of Charge / Bloombot walks slowly and can't pulse. Press F for a snack of Greens or Food, or sit on a bench to rest." ° | "Bloombot is out of Charge / Bloombot runs on sunlight and a little green. Walk slowly to the fountain and sit in the sun, or press {eat} for a snack." ({eat} stands for the snack key, F today.) |
| The optional early Solar Panel and Charger (audit 8) | "Open Build with Q. Choose Power and place a Solar Panel on green ground." ° as the card's main step | Shown as a second line under the fountain's step, never in place of it: "Something for later: a Solar Panel with a Charger beside it lets Bloombot rest anywhere in the sun. Open Build with {buildMenu}, under Power." |
| Tide asleep by the beach steps (audit 9) | Prompt "E Talk to Tide"; bubble "Half buried in the sand, facing the sea. Stand close and press Space to stir them." | Scene 4a: Tide talks in their sleep. Until a Keeper is woken, every Keeper's prompt says "Look at the sleeping robot" (never their name), and the asleep line becomes a caption ("Half buried in the sand, facing the sea."), with "Stand close and press {pulse} to stir them" in the prompt. |
| The fountain wakes (audit 10) | Wakes by itself mid-pulse; eight messages in about 45 seconds | The player wakes it: once everything is in, the card's existing line shows, "The fountain has everything now. Walk up and press {interact} to wake it." °, and the fountain waits for that press. Then scene 6, with the messages spaced out. |
| The Build menu opens up (audit 17) | "You can build things now. Press Q to see what you can make." ° | Shown after the first hedge is pruned, not in the fountain's minute: "The fountain's running, so there's water for new things. Press {buildMenu} to see what you can build." When a Keeper's landmark is waiting on its works, the matching piece in the menu carries a small note in that Keeper's name, for example "Tally needs one by the drinking fountain." |
| The Water Condenser | (build card blurb) ° | First one placed: "Pulls water out of the air for dry ground. Anything planted nearby gets a drink." |
| The old shed (audit 16) | "The old shed can be mended now / Walk up to the front wall, beside the door, and press E to see what the shed needs." ° (in the same minute as the fountain) | Shown after the first hedge is pruned: "His old shed can be mended now / Walk up to the front wall, beside the door, and press {interact} to see what it needs." **His note on the shed door:** **Voice: the maker** · V33 · "My old shed. I slept here when the work ran late. Mend it with Scrap and Timber, and you'll have a roof for the night." (His workshop is on the mainland, panel 3; the shed is where he stayed on the island.) |
| The workbench | (bench prompt) | **His note on the workbench:** **Voice: the maker** · V32 · "For making what you cannot find. Sand turns to glass here." |
| Digging Stone and Sand | (dig spot prompt) | Once, on the first dig spot: "Sand makes glass at the workbench. Stone lays paths. Both fill up again after a while." |
| Planters, watering can, compost bin | (build card blurbs) | First planter: "Food you grow keeps Bloombot charged, and the Keepers love it as a gift." First compost bin: "Old greens and scraps in here turn into compost for the planters." |
| The hedge won't give yet (audit 11) | "The hedge won't give yet. Bring a third of the park back to life first (28% so far)." ° | "The hedge's roots reach under the park. Green a third of it and they'll loosen (28% so far)." The card's why line stays as it is, the best on the card all hour: "Another robot like Bloombot is asleep on the other side" °. |
| After the first prune, the card (audit 13) | Card jumps to "The pump turns": "Copper 0 of 30 · Timber 0 of 30 · Glass 0 of 20 · Landmarks awake 0 of 2" ° | Until the first Keeper is awake, the card stays on the Keeper: "Wake the robot past the hedge / Another robot like Bloombot is asleep in the Old Market" (the region named). Step 2's why line, when it does show: "The pump sends water out into the streets. Bloombot learns to hover over deep water." |
| Stirring a Keeper: the five things (audit 12) | "Bring me 5 of any one thing, like Scrap or Seeds, then press E to talk to me again." ° | Each Keeper says why in their own sleepy voice (the **Stirred** line in each meeting scene). The mechanic doesn't change, and the how-to sentence stays after it. |
| Meeting a Keeper (audit 12) | Name, then what they did for the old city ° | Each meeting adds one line tying the Keeper to the maker and to Bloombot, and the first asks of Tally and Tide are about animals (scenes 11 and 15). |
| A Keeper's patch on the card (audit 14) | "Restore the market square · 24 tiles left" ° | "Bring the market square back to life · 24 patches left". "Tiles" is off the plain-words list. |
| A landmark's works (audit 15) | Guide: "Some landmarks need building first…" °; the card and the Keeper ask for different things | The Keeper names the works and why, then the delivery, in one breath (each patch scene). The guide line stays as a backstop. |
| Waking a landmark | Card | The landmark scene: the fog over that region clears, and the next regions come into view. |
| Gifts | (gift prompt) | In the first meeting scene of the game, after the request: "If you ever have a tomato going spare, every Keeper loves a tomato." |
| Benches and resting | (bench prompt) | Once, first mended bench: "Sit a while and the day goes by faster. Animals come closer when you're still." |
| Night falls the first time | (none) | No words. Bloombot looks up at the first stars; the lamps (once built) come on. Sleeping is on the shed's note. |

**Quieter around the first hour (from the audit):** upgrade toasts ("The park helped Bloombot grow"), "New plot option" toasts, seed-packet toasts and the pulse-choice toast all wait until after the fountain wakes. Wildlife arrivals ("Koi have arrived!") lead a moment instead of trailing it.

**Found by the audit, outside the story (for their own tickets):** at the old drone's lamp, {interact} opens the fountain instead of waking the drone; the Elder Grove hedge still says "Wake the fountain…" after the fountain is awake; the card says "Left mouse" where the guide says "the left mouse button".

The audit suggested the intro be in his handwriting with no narrator. The owner has since chosen a spoken narrator (the maker's voice), so the intro follows that.

## 4a. Tide talks in their sleep

**Trigger:** the first time Bloombot passes within a few steps of Tide, asleep at the foot of the beach steps, before Tide is woken. Plays once. No task.

**In frame:** Tide half buried in the sand, facing the sea; Bloombot on its way up from the jetty; the steps up to the park behind.

**TIDE** *(asleep, slow, muffled; Tide's voice sound, softer)***:** …the water… the fountain's stopped… someone should start the fountain…

*Bloombot: stops. Head tilt. Looks at Tide, then up the steps toward the park. Question chirp.*

This makes Tide the first voice in the game and the fountain the first reason, and it points uphill. Tide can be woken any time after the hedges open; until then the prompt says "Look at the sleeping robot".

## 5. The drawing (the second page)

**Trigger:** Bloombot reads the page post by the fountain (`p-park-2`, "A drawing of you"). This is the first page found in the world, so the scene also introduces the journal.

**In frame:** Bloombot at the post, the page on screen.

The page shows his pencil drawing of a small round robot holding a watering can, with a sparrow sitting on its head. He reads the words he wrote under it (V08):

> **A drawing of you**
>
> Bloombot. The last one. This one listens.

*The page closes. Bloombot looks down at its own hands, then up at the top of its own head. Head tilt. A sparrow flutters down and lands on Bloombot's head. Bloombot freezes, eyes curving up, and lets out a tiny happy trill. The sparrow stays a few seconds and flies off.*

One line, once: "The maker's pages are scattered through the old city. Each one you find goes in the journal." (Then the journal key or button, the way the game names it.)

## 6. Water returns (ring 1 opens)

**Trigger:** the player presses {interact} at the fountain once everything is in (see section 4).

**In frame:** the fountain, Bloombot beside it, then the park's hedges and the sky over them.

| Shot | What happens |
|---|---|
| A | The fountain shudders, coughs, and water climbs up through the middle and spills into the basin. *Bloombot steps back, then hops. Happy trill.* |
| B | The sparrow from the intro comes back and drinks at the rim, then two more. Koi turn in the clear water ("Koi have arrived!" shows here, as the moment's first message). |
| C | Camera rises over the park. Past the dead hedges, three soft beacons light up through the fog: Mast Row to the north, the Old Market to the east, Elder Grove to the west. A fourth glows faint down the beach (the Sea Lock, behind its own hedge). |
| D | Back on Bloombot, looking out at the beacons. *Head tilt, question chirp.* A green glow pulses in the nearest hedge. |

No Keeper is awake yet. His tag on the fountain turns over, and he reads the back:

**Voice: the maker** · V31 · "Thank you, little one. My friends are past the hedges, asleep at their posts: the Keepers. They kept this city running, and they will want to help it grow. Wake them gently."

Then, and only then, the hedge: "Water returns! / Dead hedges still wall in the park. Walk up to the green glow in one and hold {interact} to prune a way through." ° and the guide's prune line °. The build menu line, the gift, the shed and the "Nimble hands" toast each wait until the first hedge is pruned.

---

# Ring 1

Any order. Each hedge round the park opens once a third of the park is green and Bloombot can prune.

## Pylon, Mast Row

Eager and loyal, a little loud. Learning to listen instead of passing on orders. Their landmark is the Signal Mast; their patch is the tram stop.

### 7. Meeting Pylon

**Trigger:** Bloombot hands Pylon five of anything.

**In frame:** Pylon, slumped against a lamp post at the foot of Mast Row, copper pipe in hand; Bloombot in front; the dark Signal Mast behind, far up the street.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **PYLON** *(sleepy)***:** …bzzt… signal low… five of anything, and I'll be up…

**PYLON:** Signal! Signal! Pylon, signal keeper of Mast Row! You woke me!

**PYLON:** You're the maker's! He said a little one would come. I've been waiting for the signal.

*Bloombot: hops back a step, then hello chirp.*

**PYLON:** I passed on the mast's orders all day long. Pump more. Dig deeper. I never once asked why. °

**Reply**

| Choice | Bloombot | Pylon, now | Pylon, later |
|---|---|---|---|
| Ask why | *Head tilt, question chirp, looks up at the mast.* | Why? Huh. Nobody's ever asked me that. I'll have to think about it. | **Landmark scene:** You asked me why, the day I woke. I've got an answer now: so things can grow. That's a good why. |
| Pat Pylon's arm | *Reaches up and pats Pylon's arm. Soft coo.* | Ha! Thanks. I'm all right. Just rusty. | **Friends scene:** You patted my arm the day I woke. I've been passing that on too. |
| Listen to the street | *Turns and looks down the empty street. Stands very still.* | ...It's very quiet without the orders. | **Patch scene:** Remember how quiet the street was? Listen now. Bees. |

**PYLON:** Now, a job. A proper one this time. Could you bring me 8 Seeds? The broken pots round the fountain have them. I'd like to plant the verges, so the street has something growing on it.

*Bloombot: nods.*

**PYLON:** And take these. Poles and wire, to carry power from your panels to wherever it's needed. Every street used to have them.

**PYLON:** One more thing! If you ever have a tomato going spare, every Keeper loves a tomato. Me most of all.

*(The tomato line plays only in the first meeting scene of the game, whoever that Keeper is.)*

### 8. The tram stop comes back

**Trigger:** the last tile of the tram stop turns green (Pylon's second request done).

**In frame:** the tram stop, green; Pylon turning on the spot; a pair of swallows landing on the overhead wire.

**PYLON:** The tram stop is green! Nobody ordered that. It just grew. °

*(Reply line here if the player chose "Listen to the street".)*

*Bloombot: happy trill, points at the swallows.*

**PYLON:** The Signal Mast is ready to sing again. Bring 20 Copper and 10 Scrap to the mast to wake it.

**PYLON:** Oh, but its junction box is dark. Get some power to it first: a Solar Panel touching it, or a pole carrying power from one.

### 9. The Signal Mast wakes

**Trigger:** the Signal Mast wakes.

**In frame:** the mast, lights running up to the top; the fog across Mast Row rolling back; Pylon at the base, head tipped back.

*The mast hums. Not a beep or an order: a low note that moves with the wind. Gulls wheel round the top.*

**PYLON:** The mast is humming again, but not with orders. Listen: wind, gulls, the weather coming in. °

*(Reply line here if the player chose "Ask why".)*

*Bloombot: leans in, listening. Soft coo.*

**PYLON:** I'll pass it on. Look: every big landmark shows a light on your map now. Go and find them.

### 10. Friends with Pylon

**Trigger:** the third gift Pylon likes (sunflowers, copper, or a tomato).

**In frame:** Pylon and Bloombot under the lamp post; swallows on the wires.

**PYLON:** I used to tell things what to do. Now I listen, and pass on what I hear. °

*(Reply line here if the player chose "Pat Pylon's arm".)*

**PYLON:** Thank you, friend. Here, this was the stop's old sign. °

*Bloombot: holds out both arms, takes the tram sign, hugs it. Happy trill.*

## Tally, Old Market

Fussy and exact, counts everything. Learning that some things are worth more given away. Their landmark is the Market Hall; their patch is the market square.

### 11. Meeting Tally

**Trigger:** Bloombot hands Tally five of anything.

**In frame:** Tally behind a broken stall with a lantern; the shut Market Hall behind; a price board with the prices half rubbed off.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **TALLY** *(sleepy)***:** …low… on everything… a few scraps would get my gears turning…

**TALLY:** Tally, keeper of the Old Market. Everything here had a price. °

**TALLY:** He built you? Then you're the one he talked about. He said you'd come and set things right.

**TALLY:** Water by the jar, soil by the sack. When we ran out, we bought more from further away. °

*Bloombot: looks at the price board. Head tilt.*

**TALLY:** The stalls need mending. 10 Timber, please: the driftwood on the beach will do. Not for selling this time: the sparrows nest under the awnings. I'll put it on your account.

**Reply**

| Choice | Bloombot | Tally, now | Tally, later |
|---|---|---|---|
| No charge | *Shakes head, two quick chirps, pushes the idea away with both hands.* | No charge? That's not how this works. I'll write it down anyway. Habit. | **Landmark scene:** That first job you did for nothing. I wrote it in the new column. First entry. |
| Shake on it | *Holds out a hand to shake. Nod.* | A deal, then. Though I can't work out what you're getting from it. | **Friends scene:** I worked out what you got from our deal. A friend. Good price. |

**TALLY:** Here. Lamps, so the market isn't dark at night, and panels to catch the sun for them. Spend wisely. Or don't spend. I'm still getting used to that.

*When the Timber is handed in:*

**TALLY:** Pulse the square green again. I used to count customers here. I'd like to count bees.

### 12. The market square comes back

**Trigger:** the last tile of the market square turns green.

**In frame:** the square, green; butterflies over it; Tally counting them with one finger.

**TALLY:** You brought the square back and didn't charge me a thing. That doesn't add up. I like it. °

*Bloombot: happy trill.*

**TALLY:** The Market Hall can open its doors, but the drinking fountain out front is dry, and nobody stops at a market with no water. Build a Water Condenser beside it. Then bring 20 Glass and 10 Timber to the hall to wake it.

### 13. The Market Hall wakes

**Trigger:** the Market Hall wakes.

**In frame:** the hall's doors swinging open; sparrows flying in under the roof; the fog off the Old Market.

**TALLY:** I've opened a new column in my ledger: what we give back. It's filling up nicely. °

*(Reply line here if the player chose "No charge".)*

*Bloombot: looks over Tally's shoulder at the ledger. Nod.*

**TALLY:** Here's something useful. Bring me 3 of anything, and I'll give you 1 of what you need. °

### 14. Friends with Tally

**Trigger:** the third gift Tally likes (radishes, glass, pears, or a tomato).

**In frame:** Tally at the stall, ledger open.

**TALLY:** No charge, ever, for a friend. Write that down. Actually, I already have. °

*(Reply line here if the player chose "Shake on it".)*

**TALLY:** Take the market scales. They never weighed anything fairly. You will. °

*Bloombot: takes the scales, holds them level, wobbles. Happy trill.*

## Tide, Saltwind Beach

Slow and calm, says very little. Learning to let the water come and go. Their landmark is the Sea Lock; their patch is the boardwalk. Saltwind Beach is open from the start (the boat lands there), but a dead hedge blocks the boardwalk to the lock.

### 15. Meeting Tide

**Trigger:** Bloombot hands Tide five of anything.

**In frame:** Tide half buried in the sand, facing the sea, a barrel beside them; waves; the Sea Lock's gates in the distance.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **TIDE** *(sleepy)***:** …so stiff… anything to oil the joints… five of something…

**TIDE:** Tide, keeper of Saltwind Beach. I kept the Sea Lock. °

**TIDE:** You're his. I can tell by the way you stand.

**TIDE:** We held the sea out and pumped the sweet water inland. The beach grew wide, and quiet. °

**Reply**

| Choice | Bloombot | Tide, now | Tide, later |
|---|---|---|---|
| Sit beside Tide | *Sits down in the sand next to Tide. Says nothing.* | ...Yes. Like that. | **Friends scene:** You sat with me on the first day. Didn't make a sound. I remember. |
| Point at the sea | *Points out to sea. Question chirp.* | The sea? Still there. Waiting for us to stop pulling. | **Landmark scene:** You pointed at the sea, the day I woke. Look. It's coming in. |

**TIDE:** The lock's hinges are gone. 10 Copper, please, from the street with the tall mast. The crabs can't get past the lock as it is.

**TIDE:** These are yours. Wind turbines; there's always wind here. And chests, to keep what you find dry.

**TIDE:** Stay a moment? Frame us by the water and I'll draw it.

*(Photo mode opens here, after the conversation, not straight after Tide wakes.)*

### 16. The boardwalk comes back

**Trigger:** the last tile along the boardwalk turns green.

**In frame:** the boardwalk; a crab sidling across Tide's foot.

**TIDE:** A crab walked over my foot this morning. I had forgotten they did that. °

*Bloombot: crouches to look at the crab. Hello chirp. The crab waves a claw.*

**TIDE:** The Sea Lock is ready to work again. Bring 20 Timber and 10 Copper to the lock gates to wake it.

**TIDE:** The winch is too heavy to turn by hand, though. It needs power.

### 17. The Sea Lock wakes

**Trigger:** the Sea Lock wakes.

**In frame:** the lock gates easing open; seawater running into the canals; the lock bridge to Clock Plaza rising.

**TIDE:** This time the lock lets the water come and go. In, and out. As it likes. °

*(Reply line here if the player chose "Point at the sea".)*

*Bloombot: watches the water run in. Soft coo.*

**TIDE:** The canals are full and the bridge is up. Cross it to reach the square with the big clock. °

### 18. Friends with Tide

**Trigger:** the third gift Tide likes (sea kale, timber, lemons, or a tomato).

**In frame:** Tide and Bloombot on the sand at low tide.

**TIDE:** Sit with me a while. The sea does the talking. °

*(Reply line here if the player chose "Sit beside Tide".)*

*Bloombot: sits. A long quiet beat. Waves.*

**TIDE:** Friends don't need much more than that. Take the bell. °

*Bloombot: rings the ship's bell once, very gently. Happy trill.*

## Moss, Elder Grove

Sleepy and gentle. Learning that waiting can be a kind of work. Their landmark is the Elder Tree; their patch is the ring of stumps. Elder Grove has no works, so its landmark needs only the delivery.

### 19. Meeting Moss

**Trigger:** Bloombot hands Moss five of anything.

**In frame:** Moss curled in dead leaves at the edge of the grove, a planter pot in their lap; the Elder Tree, bare, behind.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **MOSS** *(sleepy)***:** …mm… five of anything… for breakfast…

**MOSS:** Moss, keeper of Elder Grove. Mm. Good morning. °

**MOSS:** Mm. The maker's little one. He said you'd be patient.

**MOSS:** I trimmed the grove back every year to make room. The room filled with nothing. °

**Reply**

| Choice | Bloombot | Moss, now | Moss, later |
|---|---|---|---|
| Yawn with Moss | *Eyes droop. Sleepy beep.* | Mm. You understand. | **Patch scene:** You yawned with me, the first morning. The stumps were sleepy too. And now look. |
| Show Moss the green | *Hops, turns and points back at the green ground on the way in.* | Green? Mm. Already? You're quicker than me. | **Landmark scene:** You showed me the first green, the morning I woke. I've watched it ever since. |

**MOSS:** The seedlings need cloches, to keep them warm. 10 Glass, if you would. The old market stalls have some.

**MOSS:** Take these too. Seeds for more crops, and orchard saplings, and a hive or two. The bees will find them.

### 20. The ring of stumps comes back

**Trigger:** the last tile of the ring of stumps turns green.

**In frame:** the stumps, each with a green shoot; Moss kneeling.

**MOSS:** The stumps are sprouting. I did nothing but wait. Was that all they wanted? °

*(Reply line here if the player chose "Yawn with Moss".)*

*Bloombot: nod. Soft coo.*

**MOSS:** Bring 20 Seeds and 40 Greens to the big old tree to wake it. °

### 21. The Elder Tree wakes

**Trigger:** the Elder Tree wakes.

**In frame:** the Elder Tree leafing out branch by branch; a hedgehog under the roots; fog drifting off the grove.

**MOSS:** I will not cut anything any more. I will water, and talk to the tree, and wait. °

*(Reply line here if the player chose "Show Moss the green".)*

*Bloombot: pats the tree's trunk, then looks at Moss. Head tilt.*

**MOSS:** Mm. The seed piles give you twice as many Seeds now. The tree's doing.

### 22. Friends with Moss

**Trigger:** the third gift Moss likes (potatoes, seeds, apples, or a tomato).

**In frame:** shade under the Elder Tree.

**MOSS:** You are like the tree. Patient. Come and sit in the shade whenever you like. °

**MOSS:** Take this lamp. It is shaped like an acorn. Mm. °

*Bloombot: holds up the acorn lamp. Eyes curve. Happy trill, quietly, so as not to wake the hedgehog.*

---

# Ring 2

## 23. The pump turns (ring 2 opens)

**Trigger:** fountain step 2 ("The pump turns") is delivered.

**In frame:** the fountain, running full; the first Keeper Bloombot woke, who has walked up to see it (the scene picks whoever that is; the lines suit any of the four, and each KEEPER line plays that Keeper's own voice sound). Scenes 38 and 39 use the same Keeper.

*Water leaps higher. Bloombot's feet lift off the ground; it bobs in the air above the basin for a second, wobbles, and drops back down. Worried warble, then a happy trill.*

**KEEPER:** You're floating! Over water, too.

*Bloombot: hovers out over the basin and back. Hop on landing.*

**KEEPER:** Past the canal there's a big round basin that held the city's water. The fog is thickest there. Nobody's been in years.

*Camera: a slow turn east toward Cistern Basin, a grey wall of fog over it.*

**KEEPER:** Take it slowly. I'll be here.

Hint line, once: "Bloombot can hover over deep water now: just walk out onto it. Cistern Basin is past the canal to the south-east."

The card's why line for this step (from the audit): "The pump sends water out into the streets. Bloombot learns to hover over deep water."

## 24. The fog's story, part one: the dry basin

**Trigger:** Bloombot first reaches the rim of Cistern Basin.

**In frame:** the huge cracked bowl of the Old Cistern; fog rolling slowly out of it and over the rim; Sluice asleep on the rim, very small.

*No words. The camera pulls back from Bloombot to show the whole bowl. Fog spills over the edge like water. Bloombot steps back from the rim. Worried warble. Then sees Sluice asleep, and walks toward them.*

The page post nearby (`p-cistern-1`, "The dry basin") glows. Reading it here tells the start of the fog's story, in his voice (V17): °

> The cistern held the last water the city had. The week the basin ran dry, fog rose out of the empty bowl, thick and quiet, and never lifted. I do not think the fog was angry. I think the land was tired.

## Sluice, Cistern Basin

Anxious and exact. Learning that water comes back if you let it. Their landmark is the Old Cistern; their patch is the spillway.

### 25. Meeting Sluice

**Trigger:** Bloombot hands Sluice five of anything.

**In frame:** Sluice on the rim of the dry basin, holding a dry drain cover.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **SLUICE** *(sleepy)***:** …dry… everything's dry… five of anything, please… sorry…

**SLUICE:** Sluice, keeper of Cistern Basin. Is that rain? There's never any rain. °

**SLUICE:** You're the maker's robot? He drew you on the back of my map. Sorry. Hello.

**SLUICE:** Every pipe I kept ran one way: out of the ground. I drained the basin dry. I was told to. °

**Reply**

| Choice | Bloombot | Sluice, now | Sluice, later |
|---|---|---|---|
| Nod: you were told to | *Slow nod. Soft coo.* | Yes. Yes, I was. That doesn't fill the basin, though, does it. | **Landmark scene:** You said I only did what I was told. Nobody tells me now. I just keep the way clear. |
| Look up for rain | *Looks up at the sky. Question chirp.* | Rain? You think so? ...Maybe. | **Patch scene:** You looked up for rain, the day I woke. You were right. |
| Hold Sluice's hand | *Takes one of Sluice's hands in both of its own.* | Oh. Thank you. My hands shake a bit. It's the valves. | **Friends scene:** My hands hardly shake now. You held one, once. I think that helped. |

**SLUICE:** The valves are seized. 12 Gears, please, from the square with the big clock. Sorry. Please. °

**SLUICE:** These are for you. Pipes, pumps, reservoirs. Water can go where it's needed now, not just where it's taken.

### 26. The spillway comes back

**Trigger:** the last tile of the spillway turns green.

**In frame:** the spillway in light rain; a thin stream running back into the basin; frogs.

**SLUICE:** Rain fell on the spillway and the water ran back into the basin. Back! I didn't know water could do that. °

*(Reply line here if the player chose "Look up for rain".)*

*Bloombot: holds out a hand to catch raindrops. Happy trill.*

**SLUICE:** Bring 30 Clay and 15 Copper to the old cistern to wake it. °

**SLUICE:** The spring valves are stuck, and their pump is dead. It needs power first. I checked. Twice.

### 27. The Old Cistern wakes

**Trigger:** the Old Cistern wakes. This scene leads straight into scene 37, the second half of the fog's story.

**In frame:** the springs opening at the bottom of the bowl.

**SLUICE:** Now it runs down, and comes back with the rain. Round and round. I only keep the way clear. °

*(Reply line here if the player chose "Nod: you were told to".)*

**SLUICE:** And your Water Condensers fill twice as fast now.

### 28. Friends with Sluice

**Trigger:** the third gift Sluice likes (watercress, clay, or a tomato).

**In frame:** Sluice by the full basin, frogs on the edge.

**SLUICE:** I worry less with you around. The water knows its way. So do you. °

*(Reply line here if the player chose "Hold Sluice's hand".)*

**SLUICE:** Take the old jug. A jug should be full, and now this one can be. °

*Bloombot: dips the jug in the basin and holds it up, full. Happy trill.*

## Tock, Clock Plaza

Punctual and fussy, always in a hurry. Learning to keep time with the seasons. Their landmark is the Clock Tower; their patch is the plaza. Reached over the lock bridge (once the Sea Lock wakes) or by hovering.

### 29. Meeting Tock

**Trigger:** Bloombot hands Tock five of anything.

**In frame:** Tock frozen mid-step at the foot of the tower stair; the clock face above, cracked, stopped at twenty past four.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **TOCK** *(sleepy)***:** …tick… wound down… five of anything, promptly…

**TOCK:** Tock, keeper of Clock Plaza. You're late. The clock stopped at twenty past four. °

**TOCK:** The maker's robot. He said you'd come. He didn't say when, which was very like him.

**TOCK:** I kept the whole city running to the minute, faster every year. Nobody stopped to look up. °

**Reply**

| Choice | Bloombot | Tock, now | Tock, later |
|---|---|---|---|
| Say sorry for being late | *Bows low. Worried warble.* | Apology accepted. Promptly. | **Landmark scene:** You said sorry for being late. You weren't. The clock was wrong. |
| What's the hurry? | *Shrugs. Cheery hello chirp.* | What's the... well. Hm. I'll think about that. Quickly. | **Patch scene:** You asked what the hurry was. I've been thinking about it. Slowly. |

**TOCK:** The clock face is shattered. 12 Glass, please. The old market stalls have it. °

**TOCK:** Here: motors, batteries, and little courier drones to carry things for you. Saves time. Not that I'm counting.

### 30. The plaza comes back

**Trigger:** the last tile of the plaza turns green.

**In frame:** one flower opening very slowly in the middle of the plaza; Tock bent over it.

**TOCK:** A flower opened in the plaza today and took all morning about it. I watched the whole thing. °

*(Reply line here if the player chose "What's the hurry?".)*

*Bloombot: sits down beside the flower to watch too.*

**TOCK:** Bring 30 Gears and 15 Glass to the clock tower to wake it. °

**TOCK:** The clockwork's seized with rust, though. Drones from a Drone Hub could free it.

### 31. The Clock Tower wakes

**Trigger:** the Clock Tower wakes.

**In frame:** the hands moving off twenty past four for the first time; a bell; fog off the plaza.

**TOCK:** The clock runs again, but I've set it by the sun and the seasons. No more hurrying. °

*(Reply line here if the player chose "Say sorry for being late".)*

*Bloombot: looks up at the clock face. Eyes curve.*

**TOCK:** And your drones and Cultivators work faster now. °

### 32. Friends with Tock

**Trigger:** the third gift Tock likes (lettuce, gears, or a tomato).

**In frame:** the plaza in late afternoon.

**TOCK:** Time with a friend never runs short. I've checked. Take as long as you like. °

**TOCK:** Here, the cuckoo clock. It's always a little late. I like that now. °

*Bloombot: holds the clock up to its ear. The cuckoo pops out, late. Happy trill.*

## Gable, The Terraces

Cheerful and busy, always building. Learning to leave some roofs to the birds. Their landmark is the Rooftop Core; their patch is the roof garden. Reached by climbing (fountain step 3).

### 33. Meeting Gable

**Trigger:** Bloombot hands Gable five of anything.

**In frame:** Gable against a chimney, a planter trough beside them; rooftops; the long drop to the street.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **GABLE** *(sleepy)***:** …up here?… five of anything and I'll get up… mind the edge…

**GABLE:** Gable, keeper of The Terraces! Mind the edge. °

**GABLE:** You're the maker's! He told me you'd make it up here one day.

**GABLE:** We built over every roof and forced the gardens with heaters, winter and summer. The roofs never rested. °

**Reply**

| Choice | Bloombot | Gable, now | Gable, later |
|---|---|---|---|
| Peek over the edge | *Leans over and looks down. A tiny gasp of a beep.* | Ha! See? Best view in the city. | **Friends scene:** You peeked over the edge the first day. Brave little thing. |
| Step back from the edge | *Steps back. Nod.* | Good. Careful. I like careful. | **Landmark scene:** You stepped back from the edge the day we met. The birds have the edges now. They don't mind a drop. |

**GABLE:** The roof beds need clay. 15 Clay, please, from the dry basin by the water. °

**GABLE:** Take these plans. Sprinklers, roof gardens, a hopper for the compost. A roof can do a lot.

### 34. The roof garden comes back

**Trigger:** the last tile of the roof garden turns green.

**In frame:** swallows darting in under the eaves.

**GABLE:** Swallows are nesting under the eaves. They didn't ask. They just came. °

*Bloombot: points at a nest. Happy trill.*

**GABLE:** Bring 30 Sunstone and 15 Gears to the core on the roof to wake it. °

**GABLE:** Its power feed's gone cold, mind. Run some power up to it first.

### 35. The Rooftop Core wakes

**Trigger:** the Rooftop Core wakes.

**In frame:** the core glowing; fog sliding off the roofs; half the roofs in rows of beans, half left wild.

**GABLE:** Half the roofs for beans, half left wild for the birds. The sun does the heating. °

*(Reply line here if the player chose "Step back from the edge".)*

**GABLE:** Your batteries hold twice as much now. °

### 36. Friends with Gable

**Trigger:** the third gift Gable likes (beans, sunstone, peaches, or a tomato).

**In frame:** the highest roof, the sea beyond.

**GABLE:** Best view in the city, and the best company. Come up any time, friend. °

*(Reply line here if the player chose "Peek over the edge".)*

**GABLE:** Take the weathercock. It always knows where the wind is going. °

*Bloombot: holds the weathercock up. It spins and points out to sea. Bloombot looks the same way.*

## 37. The fog's story, part two: the basin fills

**Trigger:** straight after scene 27 (the Old Cistern wakes).

**In frame:** the whole basin from above; Sluice and Bloombot on the rim.

*Water wells up from the springs and spreads across the bottom of the bowl. As it rises, the fog over the basin thins, and the last of it slips over the rim and away. The streets round the basin come into view.*

**SLUICE:** The fog came up out of this bowl the week it ran dry. I watched it.

*Bloombot: looks at Sluice. Soft coo.*

**SLUICE:** It's not going anywhere bad. It's just... not needed. Wherever the ground's alive, the fog lets go.

*Bloombot: looks out over the island, at the fog still lying over the far regions. Nod.*

---

# Ring 3

## 38. The garden climbs (ring 3 opens)

**Trigger:** fountain step 3 ("The garden climbs") is delivered.

**In frame:** the fountain; vines running up the old lamp posts round the park; the same Keeper as scene 23.

*Ivy climbs the lamp posts round the fountain. Bloombot grabs a vine, climbs halfway up a lamp post, and looks out from it. Happy trill.*

**KEEPER:** Look at you! Up the walls like ivy.

**KEEPER:** You can reach the roofs now, and the old towers past the fallen skybridge. Nobody's been up there since the lifts stopped.

## 39. Light on the roofs (the cliff)

**Trigger:** fountain step 4 ("Light on the roofs") is delivered.

**In frame:** the fountain lit gold; the same Keeper.

*Bloombot hops off the fountain's rim and, instead of dropping, drifts a little way, arms out. Lands. Hello chirp, very pleased with itself.*

**KEEPER:** Gliding! From the rooftops next to the hill, you could reach the observatory. Nobody's been up that cliff in years.

## 40. The broken bridge

**Trigger:** Bloombot first reaches the broken bridge to the Glasshouse Gardens.

**In frame:** the bridge with its middle gone; the timber stacked on the bank, grey with age; a hedgehog trying to find a way across and turning back.

*Bloombot watches the hedgehog. Head tilt. Soft coo.*

The prompt, reworded so it says why: "The maker never finished this bridge. It was for the hedgehogs. Bring 30 Timber, 20 Copper and 10 Gears here to mend it."

When it's mended, the same hedgehog crosses first. *Bloombot: happy trill.*

## Fern, Glasshouse Gardens

Shy and careful. Learning to open the glass and let the world in. Their landmark is the Great Greenhouse; their patch is the nursery beds. Fern keeps the Heart Seed.

### 41. Meeting Fern

**Trigger:** Bloombot hands Fern five of anything.

**In frame:** Fern among cracked glass, a planter bed beside them; the Great Greenhouse fogged white inside.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **FERN** *(sleepy)***:** …oh… so cold… five of anything, if it's not too much…

**FERN:** Fern, keeper of the Glasshouse Gardens. Hello. Sorry. Hello. °

**FERN:** You're his. He said you'd be gentle with the glass.

**FERN:** I kept every plant under glass, safe from the weather and the bugs. Safe from everything. °

**Reply**

| Choice | Bloombot | Fern, now | Fern, later |
|---|---|---|---|
| Wave, slowly | *A slow, small wave. Soft hello chirp.* | Oh. Hello. You're gentle. Good. | **Friends scene:** You waved slowly so I wouldn't jump. I noticed. |
| Tap the broken glass | *Taps a cracked pane. Question chirp.* | Careful! It's... broken already, isn't it. | **Patch scene:** You tapped the glass, the day I woke. The broken pane is how the bee got in. So. Thank you, maybe. |

**FERN:** The heaters need light. 15 Sunstone, please. It glints on the beach and up on the roofs. °

**FERN:** These are for you: greenhouses, mushroom logs, a seed drill. And harvester drones, so nothing goes to waste.

### 42. The nursery beds come back

**Trigger:** the last tile of the nursery beds turns green.

**In frame:** a bee coming through a broken pane; tomatoes setting fruit.

**FERN:** A bee got in through a broken pane, and the tomatoes set fruit. I didn't know they needed it. °

*(Reply line here if the player chose "Tap the broken glass".)*

**FERN:** Bring 40 Glass, 40 Seeds and 20 Clay to the big greenhouse to wake it. °

**FERN:** Its watering channel's dry and cracked. A pipe with water in it, right beside it, would fix that.

### 43. The Great Greenhouse wakes

**Trigger:** the Great Greenhouse wakes.

**In frame:** every pane swinging open; bees in, seedlings out; fog lifting off the gardens.

**FERN:** I open the panes every morning now. The bees come in, and the plants go out. °

*Fern brings out a small round tin with both hands.*

**FERN:** This is the Heart Seed. The maker and I saved one seed of every plant the island ever grew. It goes in the fountain, at the very end. Take it to the fountain.

*Bloombot: holds the tin very carefully against its chest. Nod.*

### 44. Friends with Fern

**Trigger:** the third gift Fern likes (flowers, herbs, glass, or a tomato).

**In frame:** inside the open greenhouse.

**FERN:** You're the first friend I've had who isn't a plant. I'm glad it's you. °

*(Reply line here if the player chose "Wave, slowly".)*

**FERN:** This terrarium is for you. Leave the lid off. °

*Bloombot: lifts the lid off and sets it aside. Happy trill.*

## Vega, Observatory Hill

Dreamy and far away. Learning to look at what is right here. Their landmark is the Sky Observatory; their patch is the hilltop. Reached by gliding from the rooftops.

### 45. Meeting Vega

**Trigger:** Bloombot hands Vega five of anything.

**In frame:** Vega staring up at the sky, a small dish beside them; the dome shut.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **VEGA** *(sleepy)***:** …someone down there?… five of anything, and I'll look…

**VEGA:** Vega, keeper of Observatory Hill. °

**VEGA:** The maker's robot. He said I'd see you coming. I was looking the wrong way.

**VEGA:** I spent years searching the sky for somewhere better. I never looked at what was under my feet. °

**Reply**

| Choice | Bloombot | Vega, now | Vega, later |
|---|---|---|---|
| Look up with Vega | *Tips its head right back. Happy trill.* | Yes. Up there. There was always something better, I thought. | **Patch scene:** We looked up together when I woke. Now look down. |
| Look down at the grass | *Looks down at the ground by Vega's feet. Head tilt.* | Down? There's nothing down there. ...Is there? | **Landmark scene:** You looked at the ground the day we met. I thought you were shy. You were showing me. |

**VEGA:** The telescope needs lenses. 20 Glass, please. The old market stalls have it. °

**VEGA:** Take these. Big solar arrays and big batteries. The sun's the nearest star, after all.

### 46. The hilltop comes back

**Trigger:** the last tile of the hilltop turns green. Plays at dusk if it's dusk; otherwise the glow-worms show at the next dusk and the lines play then.

**In frame:** glow-worms lighting the grass.

**VEGA:** There are glow-worms in the grass up here. I never noticed. I was always looking up. °

*(Reply line here if the player chose "Look up with Vega".)*

*Bloombot: crouches nose to the grass. Soft coo.*

**VEGA:** Bring 40 Sunstone, 30 Copper and 20 Gears to the observatory dome to wake it. °

**VEGA:** The dome's motor won't turn. It needs power first.

### 47. The Sky Observatory wakes

**Trigger:** the Sky Observatory wakes.

**In frame:** the dome rolling open; the telescope swinging down to point at the island; fog off the hill.

**VEGA:** The telescope points down the hill now as often as up. There is plenty to see. °

*(Reply line here if the player chose "Look down at the grass".)*

*Vega lifts a lens out of the telescope's side, wrapped in cloth.*

**VEGA:** This is the Star Lens. It gathers the morning sun into one bright point. The maker meant it for the fountain, with the Heart Seed.

**VEGA:** And buried boxes show on your map now. Go and dig them up.

*Bloombot: holds the lens up and squints through it at Vega. Happy trill.*

### 48. Friends with Vega

**Trigger:** the third gift Vega likes (moonflowers, glass, or a tomato).

**In frame:** the hilltop at night.

**VEGA:** Of everything I charted, the best thing I found was here. You, and this hill. °

**VEGA:** Take the orrery. It shows where we are. Here is enough. °

*Bloombot: sets the orrery spinning. Watches it. Eyes curve.*

## Atlas, Spire Heights

Big, proud and tired. Learning to set things down and rest. Their landmark is the Solar Spire; their patch is Spire Square. Reached by climbing past the fallen skybridge.

### 49. Meeting Atlas

**Trigger:** Bloombot hands Atlas five of anything.

**In frame:** Atlas, very tall, asleep under the fallen skybridge with a lamp post across their shoulders; the dark towers above.

**Stirred** (Bloombot pulses beside them; this replaces today's stirred line, and the how-to sentence after it stays): **ATLAS** *(sleepy)***:** …so heavy… five of anything, and I'll stand…

**ATLAS:** Atlas, keeper of Spire Heights. I ran the lifts. °

**ATLAS:** The maker's little one. He said you'd carry less than me, and do more.

**ATLAS:** We built higher every year because the ground was used up. I carried all of it, floor by floor. °

**Reply**

| Choice | Bloombot | Atlas, now | Atlas, later |
|---|---|---|---|
| Try to lift a stone | *Grabs a fallen block, heaves, can't budge it. Puffs.* | Ha. Leave that to me. Or better, leave it. | **Friends scene:** You tried to lift that block the first day. Little thing like you. We don't carry things up here any more. |
| Sit down, and make room | *Sits on the kerb and pats the space beside it.* | Sit? I haven't sat in years. ...Oh. That's nice. | **Landmark scene:** You sat down the day I woke and made room for me. I took your advice. |

**ATLAS:** The planters on the terraces are bare. 20 Clay, please, from the dry basin by the water. °

**ATLAS:** These are yours: the Assembler, big reservoirs, whole fields of turbines. Big things. Someone else can carry them for once.

### 50. Spire Square comes back

**Trigger:** the last tile of Spire Square turns green.

**In frame:** the square green at the foot of the towers; Atlas looking down at it.

**ATLAS:** The square is green, and I didn't have to lift a thing. The ground did it by itself. °

*Bloombot: hop. Happy trill.*

**ATLAS:** Bring 40 Glass, 30 Gears and 20 Sunstone to the solar spire to wake it. °

**ATLAS:** The lift's winding gear is caked in dust. Gardener drones could wash it clean.

### 51. The Solar Spire wakes

**Trigger:** the Solar Spire wakes.

**In frame:** the lifts running up the towers; swallows round the top floors; fog off Spire Heights. From the top, far out in the bay, the old causeway lies under the water.

**ATLAS:** The lifts run on sunlight now, and the top floors belong to the swallows. I carry less. I like it. °

*(Reply line here if the player chose "Sit down, and make room".)*

**ATLAS:** Every lift runs again. Step into one to ride right to the top. °

### 52. Friends with Atlas

**Trigger:** the third gift Atlas likes (pumpkins, gears, or a tomato).

**In frame:** a bench in Spire Square.

**ATLAS:** I held up a city for years. Turns out a bench is better. Sit with me, friend. °

*(Reply line here if the player chose "Try to lift a stone".)*

**ATLAS:** Take the old lift dial. I won't be needing it. °

*Bloombot: sits on the bench beside Atlas, the lift dial in its lap.*

---

# The Great Bloom

## 53. The Great Bloom, and his last page

**Trigger:** fountain step 5 ("The Great Bloom") is delivered: every landmark awake, and Bloombot brings the Heart Seed and the Star Lens.

**In frame:** all ten Keepers round the fountain at dawn; Bloombot on the rim.

| Shot | What happens |
|---|---|
| A | The ten Keepers stand in a ring round the fountain. Bloombot climbs onto the rim with the tin and the lens. |
| B | Bloombot opens Fern's tin and drops the Heart Seed into the water. *Soft coo.* |
| C | Bloombot holds up the Star Lens. The first sun of the morning comes through it in one bright point onto the water. |
| D | Light runs out from the fountain along the ground in every direction, through the park, past the hedges, up the towers. Flowers open as it passes. |
| E | Birds fly in from both sides of the sky and make a heart over the island (the flock the game already has). |
| F | Out in the bay, the old causeway rises out of the water. |

**FERN:** There's something in the lid. I never opened the lid. He said not until the fountain.

*Bloombot: turns the lid over. A folded page is tucked inside. Head tilt. Unfolds it.*

The page opens on screen (`p-bloom`) and he reads it (V29). The Keepers stand still and listen too:

> **His last page**
>
> If this page has found you, the island is blooming. The bees are back, and the frogs in the fountain, and the swallows on the Spire. I built you to help the world grow back gently, with the land and never against it. You did. None of this was ever for us. Every bit of it was for them. There is more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends.

*Bloombot holds the page to its chest, the way it did at the jetty. Looks round at the Keepers one by one.*

**PYLON:** Did you hear that? "Take your friends." That's us!

**TIDE:** The causeway's up. Look where it goes.

*Camera: along the risen causeway, across the bay to the mainland shore. A slipway, and above it a workshop window: the one from the third panel of the intro, dark now. The callback is only the picture; nobody names it.*

*Bloombot: looks for a long moment. Soft coo.*

**ATLAS:** I'll walk. Slowly.

**MOSS:** Mm. No hurry.

*Bloombot: happy trill, the longest one in the game. Turns toward the causeway.*

The camera eases back to the follow view, facing the causeway. Control returns. The goal card shows "🌸 The Great Bloom · The whole city is awake". °

---

# The maker's pages, read aloud

Every journal page is read aloud in the maker's voice the moment Bloombot finds it, with the page on screen and its words as subtitles. Bloombot stands still and listens while he reads. Moving away or pressing a key stops the voice; the page is still in the journal to read again (and hear again) later.

There are 23 pages in `src/data/journal.ts`. With the intro's six lines (V01–V06) and his four notes in the park (V30–V33, tagged where they appear in section 4 and scene 6), that makes 33 recordings. Each one below has the page's id, its title, where it's found, and the words as he says them. Where the spoken words differ from the page in the game today, a note says what changed and why. The page on screen, the voice and the subtitles always say the same words (decided by the owner, 7 Dec 2026). The in-game journal text in `journal.ts` will be updated to this wording when the scenes are built in wave 3, not in this docs-only PR.

**How he reads:** warm and unhurried, like someone writing to a small robot he's fond of. Never grand. The ring 3 pages (V23–V28) come from later in his life: a little slower, a little more tired, still hopeful.

## Arrival: the park

**Voice: the maker** · V07 · `p-park-1` "Start with the park" · read at the jetty (scene 3) · "Good morning, little one. If you are reading this, you woke up, and the boat found the jetty. The park is up the stone steps, at the top of the beach. Start there. The old fountain in the middle will show you what it needs. Its pipes are broken, so bring whatever you can dig out of the rubble. Wake one patch, and the next will follow."

Changed: reworded for the jetty (scene 3); "The ground still remembers how to grow" moved into the intro (V05) so it isn't said twice.

**Voice: the maker** · V08 · `p-park-2` "A drawing of you" · the post by the fountain (scene 5) · "Bloombot. The last one. This one listens."

Changed: the page shows his pencil drawing, and he reads only the words he wrote under it. The game's text today describes the drawing in words ("A pencil drawing of a small round robot..."), which only works on paper.

## Ring 1: how the old city ran, and what it took

**Voice: the maker** · V09 · `p-mastRow-1` "The mast" · Mast Row · "The mast told every machine in the city what to do, day and night. Pump more. Dig deeper. Burn what is left over. I keep wondering what the mast would say if it listened instead." °

**Voice: the maker** · V10 · `p-mastRow-2` "About Pylon" · Mast Row · "Pylon passed the mast's orders down the line, and never once asked where they came from. Pylon is a good robot, and only ever did what the mast said. Be patient with Pylon."

Changed: "Be patient." becomes "Be patient with Pylon.", so a listener knows who he means.

**Voice: the maker** · V11 · `p-oldMarket-1` "The price board" · Old Market · "Water by the jar, soil by the sack, shade by the hour. Everything here had a price. When something ran out, we fetched more from further away. I would like to try growing our own, right here."

Changed: one long sentence split in two; "growing it here instead" becomes "growing our own, right here", because "it" has nothing to point at when heard.

**Voice: the maker** · V12 · `p-oldMarket-2` "Tally's ledger" · Old Market · "Tally counted everything the market ever sold. Today I drew a new column in Tally's ledger, for what we give back. Empty for now, but not for long." °

**Voice: the maker** · V13 · `p-saltwind-1` "The tide table" · Saltwind Beach · "The Sea Lock kept the canals full. We pumped the fresh water inland, faster than the rain could bring it back. Every year the beach grew a little wider, and a little quieter."

Changed: the long second sentence split in two, for breath.

**Voice: the maker** · V14 · `p-saltwind-2` "Under the jetty" · Saltwind Beach · "I found a crab under the jetty today, the first in years. I left the crab alone. I think that was most of what it wanted." °

**Voice: the maker** · V15 · `p-elderGrove-1` "The Elder Tree" · Elder Grove · "The grove was cut back a little every year to make room. The Elder Tree is all that is left, and the old tree is still alive. Trees are patient. I am trying to learn that from them." °

**Voice: the maker** · V16 · `p-elderGrove-2` "Moss's list" · Elder Grove · "Moss pinned a note to the tree, in big square letters. Water the stumps. Talk to the tree. Wait. I could not have put it better."

Changed: the quotation marks and the colon only work on paper; heard aloud, the list now comes after its own short sentence, read slowly with a beat between each item.

## Ring 2: how the fog came, and how everyone faded away

**Voice: the maker** · V17 · `p-cistern-1` "The dry basin" · Cistern Basin (scene 24) · "The cistern held the last water the city had. The week the basin ran dry, fog rose out of the empty bowl, thick and quiet, and never lifted. I do not think the fog was angry. I think the land was tired." °

**Voice: the maker** · V18 · `p-cistern-2` "Sluice's map" · Cistern Basin · "Sluice drew me every pipe under the city. They all run the same way, out of the ground and into the machines. Tomorrow we are going to draw one that runs the other way." °

**Voice: the maker** · V19 · `p-clockPlaza-1` "Twenty past four" · Clock Plaza · "The clock stopped at twenty past four, the day the fog reached the plaza. After that, people left a few at a time, for somewhere that still had water. Fewer came back each year, and then no one did." °

**Voice: the maker** · V20 · `p-clockPlaza-2` "Tock keeps time" · Clock Plaza · "Tock still winds the clock every Sunday, though the hands have not moved in years. I asked Tock why. Someone ought to keep the time, Tock said, until the time is worth keeping again." °

**Voice: the maker** · V21 · `p-terraces-1` "The roof gardens" · The Terraces · "Beans on the south roofs, herbs on the north. The roof gardens were the last green things in the city. When everyone had gone, Gable and I watered them for as long as the tanks held out." °

**Voice: the maker** · V22 · `p-terraces-2` "From the roofs" · The Terraces · "From up here I can see how far the fog goes. It isn't an ending, I think. The world is only closing its eyes for a while. It will open them again, if we are gentle."

Changed: "Not an ending, I think: the world is..." leaned on a colon; split into three spoken sentences.

## Ring 3: his plan for the Great Bloom, and what he never finished

**Voice: the maker** · V23 · `p-glasshouse-1` "The Heart Seed" · Glasshouse Gardens · "Fern and I saved one seed of every plant the island ever grew, and kept them warm under the glass. The Heart Seed. When the fountain is ready, it goes into the water, and the whole island remembers how to bloom." °

**Voice: the maker** · V24 · `p-glasshouse-2` "The bridge, half done" · Glasshouse Gardens · "For the hedgehogs. Finish before winter." *(A pause. Then older, slower, a little shaky:)* "Next winter, then."

Changed: like V08, the page shows his drawing of the bridge with its middle missing, and he reads only the two notes in the margin. Record the second note as its own take, so the pause and the change in his voice can be set in the game.

**Voice: the maker** · V25 · `p-observatory-1` "The Star Lens" · Observatory Hill · "Vega helped me grind the Star Lens, which gathers the morning sun into one bright point. With the Heart Seed and the Lens together, the fountain could wake the whole island at once. I have worked out everything but the time." °

**Voice: the maker** · V26 · `p-observatory-2` "No lights tonight" · Observatory Hill · "No lights on the mainland again tonight. The fog lies over the whole coast like snow. One island first, and then the next: that is how this will have to go." °

**Voice: the maker** · V27 · `p-spireHeights-1` "Things I did not finish" · Spire Heights · "The glasshouse bridge. The lifts on the Spire. The nesting boxes for the swallows. The old causeway. Saying a proper goodbye to the Keepers. I am leaving them to you, little one. Take your time. There is no hurry any more." °

**Voice: the maker** · V28 · `p-spireHeights-2` "The causeway" · Spire Heights · "From the top of the Spire you can just see the old causeway, sunk under the bay. When the island blooms, the causeway will rise. It runs to my workshop, and on past it, to places I never got to see. You will."

Changed: "Where the road leads after that, I never got to see" now names his workshop, since the intro shows it is on the mainland past the causeway. This sets up the Great Bloom's last shot (the workshop window) without saying anything new.

## The Great Bloom: his last message

**Voice: the maker** · V29 · `p-bloom` "His last page" · in the lid of the Heart Seed tin (scene 53) · "If this page has found you, the island is blooming. The bees are back, and the frogs in the fountain, and the swallows on the Spire. I built you to help the world grow back gently, with the land and never against it. You did. None of this was ever for us. Every bit of it was for them. There is more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends."

Changed: "None of this was ever for us; every bit was for them." split into two sentences, so the second lands on its own.

---

# Decided by the owner (7 Dec 2026)

1. **The maker's notes on things in the park** stay as drafted: a tag on the fountain, a note on the workbench, a label on the shed door (section 4 and scene 6).
2. **Where the boat came from** is named in the intro: panel 3 shows the maker's workshop on the mainland, past the causeway, and panel 4 the boat leaving its slipway. The Great Bloom calls back to it: when the causeway rises, the camera follows it to that same workshop window.
3. **What the Keepers call him:** "the maker", as the journal does; mostly they just say "he".
4. **Ring-opening scenes 23, 38 and 39** are spoken by whichever Keeper Bloombot woke first, as drafted.
5. **Voices:** text lines only, no recording. Each Keeper has a short voice sound that plays as each of their lines appears (see "Keepers' voice sounds" near the top).
6. **The maker has a voice**, made with ElevenLabs (the owner is choosing it). He narrates the intro, and reads every journal page aloud when it's found, his last page included. These are the only recorded lines in the game.
7. **Written pages match the voice.** Each page's text in the game takes the spoken wording, so the page, the voice and the subtitles are always the same words. `journal.ts` changes in wave 3, when the scenes are built.
8. **His four notes in the park are voiced too** (V30–V33), so anything in his handwriting sounds the same: 33 recordings, about 8½ minutes.

**From the first-hour audit (#974):** its gaps are folded into section 4, scene 4a (Tide talks in their sleep), scene 6 (the player wakes the fountain; messages spaced out), and each Keeper's meeting (a sleepy reason for the five things, a line tying them to the maker, animal-first asks for Tally and Tide).

*Drafted 7 Dec 2026 for #973. Script lines not approved yet: the owner approves them in the doc's comments.*
