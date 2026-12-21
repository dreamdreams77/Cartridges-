# Known issues and honest limits

Written from what was actually run, not what was planned.

## Not built
* **Only Chapter 1.** The Clockwork Quarter and the other regions are not built; the ending card points at them as the next chapter.
* **Two of six heroes.** Rook and Morrow are playable. Vex, Patch, Sol and Bit are not built.
* **No gamepad support** and **no key remapping screen** (bindings are a table in `src/input/bindings.ts`).
* **No save import screen** (import works in code and tests). Only one save slot is shown in the interface.
* **No CRT shader.** The "Scanlines" option is a simple overlay. The webgl-crt-shader, pixel-vfx-codex and Image-to-Pixel forks were studied but nothing from them is integrated.
* **One chip per slot, three slots.** There is no crafting.

## Not checked by a human
* **Nobody has played it through with a controller in hand.** The checks are automated: unit tests, a map checker, and scripted runs in headless Chromium. That finds crashes, soft-locks and unreachable things, not "is this fun".
* **Balance is by the numbers, not by feel.** `npx tsx tools/scripts/balance-bot.ts` fights the Stag with a simple bot that mashes attack. At the current 800 health, a level 3 party of that bot wins in roughly 30 to 40 seconds, usually first try, taking most of its health; the same bot at level 2 sometimes loses. The first version (330 health) fell in about 15 seconds without trouble, so it was raised. A human may still find it too easy or too hard.
* **Audio has never been heard by the author of the code.** Each track is rendered offline and checked for silence and clipping (all land well under full scale), and the notation is tested, but melodies, mix and volume balance need a human ear. Use Options, Music and Sound effects, to adjust, or Mute.
* **Only Chromium has been used.** Safari and Firefox are untested. Safari in particular is strict about audio and storage.
* **Touch controls were checked only in emulated phone and tablet viewports**, never on a physical device.

## Small known roughness
* Levelling up shows both a toast and the big LEVEL UP banner with the same words.
* The dark annex is intentionally hard to read without the Lantern Patch (a reward from Pip's quest). The key you need is in a spot lit by a candelabra, so it is possible without it.
* Quest hand-ins are by conversation only; there is no quest marker on the map.
* After the chapter ends you keep playing in the Stag's Hollow. Nothing new happens there, but the town and its people react to the Stag being gone.

## Privacy
The repository is public. The only personal text in the game is the placeholder dedication in `src/content/gift.ts`.
