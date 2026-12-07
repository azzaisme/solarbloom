# The first hour: every task, and whether the game says why

Issue #974, part of the story epic #971. Played 7 Dec 2026 on `e-story` (same code as `testing` at c00a6601).

## How it was played

A new garden, started from the title the way a player starts one: Press any button, Play, Start a new garden, "The game's own day". Then the opening on the jetty, the first dig, the maker's first page, the first pulses, the Seeds, the hand-in at the fountain, the old drone, sixty patches of park and the fountain waking. After that: the first hedge, the Keeper behind it (Tally, Old Market), both of Tally's asks and the landmark's dry drinking fountain, plus Tide on the beach, the shed, the build menu and running out of charge.

Four headless runs drove it in Chrome on the GPU at 1280 × 800. Digging, pulsing, handing in and talking used the real keys, and walking used the game's own path to a spot, as a click there does. The long stretches (the rest of the Scrap, most of the sixty park patches in the second run, the Timber for Tally, Tally's square) were filled in through the `window.solarbloom` hooks. A recorder wrote down every goal card, guide line, prompt, toast and Keeper bubble in the order they appeared, so every quote below is copied from the screen, with E, Q, F, H and the left mouse button as a keyboard-and-mouse player sees them.

The script never hesitates, so its times are a floor, not a guess at a person's: from the jetty to the fountain waking took it about 11 minutes, with the sixty park patches as about two minutes of back-to-back pulses (the old drone and Spreading pulse helping). A first-time player reads, looks around, gets lost and runs out of charge, so they'll take several times as long; I haven't timed a person, but the stretch from the jetty to the first Keeper's landmark is what a first hour holds.

Screenshots are in [`audit/`](audit/), one per gap. Proposed lines follow the owner's rules: Bloombot never speaks, the Keepers carry the words, the maker is only in his journal, no new characters, nothing changes the economy.

## The short version

1. **Nothing says who Bloombot is or why it's on this island** until the player wanders up to a post and reads a page, and that page is optional, sits off the jetty (#975 is moving it), and still doesn't explain the fountain.
2. **The fountain is the goal for half an hour, and no one ever says what it is or why it matters.** The card says "Wake the fountain" and lists Scrap, Seeds and park; the panel says "Water returns". The one hint of a reason ("The birds will want to sit here again") turns up in a toast at the halfway mark.
3. **The fountain wakes by itself**, in the middle of a pulse, and six messages arrive in about forty seconds. Nobody reacts and nothing says what the water means.
4. **A Keeper asks for "5 of any one thing" before they'll wake.** It reads as a toll. Nothing says why a sleeping friend wants five Scrap.
5. **Tide sits by the beach steps from minute one**, between the jetty and the park, yet nothing points the player there before the hedges; and when Tide does wake, the game drops straight into photo mode.
6. **After the first hedge the card jumps to "The pump turns"**: 30 Copper, 30 Timber, 20 Glass and two landmarks. That's a wall of numbers just as the first friend is asking for help.
7. The Keepers speak well about what the old city took. **What's missing is the other half: what coming back looks like for the animals**, and why Bloombot is the one doing it.

---

## The tasks, in the order a new player meets them

### 0. The title and a new garden

**When:** before play.

**On screen:** the title says "Solarbloom / Bring the island back to life / Press any button". Then "Your gardens / Pick a garden to carry on, or start a new one. / Start a new garden / You'll pick how the days go before you begin." Then "How should the days go? / The game's own day lasts 48 minutes of play. Following your clock, the sky and the sun keep your local time. Everything grows at the same pace either way, and Settings can switch it later." The loading screen reads "Letting the light settle" with a tip ("Every key and button can be changed in Settings.").

**Why given?** Partly. "Bring the island back to life" is the whole promise in six words, and the title art shows the park in flower. Nothing says whose island, what happened to it, or who Bloombot is.

**A first-time player asks:** what happened here? Who am I playing?

**Gap:** the story starts nowhere. The intro panels (#979, #980) are the fix; this audit only adds what the panels need to land.

**Proposed:** three or four painted panels in the maker's voice, read as his handwriting on the panels, no narrator. For example:
- *A green island, busy with birds and bees.* "It was green once, all of it."
- *The old city spreading, pumps and smoke, the fog rising from a dry basin.* "We took more than it could give, and the fog came in."
- *His workbench, a small round robot on it, a watering can beside.* "So I built you. Help it grow back, gently. It was never ours. It's theirs." (a hedgehog, a frog and a swallow in the margin)
- *A small boat drifting to a jetty.* Then the in-world camera finds Bloombot waking on the jetty.

![Title](audit/01-title.png)

### 1. Wake up on the jetty, and dig the first pile

**When:** the first frame of play. The pile is right in front of Bloombot.

**On screen:**
- Goal card: "Wake the fountain" / "Bloombot learns to prune through the dead hedges" / "Scrap 0 of 20 · Seeds 0 of 6 · Park 0 of 60" / "Dig Scrap out of a glinting pile: hold E beside one." / "H Show me where"
- Guide line (bottom): "Hold E beside a glinting pile to dig out what the fountain needs."
- Prompt: "E Hold Salvage Scrap"
- After the dig: toast "+3 Scrap".

**Why given?** No. The card names the fountain before the player has seen one, and its why line is about hedges the player hasn't met. Scrap is "what the fountain needs", and no one says why a fountain needs scrap.

**A first-time player asks:** what fountain? Why does it want junk? Where am I, and who's the little robot?

**Gap:** the very first goal has no reason behind it, and the first reason offered (pruning hedges) answers a question nobody has asked yet.

**Proposed:**
- The intro ends on the jetty with the maker's first page in Bloombot's hands (#975), so the first thing read is "Start with the park" rather than a goal card.
- Change the card's why line for step 1 from the hedge to the park: "The fountain is the park's heart. Wake it, and the park can grow again." (The hedge can be the toast when it happens.)
- Tide, half buried in the sand by the beach steps, mumbles in their sleep as Bloombot passes (see task 9): "…the fountain… the water's stopped…" This is the first voice in the game, and it points uphill.

![The first card on the jetty](audit/02-jetty-first-card.png)

### 2. Read the maker's first page

**When:** only if the player walks to the post at the top of the beach steps and presses E. In the first run it came about 20 seconds after the first dig, because the post is on the way up. The card and guide never point at it.

**On screen:** prompt "E Read the page". The backpack opens at Journal, "1 of 23 pages found":

> **Page 1: Start with the park.** Good morning, little one. If you are reading this, you woke up, and the boat found the jetty. Start with the park. The ground there still remembers how to grow. Wake one patch and the next will follow.

The second page ("A drawing of you") sits on a post in the park (14, 9). It's found later, if at all: "Bloombot. The last one. This one listens."

**Why given?** Yes, the warmest why in the opening, but only for a player who finds it. It explains the park, not the fountain, the Scrap or the Seeds. It also says "the boat found the jetty" while the post is up the steps, away from the jetty (#975 is moving it; noted here, not fixed).

**A first-time player asks:** who is "he"? Did he leave? (Good questions; the journal answers them later.) And, if they skip the post: nothing at all, because they never learn there's a maker.

**Gap:** the only reason in the first ten minutes is optional and off the path. A page full of 22 "A missing page" rows also reads like a checklist more than a letter.

**Proposed:**
- #975's move puts the page in Bloombot's hands on the jetty, read once before the first card shows.
- Add one line to page 1 so it covers the fountain too: "Start with the park. The fountain in the middle is its heart; it only needs a few old pieces to run again, and some green around it. The ground there still remembers how to grow."
- Keep page 2 in the park as the first page a player finds for themself.

![The first page](audit/03-first-page.png)

### 3. Pulse the bare ground green

**When:** the guide line appears the moment the first dig lands, while Bloombot is still on the beach. (On the beach a pulse doesn't count towards Park.)

**On screen:**
- Guide: "Press the left mouse button to turn the bare ground around Bloombot green."
- Prompt: "Pulse"
- About 45 seconds later, a toast: "Bloombot can choose what its pulse grows / Press V or Z to pick from the ring of cards on screen. Each pulse uses one."

**Why given?** No. It says how, not why. The pulse-choice toast adds a second mechanic before the first one means anything.

**A first-time player asks:** why green? What's wrong with the ground? What are these cards?

**Gap:** the core verb of the whole game arrives with no reason attached, and on sand where it doesn't count.

**Proposed:**
- Hold the pulse line until Bloombot is on park ground (the top of the steps), and add the why in the same breath: "Press the left mouse button to wake the bare ground. Green ground is where things can live again."
- Let the world answer the first pulse: one bee or a sparrow arrives on the first green patch and stays a moment. No words.
- Move the pulse-choice toast to after the fountain wakes.

![The first pulse, on the sand](audit/04-first-pulse.png)

### 4. Dig Seeds from the broken pots

**When:** once the first Scrap is in. The card turns to Seeds and the guide changes to the hand-in line straight away.

**On screen:**
- Card: "Dig Seeds out of a glinting pile: hold E beside one."
- Prompt: "E Hold Salvage Seeds"
- A refusal while digging: "6 Seeds left. Hold E to dig it out, 3 at a time."
- Seed-packet toasts as piles give them: "Sea kale seeds / Plant them in a planter or in farm soil." "Lettuce seeds / Plant them in a planter or in farm soil." "Flowers seeds / Plant them in a planter or in farm soil."

**Why given?** No, and the packets muddy it: the fountain wants "Seeds", and the piles also hand out sea kale and lettuce seeds to plant in a planter the player can't build yet.

**A first-time player asks:** are these the seeds the fountain wants? What's a planter?

**Gap:** the Seeds have no reason ("why does a fountain want seeds?"), and three toasts teach a farm that's an hour away.

**Proposed:**
- The fountain panel's line for Seeds: "Seeds: the fountain carries them out with the water."
- Hold the packet toasts until the farm opens; until then the packets go quietly into the backpack.

![Digging Seeds, with the refusal and the card](audit/05-seeds.png)

### 5. Take what you found to the fountain

**When:** as soon as Bloombot carries anything the fountain wants.

**On screen:**
- Guide: "Take what you find to the fountain in the middle. Press E there to hand it in."
- Card: "Take the Scrap and Seeds to the fountain and press E to hand them over."
- Prompt: "E Bring things to the fountain"
- Panel: "The fountain / Step 1: Water returns / BRING / Scrap You have 6 · 0 of 20 / Seeds You have 6 · 0 of 6 / Green ground in the park 0 of 60 / THIS BRINGS / Prune / Water Condenser / The house plot / Give all I have / Storage"
- After a part hand-in: "You have nothing the fountain needs yet. It still wants 14 Scrap. Dig in the glinting piles to find them."
- Once everything is in: "The fountain has all the things it needs from you. Now turn more of the park green round it: 0 of 60."

**Why given?** Barely. "Water returns" is the only hint, and "This brings" lists what Bloombot gets (Prune, a Water Condenser, the house plot), not what the park gets.

**A first-time player asks:** what does the water do? Why does a fountain need twenty bits of scrap?

**Gap:** the panel sells the fountain as a shop (pay in, unlock things) rather than as the park's heart.

**Proposed:**
- One line at the top of the panel, before Bring: "The pipes are cracked and the bowl is dry. Mend it and the water will reach every patch you've woken."
- "This brings" leads with the world: "Water for the park" first, then Prune and the rest.

![The fountain's panel](audit/06-fountain-panel.png)

### 6. Turn the park green around the fountain (Park 0 of 60)

**When:** from the first pulse in the park; the card makes it the main step once the Scrap and Seeds are in. It is the longest single task of the first half hour: sixty patches, each a pulse and a few steps.

**On screen:**
- Guide: "Keep pressing the left mouse button around the fountain. Every green patch adds to Park on the card at the top."
- Card: "Press Left mouse on the bare ground around the fountain to bring it back to life (12 of 60)." (The card says "Left mouse"; the guide says "the left mouse button".)
- Toasts on the way:
  - "A quarter of the way there / Keep pulsing the ground around the fountain to wake it."
  - "The park helped Bloombot grow: Spreading pulse / A pulse on dry ground wakes the patch beside it too. See what's next on its page in the backpack (Tab or I)."
  - "Halfway there / Keep pulsing the ground around the fountain. The birds will want to sit here again."
  - "New plot option: Rose arbour / An arch of climbing roses over a seat. Grow it in an empty plot on green ground."
  - "The park helped Bloombot grow: Steady charge / Pulses, moves and running use a tenth less charge."
  - "Three quarters of the way there / The lamps are lit again. A little more green around the fountain and it wakes."
  - "New plot option: Café terrace / Tables, parasols and a planter of herbs. Grow it in an empty plot on green ground."
- Prompt flickers as Bloombot passes things: "E Look at the fountain", "E Say hello", "E Mend the old bench / Needs a little Scrap to mend", "Nurture", "Tend thirsty plants".

**Why given?** Late and only once: "The birds will want to sit here again" at the halfway mark is the first time the game says who the green is for. The world does a lot here (rabbits, butterflies, lamps coming on), and that's good, but nothing names it as the point.

**A first-time player asks:** (at 12 of 60) is this all there is? Why sixty?

**Gap:** sixty pulses of the core verb with the reason held back until the middle, and the toasts in between are about upgrades and plot options.

**Proposed:**
- Bring the bird line to the quarter mark and give each milestone a living thing: a quarter, "A sparrow landed on the fountain's rim. It's waiting for water."; halfway, "Rabbits under the hedge. They came for the clover."; three quarters, "The lamps are lit again, and the moths have found them. A little more green and the fountain wakes."
- Make the card's step a little warmer once: "Wake the ground around the fountain so the birds and bees have somewhere to land (12 of 60)."
- Hold "New plot option" toasts until after the fountain wakes.

![Pulsing the park](audit/07-park-count.png)

### 7. Wake the old drone on the lamp

**When:** once the park has 4 green patches and the old drone still sleeps.

**On screen:** card "An old drone is fast asleep on the lamp by the fountain. Walk up to the lamp and press E to wake it, and the drone will follow you and help turn the park green." Standing at the lamp, the prompt says "E Look at the fountain", and E opens the fountain's panel, not the drone. Once woken: "The old drone wakes up! / You have a little buddy! The drone follows Bloombot and helps turn nearby ground green in the park."

**Why given?** Yes (it helps green the park). Whose drone it is goes unsaid.

**A first-time player asks:** I pressed E and got the fountain again. Where's the drone? (And later: is it his?)

**Gap:** a control problem more than a story one. Walking up the way Show me where leads, E at the lamp reaches the fountain first. Worth a ticket of its own (outside this epic's scope; not fixed here). The story half is small: the drone is the maker's too, and a single line could say so.

**Proposed:** the wake toast: "The old drone wakes up / One of his little helpers. The drone follows Bloombot and greens the ground nearby." (Drops "You have a little buddy!", which is the second exclamation in one toast.)

![At the lamp, E reaches the fountain](audit/08-old-drone-lamp.png)

### 8. The optional first build: a Solar Panel, then a Charger

**When:** only when the park has 4 green patches, the fountain is still dry and Bloombot carries enough Scrap for a panel. It then takes the card's step line, above the fountain's own step. (In the first run the Scrap had gone into the fountain, so it never showed; the second run met it with 20 Scrap in the backpack.)

**On screen:** card "Open Build with Q. Choose Power and place a Solar Panel on green ground." and then "Open Build with Q. Under Power, place a Charger right beside your Solar Panel."

**Why given?** No. Nothing says what the panel is for (charging Bloombot) or that it's optional, and it pushes the fountain's own step off the card.

**A first-time player asks:** do I have to? What's power for? Is this instead of the Seeds?

**Gap:** a side task dressed as the main one, with no reason.

**Proposed:** "Something for later: a Solar Panel and a Charger beside it let Bloombot rest anywhere in the sun. Open Build with Q, under Power." Keep the fountain's step on the card's last line, and show this as a second line or a one-off toast.

![The power step on the card](audit/09-power-card.png)

### 9. Tide, asleep by the beach steps (met any time)

**When:** from the first minute. Tide sits half buried in the sand at the foot of the park's beach steps (10, 19), on the way from the jetty to the park, and Saltwind Beach is open from the start (`data/oldcity.ts`: "The boat lands here, so the beach is open from the start"). The game never points there before the hedges, and the card ignores Tide entirely. The shot below is from the first minute of a fresh garden.

**On screen:** the prompt "E Talk to Tide" gives the robot's name away, while the bubble calls them "A sleeping robot" and reads "Half buried in the sand, facing the sea. Stand close and press the left mouse button to stir them." (A stage direction, said in Tide's own bubble.)

**Why given?** No. A robot is lying in the sand and the player isn't told whether to help it, or why.

**A first-time player asks:** who is this? Is it like me? Can I help it?

**Gap:** the best chance in the opening for a voice goes unused, and the name leaks before the meeting.

**Proposed:**
- Before Tide wakes, the prompt says "E Look at the sleeping robot".
- Tide talks in their sleep when Bloombot comes near, no task attached: "…the water… the fountain's stopped… someone should start the fountain…" Bloombot tilts its head and looks up the steps. This makes Tide the first voice and the fountain the first reason.
- Write the asleep line as a caption, not as speech: "Half buried in the sand, facing the sea." and put "Stand close and press the left mouse button to stir them" in the prompt.

![Tide, asleep by the beach steps](audit/10-tide-asleep.png)

### 10. The fountain wakes

**When:** by itself, the moment the last park patch goes green with the Scrap and Seeds already in. There's no button. In the first run it happened mid-pulse.

**On screen, in order, within about 45 seconds:**
- "Koi have arrived! They glide through the clean water."
- "Water returns! / Dead hedges still wall in the park. Walk up to the green glow in one and hold E to prune a way through."
- Guide: "You can build things now. Press Q to see what you can make."
- "A gift for the house: Flower pot / Press Q and the build menu opens right on the gift. Set the piece down on green ground by the house, as many as you like: they're free."
- Guide: "You can prune through the dead hedges now. Hold E at the green glow in a hedge round the park."
- "Bloombot can prune through the dead hedges now"
- "The park helped Bloombot grow: Nimble hands / Digging things out of a glinting pile takes a quarter less time."
- "The old shed can be mended now / Walk up to the front wall, beside the door, and press E to see what the shed needs."
- Then "Butterflies have arrived! They drift between the flowers you grew."

**Why given?** The world shows it (water, koi, the park's new look, the camera's sequence), and that's the best moment of the hour. But the words straight after are all instructions, and nobody says what the water means.

**A first-time player asks:** what just happened? Did I do that? Now what: the hedge, the build menu, the shed or the flower pot?

**Gap:** the big moment has no one in it, and eight messages bury it.

**Proposed:**
- Let the player wake it: when everything is in, the card says "The fountain has everything now. Walk up and press E to wake it." (The line already exists, but the fountain wakes before it can show.)
- After the camera's sequence, a page of his drifts out of the water and Bloombot reads it (journal, no new character): "Water again. The park will drink for days. Now the others: past the hedges there are friends of mine asleep, the Keepers. Wake them gently. They kept this city running, and they'll want to help it grow."
- Spread the rest out: koi, then the page, then the hedge. The build menu, the gift, the shed and "Nimble hands" each wait until the first hedge is pruned.

![Straight after the fountain wakes](audit/11-fountain-wakes.png)

### 11. Prune through the hedge

**When:** straight after the fountain wakes; the card stays on it until the first hedge is pruned.

**On screen:**
- Card: "Prune through the hedge" / "Another robot like Bloombot is asleep on the other side" / "Bring a third of the park back to life, then hold E at the green glow in the hedge." (or, once that's done, "Hold E at the green glow in the hedge to prune a way through.")
- Prompt at the hedge before the ground is green enough: "E Hold Prune the hedge / The hedge won't give yet. Bring a third of the park back to life first (28% so far)."
- In the first run, at the Elder Grove hedge, after the fountain had woken: "E Look at the hedge / Elder Grove is overgrown. Wake the fountain and Bloombot will learn to prune a way through." and the same as a refusal. The fountain was already awake.
- Once through: "Old Market is open! / The clouds lift. Find the Keeper there and bring the place back to life." and the guide "A robot sleeps past the hedge. Stand close and press the left mouse button to stir them, then press E to say hello."

**Why given?** Yes, the best why line on the card all hour: "Another robot like Bloombot is asleep on the other side." The "third of the park" rule, though, comes straight after sixty patches with no reason, and the Elder Grove refusal tells the player to do what they've just done.

**A first-time player asks:** I just finished the park, so why is it only 28%? Why does a hedge care how green the park is?

**Gap:** a rule with no reason, and one refusal that is now wrong. (The stale refusal is a text bug for its own ticket, outside this epic; noted, not fixed.)

**Proposed:**
- "The hedge's roots reach under the park. Green a third of it and they'll loosen: 28% so far."
- For the hedge's refusal after the fountain wakes, the same pruneGreen line instead of the old "Wake the fountain…" one.

![The hedge wants more of the park](audit/12-hedge-third.png)

### 12. Wake the Keeper (Tally, past the Old Market hedge)

**When:** right after the first prune. In the second run that was Old Market; in the first it was Tide on the beach.

**On screen:**
- Prompt: "E Talk to Tally" (the name again, before the meeting).
- Asleep: bubble "Asleep behind a broken stall. Stand close and press the left mouse button to stir them."
- Stirred by a pulse: bubble "A sleeping robot / A customer? Let's talk business. / Bring me 5 of any one thing, like Scrap or Seeds, then press E to talk to me again." Tide's version: "…the tide? Is it in? / Bring me 5 of any one thing, like Scrap or Seeds, then press E to talk to me again."
- With 5 of something and E: "Tally, keeper of the Old Market. Everything here had a price. / Water by the jar, soil by the sack. When we ran out, we bought more from further away." then "Junk is never just junk. Look twice and there's one more good piece in there. / The stalls need mending. 10 Timber, please: the driftwood on the beach will do. I'll put it on your account."
- Toasts: "Tally gave you a patterned rug / Press Q and the build menu opens right on the gift. Put down as many as you like: they're free." and "Tally taught Bloombot a knack: Eye for value / Every fourth dig at a glinting pile turns up one extra piece."
- Tide instead: "Tide, keeper of Saltwind Beach. I kept the Sea Lock. / We held the sea out and pumped the sweet water inland. The beach grew wide, and quiet." then the knack, then "The lock's hinges are gone. 10 Copper, please. Try the street with the tall mast." and straight into photo mode: "Photo mode / Save picture / Leave / Tide: 'Frame us by the water and take a picture. I'll draw this one.'"

**Why given?** For the Keeper, yes: each one says what they did for the old city, and that's the story's spine. For waking them, no. "Bring me 5 of any one thing" is a fee with no reason, and the Keeper never says why they need Bloombot or what changes if they help.

**A first-time player asks:** why do I pay a sleeping robot five Scrap? Who is Tally to me? Why mend the stalls if nobody shops here any more?

**Gap:** the hardest one in the hour. The wake gift is the moment Bloombot meets a friend, and it plays as a toll booth. Tide's photo moment then drops in before the player knows Tide.

**Proposed:**
- Give the five things a reason in the Keeper's own voice. Tally: "…low… on everything… a few scraps would get my gears turning…" Tide: "…so stiff… anything to oil the joints… five of something…" Moss: "…mm… five of anything… for breakfast…" The mechanic stays as it is.
- When they wake, one line that ties them to the maker and to Bloombot: Tally: "He built you? Then you're the one he talked about. He said you'd come and set things right." Tide: "You're his. I can tell by the way you stand. He'd want you to see the lock."
- Make the first ask about wildlife, not shopkeeping. Tally: "The stalls need mending. 10 Timber, please, from the driftwood on the beach. Not for selling this time: the sparrows nest under the awnings." Tide: "The lock's hinges are gone. 10 Copper, please. The crabs can't get past it."
- Tide's photo: let the conversation finish first, then Tide asks: "Stay a moment? Frame us by the water and I'll draw it."

![Tally stirs](audit/13-keeper-stirred.png)
![Tally's first ask](audit/14-keeper-ask.png)
![Tide's photo straight after waking](audit/15-tide-photo.png)

### 13. The fountain's next step takes the card: "The pump turns"

**When:** the moment the first hedge is pruned. It replaces "Prune through the hedge".

**On screen:** card "The pump turns" / "The fountain's next step. Bloombot learns to hover over deep water" / "Copper 0 of 30 · Timber 0 of 30 · Glass 0 of 20 · Landmarks awake 0 of 2" / "Dig Glass out of a glinting pile: hold E beside one."

The Keeper's ask sits under it ("Bring Tally 10 Timber."), but the first thing the card says after the prune is "Dig Glass", not "go and meet the robot".

**Why given?** "Bloombot learns to hover over deep water": a reward, not a reason. Nothing says what the pump is or who it helps.

**A first-time player asks:** what pump? Do I do this, or Tally's thing? 80 things and two landmarks?

**Gap:** a big number goal lands right as the first friend shows up, and it says nothing about the world.

**Proposed:**
- Until the first Keeper is awake, the card stays on the Keeper: "Wake the robot past the hedge" / "Another robot like Bloombot is asleep in the Old Market".
- The pump's why line, for the world first: "The pump sends water out into the streets. Bloombot learns to hover over deep water."

![The card jumps to the pump](audit/16-pump-turns.png)

### 14. Tally's second ask: turn the market square green

**When:** after the first ask is handed in.

**On screen:** Tally: "Pulse the market square green again, so the stalls have somewhere nice to stand." Card: "Restore the market square · 24 tiles left". (Tide's: "Pulse the ground along the boardwalk green again, so the beach can be walked.")

**Why given?** A little: "somewhere nice to stand." It's about the stalls, not about who lives there. The card says "tiles", which is a banned word (`words.ts` lists "tile" with "ground" instead).

**A first-time player asks:** is this the same as the park? Who's it for?

**Gap:** the reason is for the stalls; the card's "tiles" breaks the plain-words rule.

**Proposed:**
- Tally: "Pulse the square green again. I used to count customers here. I'd like to count bees."
- Card: "Bring the market square back to life · 24 patches left".

![The square, on the card](audit/17-square-card.png)

### 15. The landmark waits on its works: the dry drinking fountain

**When:** when the square is green. Tally: "You brought the square back and didn't charge me a thing. That doesn't add up. I like it. / The Market Hall can open its doors. / Bring 20 Glass and 10 Timber to the hall to wake it."

**On screen:**
- Card: "Build a Water Condenser by the dry drinking fountain"
- Guide: "Some landmarks need building first. Press E beside the dark machine or dry channel near one to see what it needs."
- At the drinking fountain: "E Look at the drinking fountain / The market's drinking fountain is bone dry. Build a Water Condenser nearby. It pulls water out of the air."

**Why given?** Half. Tally's turning line ("didn't charge me a thing… I like it") is lovely. But Tally asks for Glass and Timber at the hall while the card asks for a Water Condenser at a drinking fountain, and nothing joins the two.

**A first-time player asks:** what does the drinking fountain have to do with the hall? Which do I do first?

**Gap:** the landmark's real first step (the works) isn't in the Keeper's words, so the card and the Keeper disagree.

**Proposed:** Tally says it: "The Market Hall can open its doors, but the drinking fountain out front is dry, and nobody stops at a market with no water. Build a Water Condenser beside it. Then 20 Glass and 10 Timber for the hall." (Mast Row's version for Pylon: "The mast needs power first. Put a Solar Panel by the junction box and let the sun wake it.")

![The card and the dry drinking fountain](audit/18-works-card.png)

### 16. Mend the old shed

**When:** a few seconds after the fountain wakes (see task 10): "The old shed can be mended now / Walk up to the front wall, beside the door, and press E to see what the shed needs."

**On screen:** facing the shed's wall, the prompt says "E Mend the house" (the toast and the panel call it the shed). The panel reads "The old shed / Mend it into a little shed of your own / Bring: Scrap 0 of 15, Timber 0 of 10 / The shed brings: A bed, A storage chest, A radio by the window, Room inside for 12 decorations / Give all I have". Before the fountain wakes it says "The shed can be mended once the fountain flows again."

**Why given?** For Bloombot's comfort, yes ("a little shed of your own"). Whose it was and why it matters, no. It also arrives in the same forty seconds as the hedge, the build menu and the flower pot, so it reads as one more chore.

**A first-time player asks:** whose shed? Why does a robot need a house?

**Gap:** nothing says whose shed this was. The workbench beside it and the journal desk at a later level hint that it was his, but the game never says so.

**Proposed** (if the owner agrees the shed was his): the toast: "His old shed can be mended now / It was his workshop. Walk up to the front wall, beside the door, and press E to see what it needs." And on the panel: "He slept here when the work ran late."

![The shed's panel](audit/19-shed.png)

### 17. Build things (the build menu opens)

**When:** right after the fountain wakes. Guide: "You can build things now. Press Q to see what you can make." The first time it opens, it opens on the gift (the flower pot, or Tally's patterned rug): "Patterned rug / Free to place · walk right over it / A square rug of gold and teal checks. Walk right over it." The kinds are Power, Water, Garden, Ground, Machines, Storage and Decorations.

**Why given?** No, and here it's fine for it not to: building is a sandbox and the gifts are presents. The one gap is that the first open is a rug, while the build the hour actually needs (the Water Condenser for the drinking fountain, or the Solar Panel for Mast Row) has no word in the menu.

**A first-time player asks:** what should I build?

**Gap:** small. The menu has no pointer to the build a Keeper is waiting on.

**Proposed:** when a Keeper's landmark waits on its works, the matching piece in the menu wears a small tag in the Keeper's name: "Tally needs one by the drinking fountain."

![The build menu's first open](audit/20-build-menu.png)

### 18. Charge runs low

**When:** whenever the bar runs down; in a first hour, during long pulsing stretches.

**On screen:** toast "Bloombot is out of Charge / Bloombot walks slowly and can't pulse. Press F for a snack of Greens or Food, or sit on a bench to rest." Card step: "Bloombot is running low. Stand still by the fountain for a while to charge up."

**Why given?** Yes for the mechanic. Where the charge comes from goes unsaid (the sun, the fountain), and "a snack of Greens" for a robot is a joke that needs one more word to land.

**A first-time player asks:** robots eat?

**Gap:** small.

**Proposed:** "Bloombot is out of Charge / Walk slowly to the fountain and sit in the sun, or press F for a snack: Bloombot runs on sunlight and a little green."

![Charge runs low](audit/21-charge-low.png)

---

## Other things met on the way (not tasks)

These came up in the first hour and add noise around the tasks above; none needs a story scene, but the script may want to quiet them:

- "The park helped Bloombot grow" toasts (Spreading pulse, Steady charge, Nimble hands): three in the first half hour, each pointing at the backpack.
- "New plot option" toasts (Rose arbour, Café terrace) before the player can build.
- Wildlife arrivals ("Koi have arrived!", "Butterflies have arrived!"): these *are* the why. They could lead the fountain moment instead of following it.
- The prompt changes every second or so while pulsing near the fountain ("Look at the fountain", "Say hello", "Nurture", "Tend thirsty plants").

## What the script (#973) could take from this

The hour already has its world-building in the right places: the koi, the birds at halfway, each Keeper remembering what the old city took. What it lacks is a voice in the first ten minutes and a reason at each turn of the card. Four scenes would cover most of the gaps above:

1. **The intro panels end in Bloombot's hands with page 1** (#975, #979, #980): who made Bloombot, and that the park and its fountain come first.
2. **Tide talks in their sleep at the beach steps**: the first voice, and the fountain as the first reason.
3. **A page in the fountain's water when it wakes**: the Keepers are his friends, past the hedges.
4. **Each Keeper's wake**: a reason for the five things, one line tying them to him and to Bloombot, and a first ask about animals.

Everything else is a line or two on a card, a toast or a panel.
