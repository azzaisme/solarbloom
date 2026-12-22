# The island in Godot

Bloombot came here to mend a place. Keep the quiet stretches, the scars on a repair, the friends who helped, and the choice to leave a corner wild. A new system should help the player notice or care for something.

The desktop game shares the browser simulation. A shared rule only counts as playable here once there is a way to use it and see the result in Godot. This log distinguishes developer saves from normal play. A row lists the nearest repeatable check, which may cover several systems together.

## Across the park and island

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Arrival, wake-up, letter and replay | Bloombot’s little boat crosses the bay as each part of the island loads. The cut from the maker’s pages leads to the actual boat, beach and climb. Replay restores your view. | voyage, jetty |
| Walk, look, sprint and wade | The chase camera follows the slope, lifts over your sprout against a wall, and finds the open side when you come back to a doorstep. | jetty, sim, sightlines |
| Pulse, cooldown and charged area | Hold for the projected reach of the actual charge before releasing. | jetty, nursery |
| Tile selection and growth | Focus follows the surface. Stem tips travel up the trellis, then the flower opens. The close camera follows the shoot. | nursery, checks |
| Saplings through mature trees | All 27 variants make new leaf clusters at every stage. A gust takes leaves from living twigs. Coastal stems lean inland, orchard cherries set paired fruit and the last pulse opens gold flowers amid new growth. | nursery |
| Street trees | 640 planting holes replace bare roots on paving. Repair one to grow flowers over the rim. A path lifts out its edging, returning the roots to ground height. | avenues |
| Dry ground | A day without care has two visible warnings. The map can guide you to the oldest dry spot. A settled Keeper waters the patch you helped mend. | care, campaign |
| Saving seed | Mature flowers carry dandelion heads. The silks drift away when you gather and a new head grows with the next crop. | care |
| Harvest, scrap and seeds | 239 piles lose individual parts as Bloombot salvages them. Broken planters, seed caches, generators, glazed window fragments and coils come apart in layers. Drops spring loose, land and curve into the pack. The count accounts for bonus materials. | reclamation, jetty, workshop |
| Replenishing dig sites | Seven sites wait for the fountain, respect existing builds and appear once Bloombot steps off. The empty scoop stays visible as sand, rubble, paving, spoil or quarry stone collects. Two Saltwind sites now sit on flat sand in view of the steps. | reclamation, repairs, dig-spots |
| Charge and meals | Eye colour follows the battery. Recipes tell you what a serving will put back. See how many pulses are left, including the last one on a nearly empty battery. | jetty, home, options, scenarios |
| Guidance | Floating leaves start along the route and spiral to the ground. A named pin can redirect the path. | chart |
| Map and districts | Pan, zoom and pick a destination in the same coordinates as the walkable island. | chart |
| Bindings and prompts | Keyboard, mouse and controller each keep a separate layout. Preview both sides of a swap. Shoulder buttons can turn a piece, change a pulse load and turn the page without interfering. Trigger presses have a lower release threshold for worn springs. | controls, workshop |
| Reading and comfort | Change the size of all menus, captions and buttons while the book is open. Contrast, extra reading time and button labels work independently. The map shrinks to fit the available space. Supply counts stay together on a second or third row at handheld size. | options |
| Potter about | Leave tasks out of sight, follow the leaves on request and hear what a neighbour has to say. Choose whether to keep the garden running in the background. | options |
| Free look | The first click picks up the camera without spending a pulse. Esc frees the pointer. Both axes can be reversed separately. | options |
| Night and weather | Adjust lantern glow, soften sparkles, lift mist or hide fireflies separately. Rain still waters crops and snow still settles. | options, winter, habitat |
| Saves and options | Slot previews, a previous copy and a recovery path after an interrupted write. Reduced motion and tap actions are independent. | access, nursery, homestead |
| Maker’s pages and the field book | Switch between handwriting and print. Read, listen and return to where you were standing. | voyage, jetty |

## Building and tending

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Build, rotate, drag, fill and remove | A model follows placement. Inspect the individual squares and reasons before committing a line. | workshop |
| Paths, edging and hand wiring | Surface previews and distinct line endpoints show the planned connection. | workshop, mains |
| Craft, batch and cancel | The vice shows cost, progress, time left and the refund for a pending job. | table, scenarios |
| Research and upgrades | Look at the find or cost while deciding which project to take on. | table, scenarios |
| A present for Bloombot | A rolled pattern flies from Moss, Tally or Tock into the pack. The fountain and four house upgrades have their own gifts. Each keeps its note and sender. Build marks a plan as new until it is placed successfully. | presents |
| New plots and ground coverings | The plot picker remembers which choices you’ve seen. A new surface marks its tab, group and tile until you lay some of it. | presents |
| One garden helps the next | Petals leave a pollinator and land on the plant it touched. Watch blue water run over, gold sparks reach a panel and pollen travel along the street. An optional camera follows long chains until you move. | pollen |
| Machines and assemblers | Inspect input and output, change plans and collect work in place. Follow the flywheel as it drives each stroke. The press stops over the part when a line loses power. | mains, engines, courier |
| A cold circuit | Compare actual demand with what the connected sources can do in full sun or a strong wind. A still night and a disconnected pump give different advice. | care |
| Electricity and stored charge | Glass strips on each cell show its own stored energy. Docking brings the charger to life, with sparks leaping into Bloombot and a second gauge for the little robot. Trace a line to check supply and draw. | mains, courier, engines |
| Wind and solar generation | Watch the solar trackers follow the sun. Wind catches the curved mill blades and they coast to a stop when the weather turns. Close neighbours leave room for one another’s sails. | generators, engines, workshop |
| Bloom Relays | Light in the coil shows a live circuit. A bloom opens the petals at one end and then the other, even on a dead wire. A gold cage marks a gift from the Lucky Cat. | generators, engines |
| Water supply and irrigation | Watch the pump drive its piston and follow the flow to a tank. The water, floating lilies and brass gauge rise together. On the shore, droplets climb the still while it has power and room for fresh water. Trace any line to check its reserves and find dry pipes. | mains, scenarios |
| Drones and delivery | The first drone stays close. Crates open as a courier dips to collect its parcel. Fittings, movement, cargo and perches reflect the job. Approach height adjusts for buildings. Watch the flights from a hub to see the pick-up, basket contents, landing tile and return trip for that crew. The markers stay still with reduced motion. | buddy, courier |
| Kitchen gardens and orchards | Fourteen crop forms develop stems, fruit and flowers on the farm clock. Vines follow their supports and beds show moisture. | harvest, farm |
| Hybrid seed and compost | See both parents in the crop. Check the digester’s clippings and watch the auger feed its engine. The wheel stops as soon as sunlight covers the load. | harvest, farm, generators, engines |
| Public plots and habitats | Furnishings and growth reflect the plot type and work done. | allotment, farm |
| Repair and grow the house | Deliver what you have. Each of four steps changes the exterior, the garden or the rooms. | home, homestead |
| Furniture, rugs and wall pieces | Cut away walls between the camera and the robot. Placement shows orientation. The paper shade has a pull cord, the cushion has a woven cover and the loom pattern reaches the fringes. Tock’s pendulum swings under clock hands that keep island time. | home, homestead, presents, patterns |
| Rest, sleep and forecast | The stove steams and the hearth flickers. The curtains frame views into the park at the current time of day. | home |
| Cook and eat | The stove separates what is in the basket from the backpack and shows which fruit it will use. | home, homestead |
| Keepsakes and home travel | The objects on the shelf are the actual gifts found on this save. Return to the doorstep via the field book. | home, homestead |

## Weather, winter and sound

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Clock, seasons and forecasts | The sun moves with the actual clock and solar panels follow it. Storms, rain on paving, fog and the spillway shower use the same forecast as the plants. | almanac |
| Snow cover | Drifts have height. Tracks, rolling and pulses displace powder, then more snow fills the hollows. Snowbots wear different scarves and wave back. | winter |
| Ambient sound | Nearby running water, the state of the garden and the walls of the house shape the mix. Footsteps change with the surface and four separate crunches play in snow. | almanac, winter |
| Music | The local habitat picks the next piece. There is room for birdsong between pieces. | almanac |

## Memories

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Photo mode and lighting | Tap an object to focus on its actual depth. Use a moving wave, a different sky or double-resolution pictures. Leave the weather and crops as they were. | camera, photography |
| Tide’s first picture and sketchbook | The first shutter captures the two friends. Later, Tide draws from the view and surface angles in two passes on a worker thread. | camera, photography |
| Album and wall frames | Keep 12 favourites and 48 smaller prints per garden. Prints on the wall travel with the save file. | camera, photography |
| Tide’s field sketches | Turn through a shuffled set of 16 visitors in new poses. Keep the drawings you like with their field notes. | keepers |

## Keepers and their stories

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| The ten Keepers | Address the actual Keeper as they wander or tend a patch. Pin a promise or give a few supplies on the way past. | friends, keepers |
| Chat, presents and keepsakes | Give something deliberately, or chat without losing the present. The Keeper takes it from Bloombot and tells you what they think. | friends, keepers |
| The houses in the surrounding streets | 132 buildings use the original 1,069 occupied squares. Tiles, shutters, domes, hanging lamps and skylights vary with the neighbourhood. Repair a doorstep to coax the window boxes into flower and light the rooms at night. A settled Keeper can keep the lights on through dry spells. | borough |
| Tally’s market | Each of the 65 old stalls opens when Bloombot mends the ground beside it. The cloth pulls taut, stock rises out of the counter and a pair of connected stalls can light their festoons. There are five trades with signs on both faces. | borough |
| The market orchard | The 23 clay pots bear bare twigs. Watch foliage, blossom and herbs return. Paving and building take precedence on the same tile. | borough |
| Tally’s trades | Choose what to give first and see how much you’ll have afterwards. Trade again without going back through the whole conversation. | market, keepers |
| Conversations and choices | The scene borrows the island and its actors. Turn to the speaker, watch their gestures, sit with them and see choices remembered later. | repertoire, story |
| Journal and replay | Watch a scene again from your field book. When it ends, turn back to the same view and pick up where you left off. | story |

### Places the Keepers remember

| Encounter | What to look for | Check in test/ |
| --- | --- | --- |
| The Glasshouse bridge | A hedgehog sniffs the gap and turns back. It comes back when the repairs begin, waits for the last boards, trots across and glances back. Bloombot trills as it passes. | boardwalk |
| Bloombot on the lamps | A hand grips the iron post. The ivy takes a winding path to the lantern and its flowers hang below the lamp. All four keep their leaves. | tending |
| Tock’s flower | The stem straightens and the two rings of petals curl open at different times. The flower stays in the plaza. | tending |
| Fern’s cold frame | The bee flies through a missing pane, brushes the blossoms and leaves six ripening tomatoes. | tending |
| Atlas on the kerb | The dial comes off the workbench and passes between two seated robots. There is a bare patch on the bench when they go home. | repertoire, tending |
| Vega after dark | The close-up follows one animal on a bent leaf, then pulls back to reveal the rest in the grass. The memory returns you to your own time of day. | tending |
| Sluice and the page on the rim | Dust floats around a lit page. Once you’ve read it you’ll find the same words there in ordinary daylight. | repertoire, tending, letters |
| The Maker’s letters | All 22 posts carry his handwriting under a brass clip. Two drawings show how he thought about his little robot and who he was building a bridge for. | letters |

## Visiting the garden

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Mend a bench and sit down | The wood slots back into place and a pair of brass braces stay on that bench. Rest while the light changes, or pass the time faster. | wildlife |
| Company and charging pads | A friend can walk over and take the other seat. An animal can curl up on a pad. The camera leaves room for visitors and gives way when you move it. | wildlife |
| Animal encounters | Fifteen visitors approach, fly off, scramble onto a shoulder, sit or make a nest. The point of contact follows Bloombot’s animated shell. Their appearances in stories use the same models. | wildlife, story |
| Wildlife notebook | See where each animal stopped and what still needs to grow nearby. When Tide is awake, turn a sighting into a sketch. | wildlife |
| Wild habitats | Wildlife returns to the districts, plots and decorations that suit it. Approach a grazing rabbit and it will hop along a safe path. Evening brings moths to the lamps and fireflies to the meadow. | habitat |
| Trails in the snow | Each rabbit bounds and leaves four marks at touchdown. The fawn leaves a split hoof print. Smaller visitors leave pads and toes. Keepers leave boot prints. The same flurries fill them all. | wildlife, winter |
| Lucky cats | An ivory cat waves silently. After the first discovery, look for prints and listen for meows. Rare finds have a crown or a moving halo and a longer melody. The field book remembers gifts and hiding places. | cats |

## Finding what people left behind

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Sense | The wave starts under Bloombot and follows the ground and snow. Nearby pages, salvage, boxes and buried items answer in sequence. | discovery |
| Digging | A copper loop marks disturbed soil until you come back and dig. The Underfoot page lets you follow a trail back to it. | discovery |
| Night and fog | Moonflowers, dewcaps, sea glass and a glinting gear cluster cast coloured light. Each is available once a day during the right weather or time of night. | discovery |
| Stashes and buried boxes | Their contents jump out at the opening and the disturbed soil settles. Vega’s finds appear in the field book. | discovery |
| Pry bar | Hold to turn the iron wheel. Four bolts retract, the hatch swings open and stays open once the supplies are yours. | discovery |

## Public works

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| The way home | The enamel bird on each of 175 backstreet lamps looks towards Bloombot’s front step. Ask it for directions and it flaps its wings, sings three notes and sends a stream of leaves along walkable ground. The little windows light up when you mend the street. | avenues, repairs |
| Saltwind gauges | The lanterns on twelve moorings carry graduated dials. Watch the needle climb as the doors open, then fall on the ebb. Read the dial for the number of exposed rows or to find a jam. The salt water can never feed a pump. | river, avenues |
| Cistern gauges | The grates protect fifteen little turbines. Their speed follows discharge above the pool, and their hands follow the actual water level below. Read one for the percentage. | river, avenues |
| Vega’s star chart | Turn on the Star Lens and the 52 armillary spheres point at the nearest box to the dome. Touch an arrow to follow a trail. Each find puts a gold star into the paving. The moonflowers unfold at night. | discovery, avenues |
| Spire Heights | Eight or ten solar petals deploy on each of 89 street collectors. A swivel follows the sun, then closes the leaves around a warm lamp after dusk. Both avenues have planted copper gutters. Up to five nearby fittings cast light at once. | avenues, almanac, landmarks |
| Tock’s timepieces | The clock stops at 4:20. Waking the tower sets 65 little mechanisms in motion and brings the dial in the road up to time. Gold marks the hour and blue the minute. Approach on the hour to hear the bells answer one another. | landmarks, avenues |
| Mast Row | Repair an adjacent tile on the same level and the aerial telescopes up. Porcelain insulators, loops of cable, an answering chime and a pulse underfoot lead to the main mast. | avenues |
| The Terraces | Water turns a dry channel blue. Once the plants flower, gather a tomato for the kitchen or a friend. Greens and tomatoes regrow together. The pipe still needs a supply. | avenues, repairs.ts |
| Moss’s crossing | Listen for the change from stone to timber. Four acorn lanterns light the boards one corner at a time. On the upper landings vines trail down between the braces. Repairing the banks sends out new growth among 202 root systems and 228 pockets of woodland. | avenues |
| Coppicing | Hollow trunks hold ferns and bands of bright mushrooms in Elder Grove. At the nursery, new cuttings shoot from copper-bound stock. A pulse wakes nearby wood on the same terrace, and a Keeper tends even the stumps against the cliff. | avenues |
| Glasshouse nursery | Frames extend, four glass lids hinge up in sequence and a vine climbs each post. A player’s own paths, machines and plots take priority. | avenues |
| Fern’s windows | Twenty-two hinged sashes open in sequence around the Great Greenhouse. Bees leave the flowers behind one window, bank outside the glass and carry pollen back through another. | conservatory |
| Regional works | Nine distinct machines show what needs mending. Inspect one to trace its supply, see which drones reach it or find the local Keeper. Gauges, gears, ropes, streams and lights respond when the actual load is met. | repairs |
| Landmark deliveries | Hand in a partial supply and see what remains. Look up the Keeper’s gift under local progress. A working mast adds distant beacons to the compass. | repairs |
| Old City landmarks | A repaired clock face catches up to island time when Tock settles. The Sea Lock swings open. A tap runs in the basin, the antenna follows the sky and the Solar Spire’s calendar turns. Light returns to each site and shoots climb its actual ledges. | landmarks |
| Elder Grove | A gold seed lights for each stored charge. New growth follows the roots, bark, boughs, twigs and flower clusters in order. A canopy burst scatters light from the branch tips. | landmarks, repairs |

## Getting around

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| Sealed neighbourhoods | Thorn banks stand along each real boundary, with protection for the follow camera. An opening travels along the edge into neighbouring streets. The sea wall lights the way to the park stairs. | gates |
| Prune | Three lights show the share of land tended on the approach. Hold to turn the clasp. The tips withdraw, opening a permanent gap between the flowering roots. | gates |
| Repairs and the lock bridge | Pay the exact supplies once. The broken timbers fall away and new planks slot in from both banks. The other crossing has working pulleys, lifting tackle and counterweights. | gates |
| Hover and Hover II | Paired boot jets and buoys mark the crossing. Hover over the moat or leave the end of the jetty for the sandbar. A flat battery still gets you home. | gates, routes |
| Climb and Climb II | Reach for rungs, pull up onto the landing and fold the pack away. The boathouse and both steps of the market roof have their own level and room to land. | gates, routes |
| Glide and Glide II | Fold four solar sails out from the backpack. Both ends of the Observatory flight and the return journey via the old pier have safe landing points. The cliff launch follows the new shoreline. | routes |
| Glass Tower | A working outside lift comes to the square. Walk to its doors, watch the counterweight descend and step onto a garden above the other buildings. Each of its sixteen beds can be pulsed and built on. The view stays in the same world. | tower |
| Ten telescopes | Take a panorama from a lookout, mark the landmarks visible above the roofs and step straight into Photo Mode to keep the view. New paths and the fountain offer a short, skippable view. Gentle camera leaves the telescope still and skips the automatic views. | lookouts |
| Map travel | Every woken landmark becomes a stop. Open the Glass Tower to travel straight to the roof. From the garden a street pin leads to the lift and picks up again downstairs. | tower |
| Changing gardens | Loading a save clears the old garden’s trees, wildflower targets, clocked effects and water. Saves mid-flight put Bloombot on land with the correct charge. | gates, routes |

## Restoring the watershed

| Mechanic | What changes in this version | Check in test/ |
|---|---|---|
| The dry bowl and Sluice’s memory | Low fog drifts over the old cistern. Watch the actual spring surge reach the lip, fill the eastern pool and blow the last mist out to sea. Replaying it uses a separate water supply. | river, watershed, story |
| Channel and pond levels | Walk across cracked silt, see returning water refract the gravel and watch ripples spread from each foot. Wet cells share their surface heights and rounded banks. Pumps expose the shallows first. | river, watershed |
| Waterfalls | The current controls the crest, flight and spray at each of the three drops. Follow the sound of running water to the next pool. Moss, irises, trailing plants and lily pads follow the water. | river |
| The waterwheel | Pulse the sand by the axle. Four scoops seat in order, the sluice opens and the wheel spins with the current. A shallow gutter shows when the four mill beds have water. | river, watershed |
| Driftwood | The map points to the blocked bank. A pulse dislodges five branches that bob, separate and wash downstream. | river, watershed |
| Tides and the Sea Lock | A closed lock holds the water upstream. After the lock opens, the incoming tide travels up the channel and retreats to uncover the shingle. A tide cannot supply a freshwater pump. | river, watershed |
| Garden ponds | Mended cells fill from each Keeper’s own pond. Floating leaves nod with the water while shore plants stay anchored on the bank. | river |

## Wildlife in motion

All 15 bench visitors can settle in the district where Bloombot met them. A healthy habitat, season, time of day and access to water affect who comes back. An animal in the distance never gives a free journal entry. Ground animals check their routes for trunks, water and machines and push aside grass at their feet.

A shared coat shader fixes the grain to each moving surface. Black eyes pick up light from the sky. Each animal has its own motion on top of its existing action clips. The bench, camera and field studies use the same models as the island.

| Animal | What to watch for | Godot check |
| --- | --- | --- |
| Fox | The ears part as the head tilts. The end of the brush follows the tail a little later. | neighbours |
| Fawn | The ears turn independently while it grazes. Follow the split prints to its short final hop onto the bench. | neighbours, wildlife |
| Badger | The muzzle goes down and sweeps from side to side through the grass. | neighbours |
| Otter | It finds a wet bank, raises its chin and shakes from its head to its tail. | neighbours |
| Hedgehog | Its nose twitches while it noses along the ground. | neighbours |
| Rabbit | Ears swivel separately and its long back feet leave a double impression ahead of the front paws. | neighbours, habitat |
| Squirrel | Paws come up for a nibble. The fan of its tail ripples through to the tip. | neighbours |
| Sleeping cat | Ear and tail twitches continue through a nap, even with Bloombot nearby. | neighbours |
| Lucky Cat | Each glaze catches a soft highlight. Come close to get a second wave. | cats |
| Owl | A still body, a quick head turn past its target and a small correction as it watches you at night. | neighbours |
| Magpie | It tips its head and cocks its tail the other way to inspect a find. | neighbours |
| Robin | A lifted chin, swelling breast and flick of the tail accompany the song. | neighbours, nature |
| Pigeon | The head stays still during part of each step, then darts forward. Look for double pecks. | neighbours |
| Heron | The neck folds into an S and darts out at the water. | neighbours |
| Kingfisher | It hovers, tucks in, punches through the water and shakes off spray. The fish scatter. | nature |
| Gull | Articulated wings unfold from the shoulders and wrists. Webbed feet leave the actual bollard and settle back down. | tidepool |
| Duck | Chicks draw closer around turns and ride the swell. Watch the dabble and the shake afterwards. | tidepool |
| Frog | A throat pulse and a startled hop between lily pads disturb the water at landing. | nature, neighbours |
| Butterfly | Forewings settle against the hindwings in a slow fan while the head tips to drink. | nature, neighbours |
| Swallowtail | Flexible tips trail behind each stroke. The wings rest at a different angle to the butterfly’s. | neighbours |
| Bumblebee | Pollen baskets ride the legs. The antennae reach forward and the abdomen rocks as it feeds. | nature, neighbours |
| Moon moth | Four hinged wings with crescent markings beat around warm lights and through fog. | nature |
| Firefly | Paired flashes light the abdomen of a little winged beetle. | nature |
| Glow-worm | Each one curls its tail and lights two plates near the tip. Footsteps nearby dim its light until Bloombot passes. | tending |
| Koi | A wave runs from the middle of the body to the tail. One fin brakes while the other fans out. | nature |
| Golden carp | A quicker tail beat and a regular nose dip set it apart from the koi. | nature |
| Rainbow minnow | Each follows a loop beneath the surface and breaks the water in sequence before diving back into the shoal. | tidepool |
| Barn swallow | Circles the top floors of the Glass Tower. A forked tail steers through banked turns and the outer wing trails the elbow. | eaves |
| Pipistrelle | Leaves an occupied bat box at dusk. Each membrane folds at the wrist and stretches from finger to finger as the bat dives. | eaves |

## The Great Bloom

| Mechanic | What changes in this version | Check in test/ |
| --- | --- | --- |
| The last offering | The journal names the two missing pieces and who kept them. Fern’s tin opens on a hinge over the pool. Vega’s lens catches the light through its old cloth. | last_page, ending |
| The gathering | The ten Keepers face the rim. Bloombot hops onto it. A dawn travels across the water and flowers open in the restored beds around them. Independent wingbeats carry two flocks into a heart over the park. | ending |
| The old road | Both approaches hinge to meet five rising sections of deck. Water runs off the stone and the camera follows the crossing all the way to the window from the opening. The far shore stays beyond the playable island. | ending, last_page |
| His last page | Bloombot finds the page folded under the lid. When the letter closes, the bird comes down for a drink. Replaying the scene borrows a sunrise and puts the weather, camera, time and road back as they were. | ending |

## A new garden through the ending

The desktop build runs `test/campaign.ts` twice from a fresh jetty landing. Each route takes every step along the paths and uses the normal simulation clock. One plays with Cozy Mode, the other leaves decay on and earns Wider pulse through copper research, builds a mixed wind and solar grid, banks clippings and refits a drone. Bloombot gathers and makes supplies, tends the ten patches, builds equipment, wakes the landmarks and brings five offerings to the fountain. The test saves and reloads after the Cistern. Each test uses Skip for dialogue and tests Tide’s first photo through the camera commands. The story suite separately checks the scenes and choices.

`test/earned.gd` opens that run’s own save in Godot. It checks the river, restored ground and landmarks, hands over the last supplies, meets all ten Keepers together and reopens the island after the road rises. The journey ends at the water. Endless City is outside this port.
