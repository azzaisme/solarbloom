# Solarbloom on a Steam Deck

> The older PlayCanvas game was retired on 24 December 2026. `v0.1.42` is its last release, and merging into `main` no
> longer publishes one. The game is now the Godot version in [`godot/`](../godot/README.md).

The older Steam Deck build (#243) was the web game wrapped with Electron as a Linux AppImage. Every merge of `testing`
into `main` published one in a GitHub release (`.github/workflows/release-steamdeck.yml`), next to the Windows and
Mac builds.

## Install

1. On the Deck, switch to **Desktop Mode** (Steam button → Power → Switch to Desktop).
2. From the latest release, download `Solarbloom-<version>-steamdeck.AppImage` and `add-to-steam.sh`.
3. Open Konsole and run:

   ```bash
   bash ~/Downloads/add-to-steam.sh ~/Downloads/Solarbloom-*-steamdeck.AppImage
   ```

   It copies the game to `~/Applications/Solarbloom.AppImage` and adds it to Steam as a non-Steam game.
4. Return to Gaming Mode. Solarbloom is under Library → Non-Steam.

To update, download the new AppImage and run the script again.

## What the build does differently

- **Full screen at 1280×800**, with the mouse cursor hidden until the mouse (or a trackpad) moves.
- **The Deck graphics preset**, picked automatically on a Deck (Settings → Graphics shows "Auto (Steam Deck)";
  it can be chosen by hand on any machine, or forced with `?gfx=deck`):

  | Setting | Deck preset |
  |---|---|
  | Render scale | 0.75 (960×600 on the Deck's screen) |
  | Post-processing | Bloom and grading on; no ambient occlusion, no depth of field |
  | Anti-aliasing | 2× MSAA |
  | Shadows | 1024² |
  | Flowers, tufts, near tree detail | The Low tier's thinner set |
  | Close-view reach | 70% of the full haze distance |

- **Saves are files**: `~/.config/Solarbloom/saves/*.sav`, written to a temporary file and renamed so a suspend
  mid-save can't leave half a file. A save from browser storage is imported the first time. Point Steam Cloud
  (when the game has a Steam app id) at that folder.
- **Interface size** (Settings): 100, 125 or 150%.

## Controls

The game reads the Deck as a standard gamepad, so Steam Input's built-in **Gamepad** template works as it is.
The map is E22's (docs/E22_CONTROLS_UI.md):

| Action | Deck |
|---|---|
| Walk | Left stick |
| Sprint | L2 (hold), or click the left stick to switch it on |
| Turn the view | Right stick; click it to recentre |
| Interact (the prompt at the bottom says what it does) | A |
| Pulse, use the tool in hand | X |
| Build menu | Y opens it from the left: the kinds of thing down a column, the d-pad picks one and its pieces slide in beside it (Decorations: its groups first), A goes in and A on a piece puts it in hand, B steps back. Build mode looks down from above: the right stick moves the build cursor, A places (hold it and move to lay a run), a click of the right stick turns Fill on or off, L1 / R1 turn the piece, R2 is remove mode, d-pad left / right swap the piece in hand for the one beside it in the menu. With the Wire (under Power) in hand, A picks one powered piece and then a second, and a wire runs between them; B lets go of the first |
| Zoom the camera | D-pad down (cycles) |
| Backpack | D-pad up |
| Harvest Sunlight | D-pad left |
| Pin the next request (old-city rules) / Upgrades (classic rules) | D-pad right |
| Map | View |
| Back / cancel | B |
| Pause and menu (photo mode is in it) | Menu |
| Tabs in a panel | L1 / R1 |

Under classic rules R2 also fires Bloom Frenzy while walking. Every action can be rebound in Settings →
Controls; bindings saved before this map are reset once, with a notice. A custom Steam Input template is not
shipped yet.

## Test checklist (on a real Deck)

Record the result of each on the issue (#243, #244).

- [ ] The AppImage starts from Gaming Mode, full screen, with no cursor showing.
- [ ] Cold start to standing in the park takes under 15 seconds.
- [ ] Settings → Graphics shows "Auto (Steam Deck)".
- [ ] A new game can be played to waking the fountain with the Deck's controls only.
- [ ] Every panel opens, can be moved through with the d-pad and closes with B: build menu, upgrades, backpack,
      the pause menu and settings, an area panel.
- [ ] Text is readable at 100%; try 125% and 150% and check nothing overlaps or leaves the screen.
- [ ] Restored park, close default view, a ×300 chain running and drones working: 30 fps or better (turn on the
      debug overlay with Settings → Debug, or Steam's performance overlay; attach a frame-time log).
- [ ] Suspend (power button) for a minute and resume: the game continues and nothing is lost.
- [ ] Quit from the Steam menu, start again: the save loads with bloombot where it was.
- [ ] `~/.config/Solarbloom/saves/` holds the save file.

## Building one yourself (Linux)

```bash
npm ci
```

```bash
npm run package:deck
```

The AppImage lands in `release/`. `npm run desktop` opens the built game in a window on any OS; add `-- --deck`
to try the Deck preset.

## Which version am I on? Updates

- The title screen shows the version under the menu ("Early build · version 0.1.19"), and so does Settings › Game.
  Each Steam Deck release is numbered `0.1.<build>`, matching the GitHub release.
- From version 0.1.19 on, the game updates itself. A few seconds after it starts (when the Deck is online) it checks
  the GitHub releases, downloads a newer build quietly, and says "A new version of Solarbloom is ready". It installs
  the next time you start the game, or straight away with **Restart to update** on the title screen. The update
  replaces `~/Applications/Solarbloom.AppImage` in place, so the Steam shortcut keeps working.
- Builds before 0.1.19 (`0.1.0-build.N`) can't update themselves: install 0.1.19 or later once by hand (above).
- Offline, or if anything goes wrong, the game simply plays the version it has and tries again next time.
