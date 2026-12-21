# Audio licence evidence

Checked 2026-11-23, on the source pages themselves (OpenGameArt licence box; archive.org item metadata
`licenseurl` via `https://archive.org/metadata/<id>`). Quoted human-recording evidence is from the same pages.

| Source | What was checked | Result |
|---|---|---|
| OGA "Park ambiences" (Thimras) | licence box → creativecommons.org/publicdomain/zero/1.0 | **CC0** |
| OGA "windy ambient noise" (Some Weirdo) | earlier credits (assets/raw/audio/atmos/CREDITS.md, 2026-11-17) | **CC0** |
| OGA "AMB Morning Sounds (Perfect Loop)" (Kresiek The Furry) | licence box | **CC0** |
| OGA "20 Rustles of dry leaves" (qubodup) | licence box | **CC0** |
| OGA "Cat Purr & Meow" (Kerzoven) | licence box | **CC0** |
| OGA "Different steps on wood, stone, leaves, gravel and mud" (TinyWorlds) | licence box; author's comment that they are edited pdsounds.org recordings | **CC0** |
| OGA "Fantozzi's Footsteps (Grass/Sand & Stone)" | licence box; page says from Freesound pack 10338 under CC0 | **CC0** |
| archive.org `Ina_11_21_2010` (Ina Zdorovetchi harp recital, recorded by tom.k@archive.org) | `licenseurl` = http://creativecommons.org/publicdomain/zero/1.0/ | **CC0** |
| archive.org `MusopenKickstarterRecordings` (uploader aaron@musopen.org) | `licenseurl` = http://creativecommons.org/publicdomain/zero/1.0/ | **CC0** (Dvořák Op. 51 Romanza, Haydn Op. 64 No. 5 Adagio, Schubert D. 664 Andante) |
| archive.org `aporee_58287_66859` (dlee, aspen leaves) | `licenseurl` = https://creativecommons.org/publicdomain/mark/1.0/ | **Public Domain Mark** |
| archive.org `aporee_50824_57983` (G. C. Voisin, Cévennes night) | `licenseurl` = http://creativecommons.org/publicdomain/mark/1.0/ | **Public Domain Mark** |
| archive.org `aporee_51993_59367` (P. Desperes, Simpson Lake Shore) | `licenseurl` = http://creativecommons.org/publicdomain/mark/1.0/ | **Public Domain Mark** |
| ElevenLabs, the maker's voice (`voice/maker/V01`–`V07`, story #980) | the owner's ElevenLabs plan; confirmed by the owner 2026-12-18 | **Commercial use covered by the owner's plan** |
| ElevenLabs sound effects, Bloombot's chirps and noises (`voice/bloombot/*`, 21 Dec 2026) | the same plan; prompts in `tools/audio/bloombot_voice.py` and beside each master | **Commercial use covered by the owner's plan** |

## Notes and residual risks

- **Public Domain Mark vs CC0.** The three Radio Aporee recordings carry the contributor-chosen *Public Domain
  Mark 1.0*, a label rather than a formal CC0 waiver. It is a public-domain dedication suitable for commercial
  use, but if the project needs strict CC0 only, replace `leaves`, `night-insects` and `shore`.
- **Content ID.** Public-domain classical recordings are sometimes wrongly claimed on video platforms. The
  Musopen recordings are widely used; if a streamer gets a claim, the archive.org items above are the evidence.
- **Compositions.** Bach, Haydn, Schubert, Dvořák: long public domain. Tournier (d. 1951; Sonatine 1924): public
  domain in the EU since 2022 and in the US (published by 1930).
- **Recordist vs performer.** The two harp pieces were dedicated CC0 by the recordist (archive.org staff, recording
  the recital for the archive); the performer is named but did not upload them herself. Low risk, but if the
  project wants performer-signed releases only, these are the two to confirm with her.
- **Dropped by the owner** (not shipped): Chopin nocturnes (stand-ins), a shakuhachi honkyoku and a veena raga
  (they broke the single chamber palette).
- **Not shipped (kept as masters only):** the old `water-flowing.ogg`, `city-hum.ogg`, `crickets.mp3`, the
  Spring Spring and Emmntt music (all CC0, see the old CREDITS.md files). They are not bundled: only
  `assets/audio/` is.
- **Rejected during sourcing** (licence turned out to be CC-BY/BY-SA, generated, or unverifiable): see the
  Phase 8 report, `docs/audio/AUDIO_QA_RESULTS.md`.
- **The maker's voice (#984).** `voice/maker/V08`–`V33` are not found recordings: they are the game's own script
  (`docs/story/script.md`, the words in `assets/raw/audio/voice/maker-take1/lines.txt`) read by an ElevenLabs
  text-to-speech voice (voice ID `0lp4RIz96WD1RUtvEu3Q`, model `eleven_multilingual_v2`), made on the owner's
  account and approved by the owner on 17 Dec 2026. Commercial use is covered: the owner confirmed on 18 Dec 2026 that the
  ElevenLabs plan the takes were made on covers commercial use, and the manifest marks it so.
