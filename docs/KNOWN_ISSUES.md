# Known issues and honest limits

Written from what was actually run, not what was planned.

## Not built
* **Only Chapter 1.** The Clockwork Quarter and the other regions are not built; the ending card points at them as the next chapter.
* **Two of six heroes.** Malachi and Morrow are playable. Vex, Patch, Sol and Bit are not built.
* **No key remapping screen** (bindings are a table in `src/input/bindings.ts`). Only one save slot is shown in the interface.
* **Save import needs clipboard read access**, which Firefox does not offer yet. There is no file picker.
* **The VFX codex and image-to-pixel forks are not integrated.** The CRT display option is a shader written for this game; the forks were studied only (see `THIRD_PARTY_NOTICES.md`).
* **One chip per slot, three slots.** There is no crafting.

## Not checked by a human
* **The gamepad mapping has never touched a physical pad.** It is a pure function with unit tests and a fake-pad poller test, and `navigator.getGamepads` is a standard API, but nobody has held a controller to it.
* **The CRT filter was checked in headless Chromium** (software GL): it switches on, scanline rows are measurably darker than the gaps, and it switches off. How it looks on a real GPU, a phone, or Safari is unchecked.
* **Nobody has played it through with a controller in hand.** The checks are automated: unit tests, a map checker, and scripted runs in headless Chromium. That finds crashes, soft-locks and unreachable things, not "is this fun".
* **Balance is by the numbers, not by feel.** `npx tsx tools/scripts/balance-bot.ts` fights the Stag with a simple bot that mashes attack. At the current 850 health, over 400 fights, a level 3 party of that bot wins in under 30 seconds, first try about nine times out of ten; at level 2 it wins first try about half the time. The first version (330 health) fell in about 15 seconds without trouble, so it was raised. How long the picture freezes on a hit matters too: a freeze gives the player time to press the next button, so after changing one, run the bot again. The same goes for the Mosslings, which it calls for help. A human may still find it too easy or too hard.
* **Audio has never been heard by the author of the code.** Each track is rendered offline and checked for silence and clipping (all land well under full scale), and the notation is tested, but melodies, mix and volume balance need a human ear. Use Options, Music and Sound effects, to adjust, or Mute.
* **Only Chromium has been used.** Safari and Firefox are untested. Safari in particular is strict about audio and storage. The game asks for sound every time a finger lifts, which is when phones allow it, and that is checked in Chromium with its autoplay rules switched on, not on an iPhone. An iPhone's silent switch may also mute the game.
* **Touch controls were checked only with an emulated touchscreen in desktop Chromium**, never on a physical phone or tablet. The touch suite injects real multi-finger touch events at phone sizes (189 checks pass), which tests the logic and layout. It cannot say how the controls feel, how thumbs reach, or how a real Android browser's gestures and palm rejection behave. See `docs/MOBILE_CONTROLS.md` for the checklist.
* **The hints and button wording** were checked with an emulated touchscreen, a keyboard and a made-up gamepad in Chromium. Whether they are enough to teach a real first-time player is untested. The gamepad wording uses Xbox names (A, B, X, Y, LB, RB) whatever pad is connected.
* **The link preview** has its tags and picture checked, but no messaging app has been seen showing it yet.
* **How smooth fights look was measured, not seen.** Frame timing was checked in Chromium on a processor slowed down six times and with made-up 60, 90 and 120 Hz clocks. No phone's real screen has been looked at.
* **Tap-to-walk is a straight line**, with no pathfinding. It gives up when a wall blocks it. Dragging always works.

## Small known roughness
* Leaving the Stag's Hollow, or loading a save made there, starts the boss fight over.
* The dark annex is intentionally hard to read without the Lantern Patch (a reward from Pip's quest). The key you need is in a spot lit by a candelabra, so it is possible without it.
* Quest hand-ins are by conversation only; there is no quest marker on the map.
* After the chapter ends you keep playing in the Stag's Hollow. Nothing new happens there, but the town and its people react to the Stag being gone, and the unfinished building in town is worth a visit.
* It is always Christmas in the Guild Hall, whatever the date. Once the lights are on, the people you have met stay there and can still take quest hand-ins; anyone you have not met is where they always were.

## Privacy
The repository is public. The only personal text in the game is the short dedication and one name (initials and nicknames) in `src/content/gift.ts`.
