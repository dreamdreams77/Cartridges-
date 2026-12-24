# CARTRIDGE ZERO
### The Lost Game That Never Existed

An unlabelled cartridge turns up in the abandoned office of a vanished game studio. The world inside remembers being played, but parts of its history, people and places have been erased, and someone removed its ending on purpose.

A retro-inspired real-time action RPG for the browser: desktop keyboard, phone and tablet touch, fully offline once loaded.

> **Status: Chapter 1 is playable from title to credits.** See [Status](#status) for exactly what is real and what is not. Nothing is claimed as finished unless it runs.

<p align="center">
  <img src="docs/img/title.png" width="48%" alt="Title screen: the cartridge above the town at night">
  <img src="docs/img/town.png" width="48%" alt="Continue Town in daylight">
  <img src="docs/img/combat.png" width="48%" alt="Real-time combat in the Rootbound Library hall">
  <img src="docs/img/stag.png" width="48%" alt="The Forgotten Stag boss fight">
</p>

<sub>Real screenshots of the production build in headless Chromium (`tools/scripts/readme-shots.mjs`). More in [`docs/img/`](docs/img): the pause menu, the dark annex, the Developer's Room, and the optional CRT display.</sub>

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (headless, no browser)
npm run typecheck
npm run check:maps # walk every map; report anything unreachable or buried in a wall
npm run balance    # fight the Stag with a bot at several levels
npm run build      # production build in dist/
npm run ci         # everything CI runs: typecheck, tests, map check, both builds
```

Screenshots of the real build in headless Chromium (desktop, phone, tablet):

```bash
npm run build && node tools/shot.mjs
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrows or WASD | Drag anywhere (the old fixed joystick is an option) |
| Confirm / talk | Z, Enter, Space | A, or tap the person |
| Attack | J | A, or tap the enemy |
| Dodge | K or Left Shift | B |
| Guard | L | G |
| Special | I | S |
| Game Changer chip | E | C |
| Previous / next hero | Q / R | < / > |
| Menu | Esc or Tab | = |
| Debug overlay | ` (backtick) | n/a |

**Touch.** Drag anywhere to steer; tap a person, sign, chest, enemy or the ground to go there (and talk or attack); tap anywhere to advance a conversation; tap menu tabs and rows. Buttons sit in a thumb arc at the bottom right and are hidden during conversations. Aim assist (on by default, touch only) turns attacks toward a close enemy. Both the steering style and the assist can be changed in Options. The game plays upright too, but the picture is about three times bigger sideways, so a phone held upright gets a short suggestion to turn it, in the empty space above the picture. Details, tests and honest limits (no physical phone has been used yet): [`docs/MOBILE_CONTROLS.md`](docs/MOBILE_CONTROLS.md).

**Gamepad** (standard layout: Xbox, PlayStation, Switch pads): left stick or d-pad to move, A confirms and attacks, B cancels and dodges, X guards, Y uses the chip, bumpers swap heroes, either trigger is the special, Start opens the menu. The mapping is a pure function (`src/input/gamepad.ts`) with unit tests. It has not been tried on a physical pad; see the known issues.

**Hints.** A new player is shown how to walk, how to look at things and how to fight, each only until they have done it. Hints, the in-game manual, the menus and the ending all name the buttons of whatever was used last: keyboard, touch or gamepad.

Keyboard bindings live in a table (`src/input/bindings.ts`). A remapping screen is not built yet.

## Status

**Chapter 1, "The Green Memory", is complete and playable**, with sound, a pause menu and an ending. Everything after it is marked as the next chapter, not faked.

### What you can do
* Start at the studio, step into the cartridge, wake in **Continue Town**, and head into the forest.
* Fight in real time. **Malachi** swings a three-hit combo (the third hit is ember and sets enemies burning). **Morrow** joins at the forest edge and fires spark bolts. Swap with Q and R.
* Dodge (brief invulnerability), guard (raise it just before a hit to parry), build the team meter and fire a team special. Spark on something burning is an **Overload**, ember on something shocked is a **Short Circuit**.
* Use three **Game Changer chips**: Overclock (E), Second Save, Lantern Patch (lights dark rooms).
* Explore the Green Memory, the **Rootbound Library** (a hall behind a thorn gate, the stacks, a dark annex holding the key) and beat **The Forgotten Stag**, a three-phase boss.
* Do five side quests (Pip's lantern, Mabel's names, Tobias's moss, Wren's markers, the fountain). Town changes as things are restored.
* Open the pause menu (Esc, Tab or `=`): party and gear, chips, quest log, options (volume, text speed, calm mode, display mode, copy or load a save).
* See the chapter end: dedication, credits, and a way back in to keep exploring. After the chapter, go back to town and knock on the door that was not a door, then look for a book-shaped gap in the library stacks.

### How it is checked
* **Automated tests** (run `npm test` for the current count): simulation, combat, party, saves, quest and story flow, key door and thorn gate, the ending, music notation, settings, gamepad mapping, a balance check that fights the Stag with a simple bot, a determinism check, and a button-masher soak test on every map. They run headless under Node.
* **A robot that plays the chapter** (`tools/playthrough.ts`, part of `npm test`): from the opening office to the Developer's Room with nothing but button presses, side quests included, while the game is saved, closed and loaded again under it. It reports anywhere it gets stuck and anything that ends up inside a wall.
* **A map checker** (`npm run check:maps`) walks every map the way a player could and reports anything buried in a wall or unreachable.
* **CI** (`.github/workflows/ci.yml`) runs typecheck, tests, the map check and both builds on every push and pull request.
* **Real browser runs** in headless Chromium: `tools/scripts/chapter1-tour.mjs` plays real combat through the real build and screenshots it; `offline-check.mjs` proves the game reloads with the network cut; `menu-tour.mjs` renders every music track offline and reports its loudness; `hints-check.mjs` checks that every hint names the right button and covers none of them; `session-check.mjs` (`npm run test:session`) checks what happens around the playing: sound after the first tap, the page closing without warning, a new release going out, and no connection. All finish with zero console errors.

### What is not built
See [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md). In short: the other regions and four of the six heroes, key remapping, and any human playtest or tuning by ear and by feel.

## For developers

Open the browser console while the game runs and type `cz.help()`.

```js
cz.warp('stag_hollow')      // go anywhere
cz.give('stacks_key')       // add an item through the normal game rules
cz.levelUp(2); cz.god()     // level the party, take no damage
cz.record()                 // ...play for a bit...
const rec = cz.stop()       // inputs plus the starting save, as plain JSON
cz.verify(rec)              // plays it twice headless: "Identical."
cz.replay(rec)              // watch it back on screen (never touches your save)
```

**Why a recording replays exactly.** The simulation (`src/world`, `src/combat`) never touches the DOM, the canvas, audio or `Math.random`. It takes one `InputFrame` per 60 Hz step and a seeded `mulberry32` generator. Presentation reads its state and events. Because of that, a save plus a list of inputs is a complete test case, and the tests use it: [`tests/dev.test.ts`](tests/dev.test.ts) replays button-mashing runs twice and compares a hash of the whole simulation, round-trips them through the save format, and checks that changing one input or one random seed changes the result.

**Soak test.** The same file runs a button-masher on every map for 1,500 steps from every spawn, asserting that nothing goes `NaN`, nobody leaves the map or ends up inside a wall, and that the world can still save and load afterwards.

**Display.** Options, Display: `clean` (crisp integer-scaled pixels), `scanlines`, or `crt`, a WebGL filter written for this game (barrel curve, one scanline per source row, phosphor mask, bloom, vignette). If WebGL is missing, the shader fails or the GPU context is lost, it falls back to scanlines. Its output is checked in a real browser by `tools/scripts/crt-check.mjs`.

**Zero runtime dependencies.** Canvas 2D, Web Audio synthesis (no audio files), a hand-written engine. Pixel art is authored as character grids through one master palette (`src/art/legend.ts`) and drawn at start-up. `package.json` has dev dependencies only: Vite, Vitest, TypeScript, tsx.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). There is also a build log on the desk in the Developer's Room, which is generated from the real build (commit, line counts, dependency count).

## Make it yours

The dedication, optional "For" and "From" lines and the credits are all in **`src/content/gift.ts`**. Edit the text and rebuild. The dedication shows after the chapter and in two places in the game itself; any part left empty is not shown.

The picture people see when a link is shared is `public/preview.png`, made from the game's own art by `npx tsx tools/scripts/make-preview.ts`. Its address is written out in full in `index.html` (the `og:` lines), so change it there if you host the game somewhere else.

## Put it online

`.github/workflows/pages.yml` builds and deploys the game to GitHub Pages whenever `main` changes. In the repository's Settings, Pages, **Source must be "GitHub Actions"**. With "Deploy from a branch" GitHub also puts up the raw source, and if that finishes last the page cannot start the game.

## Play it offline

The production build is a PWA: after one visit it caches itself and loads with no connection. Each release is downloaded as one complete set in the background and used from the next visit on. Saves live in the browser (localStorage), separate from that cache.

```bash
npm run build && npm run preview     # then "install" it from the browser menu
npm run build:single                 # one self-contained dist-single/index.html (no PWA bits)
```

## Save data

The game autosaves when you arrive somewhere new, after each conversation, when a boss falls, and when you quit or the page is hidden or closed, to browser storage (one slot is used in the interface, the format supports three). If a save is damaged the game restores the previous one and tells you. If the browser will not store anything (some private modes) you are told on the title screen. **Options, Copy save to clipboard** gives you the save as plain text, and **Load save from clipboard** reads one back (it asks twice, because it replaces the slot). Pasting needs a browser that allows clipboard reads (Chrome and Edge do; Firefox does not yet).

## Single-file build

`npm run build:single` writes `dist-single/index.html`, one self-contained file (about 210 kB) that runs offline, including straight from a folder.

## Licence

Game code: MIT. Third-party notices are listed in `THIRD_PARTY_NOTICES.md` when included.
