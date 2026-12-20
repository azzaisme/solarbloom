/**
 * Player-facing lines the owner allowed despite a word on the plain-words list (src/ui/words.ts BANNED). Each entry is
 * the exact line, so the word stays banned everywhere else.
 */
export const OWNER_OK = new Set<string>([
  // #983: the owner's OK on 16 Dec 2026 for "recharge" in the early Solar Panel line (script section 4, audit 8)
  'You can build this later: a Solar Panel, with a Charger beside it (a little pad Bloombot sits on to refill its Charge), lets Bloombot recharge anywhere in the sun. Open Build with {buildMenu} and look under Power.',
  // #981: the owner's OK on 19 Dec 2026 for "tiles" (roof tiles) in Gable's line, by name only
  "We built on every roof in the city and ran heaters under the garden beds all year so we'd have beans in January, and the roofs got so tired the tiles went soft. Soft! Tiles!",
]);
