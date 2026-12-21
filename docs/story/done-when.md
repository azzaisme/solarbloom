# The story epic's Done-when check (#971, checked in #985)

Checked on `e-story` plus the #985 branch (`claude/story-review-50779b`), 21 Dec 2026. Each line of #971's "Done when" has a status, the evidence for it, and what's still missing. The e2e checks are run with `node tests/e2e/run.mjs topic:<topic>`. Their shots go to `docs/review/e2e/<topic>/`, and the ones worth keeping are copied to `docs/review/story-985/`.

## The runs (21 Dec 2026)

- Every story e2e topic, in one run: `intro`, `first-page`, `story`, `story-main`, `story-ring2`, `story-bloom`, `story-notes`, `story-sound`, `story-saves`, `story-scenes`, `story-scenes-deck`, `story-first-hour` and the ten `story-keepers-*` topics. 121 of 132 passed. The 11 that failed came from two faults in the tests, both fixed and rerun green. The new quit-mid-scene check reloaded the title screen's address, so it timed out, and the four checks after it in `story-scenes` and `story-scenes-deck` found no game. The first-green sparrow check looked for the bird in the same tick as the pulse.
- The rerun: `story-scenes` 13 of 13, `story-scenes-deck` 11 of 11, `story-first-hour` 5 of 5 and `story-keepers-cistern` 4 of 4. The cistern run includes the spillway rain check, which was added after the first run had loaded that topic.
- `story-985-lines`, the shot of each line #985 put in the game, where it lands: 17 of 17. `region-gates`, where the goal card now shows Pylon's card while the junction box is dark: all passed.
- tsc: clean. `npx vitest run` (the quick suite): passes. While the machine was busy, three slow tests timed out at 5 s (`keeper-seat`, `water-life`, `water-seams`) and passed when run alone. The PR has the final run.

| Done when | Status | Evidence | Missing |
|---|---|---|---|
| The maker's first page is read at the jetty, before Bloombot leaves the beach, and what it says matches where Bloombot is standing and where it is sent next. | Met | e2e `first-page` (all four checks): the garden starts on the jetty, stepping off it plays the page scene there, its post offers it again, and up the beach the Journal never reopens. Unit: `story-main.test.ts` holds V07's words to the script. Shot: `story-985/first-page-at-the-jetty.jpg`. | Nothing. |
| A first-time player, watched without help, can say after ten minutes what Bloombot is doing and why, and doesn't ask what a task is for during the first hour. | Blocked on #986 | The first hour's why lines are all in now (script section 4, built in #983 and #985: the goal card, the fountain's panel, the stirring lines, the toasts, the build menu's Keeper notes) and staged where they name something (the park's animals, the sparrow on the first green, the fountain's cough, the first stars). e2e `story-first-hour` checks the staging. | The watched playtest (#986). It needs to check: after ten minutes the player can say Bloombot is mending the fountain so the park can grow and then waking the robots past the hedge; they never ask what a goal is for; they find the first glinting pile, the fountain's panel and the first Keeper without help; they read the stirring line and know to bring five of the same thing; and they understand why the hedge won't give yet. Note every question they ask, word for word. |
| A new garden opens with the intro, which can be skipped, plays once, and ends with Bloombot in the park under the player's control. | Met, except the painted panels (#979) | e2e `intro` (nine checks): every recorded line with its own subtitles on the recording's time, Enter and a held key, the pad, the held skip mid-world, reduced motion, a second garden asking first, Watch again, the Deck at 150%, and the music. Unit: `story-intro.test.ts`. Shots: `story-985/intro-*.jpg`. The intro hands over control on the jetty, not in the park: the script (scenes 2 and 3, owner-approved 7 Dec) moved the first page to the jetty, and the park is one flight of steps up from there. | The panels are placeholders until #979 paints them. Everything else about the intro was checked. |
| Every Keeper's four arc beats play as a conversation scene with both characters in frame, at the right moment in its region. | Met | e2e `story-keepers-*`, ten topics, four checks each (meeting, patch, landmark, friends): each measures the Keeper's height in frame and its distance from Bloombot, the face turned to Bloombot, the place's own shot, and every line's "things" on screen. Unit: `keeper-scenes.test.ts`, `keepers-arcs.test.ts`. Shots: `story-985/meeting-tide.jpg`, `patch-sluice.jpg`, `landmark-tally.jpg`, `friends-pylon-keepsake.jpg`. New in #985: the sea comes in at Tide's lock as he says the water can do what it likes now (`landmark-tide-sea-in.jpg`), and the rain is on the spillway as Sluice says it's going back into the basin (`patch-sluice-spillway-rain.jpg`). | Nothing. |
| The main story beats each have a scene, in order, from the first journal page to the Great Bloom. | Met | e2e `story-main`, `story-ring2`, `story-bloom` (each also plays them again from the Journal in story order). Unit: `story-main.test.ts`, `scenes.test.ts`. Shots: `story-985/main-*.jpg`, `great-bloom-*.jpg`. | Nothing. |
| At least one scene per Keeper offers a reply, and the reply is remembered. | Met | Every meeting check in `story-keepers-*` ends "and the reply is kept". e2e `story-saves`: a reply is picked, saved, comes back after a reload, and Pylon brings it up later as a friend. Unit: `story-saves.test.ts`, `keepers-friends.test.ts`. Shot: `story-985/reply.jpg`. | Nothing. |
| Every scene works with keyboard, mouse and gamepad, at every UI scale, on the Steam Deck preset, and with reduced motion on. | Met | e2e `story-scenes`: keyboard, mouse, gamepad, every interface size, reduced motion, other screen shapes. `story-scenes-deck`: Meeting Pylon on the Deck preset (1280 × 800, Deck graphics, 150%). `intro`: keyboard, pad, reduced motion, the Deck at 150%. Every scene plays through the same scene runner and box, so what Meeting Pylon proves holds for the rest. | Nothing. With reduced motion each line now appears whole at once (the owner's pick, 21 Dec), checked by `story-scenes` and the unit test in `keeper-scenes`. |
| A scene never starts in the middle of something (building, a panel open, photo mode, resting) and never leaves the game stuck: skipping, quitting and reloading mid-scene all end somewhere sensible. | Met | e2e `story-scenes`: an open panel holds a scene; new in #985, building, photo mode and sitting on a bench each hold it, named as the reason, and it plays once Bloombot is free. Skip (Esc, B, the button) ends it counted as played; reload mid-scene plays it again from the start; new in #985, quitting to the title mid-scene does the same on Continue. Unit: `scenes.test.ts` (the gate's order). | Nothing. |
| Older saves load unchanged. Arc beats they have already passed count as played, and can be replayed. | Met | e2e `story-saves`: a garden saved before the story (`tests/fixtures/pre-story/c-ring-one.json`) loads at its tier with its 16 passed moments in the Journal, none playing; new in #985, one of them (Meeting Tally) plays again from the Journal and changes nothing. Unit: `story-saves.test.ts`. | Nothing for this line. One truth-pass finding needs a decision. When a moment is watched again away from its Keeper, the camera stays on Bloombot, so the Keeper who is speaking is off screen; from the jetty, or behind a hedge, the shot is poor (`old-save-watch-again.jpg`). The camera staying with Bloombot was #977's choice, so the PR asks about it rather than changing it. |
| The full script is in the repo, approved by the owner, and the in-game text matches it. | Met | `docs/story/script.md`. #985 compared it with the game line by line: every scene line, card, page and note now matches (unit tests `keeper-scenes`, `keeper-cards`, `story-intro`, `story-main`, `maker-voice`, `keepers-friends`, `goal-reasons`, `spire-staging` read the script word for word). The first hour's lines in section 4 that weren't built are now in the game, each with a review shot where it lands (`story-985/line-*.jpg`). The truth pass built two more things from the script. While a Keeper's works wait, the goal card now shows that Keeper's landmark card, where it used to show the older works line. And from the fountain's waking until the first hedge is pruned, the gift toast, the shed and Nimble hands wait (script, "The fountain wakes"). The script took one owner pick the game already had ("dead ground"). On 21 Dec the owner approved every suggested line in #1086's batch: the Keepers' observations (the script's new table, kept word for word with the game by `script-observations`), Sluice's pump "by the basin's edge", "the Terraces", Tide's "The sea comes back into the canal below the lock, and the bridge goes up", Sprint's "This brings" line, the hedge card's "Green a third of the park…" and the build menu's Keeper notes. Each is in the game and the script. | Nothing. |
| Review shots of the intro and of each scene kind, plus e2es for the intro, a Keeper scene, a reply and a skip. tsc and the quick suite pass. | Met | Shots in `docs/review/story-985/` (listed below), taken from this branch's runs on 21 Dec, after the sync with testing. e2es: `intro`, `story-keepers-*`, `story-saves` (a reply), `story-scenes` (a skip). tsc and `npx vitest run` pass (see the runs above). | Nothing. |

## Review shots

In `docs/review/story-985/`: JPEGs from this branch's e2e runs on 21 Dec 2026.

**Scene kinds**

| Shot | What it shows |
|---|---|
| `intro-1-sea.jpg` | The boat crossing to the island |
| `intro-2-park-sparrow.jpg` | The dry park and the sparrow, with the maker's line in subtitles |
| `intro-3-jetty.jpg` | Arriving at the jetty |
| `intro-4-first-page.jpg` | The maker's first page, read on the jetty |
| `intro-5-control.jpg` | Control handed over on the jetty, the goal card up |
| `intro-panel-1.jpg` | A panel (placeholder art until #979) |
| `first-page-at-the-jetty.jpg` | Back in play by the page's post |
| `meeting-tide.jpg` | A meeting: Tide, both in frame |
| `patch-sluice.jpg`, `patch-sluice-spillway-rain.jpg` | A patch scene; the rain on the spillway as Sluice mentions it |
| `landmark-tally.jpg`, `landmark-tide-sea-in.jpg` | Landmark scenes; the sea in the lock channel as Tide speaks |
| `friends-pylon-keepsake.jpg` | Friends: Pylon's keepsake, the "MAST RO" sign |
| `reply.jpg`, `deck-reply.jpg` | A reply, at 100% and on the Deck at 150% |
| `skip-after.jpg` | Back in play after a skip, with the knack bubble that follows |
| `ui-150.jpg`, `reduced-motion.jpg` | The box at 150%; reduced motion (camera cut, no slide) |
| `main-water-returns.jpg`, `main-then-the-hedge.jpg` | Main beats: the fountain wakes, then the hedge |
| `great-bloom-ring.jpg`, `great-bloom-causeway.jpg` | The Great Bloom: the ring of Keepers, the causeway risen |
| `old-save-watch-again.jpg`, `old-save-back-after.jpg` | An older save's moment watched again from the Journal, far from Tally: it plays as a memory, Bloombot framed beside Tally where it played (the owner's pick, 21 Dec); then Bloombot back in the park where it stood |

**Each line #985 put in the game, where it lands** (`line-*.jpg`, from `story-985-lines`)

| Shot | The line |
|---|---|
| `line-guide-pulse.jpg` | "Press {pulse} to wake the dead ground around Bloombot. Birds and bees only stop where the ground is green." |
| `line-guide-build.jpg` | "The fountain's running, so there's water for new things…", after the first hedge |
| `line-stirred-bubble-and-toast.jpg`, `line-stirred-prompt.jpg` | "5 of the same thing from your backpack" in the bubble, the note by Bloombot and the prompt |
| `line-sleeping-prompt.jpg`, `line-tide-caption.jpg` | "Look at the sleeping robot / Stand close and press {pulse} to stir them"; Tide's caption |
| `line-patch-card.jpg` | "Press {pulse} to bring the market square back to life · 24 patches left" |
| `line-fountain-panel.jpg` | The fountain's panel: why at the top, the Seeds row's reason, what each thing it brings is |
| `line-charge-half.jpg`, `line-charge-empty.jpg` | Charge below half the first time; out of Charge |
| `line-old-drone.jpg` | The old drone wakes, close on the drone once it has come to Bloombot |
| `line-dig-spot.jpg`, `line-built-condenser.jpg`, `line-built-planter.jpg`, `line-built-compostBin.jpg`, `line-bench-mended.jpg` | Each first one says why |
| `line-gifts.jpg` (beside Tide), `line-nimble-hands.jpg`, `line-shed.jpg`, `line-plot-option.jpg`, `line-pulse-choice.jpg` | The first hour's other toasts |
| `line-hedge-first-waiting.jpg`, `line-hedge-first-after.jpg` | Nothing else before the first hedge; the shed's toast once it's pruned |
| `line-hedge-roots.jpg` | "The hedge's roots reach under the park. Green a third of the park and the roots will let go (24% so far)." |
| `line-card-request.jpg`, `line-card-landmark.jpg`, `line-card-awake.jpg` | Pylon's cards: the ask, the landmark with its works, and the card after the mast wakes |
| `line-build-menu-note.jpg` | "Tally needs one by the drinking fountain." |

**The staging** (`staged-*.jpg`, from `story-first-hour`), each with its own line on screen and the camera held close on what that line names:

| Shot | What it shows |
|---|---|
| `staged-1-sparrow-on-the-rim.jpg` | "A quarter of the way there": the sparrow on the fountain's rim, at 8 of 30 patches |
| `staged-2-rabbits-by-the-hedge.jpg` | "Halfway there": a rabbit under the hedge, at 15 of 30 |
| `staged-3-moths-at-the-lamps.jpg` | "Three quarters of the way there": five small pale moths circling a lit lamp at night, its light pooled on the ground round its foot, at 23 of 30 |
| `staged-4-sparrow-on-the-first-green.jpg` | The sparrow that comes down beside Bloombot on its first green patch |
| `staged-5-fountain-coughs.jpg` | The dry fountain's cough of water at a hand-in |
| `staged-6-first-stars.jpg` | The first night's stars |
| `staged-7-build-menu-keeper.jpg` | The build menu's Keeper note |

The park's patches are greened one at a time, as a player does it, so the card's park count and the milestone on screen agree. The quarter, the half and the three quarters are of the fountain's 30 park patches, the same 30 the card counts. The milestone checks in `story-985-lines` still check the words; these shots stand for them.

## What stays blocked

- #986, the watched playtest with a first-time player. What it must check is in the table above.
- #979, the intro's painted panels. The intro plays with placeholder panels until then.
