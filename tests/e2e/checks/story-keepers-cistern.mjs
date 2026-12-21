// #981, Cistern Basin: Sluice's four scenes (the script's 25–28). The meeting reply picked is "Hold Sluice's hand",
// whose later line belongs to the friends scene (the first region to check a friends callback). Review shots of the
// spillway scene.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-cistern',
  keeper: 'sluice',
  name: 'Sluice',
  place: 'Cistern Basin',
  region: 'cistern',
  // #985: "The rain's going back into the basin": the spillway's shower falls as Sluice says it, over the green spillway
  things: { patch: [{ at: /rain's going back into the basin/, spot: 'patch', name: 'spillway-rain', rain: 'spillway' }] },
  gates: ['g-cistern'],
  tier: 2,
  patchName: 'the spillway',
  landmarkName: 'the Old Cistern',
  pick: 2,
  replyStep: 'told',
  replyId: 'hand',
  answer: "Oh. Oh, thank you. Sorry, my hand shakes. That's from years of turning the basin's rusty old valves, not me. Mostly.",
  later: "Look at my hand. It hardly shakes now. You held it once, and I've... anyway. Look.",
  laterIn: 'friends',
  likes: 'clay',
  keepsake: 'ks-cistern',
  propSquare: true,
  shot: 'patch',
  // #981 (owner's pick A): the spillway turning green brings a light shower, and a stream down it into the basin
  shower: 'spillway',
  firstLine: {
    meet: 'Was that rain? Did you hear rain?',
    patch: "The water's running back in!",
    landmark: "Listen. The basin's filling.",
    friends: 'Oh! Is that for me?',
  },
});
