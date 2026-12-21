# Solarbloom: the story script

Draft for the owner to approve (issue #973, epic #971). Nothing here is built yet. Comment on any line you want changed.

This is the whole story in the order a player meets it: the intro, the first hour, each ring, every Keeper's four scenes, the fog, and the Great Bloom. It builds on what the game already says (`src/data/journal.ts`, `src/data/keepers.ts`, `src/data/oldcity.ts`). Names, regions, landmarks, amounts and rewards are the game's own. A line marked ° is already in the game word for word. Every other line is new, or replaces a line the game has now. The replaced lines are listed in "Lines the game has now", near the end, so wave 3 knows what to swap.

**The maker's voice, at a glance:** 33 lines to record (V01–V33). That's six lines of intro narration, the 23 journal pages (each read aloud when it's found), and his four notes in the park (V30–V33). About 1,550 words, roughly 12 minutes spoken at an unhurried pace. The intro narration is about 185 words (about 90 seconds) and the first page about 140 words (about a minute). Every line is tagged **Voice: the maker** with its number, so the recording list can be pulled with a search for that tag. The full list is in "The maker's pages, read aloud" near the end.

**Recording notes (for #984):** the maker's ElevenLabs voice ID is `0lp4RIz96WD1RUtvEu3Q`. Nothing is recorded until the owner approves the script. The owner chose to voice all 33 lines, the four park notes included (7 Dec 2026).

**Second pass (7 Dec 2026):** before anything is recorded, every line a player reads or hears went through the owner's four writing checks. The Keepers now talk like people, with contractions, trailing off, false starts and slips, and each one talks their own way. The maker talks like a man writing to someone he's fond of. What changed, with the counts, is in "The four checks" at the end.

**Third pass (7 Dec 2026):** the owner's rule on top of the four checks, and it wins where they disagree: a first-time player who knows nothing about the game always understands what is being said, what it refers to, and what to do. Keepers now say who they are, and say what they want, how many, where to find it and why. Short sentences a new player couldn't place were expanded. The details are in "The third pass" at the end.

**Fourth pass (7 Dec 2026):** the five things a sleeping Keeper wants are named in full (five of the same thing from the backpack, with examples), the Keeper's first awake line names what was handed over (`{gift}`), and the whole script was read again as a brand-new player. Every Keeper now asks for their patch, every material says where it's dug, every works says how, and every place and Keeper says what it is. The details are in "The fourth pass" at the end.

## How to read a scene

Each scene gives its **trigger** (what makes it play) and **in frame** (who and what the camera shows), then the lines in order. Keepers speak in words. Bloombot never does. Its part is in italics, as a sound and a gesture.

`{pulse}` and `{interact}` stand for the player's own key or button, as the game writes them today.

`{gift}` is filled in by the game when a Keeper wakes. A sleeping Keeper wakes when Bloombot has been close, pulsed, and then pressed {interact} carrying at least 5 of one material. The game takes 5 of whichever material Bloombot has the most of (`giftMaterial()` in `src/gameplay/KeeperSystem.ts`; meals never count), and the Keeper's first awake line names it. `{gift}` always comes straight after "five" or "Five", so it always holds the plural, counted form of that material:

| Material | `{gift}` |
|---|---|
| Scrap | pieces of Scrap |
| Seeds | Seeds |
| Copper | bits of Copper |
| Timber | lengths of Timber |
| Glass | panes of Glass |
| Clay | lumps of Clay |
| Gears | Gears |
| Sunstone | pieces of Sunstone |
| Steel | bars of Steel |
| Stone | blocks of Stone |
| Sand | handfuls of Sand |
| Greens | bunches of Greens |
| Compost | scoops of Compost |
| Fertiliser | bags of Fertiliser |
| Any other material | the material's name as the backpack shows it |

So Tally's first line reads "Five pieces of Scrap, handed over just like that?" or "Five Seeds, handed over just like that?". There's no singular form, because the gift is always five.

**Bloombot's sounds** (for #978 and #984, so every scene draws from one small set):

- *hello chirp*: two quick notes going up. Greeting, pleased.
- *question chirp*: one note that bends up at the end.
- *happy trill*: a quick run of notes, for delight or pride.
- *soft coo*: low and round. Comfort, sympathy, "I'm here".
- *worried warble*: a wobble down. Unsure, sorry, a bit scared.
- *sleepy beep*: one slow low note, eyes half shut.

**Bloombot's gestures:** nod, shake of the head, head tilt, look (at a named thing), point (arm out, head turned the same way), wave, hop, shrug, sit, pat, hold out (an item), lean in, step back, bow. Eyes curve up when happy and droop when sleepy.

**Keepers' voice sounds.** Keepers' lines are text only, with no recorded speech. As each line appears, its Keeper's short voice sound plays once. It's a little sound that belongs to them, the way Bloombot's chirps belong to Bloombot. Suggested sounds, for #984:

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

The sound plays once per line, never under Bloombot's own sounds. In a scene with several Keepers, their lines (and sounds) come one at a time. Everyone calls the maker "the maker", as the journal does, and mostly just "he".

**How the Keepers talk.** Like people. They use contractions, trail off, start again, get things wrong, and talk about things that aren't the job. Each Keeper's section opens with a note on how they talk, so no two sound alike. A habit (Moss's "Mm", Sluice saying sorry, Tally counting) shows up once in a scene at most. Under all of that sits the owner's third-pass rule: a first-time player who knows nothing about the game always understands what a Keeper means. A Keeper says who they are and what they look after when they meet Bloombot, and never says "these", "it" or "the books" about something the player hasn't been shown. Trailing off is fine as long as the sentence still lands.

**Cards.** When a Keeper asks for something, they say it plainly in their own voice: what they want, how many, where Bloombot can find it, and why they want it. When they give something, they say what it is and what it's for. Long sentences are fine, and so is saying the same amounts the card shows. A **Card** line under it still gives the amounts on the goal card or a toast, the way the game shows them now, so a player who skips the bubble has them too.

**Replies.** At a reply, two or three short choices show at the bottom of the screen in plain words. The player picks one, Bloombot acts it out (no words, ever), and the Keeper answers that choice straight away. The game remembers the pick, and a later scene with that Keeper plays the matching line. Every reply has a "later" line. No reply changes anything but words: no materials, no rewards, no friendship points. There's no wrong answer, and each one shows a different side of Bloombot.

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

1. **Meeting.** Bloombot hands over five of the same thing from its backpack, which wakes them. They say who they are, what they did for the old city, and what they'd like first.
2. **The patch comes back.** The last patch of their ground turns green. They notice something they never saw before, then mention the landmark.
3. **The landmark wakes.** Their landmark comes alive and the region's fog clears. They do their old job a new way.
4. **Friends.** The third gift they like. They give Bloombot the region's keepsake.

A Keeper's first stirring (`{pulse}` beside them, then "bring me 5 of the same thing from your backpack") stays a prompt, as it is today. Scene 1 plays once those five things are handed over.

---

# The intro

The maker tells it. His voice runs over four painted panels and then the camera in the world, about a minute and a half in all, and ends at the jetty, where he reads the first page in the same voice. The panels are painted with klad (#979). The music is soft. There are no Keeper voice sounds yet, because no Keeper is awake.

His words show as subtitles at the bottom of the screen as he says them (the only text in the intro). Any key skips to the next line. Holding it skips the whole intro and goes straight to the first page.

He's talking to Bloombot the whole time, the way you'd talk to someone asleep in the back of the car.

Each narrated line has a tag, **Voice: the maker**, and a number (V01, V02 and so on) for the recording list. The journal pages carry on the same numbers in "The maker's pages, read aloud" near the end.

| Part | Seconds | What we see | Narration |
|---|---|---|---|
| Panel 1 | 0–13 | The city from the sea | V01 |
| Panel 2 | 13–34 | The fog | V02 |
| Panel 3 | 34–55 | The workshop across the bay | V03 |
| Panel 4 | 55–67 | The boat leaves | V04 |
| Shots A–B | 67–81 | The island, the dead park | V05 |
| Shots C–D | 81–90 | The jetty, Bloombot wakes | V06 |
| Shots E–F | 90–153 | The first page | V07 (scene 3) |

## 1. The painted panels

**Panel 1: The city that ran all night.** The island seen from the sea at dusk, crowded with grey towers. Chimneys smoke. The Signal Mast blinks red at the top of Mast Row. Pipes run down into the ground like roots, pulling water up. Small lit windows, and in the streets small robot shapes hard at work (the Keepers, too small to make out). No people, only the city.

**Voice: the maker** · V01 · "See that island? There used to be a city there, and it ran all night, every night, pumping water up out of the ground until the ground had none left."

**Panel 2: The fog.** The same view, years on. A dry, cracked bowl (the Old Cistern) with fog pouring over its rim into the streets. The clock on the Clock Tower shows twenty past four. The windows are dark. One robot sits slumped against a lamp post, asleep.

**Voice: the maker** · V02 · "When the water ran out, a grey fog came up out of the dry basin in the middle of the city and settled in the streets. The people left a few at a time. The robots who looked after the city kept working until they fell asleep where they stood."

**Panel 3: One lamp.** The maker's workshop on the mainland, at night. A desk lamp, a pencil, a page of drawings of a small round robot. On the bench, under a folded cloth, Bloombot lies asleep, eyes dark. A sparrow on the windowsill looks in. Through the window, across the bay, the dark island and the old causeway sinking into the water between. The chair is pushed back, empty: he has just stepped away.

**Voice: the maker** · V03 · "I left as well, after a while. The robots here always called me the maker, because I built them and mended them. I went back to my workshop across the bay on the mainland, and there I built one last little robot, and that robot is you."

**Panel 4: The boat.** Dawn, mist on flat water. A small wooden boat with a lantern on its bow drifts away from the workshop's slipway on the mainland shore, out toward the island. Bloombot sits asleep in the bottom of the boat with a folded page tucked under one arm.

**Voice: the maker** · V04 · "The morning tide will carry your boat over to the island. I've tucked a note under your arm that tells you where to start, so don't lose it."

## 2. In the world

The panels dissolve into the real game, in the same dawn colours. Bloombot's model, the jetty and the beach are the real ones. Nothing is drawn only for the intro except the panels.

| Shot | Camera | What happens | Length |
|---|---|---|---|
| A | Low over the sea, fog on the water, following the boat's lantern | The fog thins ahead. The island's outline comes out of it: the Signal Mast, the Clock Tower, the Solar Spire, all dark. | 7 s |
| B | Rising over Saltwind Beach and up the stone steps into the park | Dead orange-red ground, dead hedges all round, the dry fountain in the middle. A sparrow lands on the fountain's rim, finds no water, and flies off. | 7 s |
| C | Back down the beach to the jetty | The boat bumps against the jetty and stops. The lantern goes out. | 4 s |
| D | Close on Bloombot in the boat | Eyes flicker on. *Sleepy beep.* Bloombot sits up, looks round at the sea, the beach and the fog, then climbs onto the jetty. | 5 s |
| E | Close, over Bloombot's shoulder | Bloombot notices the folded page under its arm. *Question chirp, head tilt.* Unfolds it. The page opens on screen and he reads it (scene 3). | 60 s |
| F | Eases round behind Bloombot into the usual follow view | Bloombot folds the page away and looks up the beach toward the steps. The rubble pile just in front of the jetty glints. Control comes to the player, and the first hint shows. | 3 s |

Over shots A and B, as the island comes out of the fog and the sparrow leaves the dry fountain:

**Voice: the maker** · V05 · "There's the island. It's all dry and dead now, and very quiet, but the ground there still remembers how to grow. You'll see."

Over shots C and D, as the boat bumps the jetty and Bloombot's eyes come on:

**Voice: the maker** · V06 · "Little one? Wake up. You've reached the island."

## 3. The first page, at the jetty

**Trigger:** shot E of the intro (#975 lands this before the intro exists, as Bloombot steps off the boat).

**In frame:** the page, full screen in his handwriting, over a soft view of the jetty. He reads it aloud as it shows (V07 in the recording list). The words on the page are the words he says.

This is `p-park-1`, reworded for where Bloombot stands, for what comes next, and for reading aloud:

> **Start with the park**
>
> Good morning, little one. If you're reading this, you've woken up and the boat has brought you to the island's jetty. Good.
>
> Climb the stone steps at the top of the beach and you'll come to the old park. In the middle of the park there's a fountain. Its pipes are broken, and it needs mending before anything here can grow. Start by digging through the piles of rubble you find (there's one right in front of you) and keep what you dig up. Then walk up to the fountain and press {interact} beside it, and it will show you a list of everything it needs, and how many of each.
>
> The fountain also needs the dead ground around it brought back to life, one patch at a time. You'll learn how to do that once you're up there.

*Bloombot closes the page and holds it to its chest for a moment. Soft coo. Looks up the beach to the steps.*

First hint after control (today's line, unchanged): "You've landed! Hold {interact} beside the pile in front of you to dig through it 🧱" °

A first-time player learns where to go (up the steps to the park), what is there (the fountain), what is wrong with it (broken pipes), what to do first (dig the rubble in front of them and keep what comes out), how to find out the rest (walk up to the fountain and look at it, and it shows a list), and that the dead ground around it matters too.

---

# The first hour

## 4. Why each new thing matters

Each new activity in the first hour gets one or two lines, said once, when it first comes up. After that the world carries it. These sit beside the how-to lines the game already shows (`src/ui/GuideLines.ts`, `src/ui/OldCityGuide.ts`, the goal card and the panels). The how stays. The why goes in front of it, or replaces a line that only says how.

Before any Keeper is awake, the why comes from the maker: the first page, and four short notes in his hand left in the park. There's a tag on the fountain, the same tag turned over when the fountain wakes, a note on the workbench and a note on the shed door. Each one is read with `{interact}`, like the page posts, shown in his handwriting and read aloud in his voice (V30–V33). Once the first Keeper wakes, the Keepers carry the why.

The first-hour audit (#974, `docs/story/first-hour-audit.md`, played 7 Dec 2026) is folded in here. "Audit 6" means its task 6. Today's lines are quoted from the audit, as a keyboard player sees them. Every line in the third column is card, toast or hint text, so it's written as whole, plain sentences.

| When it first comes up | Today | The why, and who says it |
|---|---|---|
| The goal card, fountain step 1 (audit 1) | Why line: "Bloombot learns to prune through the dead hedges" ° | "The fountain waters the whole park. Mend the fountain and the park can grow again." The hedge waits for its own moment (scene 6). |
| Digging the first rubble pile (audit 1) | "Hold {interact} beside a glinting pile to dig out what the fountain needs." ° | No new line. The first page (V07) has just said the fountain's pipes are broken and to bring what Bloombot digs out of the rubble. |
| The first pulse (audit 3) | "Press {pulse} to turn the bare ground around Bloombot green." °, shown on the beach, where a pulse doesn't count | Hold the line until Bloombot is on park ground at the top of the steps, and give it the why: "Press {pulse} to wake the dead ground around Bloombot. Birds and bees only stop where the ground is green." (The owner chose "dead ground" over "bare" on 17 Dec.) A sparrow or a bee lands on the first green patch for a moment. The pulse-choice toast waits until after the fountain wakes, and says what the choice is: "Bloombot can choose what its pulse grows / Press {loadNext} or {loadPrev} to pick a card from the ring on screen: grass, flowers, crops and more. Each pulse uses one card." |
| The dry fountain, first time Bloombot stands beside it (audit 2, 4) | (nothing) | **His tag on the fountain**, read with {interact}. **Voice: the maker** · V30 · "This is the park's fountain, and it's been dry for years. To mend it, bring Scrap for the broken pipes and Seeds for the flower beds round the rim. You'll dig both out of the glinting piles of rubble and broken flower pots around the park. Press {interact} beside the fountain to see how many it needs and to hand them in. Then wake up the dead ground all around it until it's green, and the water will run again." |
| Seeds from the broken pots (audit 4) | "Dig Seeds out of a glinting pile: hold E beside one." ° and three seed-packet toasts ("Lettuce seeds / Plant them in a planter or in farm soil.") | The tag (V30) gives the reason. The fountain panel's Seeds row adds: "The fountain carries the seeds out to the park with its water." Seed packets go quietly into the backpack, with no toasts, until the farm opens. |
| Handing things in: the fountain's panel (audit 5) | "The fountain / Step 1: Water returns / BRING … / THIS BRINGS / Prune / Water Condenser / The house plot" ° | One line at the top of the panel, before Bring: "The fountain's pipes are cracked and its bowl is dry. Once the fountain is mended, water reaches every patch you've woken." "This brings" says what each thing is: "Water for the park", "Prune: Bloombot can cut a way through the dead hedges", "Water Condenser: a machine you can build that pulls water out of the air for your plants", "The house plot: a patch of ground by the park where you can build a home". The fountain coughs a little water with each hand-in. Under This brings, each thing says what it is, Sprint included: "Sprint: hold {sprint} and Bloombot runs". |
| Greening the park round the fountain, 30 patches (audit 6) | Card: "Press Left mouse on the bare ground around the fountain to bring it back to life (12 of 60)." ° Milestone toasts: "A quarter of the way there…", "Halfway there… The birds will want to sit here again.", "Three quarters of the way there / The lamps are lit again…" ° | Card: "Press {pulse} to wake the dead ground around the fountain, so the birds and bees have somewhere to land (12 of 30 patches green)." Each milestone names something that came back. A quarter: "A sparrow has landed on the fountain's rim to wait for water." Halfway: "Rabbits have moved in under the hedge, for the clover." Three quarters: "The lamps are lit again and the moths have found them. A little more green and the fountain can wake." The upgrade and new-crop toasts wait until after the fountain wakes, and say what they give: "New plot option: {crop} / You can grow it now in an empty plot on green ground." and "The park helped Bloombot grow: {upgrade}" with the upgrade's own line (for Nimble hands: "Digging a glinting pile takes a quarter less time."). |
| The old drone on the lamp (audit 7) | "The old drone wakes up! / You have a little buddy! The drone follows Bloombot…" ° | "The old drone wakes up / The maker built this little drone to help in the park. The drone follows Bloombot and greens the ground nearby." |
| Charge drops below half, the first time | (only the meter) | Once: "Pulsing uses Bloombot's Charge, the meter that's running down on screen now. To top it up, press {eat} to eat Greens from your backpack, or press {interact} beside a mended bench to sit for a while." |
| Out of charge (audit 18) | "Bloombot is out of Charge / Bloombot walks slowly and can't pulse. Press F for a snack of Greens or Food, or sit on a bench to rest." ° | "Bloombot is out of Charge / Bloombot runs on sunlight and a little green. Press {eat} to eat Greens or food from your backpack, or walk slowly to a bench and press {interact} to sit and rest." ({eat} stands for the snack key, F today.) |
| The optional early Solar Panel and Charger (audit 8) | "Open Build with Q. Choose Power and place a Solar Panel on green ground." ° as the card's main step | Shown as a second line under the fountain's step, never in place of it: "You can build this later: a Solar Panel, with a Charger beside it (a little pad Bloombot sits on to refill its Charge), lets Bloombot recharge anywhere in the sun. Open Build with {buildMenu} and look under Power." |
| Tide asleep by the beach steps (audit 9) | Prompt "E Talk to Tide", and the bubble "Half buried in the sand, facing the sea. Stand close and press Space to stir them." | Scene 4a: Tide talks in their sleep. Until a Keeper is woken, every Keeper's prompt says "Look at the sleeping robot" (never their name). The asleep line becomes a caption, "A robot lies half buried in the sand, facing the sea.", and "Stand close and press {pulse} to stir them" goes in the prompt. |
| The fountain wakes (audit 10) | Wakes by itself mid-pulse, with eight messages in about 45 seconds | The player wakes it. Once everything is in, the card's existing line shows, "The fountain has everything now. Walk up and press {interact} to wake it." °, and the fountain waits for that press. Then scene 6, with the messages spaced out. |
| The Build menu opens up (audit 17) | "You can build things now. Press Q to see what you can make." ° | Shown after the first hedge is pruned, not in the fountain's minute: "The fountain's running, so there's water for new things. Press {buildMenu} to see what you can build." When a Keeper's landmark is waiting on its works, the matching piece in the menu carries a small note with that Keeper's name, for example "Tally needs one by the drinking fountain." The notes, each shown only while that Keeper's landmark waits on its works: Pylon, "Pylon needs one by the junction box."; Tally, "Tally needs one by the drinking fountain."; Tide, "Tide needs two side by side, touching the lock's winch." (Solar Panel) and "Tide needs one beside the lock's winch." (Wind turbine); Sluice, "Sluice needs two or three side by side, touching the spring pump." and "Sluice needs one beside the spring pump."; Tock, "Tock needs one near the Clock Tower." (Drone Hub) and "Tock needs one beside the Drone Hub by the Clock Tower." (Solar Panel); Gable, "Gable needs four joined to the core's power feed."; Fern, "Fern needs one on her pond's bank." (Pump) and "Fern needs Pipe from her pond to the watering channel."; Vega, "Vega needs about six joined to the dome's motor."; Atlas, "Atlas needs one near the lift." (Drone Hub). |
| The Water Condenser | (build card blurb) ° | First one placed: "A Water Condenser pulls water out of the air. Anything planted near it gets a drink." |
| The old shed (audit 16) | "The old shed can be mended now / Walk up to the front wall, beside the door, and press E to see what the shed needs." ° (in the same minute as the fountain) | Shown after the first hedge is pruned: "The maker's old shed in the park can be mended now / Walk up to the front wall, beside the door, and press {interact} to see what the shed needs." **His note on the shed door:** **Voice: the maker** · V33 · "This is my old shed. I slept in here when I worked late, which was most nights. If you patch it up with Scrap from the rubble piles, and Timber from the driftwood piles down on the beach, you'll have a roof over your head and somewhere to sleep at night." (His workshop is on the mainland, panel 3. The shed is where he stayed on the island.) |
| The workbench | (bench prompt) | **His note on the workbench:** **Voice: the maker** · V32 · "This is my workbench, for making the things you can't dig up. Once the fountain's running, look for sandy dig spots on the beach. Dig Sand out of them, bring it here, and you can turn it into Glass. Mind your fingers." |
| Digging Stone and Sand | (dig spot prompt) | Once, on the first dig spot: "Sand becomes Glass at the maker's workbench in the park, and Stone makes paths you can lay from the Build menu. A dig spot fills up again after a while." |
| Planters, watering can, compost bin | (build card blurbs) | First planter: "Food you grow keeps Bloombot charged, and the Keepers love it as a gift." First compost bin: "Put old Greens and leftover food in the compost bin, and they turn into Compost that helps your planters grow." |
| The hedge won't give yet (audit 11) | "The hedge won't give yet. Bring a third of the park back to life first (28% so far)." ° | "The hedge's roots reach under the park. Green a third of the park and the roots will let go (28% so far)." The card's why line stays as it is, the best on the card all hour: "Another robot like Bloombot is asleep on the other side" °. The hedge's goal card: "Green a third of the park, then hold {interact} at the green glow in the hedge." |
| After the first prune, the card (audit 13) | Card jumps to "The pump turns": "Copper 0 of 30 · Timber 0 of 30 · Glass 0 of 20 · Landmarks awake 0 of 2" ° | Until the first Keeper is awake, the card stays on the Keeper: "Wake the robot past the hedge / Another robot like Bloombot is asleep in the Old Market, past the hedge on the east side of the park" (the region and side named, for whichever hedge was pruned). Step 2's why line, when it does show: "The old pump under the fountain sends water out into the streets. Bloombot learns to hover over deep water." |
| Stirring a Keeper: the five things (audit 12) | "Bring me 5 of any one thing, like Scrap or Seeds, then press E to talk to me again." °, the failure toast "Waking a robot takes 5 of any one thing, like Scrap or Seeds. The glinting piles have plenty." ° and the prompt "A robot is stirring. Bring 5 of any one thing…" ° | Each Keeper mumbles the whole ask in their own sleepy voice: five of the same thing from the backpack, with two real examples (the **Stirred** line in each meeting scene). The how-to sentence after it says "the same thing" and "backpack" too: "Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again." The toast: "Waking a robot takes 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds. Dig some out of the glinting piles." The prompt: "A robot is stirring. Bring 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to say hello." The Keeper's first awake line then names what Bloombot handed over ({gift}). The mechanic doesn't change. |
| Meeting a Keeper (audit 12) | Name, then what they did for the old city ° | Each meeting adds one line tying the Keeper to the maker and to Bloombot, and the first asks of Tally and Tide are about animals (scenes 11 and 15). |
| A Keeper's patch on the card (audit 14) | "Restore the market square · 24 tiles left" ° | "Press {pulse} to bring the market square back to life · 24 patches left". "Tiles" is off the plain-words list. |
| A landmark's works (audit 15) | Guide: "Some landmarks need building first…" °. The card and the Keeper ask for different things | The Keeper mentions the works and why. The card gives the works and the delivery together (each patch scene). The guide line stays as a backstop. |
| Waking a landmark | Card | The landmark scene: the fog over that region clears, and the next regions come into view. |
| Gifts | (gift prompt) | A toast after the first meeting scene of the game: "Keepers like gifts. Press {interact} beside a Keeper while you carry something they'd like. Every Keeper loves a tomato, and you can grow tomatoes in a planter." |
| Benches and resting | (bench prompt) | Once, first mended bench: "Sitting on a bench makes the day go by faster, and animals come closer while Bloombot is still." |
| Night falls the first time | (none) | No words. Bloombot looks up at the first stars, and the lamps (once built) come on. Sleeping is on the shed's note. |

**Quieter around the first hour (from the audit):** upgrade toasts ("The park helped Bloombot grow"), "New plot option" toasts, seed-packet toasts and the pulse-choice toast all wait until after the fountain wakes. Wildlife arrivals ("Koi have arrived!") lead a moment instead of trailing it.

**Found by the audit, outside the story (for their own tickets):** at the old drone's lamp, {interact} opens the fountain instead of waking the drone. The Elder Grove hedge still says "Wake the fountain…" after the fountain is awake. The card says "Left mouse" where the guide says "the left mouse button".

The audit suggested the intro be in his handwriting with no narrator. The owner has since chosen a spoken narrator (the maker's voice), so the intro follows that.

## 4a. Tide talks in their sleep

**Trigger:** the first time Bloombot passes within a few steps of Tide, asleep at the foot of the beach steps, before Tide is woken. Plays once. No task.

**In frame:** Tide half buried in the sand, facing the sea. Bloombot on the way up from the jetty. The steps up to the park behind.

**TIDE** *(asleep, slow, muffled, with Tide's voice sound softer)***:** …the fountain up in the park's stopped… somebody ought to start the fountain again…

*Bloombot: stops. Head tilt. Looks at Tide, then up the steps toward the park. Question chirp.*

So Tide is the first voice in the game and the fountain is the first reason, and it points uphill. Tide can be woken any time after the hedges open. Until then the prompt says "Look at the sleeping robot".

## 5. The drawing (the second page)

**Trigger:** Bloombot reads the page post by the fountain (`p-park-2`, "A drawing of you"). This is the first page found in the world, so the scene also brings in the journal.

**In frame:** Bloombot at the post, the page on screen.

The page shows his pencil drawing of a small round robot holding a watering can, with a sparrow sitting on its head. He reads the words he wrote under it (V08):

> **A drawing of you**
>
> Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener.

*The page closes. Bloombot looks down at its own hands, then up at the top of its own head. Head tilt. A sparrow flutters down and lands on Bloombot's head. Bloombot freezes, eyes curving up, and lets out a tiny happy trill. The sparrow stays a few seconds and flies off.*

One toast, once: "The maker's pages are scattered through the city. Each page you find goes in the journal." (Then the journal key or button, the way the game names it.)

## 6. Water returns (ring 1 opens)

**Trigger:** the player presses {interact} at the fountain once everything is in (see section 4).

**In frame:** the fountain, Bloombot beside it, then the park's hedges and the sky over them.

| Shot | What happens |
|---|---|
| A | The fountain shudders, coughs, and water climbs up through the middle and spills into the basin. *Bloombot steps back, then hops. Happy trill.* |
| B | The sparrow from the intro comes back and drinks at the rim, then two more. Koi turn in the clear water ("Koi have arrived!" shows here, as the moment's first message). |
| C | Camera rises over the park. Past the dead hedges, three soft lights come on through the fog: Mast Row to the north, the Old Market to the east, Elder Grove to the west. A fourth glows faint down the beach (the Sea Lock, behind its own hedge). |
| D | Back on Bloombot, looking out at the lights. *Head tilt, question chirp.* A green glow pulses in the nearest hedge. |

No Keeper is awake yet. His tag on the fountain turns over, and he reads the back:

**Voice: the maker** · V31 · "You did it, little one, the fountain's running! Now, past the dead hedges around the park you'll find my old friends, the Keepers. They're robots who used to look after this city, one for each part of it. They'll be asleep at their posts by now, and stiff as old gates. Follow the lights past the hedges, stand close to a sleeping robot and give it a pulse, and it'll tell you what it needs to wake up."

Then, and only then, the hedge: "Water returns! / Dead hedges still wall in the park. Walk up to the green glow in one and hold {interact} to prune a way through." ° and the guide's prune line °. The build menu line, the gift toast, the shed and the "Nimble hands" toast each wait until the first hedge is pruned.

---

# Ring 1

Any order. Each hedge round the park opens once a third of the park is green and Bloombot can prune.

## Pylon, Mast Row

Eager and loyal, a little loud. Learning to listen. Their landmark is the Signal Mast and their patch is the tram stop.

**How Pylon talks:** loud and fast. Says things twice, starts the next sentence before finishing this one, and is delighted by almost everything. Lots of exclamation marks, not much patience.

### 7. Meeting Pylon

**Trigger:** Bloombot hands Pylon five of the same thing from the backpack ({gift}).

**In frame:** Pylon, slumped against a lamp post at the foot of Mast Row, copper pipe in hand. Bloombot in front. The dark Signal Mast behind, far up the street.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **PYLON** *(sleepy)***:** …bzzt… signal's low… bring me five of the same thing from your backpack… five Scrap, or five Seeds… any one kind will do… and I'm up, I'm up…

**PYLON:** Signal! Signal! Five {gift}, for me? Signal received! I'm Pylon, the signal keeper here on Mast Row! Is it morning? Who's... oh, you woke me up!

**PYLON:** Wait, you're the little robot the maker built, aren't you? He told me you'd come one day, so I've been standing here waiting for the signal ever since, and... how long has that been?

*Bloombot: shrug.*

**PYLON:** Doesn't matter! See the tall mast at the top of the street? That's the Signal Mast, and it used to give orders to every machine in the city. All day I passed its orders down the street: pump more water, dig deeper. I never once asked why.

**Reply**

| Choice | Bloombot | Pylon, now | Pylon, later |
|---|---|---|---|
| Ask why | *Head tilt, question chirp, looks up at the mast.* | Why? ...Huh. Nobody's ever asked me that before. Give me a few days to think about it. | **Landmark scene:** Hey, the day you woke me up, you asked me why I passed on the mast's orders. I've got an answer now! I'll pass on whatever keeps the robins happy, so they've got somewhere to sit! That's my answer. |
| Pat Pylon's arm | *Reaches up and pats Pylon's arm. Soft coo.* | Ha, thanks! I'm fine, just a bit rusty in the elbow after all that standing. | **Friends scene:** You patted my arm the day you woke me up, and I've been patting everybody since. Tally, the Keeper down at the market, hates it. |
| Listen to the street | *Turns and looks down the empty street. Stands very still.* | ...It's quiet, isn't it? This street used to be so noisy. It never used to be this quiet. | **Patch scene:** Remember how quiet the street was when you woke me? Listen now. No, really listen... bees! |

**PYLON:** Right, a proper job for you! I'd like to plant flowers along the edges of this street, and for that I need 8 Seeds. Dig them out of the glinting piles of broken flower pots around the fountain in the park, then bring them back here to me and press {interact}!

**Card:** "Pylon wants 8 Seeds, from the broken pots round the fountain."

**PYLON:** And these are for you! They're plans for power poles and wire. Build a Solar Panel (open Build with {buildMenu} and look under Power), and the poles carry its power to anything that needs it. Every street in the city had them once, and I knew each one by its hum! Oh, and the old tram stop up the street, the busiest spot on it! Pulse the dead ground round it till every bit of it's green, would you?

*Bloombot: nods, then looks up at the wires, following one from pole to pole.*

### 8. The tram stop comes back

**Trigger:** the last patch of the tram stop turns green (Pylon's second request done).

**In frame:** the tram stop, green. Pylon turning on the spot. A pair of robins landing on Bloombot.

**PYLON:** Look, the tram stop's all green again! Who ordered that? Nobody ordered that, it just grew!

*(Reply line here if the player chose "Listen to the street". A bumblebee comes to Bloombot as Pylon says it.)*

*A robin flutters down onto Bloombot's shoulder, and a second onto its arm. Bloombot: happy trill, points at the robins.*

**PYLON:** And look, robins! Ha! Right. Next I'd love to wake up the Signal Mast, and it needs 20 Copper and 10 Scrap brought to its foot. There's Copper in the glinting piles all along this street! But the little junction box at the bottom has no power, so first you'll have to get power to it. Build a Solar Panel right next to the box, or run a power pole to it from a panel.

**Card:** "Signal Mast: bring 20 Copper and 10 Scrap. Power its junction box first, with a Solar Panel touching it or a pole carrying power from one."

### 9. The Signal Mast wakes

**Trigger:** the Signal Mast wakes.

**In frame:** the mast, lights running up to the top. The fog across Mast Row rolling back. Pylon at the base, head tipped back.

*The mast hums, a low note that rises and falls with the wind. Gulls wheel round the top.*

**PYLON:** The mast's humming! What's it saying? Hang on... wind from the west... rain by teatime. That's the weather! The mast's telling me the weather!

*(Reply line here if the player chose "Ask why".)*

*Bloombot: leans in, listening. Soft coo.*

**PYLON** *(shouting down the empty street)***:** Rain by teatime, everybody! ...And press {map} to look at your map, little one. The mast is showing you where every big landmark on the island is now.

**Card:** "Every big landmark now shows a light on your map ({map})."

### 10. Friends with Pylon

**Trigger:** the third gift Pylon likes (sunflowers, copper, or a tomato).

**In frame:** Pylon and Bloombot under the lamp post.

**PYLON:** Is that present for me? For me! Hang on, I've got something for you too. Somewhere. Hang on.

*(Reply line here if the player chose "Pat Pylon's arm".)*

**PYLON:** Here, it's the old sign from the tram stop. It's meant to say Mast Row, but... well, it says Mast Ro. The W fell off.

*Bloombot: holds out both arms, takes the tram sign, hugs it. Happy trill.*

## Tally, Old Market

Fussy and exact, counts everything. Learning that some things are worth more given away. Their landmark is the Market Hall and their patch is the market square.

**How Tally talks:** short and dry. Corrects themself, gives exact numbers nobody asked for, and treats kindness as a sum that won't come out. Every so often a long, careful sentence, like a line in a ledger.

### 11. Meeting Tally

**Trigger:** Bloombot hands Tally five of the same thing from the backpack ({gift}).

**In frame:** Tally behind a broken stall with a lantern. The shut Market Hall behind.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **TALLY** *(sleepy)***:** …stock's low… the market's low on everything… five of the same thing from your backpack, that's my price… five Scrap, say, or five Seeds… any one kind…

**TALLY:** Five {gift}, handed over just like that? And who's paying for them? ...Oh. I'm Tally, the Keeper of the Old Market. I keep the market's account books. Well, I kept them, back when there was a market.

**TALLY:** The maker built you? He still owes me for nine jars of water, your maker. Well, I suppose you'll do instead.

*Bloombot: looks round the market square. Head tilt.*

**TALLY:** Everything in this market had a price on it, even water, which was four coins a jar by the end. When the island ran dry we bought water from the mainland, until the mainland ran dry too.

**TALLY:** Now, the market stalls are falling apart, and I'd like them mended. It's not for selling. Sparrows used to nest under the stall roofs and I'd like them back... don't tell anyone. I need 10 Timber. Hold {interact} beside the driftwood piles on Saltwind Beach, south of the park, and they come apart into Timber. I'll write it in my book as something I owe you.

**Card:** "Tally wants 10 Timber. Dig it out of the driftwood piles on Saltwind Beach."

**Reply**

| Choice | Bloombot | Tally, now | Tally, later |
|---|---|---|---|
| No charge | *Shakes head, two quick chirps, pushes the idea away with both hands.* | You'll do it for nothing? That's not... no. That's not how a market works. I'm writing it in my book anyway. | **Landmark scene:** That first job you did for me, mending the stalls, you wouldn't let me pay for. I wrote it in my new column. It was the very first entry. |
| Shake on it | *Holds out a hand to shake. Nod.* | A deal, then. Good. Though I can't for the life of me work out what you're getting out of it. | **Friends scene:** I worked out what you got from our deal, by the way. Nothing at all! I've checked my sums four times. |

**TALLY:** Here, these are yours too: plans for street lamps, so the market isn't dark at night. Don't ask me what they cost, I've stopped counting. Mostly.

*When the Timber is handed in:*

**TALLY:** Thank you. Now, could you bring the market square back to life? Pulse the dead ground until it's green. I'd like to count bees there. I counted customers for forty years, so bees should be easy.

### 12. The market square comes back

**Trigger:** the last patch of the market square turns green.

**In frame:** the square, green. Butterflies coming, one by one. Tally counting them with one finger.

*A butterfly flutters down and lands on top of Bloombot's head. Bloombot holds still.*

**TALLY:** One butterfly. Two. Hold still, you... two butterflies.

*A second hovers in the air in front of Bloombot as Tally counts. Bloombot: happy trill, looks at the butterflies as a third hovers a little further out, toward Tally.*

**TALLY:** Three! Now, the Market Hall, that big building at the end of the square, could open its doors again. But nobody stops at a market without water, and the drinking fountain outside the hall has been dry for years. Build a Water Condenser next to the drinking fountain (it's in the Build menu, {buildMenu}) and it'll pull water out of the air to fill it. Then bring 20 Glass and 10 Timber to the hall's doors to wake it. There's Glass in the glinting piles round this market, or you can make it from Sand at the maker's workbench.

**Card:** "Market Hall: build a Water Condenser beside the drinking fountain, then bring 20 Glass and 10 Timber to the hall."

### 13. The Market Hall wakes

**Trigger:** the Market Hall wakes.

**In frame:** the hall's doors swinging open. Sparrows flying in under the roof. The fog lifting off the Old Market.

**TALLY:** Look at my account book. I've started a new column for the things we give away, and I've called it "Given". Eleven entries already, and the ink's hardly dry on the heading.

*(Reply line here if the player chose "No charge".)*

*Bloombot: looks over Tally's shoulder at the ledger. Nod.*

**TALLY:** And if you're ever short of something, come and see me. Bring me three of anything, and I'll swap them for one of whatever you need. I still like a trade.

**Card:** "Tally trades now: press {interact} beside Tally to swap 3 of anything for 1 of what you need."

### 14. Friends with Tally

**Trigger:** the third gift Tally likes (radishes, glass, pears, or a tomato).

**In frame:** Tally at the stall, ledger open.

**TALLY:** A present? What do I owe you for it? ...Nothing, I suppose. Right. I'll get used to that.

*(Reply line here if the player chose "Shake on it".)*

**TALLY:** Take my market scales. They've weighed everything three grams light since the day they came, and I never once told anyone.

*Bloombot: takes the scales, holds them level, wobbles. Happy trill.*

## Tide, Saltwind Beach

Slow and calm, says very little. Learning to let the water come and go. Their landmark is the Sea Lock and their patch is the boardwalk. Saltwind Beach is open from the start (the boat lands there), but a dead hedge blocks the boardwalk to the lock.

**How Tide talks:** hardly at all. A word or two, long pauses, sentences that lose their start. Once a scene, a long slow sentence that runs on like a wave coming in.

### 15. Meeting Tide

**Trigger:** Bloombot hands Tide five of the same thing from the backpack ({gift}).

**In frame:** Tide half buried in the sand, facing the sea, a barrel beside them. Waves. The Sea Lock's gates in the distance.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **TIDE** *(sleepy)***:** …stiff… so stiff… five of the same thing, from your backpack… five Scrap… or five Seeds… any one kind… would loosen my joints…

**TIDE:** ...Five {gift}. Thank you. ...I'm Tide. I look after Saltwind Beach, and the Sea Lock, the big gates at the end of the boardwalk. ...Looked after them.

**TIDE:** You're the maker's robot. You stand just like he did... head on one side.

**TIDE:** The lock kept the sea out of the canals, the water channels that run through the city behind it, and we sent the fresh water inland, every drop we could get, and the beach got wider every year till you could walk out to the lock at high tide and never wet your feet.

**Reply**

| Choice | Bloombot | Tide, now | Tide, later |
|---|---|---|---|
| Sit beside Tide | *Sits down in the sand next to Tide. Says nothing.* | ...Yes. Like that. | **Friends scene:** The first day, you sat down here beside me. Same spot. You didn't make a sound. |
| Point at the sea | *Points out to sea. Question chirp.* | The sea's still there. ...Waiting to come back in. | **Landmark scene:** You pointed at the sea the day you woke me. Look. The gates are open to it now. |

**TIDE:** The crabs can't get past the lock any more, because its gate hinges have rusted away. New hinges need 10 Copper... there's copper in the glinting piles on Mast Row, the street with the tall mast, north of the park. ...Bring it here to me.

**Card:** "Tide wants 10 Copper, from the glinting piles on Mast Row, north of the park."

**TIDE:** These are for you. Plans for wind turbines. They make power on windy days, and nowhere on the island gets the wind like this beach. And chests, to keep your things in. ...And the boardwalk out to the lock. It's all dead and dry. Pulse it green for me, would you. So the beach can be walked again.

**TIDE:** Will you stay a while? Stand by the water with me and I'll draw a picture of us.

*(Photo mode opens here, after the conversation, not straight after Tide wakes.)*

### 16. The boardwalk comes back

**Trigger:** the last patch along the boardwalk turns green.

**In frame:** the boardwalk. A crab sidling across Tide's foot.

**TIDE:** A crab walked over my foot this morning. I'd forgotten they did that.

*Bloombot: crouches to look at the crab. Hello chirp. The crab waves a claw.*

**TIDE:** Now the Sea Lock itself. Bring 20 Timber and 10 Copper to the lock gates to wake it. ...But the winch, the big wheel beside the gates that opens them, is too heavy for me to turn now. Give it power first... two Solar Panels side by side, touching it. Or a wind turbine beside it, when the wind's up.

**Card:** "Sea Lock: bring 20 Timber and 10 Copper. First power the winch beside the gates: two Solar Panels side by side touching it, or a wind turbine beside it on a windy day."

### 17. The Sea Lock wakes

**Trigger:** the Sea Lock wakes.

**In frame:** the lock gates easing open. The lock bridge to Clock Plaza rising.

**TIDE:** The lock gates are open. The water can do what it likes now.

*(Reply line here if the player chose "Point at the sea".)*

*Bloombot: watches the gates open. Soft coo.*

**TIDE:** The bridge over the canal is up now. Cross it and you'll reach Clock Plaza, where Tock looks after the big clock. ...Mind, Tock shouts when you wake them.

**Card:** "The lock bridge is up. Cross it to reach Clock Plaza."

**What the Sea Lock brings:** "The sea comes back into the canal below the lock, and the bridge goes up". The canals inland fill only when the Old Cistern wakes (scene 37).

### 18. Friends with Tide

**Trigger:** the third gift Tide likes (sea kale, timber, lemons, or a tomato).

**In frame:** Tide and Bloombot on the sand at low tide.

**TIDE:** ...Sit with me a while.

*(Reply line here if the player chose "Sit beside Tide".)*

*Bloombot: sits. A long quiet beat. Waves.*

**TIDE:** This ship's bell is yours now. Ring it if you ever want me. ...Not too loud.

*Bloombot: rings the ship's bell once, very gently. Happy trill.*

## Moss, Elder Grove

Sleepy and gentle. Learning that waiting can be a kind of work. Their landmark is the Elder Tree and their patch is the ring of stumps. Elder Grove has no works, so its landmark needs only the delivery.

**How Moss talks:** slowly, and off the point. Wanders into breakfast or bark halfway through a sentence and sometimes doesn't come back. "Mm" once a scene, no more.

### 19. Meeting Moss

**Trigger:** Bloombot hands Moss five of the same thing from the backpack ({gift}).

**In frame:** Moss curled in dead leaves at the edge of the grove, a planter pot in their lap. The Elder Tree, bare, behind.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **MOSS** *(sleepy)***:** …five of the same thing, for breakfast… from your backpack… five Seeds would be nice… or five Scrap… any one kind, really… is it breakfast…

**MOSS:** Five {gift}... mm, breakfast. Thank you. I'm Moss... I look after Elder Grove, this old wood. Is it morning? It feels like a morning.

**MOSS:** You're the robot the maker built, aren't you? He always said you'd take your time. From him, that was a compliment.

**MOSS:** I cut the grove back every spring, to make room for the city, and every spring the city wanted a bit more room, so I cut a bit more, and... well. There's the Elder Tree, up on the hill in the middle. It's the last one with any life in it.

**Reply**

| Choice | Bloombot | Moss, now | Moss, later |
|---|---|---|---|
| Yawn with Moss | *Eyes droop. Sleepy beep.* | Ha. You're sleepy too? We'll get on. | **Patch scene:** You yawned at me, the day you woke me. I've been yawning at the old tree stumps ever since. It seems to work. |
| Show Moss the green | *Hops, turns and points back at the green ground on the way in.* | You've woken the ground already? You've been busy. I've been... not busy. | **Landmark scene:** You showed me the green ground, the first time we met. I've watched it creep up the path ever since. Slowly. My kind of speed. |

**MOSS:** My seedlings get cold at night, and little glass covers would keep them warm. I'd need 10 Glass for those. You can dig Sand on the beach and make it into Glass at the maker's workbench in the park... or there's glass in the glinting piles at the Old Market, east of the park.

**Card:** "Moss wants 10 Glass. Dig it from the piles in the Old Market, or make it from Sand at the maker's workbench."

**MOSS:** And these are for you: plans for new crops, fruit trees for an orchard, and beehives. Put the hives out and the bees will find them on their own. They always do. ...Oh, and the ring of old stumps, down the hill from the tree. That's where the grove began. They've been dead for years. If you pulse the ground there green... mm, they might remember.

*Bloombot: looks up into the bare tree. Head tilt.*

### 20. The ring of stumps comes back

**Trigger:** the last patch of the ring of stumps turns green.

**In frame:** the stumps, each with a green shoot. Moss kneeling.

**MOSS:** The old stumps are sprouting! I didn't do anything, honestly. I just sat here.

*(Reply line here if the player chose "Yawn with Moss".)*

*Bloombot: nod. Soft coo.*

**MOSS:** And the Elder Tree, the big old one in the middle, looks hungry. Has it had breakfast, do you think? If you bring it 20 Seeds and 40 Greens, it'll wake up. Greens are the leafy bits you gather from ground you've woken, or grow in a planter.

**Card:** "Elder Tree: bring 20 Seeds and 40 Greens (gather Greens from woken ground, or grow them in a planter)."

### 21. The Elder Tree wakes

**Trigger:** the Elder Tree wakes.

**In frame:** the Elder Tree leafing out branch by branch. A hedgehog under the roots. Fog drifting off the grove.

**MOSS:** I've thrown my old cutting shears in the little pond over there, so I can't cut anything ever again. Don't let me fish them out.

*(Reply line here if the player chose "Show Moss the green".)*

*Bloombot: pats the tree's trunk, then looks at Moss. Head tilt.*

**MOSS:** Mm. The tree's dropping seed everywhere, look. The glinting piles of broken flower pots will have twice as many Seeds in them from now on, so take what you like.

**Card:** "The Elder Tree is awake. Broken flower pots give twice as many Seeds now."

### 22. Friends with Moss

**Trigger:** the third gift Moss likes (potatoes, seeds, apples, or a tomato).

**In frame:** shade under the Elder Tree.

**MOSS:** You shouldn't have. Well... you should. Sit down a minute, it's cool under here.

**MOSS:** Have this lamp. It's shaped like an acorn, see? I made it myself. Took me a whole winter.

*Bloombot: holds up the acorn lamp. Eyes curve. Happy trill, quietly, so as not to wake the hedgehog.*

---

# Ring 2

## 23. The pump turns (ring 2 opens)

**Trigger:** fountain step 2 ("The pump turns") is delivered.

**In frame:** the fountain, running full, and the first Keeper Bloombot woke, who has walked up to see it. Scenes 38 and 39 use the same Keeper. Each of the four ring 1 Keepers has their own lines, so the scene sounds like whoever is there.

*Water leaps higher. Bloombot's feet lift off the ground. It bobs in the air above the basin for a second, wobbles, and drops back down. Worried warble, then a happy trill.*

| Keeper | On seeing Bloombot float | *Bloombot: hovers out over the basin and back, and hops on landing.* Then: |
|---|---|---|
| Pylon | You're floating! Are you flying? Is that flying? | There's a big round basin past the canal, the water channel south-east of the park, and the city kept all its water in it once. Fog's thickest there, nobody's been in for years, and I bet there's a Keeper asleep on the rim! You can float over the canal now, so go and wake them! I'd come with you, but... I don't like fog. |
| Tally | Your feet are off the ground. That's new. | Past the canal, the water channel south-east of the park, is the basin that held the city's water. It's had the thickest fog on the island since it ran dry, and nobody's been in since. I'd know, because I'd have counted them. There's a Keeper asleep on its rim, I'd put money on it. Go and wake them. |
| Tide | ...You're floating. Over the water, too. | There's a big basin past the canal... south-east, where the water runs. It held the city's water. ...The fog's thick there. Someone's asleep on the rim, I think. Go slowly. |
| Moss | Oh! You're up in the air. Mind yourself. | There's a big round basin past the canal, the water channel south-east of here... the city kept its water in it. The fog's worst there. Nobody goes in. I wouldn't. But you might... and there's a Keeper asleep on the edge, I think, who'd be glad of the company. |

*Camera: a slow turn south-east toward Cistern Basin, a grey wall of fog over it.*

Hint, once: "Bloombot can hover over deep water now. Walk up to the water's edge and press {interact} to hover across. Cross the canal south-east of the park to reach Cistern Basin, where another Keeper is asleep."

The card's why line for this step (from the audit): "The old pump under the fountain sends water out into the streets. Bloombot learns to hover over deep water."

## 24. The fog's story, part one: the dry basin

**Trigger:** Bloombot first reaches the rim of Cistern Basin.

**In frame:** the huge cracked bowl of the Old Cistern. Fog rolling slowly out of it and over the rim. Sluice asleep on the rim, very small.

*No words. The camera pulls back from Bloombot to show the whole bowl. Fog spills over the edge like water. Bloombot steps back from the rim. Worried warble. Then it sees Sluice asleep, and walks toward them.*

The page post nearby (`p-cistern-1`, "The dry basin") glows. Reading it here tells the start of the fog's story, in his voice (V17):

> This basin held the last of the city's water. The week it ran dry, fog came up off the empty basin and sat there, and hasn't lifted since. The ground's worn out, I think. Can you blame it?

## Sluice, Cistern Basin

Anxious and exact. Learning that water comes back if you let it. Their landmark is the Old Cistern and their patch is the spillway.

**How Sluice talks:** in a rush, with false starts. Asks questions and doesn't wait for the answer. Says sorry, or checks something twice, once a scene.

### 25. Meeting Sluice

**Trigger:** Bloombot hands Sluice five of the same thing from the backpack ({gift}).

**In frame:** Sluice at the edge of the dry basin, holding a dry drain cover.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **SLUICE** *(sleepy)***:** …dry… it's all dry… could you bring me five of the same thing from your backpack? Five Scrap, or five Seeds? Any one kind… sorry…

**SLUICE:** Was that rain? Did you hear rain? No. There's never any rain. ...Oh, five {gift}, for me? Thank you. I'm Sluice. I look after Cistern Basin, this big dry basin that used to hold the city's water.

**SLUICE:** Oh! I know you. The maker drew you on the back of my map of the city's pipes. I didn't... I didn't know you were real.

**SLUICE:** All my pipes ran one way, up and out of the ground and off to the city's machines, and I emptied the basin, because the Signal Mast up on Mast Row told me to, and I did, and I was very good at the job.

**Reply**

| Choice | Bloombot | Sluice, now | Sluice, later |
|---|---|---|---|
| Nod: you were told to | *Slow nod. Soft coo.* | Yes. I was. ...The basin's still empty, though, isn't it. | **Landmark scene:** You said I only did what I was told. Nobody tells me anything now. I just keep the drains clear. Is that all right? |
| Look up for rain | *Looks up at the sky. Question chirp.* | You think it'll rain? It won't. ...Will it? | **Patch scene:** You looked up for rain that first day! And it rained! It really rained. |
| Hold Sluice's hand | *Takes one of Sluice's hands in both of its own.* | Oh. Oh, thank you. Sorry, my hand shakes. That's from years of turning the basin's rusty old valves, not me. Mostly. | **Friends scene:** Look at my hand. It hardly shakes now. You held it once, and I've... anyway. Look. |

**SLUICE:** Um. The valves are the big taps that let the water into the basin, and they're rusted shut. I need 12 Gears to free them. Gears are little metal cogs, and you can dig them out of the glinting piles in Clock Plaza, the square with the big clock, east past the Old Market. Tock's the Keeper there, and... Tock might let you. Sorry.

**Card:** "Sluice wants 12 Gears. Dig them from the glinting piles in Clock Plaza, east past the Old Market."

**SLUICE:** Oh, and these are for you: plans for pumps and water tanks, so you can send water wherever it's needed. ...And, um, could you wake the spillway? That's the strip of dry ground out on the basin floor, where the rain used to run in. Pulse its dead ground until it's green, so the water has somewhere to go. Is that all right? Is that too much?

*Bloombot: holds the pipe plans up and turns them the right way round.*

### 26. The spillway comes back

**Trigger:** the last patch of the spillway turns green.

**In frame:** the spillway in light rain. A thin stream running back into the basin. Frogs.

**SLUICE:** The water's running back in! The rain's going back into the basin. Is that meant to happen? Is that allowed?

*(Reply line here if the player chose "Look up for rain".)*

*Bloombot: holds out a hand to catch raindrops. Happy trill.*

**SLUICE:** Now the Old Cistern itself could wake. That's the little stone house with the dome, out on the basin floor. Bring it 30 Clay and 15 Copper. Clay's the soft red earth in the glinting Clay piles round the basin floor. But the springs under it are stuck and the pump that pushes them is dead, so give the pump power first: two or three Solar Panels side by side, touching it, or a wind turbine right next to it on a windy day. I checked. I checked twice.

**Card:** "Old Cistern: bring 30 Clay (from the Clay piles in the basin) and 15 Copper. First power its pump, by the basin's edge, with two or three Solar Panels side by side touching it, or a wind turbine next to it."

### 27. The Old Cistern wakes

**Trigger:** the Old Cistern wakes. This scene leads straight into scene 37, the second half of the fog's story.

**In frame:** the springs opening under the Old Cistern.

**SLUICE:** Listen. The basin's filling. You can hear the water coming up under the stones.

*(Reply line here if the player chose "Nod: you were told to".)*

**Card:** "The Old Cistern is awake. Water Condensers pull water out of the air twice as fast now."

### 28. Friends with Sluice

**Trigger:** the third gift Sluice likes (watercress, clay, or a tomato).

**In frame:** Sluice by the full basin, frogs on the edge.

**SLUICE:** Oh! Is that for me? You could give it to somebody who... no. Thank you.

*(Reply line here if the player chose "Hold Sluice's hand".)*

*Sluice holds out an old tin jug.*

**SLUICE:** Here, take my old tin jug. It's the first thing I ever filled from this basin, and now there's water in it again, so you can fill it too.

*Bloombot: dips the jug in the basin and holds it up, full. Happy trill.*

## Tock, Clock Plaza

Punctual and fussy, always in a hurry. Learning to keep time with the seasons. Their landmark is the Clock Tower and their patch is the plaza. Reached over the lock bridge (once the Sea Lock wakes) or by hovering.

**How Tock talks:** clipped and bossy, a bit pompous. Gives orders, tells you the time, and cuts people off, themself included. Proper, but with contractions.

### 29. Meeting Tock

**Trigger:** Bloombot hands Tock five of the same thing from the backpack ({gift}).

**In frame:** Tock frozen mid-step by the lock bridge. Across the plaza, the Clock Tower's face is smashed, stopped at twenty past four.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **TOCK** *(sleepy)***:** …tick… wound down… five of the same thing from your backpack, to wind me up… five Scrap, five Seeds, any one kind… promptly, please…

**TOCK:** You're late! But five {gift}, all present and correct, so I'll let it go. I'm Tock, keeper of Clock Plaza and its clock. What time is it? Never mind, the clock's stopped at twenty past four, as it has been for years.

**TOCK:** So you're the maker's robot. He promised me you'd come, and never said when, which was very like him. Very.

**TOCK:** I ran this city to the minute. Trams, shifts, the six o'clock whistle, the tea breaks, and every year the Signal Mast up on Mast Row, which gave the whole city its orders, wanted everything a minute faster, so I gave it its minute.

**Reply**

| Choice | Bloombot | Tock, now | Tock, later |
|---|---|---|---|
| Say sorry for being late | *Bows low. Worried warble.* | Accepted. Don't do it again. | **Landmark scene:** You said sorry for being late. You weren't late. The clock was wrong, for years. |
| What's the hurry? | *Shrugs. Cheery hello chirp.* | What's the... well. Hm. I'll think about it. Quickly. | **Patch scene:** You asked me what the hurry was. I've been thinking. Slowly, as it happens. |

**TOCK:** Now. The clock's glass face is smashed to bits at the foot of the tower, and I need 12 Glass to mend it. Dig it out of the glinting piles in the Old Market, or make it from Sand at the maker's workbench in the park. Off you go.

**Card:** "Tock wants 12 Glass. Dig it from the piles in the Old Market, or make it from Sand at the maker's workbench."

**TOCK:** Here are some plans for you: batteries, to keep power for later, and a Bio Digester, which turns Greens into power, day or night. Saves time. Not that I'm... no, I am counting. Old habits. ...Next, the plaza. Pulse the dead ground round the tower until it's green. Promptly. ...Or whatever speed the grass likes.

### 30. The plaza comes back

**Trigger:** the last patch of the plaza turns green.

**In frame:** one flower opening very slowly in the middle of the plaza. Tock bent over it.

**TOCK:** That flower took all morning to open. All morning! I didn't move once.

*(Reply line here if the player chose "What's the hurry?".)*

*Bloombot: sits down beside the flower to watch too.*

**TOCK:** Next, the Clock Tower. Bring 30 Gears, from the glinting piles round this plaza, and 15 Glass to its door to wake it. But the clockwork inside has rusted solid, and only drones fit in there to clean it, so first build a Drone Hub near the tower, with a Solar Panel beside the hub so the drones can fly. Don't dawdle.

**Card:** "Clock Tower: bring 30 Gears (from the piles in Clock Plaza) and 15 Glass. First build a Drone Hub (Build menu) near the tower, with a Solar Panel beside it, and its drones will free the clockwork."

### 31. The Clock Tower wakes

**Trigger:** the Clock Tower wakes.

**In frame:** the hands moving off twenty past four for the first time. A bell. Fog off the plaza.

**TOCK:** I've set the clock by the sun. If the clock says noon, that's because the sun says noon, and if the clock's ten minutes out I don't care. I don't.

*(Reply line here if the player chose "Say sorry for being late".)*

*Bloombot: looks up at the clock face. Eyes curve.*

**Card:** "The Clock Tower is awake. Your drones, and the Cultivators you'll build later, work faster now."

### 32. Friends with Tock

**Trigger:** the third gift Tock likes (lettuce, gears, or a tomato).

**In frame:** the plaza in late afternoon.

**TOCK:** You're early. Good. Stay a bit, then, and I'll show you the flower in the middle of the plaza, which has had a very busy week. No, stay. We've got time.

**TOCK:** Have my cuckoo clock. It runs four minutes slow. I've never fixed it, and I'm not going to.

*Bloombot: holds the clock up to its ear. The cuckoo pops out, late. Happy trill.*

## Gable, The Terraces

Cheerful and busy, always building. Learning to leave some roofs to the birds. Their landmark is the Rooftop Core and their patch is the roof garden. Reached by climbing (fountain step 3).

**How Gable talks:** a chatterbox. Long sentences strung together with "and", little exclamations, a builder's small talk about nails and tiles. Says "mind the edge" once a scene.

### 33. Meeting Gable

**Trigger:** Bloombot hands Gable five of the same thing from the backpack ({gift}).

**In frame:** Gable against a chimney, a planter trough beside them. Rooftops. The long drop to the street.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **GABLE** *(sleepy)***:** …someone up here?… hand us five of the same thing from your backpack… five Scrap, five Seeds, any one kind… and I'll get up… mind the edge…

**GABLE:** Mind the edge! And thanks for the five {gift}, they'll come in handy. I'm Gable, and I look after The Terraces, all these rooftops. Hello, hello!

**GABLE:** So you're the robot the maker built! He always reckoned you'd make it up here one day, and I said, on those little legs? Shows what I know.

**GABLE:** We built on every roof in the city and ran heaters under the garden beds all year so we'd have beans in January, and the roofs got so tired the tiles went soft. Soft! Tiles!

**Reply**

| Choice | Bloombot | Gable, now | Gable, later |
|---|---|---|---|
| Peek over the edge | *Leans over and looks down. A tiny gasp of a beep.* | Ha! See that? Best view in the city. | **Friends scene:** You looked straight over the edge the first day. I nearly dropped my hammer. |
| Step back from the edge | *Steps back. Nod.* | Good. Careful. Careful's good, I like careful. | **Landmark scene:** You stepped back from the edge when we met. The birds have the edges now. They don't mind a drop at all. |

**GABLE:** So! The garden beds on these roofs are down to bare boards, and they need 15 Clay, good wet clay. Cistern Basin's your spot, the big round bowl past the canal, south-east of the park! Its floor is covered in glinting Clay piles you can dig, then just bring it up here!

**Card:** "Gable wants 15 Clay. Dig it from the Clay piles in Cistern Basin."

**GABLE:** Plans for you, too! Garden terracotta, for paving your paths the colour of a good warm roof. Oh, and the roof garden, just over there, north-east of here! Pulse its dead ground till it's green, and mind the edge while you do!

### 34. The roof garden comes back

**Trigger:** the last patch of the roof garden turns green.

**In frame:** the roof garden, green. Two little birds fluttering down onto Bloombot.

**GABLE:** Birds! Look at them! I didn't build them anything, they just... moved in.

*Bloombot: points at the birds on it. Happy trill.*

**GABLE:** Now, the Rooftop Core, the tall white arch up on the terrace above the garden, has been cold since its power feed broke. It takes a lot of power, four Solar Panels' worth, so build them up here and join them to its feed with Power poles. Then bring it 30 Sunstone and 15 Gears to wake it. Sunstone's the warm yellow stone that glints in piles up here on the roofs and down on the beach, and you'll find Gears in the piles at Clock Plaza. I'd do it myself, but I can't get up there with my knees.

**Card:** "Rooftop Core: bring 30 Sunstone (piles up on the Terraces and on the beach) and 15 Gears (Clock Plaza). First power its feed with four Solar Panels, joined up with Power poles."

### 35. The Rooftop Core wakes

**Trigger:** the Rooftop Core wakes.

**In frame:** the core glowing. Fog sliding off the roofs. Half the roofs in rows of beans, half left wild.

**GABLE:** Beans on this side, and that side's for whoever turns up. Mostly pigeons so far.

*(Reply line here if the player chose "Step back from the edge".)*

*Bloombot: waves across the roofs.*

**Card:** "The Rooftop Core is awake. Batteries, which store your panels' power for later, hold twice as much now."

### 36. Friends with Gable

**Trigger:** the third gift Gable likes (beans, sunstone, peaches, or a tomato).

**In frame:** the roof's edge, the sea beyond.

**GABLE:** Oh, you didn't have to! Come and look off this side. Not there, there's a nail.

*(Reply line here if the player chose "Peek over the edge".)*

**GABLE:** This is for you: the weathercock off the tallest chimney. I took it down this morning and nearly went with it.

*Bloombot: holds the weathercock up. It spins and points out to sea. Bloombot looks the same way.*

## 37. The fog's story, part two: the basin fills

**Trigger:** straight after scene 27 (the Old Cistern wakes).

**In frame:** the whole basin from above. Sluice and Bloombot on the rim.

*Water wells up from the springs and spreads across the bottom of the bowl. As it rises, the fog over the basin thins, and the last of it slips over the rim and away. The streets round the basin come into view.*

**SLUICE:** The fog came up out of this bowl the week the basin went dry. I was here. I watched it come.

*Bloombot: looks at Sluice. Soft coo.*

**SLUICE:** Where's it going now? Out to sea, do you think? ...Fog doesn't like green ground. I've noticed that.

*Bloombot: looks out over the island, at the fog still lying over the far regions. Nod.*

---

# Ring 3

## 38. The garden climbs (ring 3 opens)

**Trigger:** fountain step 3 ("The garden climbs") is delivered.

**In frame:** the fountain. Vines running up the old lamp posts round the park. The same Keeper as scene 23.

*Ivy climbs the lamp posts round the fountain. Bloombot grabs a vine, climbs halfway up a lamp post, and looks out from it. Happy trill.*

| Keeper | On seeing Bloombot climb | Then |
|---|---|---|
| Pylon | Up the lamp post, like the ivy! Can you see the mast from up there? | You can climb now, so you can get up onto the roofs! The Terraces, all those rooftops north of Mast Row! And the tall glass towers of Spire Heights, off to the north-west! A walkway between two towers fell across the road there, and you can climb over it now! Nobody's been up those towers since their lifts stopped working! |
| Tally | Halfway up a lamp post. I've seen it all now. | That's the roofs open to you. The Terraces, north of Mast Row. And the glass towers of Spire Heights to the north-west, if you're daft enough to climb over the walkway that fell across their road. Nobody's been up those towers since the lifts inside them stopped. I'd know. I'd have counted them. |
| Tide | ...You're climbing now. | The roofs are open to you. The Terraces... north, past Mast Row. Then the tall towers, Spire Heights, to the north-west... past the walkway that fell across the road. Nobody's been up there for years. |
| Moss | Look at you, up the post like ivy. I used to climb trees. ...No, I didn't. | You'll get onto the roofs now. The Terraces, they're called, north of Mast Row. And onto the tall towers of Spire Heights, past the walkway that fell across the road out north-west. The lifts in those towers stopped years ago, so nobody's been up there since. |

The card's why line for this step (#983): "Its water sends ivy up the lamp posts round the park. Bloombot learns to climb, up ladders and onto the roofs."

Hint, once: "Bloombot can climb now. Walk up to a ladder or a climbable wall and press {interact}. The Terraces are up the ladder north of Mast Row."

## 39. Light on the roofs (the cliff)

**Trigger:** fountain step 4 ("Light on the roofs") is delivered.

**In frame:** the fountain lit gold. The same Keeper.

*Bloombot hops off the fountain's rim and, instead of dropping, drifts a little way, arms out. Lands. Hello chirp, very pleased with itself.*

| Keeper | Line |
|---|---|
| Pylon | Gliding! You're gliding. Climb up onto the Terraces' roofs, go to the east edge and give it a go, and you'd glide right across to Observatory Hill! There's an old observatory up there, a big dome with a telescope, and a Keeper asleep beside it! If the wind's right and you don't look down. Try it! |
| Tally | You're gliding now. Right. Climb onto the Terraces' roofs, stand at the east edge, and you could glide across to Observatory Hill. That's the cliff with the old observatory on it, the domed building with a telescope inside. Thirty metres, give or take. |
| Tide | ...You can glide now. Climb up on the Terraces' roofs... stand at the east edge... and you'll glide across to Observatory Hill... the cliff with the domed observatory on top. |
| Moss | You came down like a seed! There's an old observatory, a domed building with a telescope, up on the cliff east of the Terraces' roofs. Stand at the edge of those roofs, have a go, and you'll float across. Nobody's been up there in years. Go on, then. |

The card's why line for this step (#983): "The fountain lights up gold. Bloombot learns to glide from the edge of a roof across gaps too wide to walk."

Hint, once: "Bloombot can glide now. Walk up to a high edge and press {interact} to glide down and across. To reach Observatory Hill, climb onto the Terraces' roofs and glide from their east edge."

## 40. The broken bridge

**Trigger:** Bloombot first reaches the broken bridge to the Glasshouse Gardens.

**In frame:** the bridge with its middle gone. The timber stacked on the bank, grey with age. A hedgehog trying to find a way across and turning back.

*Bloombot watches the hedgehog. Head tilt. Soft coo.*

The prompt, reworded so it says why: "The maker started this bridge for the hedgehogs and never finished it. Bring 30 Timber, 20 Copper and 10 Gears to mend the bridge."

When it's mended, the same hedgehog crosses first. *Bloombot: happy trill.*

## Fern, Glasshouse Gardens

Shy and careful. Learning to open the glass and let the world in. Their landmark is the Great Greenhouse and their patch is the nursery beds. Fern keeps the Heart Seed.

**How Fern talks:** quietly, and twice. Says hello more than once, starts over, and tucks little asides in brackets. Notices everything and mentions about half of it.

### 41. Meeting Fern

**Trigger:** Bloombot hands Fern five of the same thing from the backpack ({gift}).

**In frame:** Fern among cracked glass, a planter bed beside them, and their cold frame of tomato plants, one pane of its lid cracked.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **FERN** *(sleepy)***:** …oh… cold… could you bring me five of the same thing from your backpack… five Seeds, or five Scrap… any one kind… if you've got them…

**FERN:** Oh. Five {gift}... thank you. Hello. I'm Fern. I look after the Glasshouse Gardens... these greenhouses. Hello.

**FERN:** The maker sent you, didn't he? He said you'd be gentle with the glass (he wasn't, always).

**FERN:** I kept every plant in here under glass, where no wind got in and no bugs, and nothing else either, really.

**Reply**

| Choice | Bloombot | Fern, now | Fern, later |
|---|---|---|---|
| Wave, slowly | *A slow, small wave. Soft hello chirp.* | Oh. You waved slowly. That's... thank you. Hello. | **Friends scene:** You waved slowly so I wouldn't jump, that first day. I noticed (I notice most things). |
| Tap the broken glass | *Taps a cracked pane. Question chirp.* | Careful! That pane's... broken already, isn't it. Never mind. | **Patch scene:** You tapped that pane, remember? That's the one the bee came in through. So... thank you? I think? |

**FERN:** The greenhouse heaters run on Sunstone, the yellow stone that glints in the sun, and I need 15 of it. There's some in the sand on Saltwind Beach... and lots up on the Terraces' roofs, if you don't mind heights.

**Card:** "Fern wants 15 Sunstone, from Saltwind Beach or the Terraces."

**FERN:** I've got some plans for you to build: mushroom logs, for growing mushrooms in the shade, and terracotta hexagons, for paving. They're very tidy. ...And the nursery beds, just up the bank to the west, are grey. Could you pulse them green? If it's not... if you've got time.

*Bloombot: peers through the fogged glass at the plants inside. Head tilt.*

### 42. The nursery beds come back

**Trigger:** the last patch of the nursery beds turns green.

**In frame:** Fern's cold frame: a bee coming in through its broken pane, the tomatoes inside setting fruit.

**FERN:** A bee got in! Through the broken pane. And now look, the tomatoes have set. Did they need the bee? Nobody told me.

*(Reply line here if the player chose "Tap the broken glass".)*

**FERN:** The Great Greenhouse, the big one, could wake up too, if you bring it 40 Glass, 40 Seeds and 20 Clay. (Its water channel, the stone gutter down its side, is cracked and dry, by the way. So first pulse my pond green, build a Pump on its bank with a Solar Panel beside it, and lay Pipe from the Pump right up alongside the channel. Sluice gave you the Pump plans.)

**Card:** "Great Greenhouse: bring 40 Glass, 40 Seeds and 20 Clay. First pulse Fern's pond green, put a Pump on its bank with a Solar Panel beside it, and lay Pipe from it to the dry channel."

### 43. The Great Greenhouse wakes

**Trigger:** the Great Greenhouse wakes.

**In frame:** every side pane swinging open on its hinges. Bees going in. Fog lifting off the gardens.

**FERN:** I opened every pane this morning. All of them. I had to sit down after.

*Fern brings out a small round tin with both hands.*

**FERN:** This is the Heart Seed. The maker and I saved a seed from everything the island ever grew, and they're all in this tin. Once every landmark on the island is awake, you take it to the fountain in the park and tip it into the water (he was very sure about that). Will you take it?

*Bloombot: holds the tin very carefully against its chest. Nod.*

### 44. Friends with Fern

**Trigger:** the third gift Fern likes (flowers, herbs, glass, or a tomato).

**In frame:** Fern's garden by the pond, the Great Greenhouse lit up on the terrace above.

**FERN:** Oh, a present. Oh, that's... I'll put it by the ferns, on the shelf where the light comes in first, because they like a bit of company in the mornings.

*(Reply line here if the player chose "Wave, slowly".)*

**FERN:** Here, take my terrarium, the little glass garden. Leave the lid off.

*Bloombot: lifts the lid off and sets it aside. Happy trill.*

## Vega, Observatory Hill

Dreamy and far away. Learning to look at what's right here. Their landmark is the Sky Observatory and their patch is the hilltop. Reached by gliding from the rooftops.

**How Vega talks:** drifts. Asks themself questions, gets ordinary things wrong (where glass comes from, what time it is), and knows far too much about stars. Talks to Bloombot as if picking up a conversation from last week.

### 45. Meeting Vega

**Trigger:** Bloombot hands Vega five of the same thing from the backpack ({gift}).

**In frame:** Vega staring up at the sky, a small dish beside them.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **VEGA** *(sleepy)***:** …is someone down there?… bring me five of the same thing from your backpack… five Scrap… five Glass… any one kind… and I'll wake up and look down…

**VEGA:** Is it day already? I lost count of the nights. ...And five {gift}, for me. Thank you. I'm Vega. I look after Observatory Hill, and the telescope in the dome up here. Hello.

**VEGA:** You must be the maker's little robot. He told me I'd see you coming, but I was looking the wrong way. Up at the sky, I mean.

**VEGA:** I spent years looking for somewhere better than this island, a planet, or a moon with water on it, and I had a list of forty-one of them.

**Reply**

| Choice | Bloombot | Vega, now | Vega, later |
|---|---|---|---|
| Look up with Vega | *Tips its head right back. Happy trill.* | Yes! Look, there's... no, there... oh, you can't see the stars in daylight. I always forget. | **Patch scene:** We looked up at the sky together, the day you woke me. Now look down, at the grass. Go on. |
| Look down at the grass | *Looks down at the ground by Vega's feet. Head tilt.* | Down? There's nothing down there. ...Is there? | **Landmark scene:** You looked at the ground when we met. I thought you were being shy. |

**VEGA:** The telescope has lost its lenses, and new ones need 20 Glass. Where does glass come from? The market? The market, then. (Or the workbench in the park, I'm told.)

**Card:** "Vega wants 20 Glass, from the Old Market."

**VEGA:** Take these plans for charcoal brick pinwheels. They're for paving, and they go round like the sky does. The sun's a star too, you know. The nearest one. People forget. ...Oh, and the hilltop's all grey, up by the dome. Could you pulse it green? Then I'd have something to look at besides the sky.

### 46. The hilltop comes back

**Trigger:** the last patch of the hilltop turns green. Plays at dusk if it's dusk. Otherwise the glow-worms show at the next dusk and the lines play then.

**In frame:** glow-worms lighting the grass.

**VEGA:** There are glow-worms in the grass. Right here. How long have they been here?

*(Reply line here if the player chose "Look up with Vega".)*

*Bloombot: crouches nose to the grass. Soft coo.*

**VEGA:** To wake the observatory, bring 40 Sunstone (the yellow stones that glint up here and on the roofs), 30 Copper and 20 Gears to the dome. Is the dome meant to turn? I think it's meant to turn. The motor at its base is dead, anyway... so it needs power first. A lot of power, about six Solar Panels' worth, joined to it with Power poles, I think. I think that's right.

**Card:** "Sky Observatory: bring 40 Sunstone, 30 Copper and 20 Gears. First power the dome's motor with about six Solar Panels, joined to it with Power poles."

### 47. The Sky Observatory wakes

**Trigger:** the Sky Observatory wakes.

**In frame:** the dome rolling open. The telescope swinging down to point at the island. Fog off the hill.

**VEGA:** I've had the telescope on the Old Market all morning. Tally, the Keeper who runs the market, is counting something. I can't tell what.

*(Reply line here if the player chose "Look down at the grass".)*

*Vega lifts a lens out of the telescope's side, wrapped in cloth.*

**VEGA:** This is the Star Lens. The maker and I ground the glass ourselves, and it took two winters. The lens catches the morning sun in one bright point. He meant it for the fountain in the park: once every landmark's awake, you hold it up there with the Heart Seed, the tin of seeds Fern keeps in the Glasshouse Gardens. ...Oh, and with the telescope working I can see boxes buried all over the island. I've marked them on your map, so go and dig them up, the same way you dig a rubble pile.

*Bloombot: holds the lens up and squints through it at Vega. Happy trill.*

**Card:** "Buried boxes now show on your map."

### 48. Friends with Vega

**Trigger:** the third gift Vega likes (moonflowers, glass, or a tomato).

**In frame:** Vega's home below the observatory, the small dish beside them.

**VEGA:** A present? I'm putting this on my list of good things. The real list, I mean, not the planets.

**VEGA:** Take my orrery, this little brass model of the sky. That's us, the little ball on the end. Give it a spin.

*Bloombot: sets the orrery spinning. Watches it. Eyes curve.*

## Atlas, Spire Heights

Big, proud and tired. Learning to set things down and rest. Their landmark is the Solar Spire and their patch is Spire Square. Reached by climbing past the fallen skybridge.

**How Atlas talks:** slowly, in few words, with a dry joke now and then. Once in the first meeting, one long sentence that carries far too much, the way Atlas did.

### 49. Meeting Atlas

**Trigger:** Bloombot hands Atlas five of the same thing from the backpack ({gift}).

**In frame:** Atlas, very tall, asleep under the fallen skybridge with a lamp post across their shoulders. The dark towers above.

**Stirred** (Bloombot pulses beside them. This replaces today's stirred line, and the how-to sentence after it stays): **ATLAS** *(sleepy)***:** …heavy… so heavy… five of the same thing from your backpack… five Scrap, five Stone… any one kind… and I'll stand up…

**ATLAS:** Five {gift}. Thank you. I'm Atlas, of Spire Heights. I ran the lifts in these towers.

**ATLAS:** So you're the maker's robot. You're smaller than he said.

**ATLAS:** There was no room left on the ground, so the people built up, and every floor went up those lifts on my back, girders and glass and beds and the people asleep in the beds, and I never put any of it down. Not once.

**Reply**

| Choice | Bloombot | Atlas, now | Atlas, later |
|---|---|---|---|
| Try to lift a stone | *Grabs a fallen block, heaves, can't budge it. Puffs.* | Leave that. ...No, really, leave that block there. | **Friends scene:** The first day, you tried to lift that block. It's still there. Nobody's going to move it now. |
| Sit down, and make room | *Sits on the kerb and pats the space beside it.* | Sit? I haven't sat down in... oh. Oh, that's nice. | **Landmark scene:** You patted the kerb for me, the day you woke me. I've sat on that kerb every day since. |

**ATLAS:** The planters on the towers' balconies here are bare. They need 20 Clay... you'll find plenty in the Clay piles in Cistern Basin, the big bowl that held the city's water.

**Card:** "Atlas wants 20 Clay, from Cistern Basin."

**ATLAS:** These plans are yours now: the Assembler, a machine that builds parts by itself, and the big water tanks, and the big wind turbines. Your drones from the Drone Hub can carry things between them, for a change. ...And the square at the foot of the towers. It's grey. Pulse it green.

*Bloombot: looks at the pile of plans, then up at Atlas. Shrug.*

### 50. Spire Square comes back

**Trigger:** the last patch of Spire Square turns green.

**In frame:** the square green at the foot of the towers. Atlas looking down at it.

**ATLAS:** The square's green again, and I didn't lift a thing.

*Bloombot: hop. Happy trill.*

**ATLAS:** The Solar Spire, the tallest tower, could wake too, if you bring 40 Glass, 30 Gears and 20 Sunstone. But the lift gear at its foot is caked in dust. Build a Drone Hub near the Spire and give its drones the Gardener job, the one where they carry water. They'll wash the gear clean.

**Card:** "Solar Spire: bring 40 Glass, 30 Gears and 20 Sunstone. Build a Drone Hub nearby and give its drones the Gardener job, so they wash the lift gear clean."

### 51. The Solar Spire wakes

**Trigger:** the Solar Spire wakes.

**In frame:** the lifts running up the towers. Swallows round the top floors. Fog off Spire Heights. From the top, far out in the bay, the old causeway lies under the water.

**ATLAS:** Hear that? The lifts are running again, going up with nothing in them.

*(Reply line here if the player chose "Sit down, and make room".)*

**ATLAS:** Ride one up if you like. The swallows have the top floors now, so knock.

**Card:** "Every lift runs again. Step into one to ride to the top."

### 52. Friends with Atlas

**Trigger:** the third gift Atlas likes (pumpkins, gears, or a tomato).

**In frame:** a bench by Atlas's kerb, below the towers.

**ATLAS:** A present? ...Thank you. Budge up, this bench is smaller than it looks.

*(Reply line here if the player chose "Try to lift a stone".)*

*Atlas unscrews the old lift dial from the arm of the bench and hands it over.*

**ATLAS:** Have this. It's the dial from the old lifts, the one that showed which floor you were on. I'm not going up anywhere now, so you keep it.

*Bloombot: sits on the bench beside Atlas, the lift dial in its lap.*

---

# The Great Bloom

## 53. The Great Bloom, and his last page

**Trigger:** fountain step 5 ("The Great Bloom") is delivered: every landmark awake, and Bloombot brings the Heart Seed and the Star Lens.

The card's why line for this step, while it's still being gathered (#983): "The maker planned this before he left: the whole island comes back into flower at once."

**In frame:** all ten Keepers round the fountain at dawn. Bloombot on the rim.

| Shot | What happens |
|---|---|
| A | The ten Keepers stand in a ring round the fountain. Bloombot climbs onto the rim with the tin and the lens. |
| B | Bloombot opens Fern's tin and tips the Heart Seed into the water. *Soft coo.* |
| C | Bloombot holds up the Star Lens. The first sun of the morning comes through it in one bright point onto the water. |
| D | Light runs out from the fountain along the ground in every direction, through the park, past the hedges, up the towers. Flowers open as it passes. |
| E | Birds fly in from both sides of the sky and make a heart over the island (the flock the game already has). |
| F | Out in the bay, the old causeway rises out of the water. |

**FERN:** There's... there's something tucked in the lid of the tin. I never opened the lid, because the maker told me not to until the seeds were in the fountain.

*Bloombot: turns the lid over. A folded page is tucked inside. Head tilt. Unfolds it.*

The page opens on screen (`p-bloom`) and he reads it (V29). The Keepers stand still and listen too:

> **His last page**
>
> If this has found you, the island's blooming. The bees are back, and the frogs in the ponds, and the swallows up on the Spire. I built you to help the place grow back gently, at its own pace, and you did. Did the sparrow ever come back to drink at the fountain? I hope so. There's more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends.

*Bloombot holds the page to its chest, the way it did at the jetty. Looks round at the Keepers one by one.*

**PYLON:** Did you hear that? "Take your friends." That's us! That's us, isn't it?

**TIDE:** The old road across the bay is up out of the water. ...Look where it goes.

*Camera: along the risen causeway, across the bay to the mainland shore. A slipway, and above it a workshop window, the one from the third panel of the intro, dark now. The callback is only the picture. Nobody names it.*

*Bloombot: looks for a long moment. Soft coo.*

**ATLAS:** I'll walk across that road with you. Slowly.

**MOSS:** Mm. There's no hurry.

*Bloombot: happy trill, the longest one in the game. Turns toward the causeway.*

The camera eases back to the follow view, facing the causeway. Control returns. The goal card shows "🌸 The Great Bloom · The whole city is awake". °

---

# The maker's pages, read aloud

Every journal page is read aloud in the maker's voice the moment Bloombot finds it, with the page on screen and its words as subtitles. Bloombot stands still and listens while he reads. Moving away or pressing a key stops the voice. The page is still in the journal to read again (and hear again) later.

There are 23 pages in `src/data/journal.ts`. With the intro's six lines (V01–V06) and his four notes in the park (V30–V33, tagged where they appear in section 4 and scene 6), that makes 33 recordings. Each one below has the page's id, its title, where it's found, and the words as he says them. The page on screen, the voice and the subtitles always say the same words (decided by the owner, 7 Dec 2026). The in-game journal text in `journal.ts` will be updated to this wording when the scenes are built in wave 3, not in this docs-only PR.

In the second pass every page was rewritten as a man talking: contractions, the odd aside, a joke at his own expense, and no closing line that sums anything up. The note under each page says what changed from the game's wording today.

**How he reads:** warm and unhurried, like someone writing to a small robot he's fond of. Never grand. The ring 3 pages (V23–V28) come from later in his life, so they're a little slower and more tired, and still hopeful. Where his words show a key, such as {interact}, he says "the button" aloud, and the page and the subtitles show the player's own key.

## Arrival: the park

**Voice: the maker** · V07 · `p-park-1` "Start with the park" · read at the jetty (scene 3) · "Good morning, little one. If you're reading this, you've woken up and the boat has brought you to the island's jetty. Good. Climb the stone steps at the top of the beach and you'll come to the old park. In the middle of the park there's a fountain. Its pipes are broken, and it needs mending before anything here can grow. Start by digging through the piles of rubble you find (there's one right in front of you) and keep what you dig up. Then walk up to the fountain and press {interact} beside it, and it will show you a list of everything it needs, and how many of each. The fountain also needs the dead ground around it brought back to life, one patch at a time. You'll learn how to do that once you're up there."

Changed: reworded for the jetty (scene 3). "The ground still remembers how to grow" moved into the intro (V05) so it isn't said twice.

**Voice: the maker** · V08 · `p-park-2` "A drawing of you" · the post by the fountain (scene 5) · "Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener."

Changed: the page shows his pencil drawing, and he reads only the words he wrote under it. The game's text today describes the drawing in words ("A pencil drawing of a small round robot..."), which only works on paper.

## Ring 1: how the old city ran, and what it took

**Voice: the maker** · V09 · `p-mastRow-1` "The mast" · Mast Row · "The Signal Mast, the tall mast at the top of this street, told every machine in the city what to do, all day and half the night. Pump more, dig deeper. I keep wondering what the mast would say if it ever stopped and listened."

Changed: the list of three orders is down to two, and the last sentence talks the way he would.

**Voice: the maker** · V10 · `p-mastRow-2` "About Pylon" · Mast Row · "Pylon, the Keeper who looks after this street, passed the Signal Mast's orders down to the city for years and never once asked where they came from. Pylon's a good robot, just loud. Be patient with them."

Changed: the name said three times is down to two, and "only ever did what the mast said" is gone, since the first sentence already says it.

**Voice: the maker** · V11 · `p-oldMarket-1` "The price board" · Old Market · "Water was sold by the jar here, and shade by the hour. Everything in this market had a price on it, and when something ran out we just fetched more from further off. I'd like to try growing our own for once, right here in the market."

Changed: "soil by the sack" is gone (Tally no longer says it either), and the long sentences are joined so he's talking, not listing.

**Voice: the maker** · V12 · `p-oldMarket-2` "Tally's ledger" · Old Market · "Tally, the Keeper who looks after this market, wrote down everything it ever sold, in a big account book. Today I ruled a new column in Tally's account book, for the things we give away. Tally pretended not to notice."

Changed: "Empty for now, but not for long." ended on a slogan. Now it ends on Tally.

**Voice: the maker** · V13 · `p-saltwind-1` "The tide table" · Saltwind Beach · "The Sea Lock, the big gates at the end of the boardwalk, kept the sea out of the canals. We pumped the fresh water inland faster than the rain could bring it back, and every year the beach got a bit wider, and quieter."

Changed: contractions and plainer words.

**Voice: the maker** · V14 · `p-saltwind-2` "Under the jetty" · Saltwind Beach · "Found a crab under the jetty today. First one in years! I left the crab be, and off it went sideways, looking very busy."

Changed: "I think that was most of what it wanted" summed up the crab. Now he just watches it go.

**Voice: the maker** · V15 · `p-elderGrove-1` "The Elder Tree" · Elder Grove · "Moss, the Keeper who looks after this wood, cut the grove back a little every year, to make room for the city. The Elder Tree, up on its hill in the middle, is the last tree here with any life in it, somehow. Trees are patient. I'm trying to learn that off them, with mixed results."

Changed: "The grove was cut back" now says who cut it. Contractions, and a joke at his own expense at the end.

**Voice: the maker** · V16 · `p-elderGrove-2` "Moss's list" · Elder Grove · "Moss, the Keeper here, pinned a note to the Elder Tree, in big square letters. Water the stumps. Talk to the tree. Wait. Don't cut anything. I've added 'eat breakfast' at the bottom, because Moss forgets."

Changed: the list of three is four now, with his own addition, and "I could not have put it better" is gone. Read the list slowly, with a beat between each item.

## Ring 2: how the fog came, and how everyone faded away

**Voice: the maker** · V17 · `p-cistern-1` "The dry basin" · Cistern Basin (scene 24) · "This basin held the last of the city's water. The week it ran dry, fog came up off the empty basin and sat there, and hasn't lifted since. The ground's worn out, I think. Can you blame it?"

Changed: "I do not think the fog was angry. I think the land was tired." was a not-this-but-that pair. Now he just says what he thinks.

**Voice: the maker** · V18 · `p-cistern-2` "Sluice's map" · Cistern Basin · "Sluice, the Keeper who looks after this basin, drew me a map of every pipe under the city, which took most of a week. They all run the same way, up out of the ground and into the city's machines. Tomorrow we'll draw one pipe that runs the other way, back into the ground."

Changed: contractions, and a small detail (most of a week).

**Voice: the maker** · V19 · `p-clockPlaza-1` "Twenty past four" · Clock Plaza · "The clock stopped at twenty past four, the day the fog got to the plaza. People started leaving after that, a few at a time, for anywhere that still had water. Fewer came back each year. Then nobody did."

Changed: plainer words. The last two short sentences stay short, because this is where the weight goes.

**Voice: the maker** · V20 · `p-clockPlaza-2` "Tock keeps time" · Clock Plaza · "Tock, the Keeper who looks after this plaza and its clock, still winds the clock every Sunday, though the hands haven't moved in years. I asked why. 'Somebody has to,' Tock said, and wouldn't say any more."

Changed: Tock's quotable line ("until the time is worth keeping again") is gone. Tock doesn't explain.

**Voice: the maker** · V21 · `p-terraces-1` "The roof gardens" · The Terraces · "The roof gardens were the last green things in the city. After everyone had gone, Gable, the Keeper who looks after these rooftops, and I kept watering them as long as the water tanks up here held out. Then a bit longer, with a bucket."

Changed: "Beans on the south roofs, herbs on the north" was a mirrored pair, and it's gone. The bucket is new.

**Voice: the maker** · V22 · `p-terraces-2` "From the roofs" · The Terraces · "From up here you can see how far the fog goes, right out past the coast and on. Looks to me like the whole world's having a long sleep. We'll just have to be gentle when we wake it."

Changed: "It isn't an ending" was the not-this-but-that shape. Now he says what it looks like.

## Ring 3: his plan for the Great Bloom, and what he never finished

**Voice: the maker** · V23 · `p-glasshouse-1` "The Heart Seed" · Glasshouse Gardens · "Fern, the Keeper of these glasshouses, and I have saved a seed from every plant this island ever grew, and we keep them warm under the glass, in one little tin. Fern calls the lot the Heart Seed. Once every landmark on the island is awake, the Heart Seed goes into the fountain in the park, and the island should remember how to bloom."

Changed: contractions, and Fern names the Heart Seed. "Should" instead of a promise, because he never saw it work.

**Voice: the maker** · V24 · `p-glasshouse-2` "The bridge, half done" · Glasshouse Gardens · "The little bridge over the glasshouse stream is for the hedgehogs. Finish it before winter." *(A pause. Then older, slower, a little shaky:)* "Next winter, then."

Changed: as with V08, the page shows his drawing of the bridge with its middle missing, and he reads only the two notes in the margin. Record the second note as its own take, so the pause and the change in his voice can be set in the game.

**Voice: the maker** · V25 · `p-observatory-1` "The Star Lens" · Observatory Hill · "Vega, the Keeper of this hill, helped me grind the Star Lens. Two winters, and most of my patience. The lens takes the morning sun and puts all that light on one bright point, and with the Heart Seed (the tin of seeds Fern keeps in the Glasshouse Gardens) tipped into the fountain, that should wake the whole island at once. I've worked out everything except when."

Changed: contractions, a grumble about the work, and the same two winters Vega mentions in scene 47.

**Voice: the maker** · V26 · `p-observatory-2` "No lights tonight" · Observatory Hill · "No lights on the mainland again tonight. The fog's lying over the whole coast like snow. One island at a time, then. That's how this will have to go."

Changed: the colon is gone and the contractions are in.

**Voice: the maker** · V27 · `p-spireHeights-1` "Things I did not finish" · Spire Heights · "Things I didn't finish. The little bridge to the glasshouses. The lifts on the Spire. Nesting boxes for the swallows. The old causeway, the road across the bay to the mainland, sunk under the water. A proper goodbye to the Keepers. I'm leaving the lot to you, little one. No hurry."

Changed: the title is read as he'd say it, and "Take your time. There is no hurry any more." is down to two words.

**Voice: the maker** · V28 · `p-spireHeights-2` "The causeway" · Spire Heights · "From the top of the Spire you can just make out the old causeway, the stone road that used to run across the bay, lying under the water now. When the Heart Seed and the Star Lens wake the island, the causeway should come up again. The road runs straight to my workshop door on the mainland, and on past the workshop to places I never got round to seeing."

Changed: "Where the road leads after that, I never got to see" now names his workshop, since the intro shows it is on the mainland past the causeway. This sets up the Great Bloom's last shot (the workshop window) without saying anything new. "You will." is gone from the end.

## The Great Bloom: his last message

**Voice: the maker** · V29 · `p-bloom` "His last page" · in the lid of the Heart Seed tin (scene 53) · "If this has found you, the island's blooming. The bees are back, and the frogs in the ponds, and the swallows up on the Spire. I built you to help the place grow back gently, at its own pace, and you did. Did the sparrow ever come back to drink at the fountain? I hope so. There's more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends."

Changed: "with the land and never against it" and "None of this was ever for us. Every bit of it was for them." were mirrored pairs saying the theme out loud. In their place he asks after the sparrow from the intro. "Take your friends" stays, because Pylon quotes it.

---

# The Keepers' observations

When Bloombot stands near an awake Keeper who has nothing to ask, the Keeper sometimes says what they see, by the time of day and the weather. The owner chose the lines marked in #1086 on 21 Dec 2026; the rest were already in the game. Each one is true on screen when it plays.

| Keeper | When | Line |
|---|---|---|
| Pylon | day | I used to pass messages down the wire all day. Now I mostly listen to it hum. |
| Pylon | night | When the lights come on, I like to imagine each one is somebody saying hello. |
| Pylon | rain | Hear that hum between the drops? That's the longest wire singing. |
| Pylon | snow | Snow! Mind the steps, they get slippery. |
| Tally | day | I counted the pears on the stall this morning. Forty-one. Then I lost count, and I didn't mind. |
| Tally | night | Market's shut. I still check the stalls twice, out of habit. |
| Tally | rain | The awning's full of water. Stand on this side with me. |
| Tally | snow | Two sets of tracks by the stalls. Mine and a very small customer's. |
| Tide | day | Tide's going out. |
| Tide | night | Listen. You can hear the lock from here. |
| Tide | rain | Rain on the sea. Can't tell where one stops. |
| Tide | snow | Never seen snow on the sand before. ...Nor have the crabs. |
| Moss | day | There's a root under my foot. Every year I have to stand a little further over. |
| Moss | night | Sometimes I put my ear to the bark. Little feet, all the way up. |
| Moss | rain | Wait here a moment. That smell only comes out when the earth gets wet. |
| Moss | snow | Under all that white, the moss is still green. |
| Sluice | day | A leaf made it all the way through the sluice. I went round to see it come out. |
| Sluice | night | I can tell how full the basin is by the sound. Almost. |
| Sluice | rain | Rain! Sorry. I always get excited. It's going into the basin, look. |
| Sluice | snow | I keep a little gap in the ice. The water needs to breathe too. |
| Tock | day | See that shadow by the tower? It's half past something. I've stopped minding which half. |
| Tock | night | A cricket's keeping time out there. I'm letting it take my shift. |
| Tock | rain | Listen. The rain keeps changing the beat. |
| Tock | snow | The snow's muffled the bell. I quite like the softer chime. |
| Gable | day | I've fixed six roofs this week. The seventh can wait till it stops raining. ...It hasn't rained. |
| Gable | night | I can see every roof I've fixed from up here. And two I haven't. |
| Gable | rain | I know which roof slate is loose now. Hear that little plink? |
| Gable | snow | You can see every little footprint that crossed the roof last night. |
| Fern | day | I turn the pots a little every morning, so the seedlings don't all lean one way. |
| Fern | night | I leave the glasshouse door open a crack at night. It's warmer in there than you'd think. |
| Fern | rain | I opened the roof a crack. The ferns can have a shower. |
| Fern | snow | Snow on the roof panes. The ferns don't know what to make of it. |
| Vega | day | The sky's too bright to see anything. I'm looking anyway. |
| Vega | night | There's a little patch of sky I always come back to. Want to see? |
| Vega | rain | Clouds all the way across. We could watch the drops race down the lens instead. |
| Vega | snow | For a second I thought the stars were coming down. |
| Atlas | day | There are two hundred and twelve steps down to the bay. I counted them again this morning. Two hundred and eleven. |
| Atlas | night | The dark makes the island sound bigger, doesn't it? |
| Atlas | rain | The steps down to the bay have turned into a hundred little waterfalls. |
| Atlas | snow | I used to clear the whole stair. Now I leave one side for footprints. |

# Decided by the owner (7 Dec 2026)

1. **The maker's notes on things in the park** stay as drafted: a tag on the fountain, a note on the workbench, a label on the shed door (section 4 and scene 6).
2. **Where the boat came from** is named in the intro. Panel 3 shows the maker's workshop on the mainland, past the causeway, and panel 4 the boat leaving its slipway. The Great Bloom calls back to it: when the causeway rises, the camera follows it to that same workshop window.
3. **What the Keepers call him:** "the maker", as the journal does. Mostly they just say "he".
4. **Ring-opening scenes 23, 38 and 39** are spoken by whichever Keeper Bloombot woke first, as drafted. In the second pass each of the four has their own lines.
5. **Voices:** text lines only, no recording. Each Keeper has a short voice sound that plays as each of their lines appears (see "Keepers' voice sounds" near the top).
6. **The maker has a voice**, made with ElevenLabs. He narrates the intro, and reads every journal page aloud when it's found, his last page included. These are the only recorded lines in the game.
7. **Written pages match the voice.** Each page's text in the game takes the spoken wording, so the page, the voice and the subtitles are always the same words. `journal.ts` changes in wave 3, when the scenes are built.
8. **His four notes in the park are voiced too** (V30–V33), so anything in his handwriting sounds the same: 33 recordings, about 12 minutes after the fourth pass.
9. **The second pass** (owner's instruction, 7 Dec): every line goes through the four writing checks before anything is recorded. The Keepers talk like people, the maker talks like a real man, Bloombot still never speaks, and a line already in the game changes too when a check says so.
10. **The third pass** (owner's instruction, 7 Dec): a first-time player who knows nothing about the game must always understand what is being said, what it refers to, and what to do, and this wins over the four checks where they disagree. Short sentences are kept only when a new player knows exactly what they mean. Keepers say who they are, and say what they want, how many, where to find it and why, even when the card repeats it. The maker's pages and notes, and the why lines, follow the same rule.
11. **The fourth pass** (owner's instruction, 7 Dec): the waking mechanic stays (5 of any one material from the backpack), and every line says it plainly: each sleepy Keeper asks for five of the same thing from the backpack with real examples, and their first awake line names what was handed over with `{gift}`. Then every line of the script is read as a brand-new player, and any count, item, place, building, person or action a newcomer couldn't name from what's on screen is explained where it's said.

**From the first-hour audit (#974):** its gaps are folded into section 4, scene 4a (Tide talks in their sleep), scene 6 (the player wakes the fountain, with the messages spaced out), and each Keeper's meeting (a sleepy reason for the five things, a line tying them to the maker, and animal-first asks for Tally and Tide).

---

# Lines the game has now

Still in the game word for word (marked ° above): the first hint at the jetty, the fountain's "has everything now" line, the "Water returns!" hedge toast and the guide's prune line, the card's "Another robot like Bloombot is asleep on the other side", and the Great Bloom goal card. The ° marks in section 4's "Today" column quote today's game. They aren't new lines.

Every other line the game has now for these moments is replaced by the second and third passes. Wave 3 swaps these in `src/data/keepers.ts`, `src/data/oldcity.ts` and `src/data/journal.ts`:

| Scene | Who | In the game now |
|---|---|---|
| 7 | Pylon | I passed on the mast's orders all day long. Pump more. Dig deeper. I never once asked why. |
| 8 | Pylon | The tram stop is green! Nobody ordered that. It just grew. |
| 9 | Pylon | The mast is humming again, but not with orders. Listen: wind, gulls, the weather coming in. |
| 10 | Pylon | I used to tell things what to do. Now I listen, and pass on what I hear. · Thank you, friend. Here, this was the stop's old sign. |
| 11 | Tally | Tally, keeper of the Old Market. Everything here had a price. · Water by the jar, soil by the sack. When we ran out, we bought more from further away. |
| 12 | Tally | You brought the square back and didn't charge me a thing. That doesn't add up. I like it. |
| 13 | Tally | I've opened a new column in my ledger: what we give back. It's filling up nicely. · Here's something useful. Bring me 3 of anything, and I'll give you 1 of what you need. |
| 14 | Tally | No charge, ever, for a friend. Write that down. Actually, I already have. · Take the market scales. They never weighed anything fairly. You will. |
| 15 | Tide | Tide, keeper of Saltwind Beach. I kept the Sea Lock. · We held the sea out and pumped the sweet water inland. The beach grew wide, and quiet. |
| 16 | Tide | A crab walked over my foot this morning. I had forgotten they did that. |
| 17 | Tide | This time the lock lets the water come and go. In, and out. As it likes. · The canals are full and the bridge is up. Cross it to reach the square with the big clock. |
| 18 | Tide | Sit with me a while. The sea does the talking. · Friends don't need much more than that. Take the bell. |
| 19 | Moss | Moss, keeper of Elder Grove. Mm. Good morning. · I trimmed the grove back every year to make room. The room filled with nothing. |
| 20 | Moss | The stumps are sprouting. I did nothing but wait. Was that all they wanted? · Bring 20 Seeds and 40 Greens to the big old tree to wake it. |
| 21 | Moss | I will not cut anything any more. I will water, and talk to the tree, and wait. |
| 22 | Moss | You are like the tree. Patient. Come and sit in the shade whenever you like. · Take this lamp. It is shaped like an acorn. Mm. |
| 24 | page | V17, `p-cistern-1` |
| 25 | Sluice | Sluice, keeper of Cistern Basin. Is that rain? There's never any rain. · Every pipe I kept ran one way: out of the ground. I drained the basin dry. I was told to. · The valves are seized. 12 Gears, please, from the square with the big clock. Sorry. Please. |
| 26 | Sluice | Rain fell on the spillway and the water ran back into the basin. Back! I didn't know water could do that. · Bring 30 Clay and 15 Copper to the old cistern to wake it. |
| 27 | Sluice | Now it runs down, and comes back with the rain. Round and round. I only keep the way clear. |
| 28 | Sluice | I worry less with you around. The water knows its way. So do you. · Take the old jug. A jug should be full, and now this one can be. |
| 29 | Tock | Tock, keeper of Clock Plaza. You're late. The clock stopped at twenty past four. · I kept the whole city running to the minute, faster every year. Nobody stopped to look up. · The clock face is shattered. 12 Glass, please. The old market stalls have it. |
| 30 | Tock | A flower opened in the plaza today and took all morning about it. I watched the whole thing. · Bring 30 Gears and 15 Glass to the clock tower to wake it. |
| 31 | Tock | The clock runs again, but I've set it by the sun and the seasons. No more hurrying. · And your drones and Cultivators work faster now. |
| 32 | Tock | Time with a friend never runs short. I've checked. Take as long as you like. · Here, the cuckoo clock. It's always a little late. I like that now. |
| 33 | Gable | Gable, keeper of The Terraces! Mind the edge. · We built over every roof and forced the gardens with heaters, winter and summer. The roofs never rested. · The roof beds need clay. 15 Clay, please, from the dry basin by the water. |
| 34 | Gable | Birds! Look at them! I didn't build them anything, they just... moved in. · Bring 30 Sunstone and 15 Gears to the core on the roof to wake it. |
| 35 | Gable | Half the roofs for beans, half left wild for the birds. The sun does the heating. · Your batteries hold twice as much now. |
| 36 | Gable | Best view in the city, and the best company. Come up any time, friend. · Take the weathercock. It always knows where the wind is going. |
| 41 | Fern | Fern, keeper of the Glasshouse Gardens. Hello. Sorry. Hello. · I kept every plant under glass, safe from the weather and the bugs. Safe from everything. · The heaters need light. 15 Sunstone, please. It glints on the beach and up on the roofs. |
| 42 | Fern | A bee got in through a broken pane, and the tomatoes set fruit. I didn't know they needed it. · Bring 40 Glass, 40 Seeds and 20 Clay to the big greenhouse to wake it. |
| 43 | Fern | I open the panes every morning now. The bees come in, and the plants go out. |
| 44 | Fern | You're the first friend I've had who isn't a plant. I'm glad it's you. · This terrarium is for you. Leave the lid off. |
| 45 | Vega | Vega, keeper of Observatory Hill. · I spent years searching the sky for somewhere better. I never looked at what was under my feet. · The telescope needs lenses. 20 Glass, please. The old market stalls have it. |
| 46 | Vega | There are glow-worms in the grass up here. I never noticed. I was always looking up. · Bring 40 Sunstone, 30 Copper and 20 Gears to the observatory dome to wake it. |
| 47 | Vega | The telescope points down the hill now as often as up. There is plenty to see. |
| 48 | Vega | Of everything I charted, the best thing I found was here. You, and this hill. · Take the orrery. It shows where we are. Here is enough. |
| 49 | Atlas | Atlas, keeper of Spire Heights. I ran the lifts. · We built higher every year because the ground was used up. I carried all of it, floor by floor. · The planters on the terraces are bare. 20 Clay, please, from the dry basin by the water. |
| 50 | Atlas | The square is green, and I didn't have to lift a thing. The ground did it by itself. · Bring 40 Glass, 30 Gears and 20 Sunstone to the solar spire to wake it. |
| 51 | Atlas | The lifts run on sunlight now, and the top floors belong to the swallows. I carry less. I like it. · Every lift runs again. Step into one to ride right to the top. |
| 52 | Atlas | I held up a city for years. Turns out a bench is better. Sit with me, friend. · Take the old lift dial. I won't be needing it. |
| pages | the maker | V09, V12, V14, V15, V17, V18, V19, V20, V21, V23, V25, V26 and V27 were word for word in the first draft. All of them change in the second pass. |

---

# The four checks

The owner asked for this pass on 7 Dec 2026, before any recording. Every scene line, every page and note of the maker's, the why lines, the captions and the card text went through all four. Counts are from a script run over the file, before (the first draft, commit 88d978c8) and after.

## Check 1: the anti-slop rules

Line by line against the anti-slop writing rules. The draft had no banned words in lines anyone reads. The real problems were rhythm and threes. The maker's intro opened on three even sentences ("There was a city on this island once. It ran all day and all night. And it took more than the island could give."), and many Keeper lines were built the same way, as two short sentences and a turn.

- Before: "I passed on the mast's orders all day long. Pump more. Dig deeper. I never once asked why." After: "Doesn't matter! All day I passed the mast's orders down the street. Pump more, dig deeper. Never once asked why."
- Before (V08): "Bloombot. The last one. This one listens." After: "Bloombot, the last one I'll build. Small enough to fit in the boat, and a good listener."
- "In the end" (a banned transition) left V03. "Beacon" left the stage directions in scene 6.

## Check 2: the tells guide

The guide's two questions were asked of each line: would a person say this aloud, and with the name covered, could only this Keeper have said it? Each Keeper now has a note on how they talk, at the top of their section. The changes, by tell:

- **A quotable line closing every exchange.** The first draft had about 25. Tally: "That doesn't add up. I like it." Vega: "Here is enough." Tide: "Friends don't need much more than that." Most now stop on something ordinary: a count, a job, an aside. Tally's scales line went from "They never weighed anything fairly. You will." to "They've weighed light since the day they came, three grams at least, and I never once said."
- **"It isn't X. It's Y." and mirrored pairs.** Gone from everything a player reads. Before (V17): "I do not think the fog was angry. I think the land was tired." After: "The ground's worn out, I think. Can you blame it?" Before (V29): "None of this was ever for us. Every bit of it was for them." After: "Did that sparrow ever come back? I hope so." Before (Gable): "Half the roofs for beans, half left wild for the birds." After: "Beans on this side, and that side's for whoever turns up. Mostly pigeons so far."
- **Saying the feeling out loud.** Moss's "I will not cut anything any more" became "I've put the shears in the pond. Don't let me fish them out."
- **Characters explaining the game.** Every amount and every bonus moved out of the Keepers' mouths and onto a **Card** line. Before: "Bring 20 Copper and 10 Scrap to the mast to wake it." After, Pylon: "Right, the mast next. The junction box at the bottom's dead, so the mast wants power before anything." The card gives the numbers.
- **Vague words.** "Somebody" and "someone" are down to the places where nobody knows who: Vega half asleep, and Tock's "Somebody has to". Tock's "somebody wanted it faster" is now the mast. Tide's sleep-talk blames Sluice by name.
- **Small talk, being wrong, people off screen.** New: Tally's nine jars of water the maker never paid for, Vega not knowing where glass comes from, Pylon's sign that says "Mast Ro", Gable's knees, Tide warning that Tock shouts, Vega watching Tally through the telescope.
- **Replies that listen.** Every reply still gets its own answer and its own later line. Where the scene carries on after a reply, the Keeper changes the subject the way a person would ("Right, a job.", "Um.", "Now.") rather than with a line that ignores the reply.
- **Punctuation.** The first draft had no exclamation marks for eight of the Keepers and no questions for two. All ten now use questions and pauses, Fern uses brackets for asides, and nobody reads a semicolon or an em dash anywhere.
- **Text that isn't dialogue.** Cards, toasts and captions are whole plain sentences. Before: "Pulls water out of the air for dry ground." After: "A Water Condenser pulls water out of the air." Before: "One of the maker's little helpers." After: "The maker built this little drone to help in the park."
- **The maker as a man, not a narrator.** Before (V04): "The morning tide will carry you over, little one. I have tucked a note under your arm." After: "The morning tide'll carry you over. There's a note under your arm. Don't go losing that." He jokes at his own expense (V15, "with mixed results"), grumbles (V25, "most of my patience"), and adds to Moss's list (V16, "eat breakfast").

## Check 3: the whole script as a set

Sentence lengths per speaker. "Lines" counts each Keeper line, reply answer and later line once. Sentences split at full stops, question marks and exclamation marks.

| Who | Lines | Sentences | 1–4 words | 5–9 | 10–19 | 20+ | Longest | Average | ? | ! | ... | ( ) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| The maker, before | 33 | 122 | 32 | 43 | 46 | 1 | 20 | 8.6 | 0 | 0 | 0 | 0 |
| The maker, after | 33 | 125 | 39 | 41 | 38 | 7 | 31 | 8.6 | 4 | 2 | 2 | 0 |
| Pylon, before | 22 | 62 | 29 | 27 | 6 | 0 | 18 | 5.4 | 4 | 9 | 5 | 0 |
| Pylon, after | 25 | 84 | 51 | 24 | 5 | 4 | 27 | 5.3 | 14 | 18 | 12 | 0 |
| Tally, before | 18 | 50 | 21 | 19 | 9 | 1 | 24 | 6.2 | 2 | 0 | 4 | 0 |
| Tally, after | 23 | 77 | 45 | 19 | 12 | 1 | 26 | 5.2 | 4 | 0 | 10 | 0 |
| Tide, before | 21 | 48 | 21 | 20 | 7 | 0 | 15 | 5.6 | 2 | 0 | 9 | 0 |
| Tide, after | 25 | 63 | 49 | 13 | 0 | 1 | 39 | 3.8 | 1 | 0 | 21 | 0 |
| Moss, before | 18 | 45 | 24 | 14 | 7 | 0 | 14 | 4.6 | 3 | 0 | 4 | 0 |
| Moss, after | 23 | 76 | 48 | 25 | 2 | 1 | 30 | 4.4 | 6 | 3 | 12 | 0 |
| Sluice, before | 21 | 60 | 35 | 16 | 9 | 0 | 14 | 5.0 | 4 | 1 | 7 | 0 |
| Sluice, after | 18 | 66 | 44 | 15 | 5 | 2 | 38 | 4.8 | 10 | 5 | 14 | 0 |
| Tock, before | 17 | 43 | 22 | 16 | 5 | 0 | 14 | 5.1 | 0 | 0 | 5 | 0 |
| Tock, after | 15 | 52 | 35 | 10 | 4 | 3 | 24 | 5.2 | 1 | 1 | 7 | 0 |
| Gable, before | 17 | 37 | 15 | 16 | 6 | 0 | 15 | 5.8 | 2 | 3 | 4 | 0 |
| Gable, after | 15 | 42 | 19 | 17 | 4 | 2 | 32 | 6.3 | 3 | 10 | 5 | 0 |
| Fern, before | 18 | 46 | 19 | 19 | 8 | 0 | 15 | 5.7 | 0 | 1 | 5 | 0 |
| Fern, after | 17 | 61 | 37 | 15 | 7 | 2 | 25 | 4.9 | 6 | 2 | 13 | 4 |
| Vega, before | 18 | 41 | 13 | 24 | 4 | 0 | 15 | 5.9 | 3 | 0 | 4 | 0 |
| Vega, after | 16 | 54 | 27 | 23 | 3 | 1 | 27 | 5.2 | 8 | 1 | 8 | 0 |
| Atlas, before | 18 | 40 | 17 | 15 | 8 | 0 | 17 | 6.3 | 1 | 0 | 4 | 0 |
| Atlas, after | 16 | 41 | 25 | 15 | 0 | 1 | 38 | 5.1 | 2 | 0 | 8 | 0 |

In the first draft nobody but Tally ever went past 18 words, so every Keeper had the same short, even rhythm. Now every speaker has at least one long sentence (Atlas's 38-word sentence about carrying the city, Tide's 39-word sentence about the beach), sitting against one- and two-word lines. The short end grew too, because "Mm.", "Ha!", "Right." and "Hello." now count as lines.

Other counts, across everything a player reads or hears:

| Count | Before | After |
|---|---|---|
| "it" (it, it's, it'll, it'd) | 93 | 56 |
| Semicolons | 2 | 0 |
| Em dashes | 0 | 0 |
| Contractions | 127 | 257 |
| Forms left uncontracted | 27 | 6 (all where a contraction can't go, like "There it is.") |
| Lines that end on a quotable turn | about 25 | 2 that land with weight, kept on purpose (V19 "Then nobody did." and Atlas's "Not once."). The rest end on jokes or ordinary remarks. |
| Lines that say the moral out loud | about 20 | 3 (V17, V22, V29, each in the maker's own words) |
| Lists of three as a drumroll | about 14 | 0. Four lists of three or more stay where they name the actual unlocks (Sluice's, Tock's, Gable's and Fern's plans) |

Openers and closers, per Keeper and across Keepers:

- **Meeting openers.** Before, all ten opened "Name, keeper of Place." Now five open on something else and give the name after: Tally counts the five things ("Five of these. Who's paying?"), Sluice hears rain, Tock says "You're late.", Gable says "Mind the edge!", and Vega asks if it's day.
- **The line tying them to the maker.** Before, eight of ten said "He said..." or "He told me...". Now each is different ("He owed me for nine jars of water", "He drew you on the back of my pipe map", "Smaller than he said").
- **Patch scene closers.** Before, all ten read out the delivery with its numbers ("Bring 20 Seeds and 40 Greens to the big old tree to wake it."). Now one Keeper says "the mast next". The rest bring up the landmark their own way: Tally's dry drinking fountain, Moss wondering if the tree's had breakfast, Gable's knees, Fern's bracketed aside, Vega unsure whether the dome turns.
- **Friends scene openers.** Before, nine of ten opened on what the friendship meant ("Time with a friend never runs short."). Now each reacts to the gift in their own way: Pylon can't believe it, Tally asks what they owe, Tock says "You're early. Good.", Vega puts it on the list.
- **Keepsake lines.** Before, seven of ten said "Take the X." Now two say "Have the X", and the rest are all different. Sluice and Atlas hand theirs over without a word about it.
- **Refrains.** A phrase used by three or more Keepers: before, "the day I woke" (six Keepers) and "five of anything" (eight). Now "five of anything" stays only with Pylon and Sluice, and "the day I woke" only with Pylon. Phrases still shared by three Keepers sit in the ring-opening scenes, where only one Keeper's version ever plays.
- **Scene endings in a row.** No three Keeper scenes in a row end on the same kind of line. Patch and landmark scenes end on a card, and friends scenes end on Bloombot. Within each kind, the last spoken line differs from Keeper to Keeper: a joke, a job, a question or an aside.

## Check 4: the owner's slop rules

The whole file was searched for the banned words and phrases (delve, tapestry, testament, beacon, ultimately, a stark contrast, in the end and the rest). Two were found, "beacon" (scene 6) and "in the end" (V03), and both are gone. There's no "not just X, but Y" anywhere, and no adjective-and-noun pairs set up as twins. Contractions are 98% of the places one could go (257 of 263). Sentence lengths are in the table above. People trail off (the "..." column) and start with And, But, So, Right and Um.

## What didn't change

The first page's facts, every name and region, every trigger, the reply choices and their later lines (reworded, same callbacks), the owner's decisions 1 to 8, the Keeper voice sounds and the recording plan. The ° lines still in the game and the ones replaced are listed in "Lines the game has now".

---

# The third pass: a new player always understands

The owner read the second pass on 7 Dec 2026 and stopped at Tally's first line, "Five of these." Five of what? A new player can see the market but has no idea what the game's mechanics are, so a line like that tells them nothing. The owner's rule, which wins over the four checks wherever they disagree: **a first-time player who knows nothing about the game must always understand what is being said, what it refers to, and what to do.**

Every line was read again as someone who has never played. After each scene: do they know who this is, what this person wants, and what to do next? Where the answer was no, the line was rewritten.

## What changed

**Short sentences.** Every sentence of one to four words was looked at again. A short one stayed only where a new player knows exactly what it means from what's on screen ("Oh.", "Hello.", "Thirty-two butterflies.", "Thank you."). The rest were expanded into whole sentences that name the thing.

| Who | Before | After |
|---|---|---|
| The maker | 39 | 28 |
| Pylon | 51 | 37 |
| Tally | 45 | 23 |
| Tide | 49 | 17 |
| Moss | 48 | 33 |
| Sluice | 44 | 40 |
| Tock | 35 | 32 |
| Gable | 19 | 17 |
| Fern | 37 | 30 |
| Vega | 27 | 20 |
| Atlas | 25 | 13 |
| **All** | **419** | **290** |

That's 129 fewer short sentences. The number of sentences of 10 to 19 words went from 80 to 164. Most of the 290 that are left are reactions (Sluice's "Oh!", Pylon's "Ha, thanks!"), the sleepy half-words of a Keeper being stirred, which now always include "five of anything", and Tock's clipped orders, which come straight after a full sentence saying what Tock wants.

**Meetings.** Every Keeper now says their name and what they look after in their first line, in their own voice: "I'm Tally, the Keeper of the Old Market. I keep the market's account books." The second-pass version was "Five of these. Who's paying? ...Tally. Old Market. I keep the books here. Kept. I kept the books.", which leaves a new player asking five of what, and which books.

**Asks.** Every ask says what, how many, where to find it and why, out loud, even though the card shows the amounts too. The rule "numbers don't go in anyone's mouth" is gone. Before (Tally): "The stalls want mending. Not for selling. The sparrows used to nest under the awnings and I'd like them back... don't tell anyone. I'll put the timber on your account." After: "Now, the market stalls are falling apart, and I'd like them mended. It's not for selling. Sparrows used to nest under the stall roofs and I'd like them back... don't tell anyone. I need 10 Timber, and the driftwood on the beach will do. I'll write it in my book as something I owe you."

**Gifts of plans.** Every Keeper who hands over plans says what they let Bloombot build. Before (Tide): "These." After: "These are for you. Plans for wind turbines. They make power on windy days, and nowhere on the island gets the wind like this beach. And chests, to keep your things in."

**Landmarks.** Every landmark ask names the landmark, says what it is, what to bring and what must be built first. Before (Tock): "The clockwork up in the tower's rusted solid, you know. Drones could clean it out, a Drone Hub's worth. Don't dawdle." After: "Next, the Clock Tower. Bring 30 Gears and 15 Glass to wake it. But the clockwork inside has rusted solid, and only drones can clean it, so build a Drone Hub near the tower first. Don't dawdle."

**Nothing points at something unseen.** "These", "it", "the books", "the column" and the like now follow the thing they mean. Tally's book is "my account book", the maker's page says "Tally's account book", Sluice's map is "my map of the city's pipes", and Vega's orrery is "this little brass model of the sky". The count of "it" went up (56 to 134) because longer sentences use it for something named a few words earlier, as in "the fountain... and it will show you a list".

**Stirred lines.** Each sleepy Keeper now mumbles "five of anything" (or "five of something", "five things, all the same") before the how-to sentence. Check 3 had cut that phrase down to two Keepers as a refrain. It's back for all ten on purpose: it is the clearest way to say what the Keeper needs, and it's the moment a new player is most likely to be lost.

**Sluice's jug and Atlas's dial** were handed over in silence. Each now comes with one line saying what it is.

## The maker

**The intro.** Each line now says plainly where we are and what's happening. Before (V01): "See that island? There used to be a city there. The city ran all night, every night, and drank the ground dry." After: "See that island? There used to be a city there, and it ran all night, every night, pumping water up out of the ground until the ground had none left." Before (V06): "Little one? Wake up. You're there." After: "Little one? Wake up. You've reached the island."

**The first page** (V07) was the owner's own example. Before: "There's an old fountain in the middle with broken pipes, so bring whatever you can dig out of the rubble... the fountain will show you what else it needs." How? After: "Start by digging through the piles of rubble you find (there's one right in front of you) and keep what you dig up. Then walk up to the fountain and look at it closely, and it will show you a list of everything it needs. The fountain also needs the dead ground around it brought back to life. You'll learn how to do that once you're up there." The page is now about 140 words, about a minute read aloud, and shot E of the intro is 60 seconds to match.

**His notes in the park** (V30–V33) each say what the thing is before what it needs. Before (V30): "Fountain. She wants scrap for her pipes and seeds for the beds round the rim." After: "This is the park's fountain, and it's been dry for years. To mend it, bring Scrap for the broken pipes and Seeds for the flower beds round the rim." V31 now says who the Keepers are: "robots who used to look after this city, one for each part of it".

**Pages.** V11, V12, V18 and V24 had a fragment or a word a new reader couldn't place ("Water by the jar, shade by the hour.", "the ledger", "one that runs back", "For the hedgehogs."). Each is now a whole sentence that names its thing.

The maker's lines are now about 1,290 words, roughly 10 minutes to record (they were about 1,080 words and 8½ minutes).

## What didn't change

The owner's decisions 1 to 9, every name, region, trigger and amount, the reply choices and their callbacks, Bloombot never speaking, the ° lines still in the game, and the human voice from the second pass. Keepers still trail off, start again and talk about things that aren't the job, but each sentence now lands before it wanders.

---

# The fourth pass: the five things, and every line read as a new player

The owner's note on the third pass was "WHAT ARE THE FIVE THINGS". The owner kept the mechanic: a sleeping Keeper wakes when Bloombot hands over 5 of any one material from its backpack (the game takes whichever material Bloombot carries most of, never a meal). The script now says that plainly, and then the whole script was read again for the same kind of gap.

## The five things

**The ten sleepy lines** say the whole ask in each Keeper's own sleepy voice: five of the same thing, from the backpack, with two real examples. Before (Tally): "…stock's low… the market's low on everything… five of any one thing would do… a few bits of scrap…" After: "…stock's low… the market's low on everything… five of the same thing from your backpack, that's my price… five Scrap, say, or five Seeds… any one kind…"

**The first awake line** names what was handed over, with the new `{gift}` placeholder (defined in "How to read a scene", with the wording for each material). Before (Tally): "Five things, handed over just like that?" After: "Five {gift}, handed over just like that?", which the game shows as "Five pieces of Scrap, handed over just like that?" or "Five Seeds, handed over just like that?".

**The game's own help** for this moment says it the same way: the how-to sentence after the sleepy line, the toast when Bloombot doesn't have enough, and the prompt beside a stirring Keeper (section 4, "Stirring a Keeper"). Each now says "5 of the same thing from your backpack, like 5 Scrap or 5 Seeds".

## Every line, read as a new player

Three fresh readers, who had not written any of it, went through the whole script in play order as someone who has never played. Each flagged any count, item, material, place, building, person or action a new player couldn't name from what's on screen or what an earlier scene told them. They flagged about 120 lines between them. Where a fix needed a fact (where a material is dug, which way a region lies, how a works is done), the fact was checked in the game's data first. 113 lines were rewritten and two hints added. What kept failing, with an example of each:

- **Keepers never asked for their patch.** Nine of the ten patch scenes play when the Keeper's patch turns green, but only Tally ever asked for it. Every Keeper now asks, in their own voice, straight after handing over their plans. Tide: "...And the boardwalk out to the lock. It's all dead and dry. Pulse it green for me, would you. So the beach can be walked again."
- **Materials with no source.** Copper, Timber, Glass, Sand, Clay, Gears, Sunstone and Greens were asked for without saying where they come from. Each ask now says where. Before (Sluice): "You'll find Gears in Clock Plaza, the square with the big clock... if Tock lets you." After: "Gears are little metal cogs, and you can dig them out of the glinting piles in Clock Plaza, the square with the big clock, east past the Old Market."
- **Works with no how.** "Power the winch first", "Drones from a Drone Hub must free the clockwork first", "Gardener drones must wash the lift gear first". Each now says what the thing is and how to do it. Before (Atlas): "its lift gear is caked in dust, and gardener drones would have to wash it clean first." After: "Build a Drone Hub near the Spire and give its drones the Gardener job, the one where they carry water. They'll wash the gear clean."
- **Places named before they're explained.** The canal, the roofs, the towers, the skybridge, the observatory and the causeway now come with what they are and which way they lie. Ring 2 and ring 3 now open with a hint saying how to climb and how to glide, like the hover hint ring 2 already had.
- **Keepers named on pages found before meeting them.** A journal page can be found before its Keeper is woken, so every page that names a Keeper now says who they are. Before (V18): "Sluice drew me a map of every pipe under the city". After: "Sluice, the Keeper who looks after this basin, drew me a map of every pipe under the city".
- **"The maker" never introduced.** Everyone calls him the maker, but he never said so. V03 now does: "The robots here always called me the maker, because I built them and mended them."
- **Keys and screens.** The map, the snack key, the pulse cards and the Charger are now named with their key or what they are. Where the maker's words show a key, he says "the button" aloud and the page shows the player's own key.

The game's data was checked for: where each material is dug (`src/data/salvage.ts`), the regions' directions (`src/data/oldcity.ts`), how the Spire's works are done (`src/data/works.ts`), the Nimble hands upgrade (`src/data/bloombot.ts`) and how a Keeper wakes (`src/gameplay/KeeperSystem.ts`).

## What didn't change

The owner's decisions 1 to 10, every name, region, trigger and amount, the reply choices and their callbacks, Bloombot never speaking, and each Keeper's voice.

*Drafted 7 Dec 2026 for #973. Second, third and fourth passes the same day. Script lines not approved yet: the owner approves them in the doc's comments.*
