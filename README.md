# CARTRIDGE ZERO
### The Lost Game That Never Existed

An unlabelled cartridge turns up in the abandoned office of a vanished game studio. The world inside remembers being played, but parts of its history, people and places have been erased, and someone removed its ending on purpose.

A retro-inspired real-time action RPG for the browser: desktop keyboard, phone and tablet touch, fully offline once loaded.

> **Status: Chapter 1 is playable from title to credits.** See [Status](#status) for exactly what is real and what is not. Nothing is claimed as finished unless it runs.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (headless, no browser)
npm run typecheck
npm run build      # production build in dist/
```

Screenshots of the real build in headless Chromium (desktop, phone, tablet):

```bash
npm run build && node tools/shot.mjs
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrows or WASD | Left thumb, floating stick |
| Confirm / talk | Z, Enter, Space | A |
| Attack | J | A |
| Dodge | K or Left Shift | B |
| Guard | L | G |
| Special | I | S |
| Game Changer chip | E | C |
| Previous / next hero | Q / R | < / > |
| Menu | Esc or Tab | = |
| Debug overlay | ` (backtick) | n/a |

Keyboard bindings live in a table (`src/input/bindings.ts`). A remapping screen is not built yet.

## Status

**Chapter 1, "The Green Memory", is complete and playable**, with sound, a pause menu and an ending. Everything after it is marked as the next chapter, not faked.

### What you can do
* Start at the studio, step into the cartridge, wake in **Continue Town**, and head into the forest.
* Fight in real time. **Rook** swings a three-hit combo (the third hit is ember and sets enemies burning). **Morrow** joins at the forest edge and fires spark bolts. Swap with Q and R.
* Dodge (brief invulnerability), guard (raise it just before a hit to parry), build the team meter and fire a team special. Spark on something burning is an **Overload**, ember on something shocked is a **Short Circuit**.
* Use three **Game Changer chips**: Overclock (E), Second Save, Lantern Patch (lights dark rooms).
* Explore the Green Memory, the **Rootbound Library** (a hall behind a thorn gate, the stacks, a dark annex holding the key) and beat **The Forgotten Stag**, a three-phase boss.
* Do five side quests (Pip's lantern, Mabel's names, Tobias's moss, Wren's markers, the fountain). Town changes as things are restored.
* Open the pause menu (Esc, Tab or `=`): party and gear, chips, quest log, options (volume, text speed, calm mode, scanlines, copy your save).
* See the chapter end: dedication, credits, and a way back in to keep exploring. After the chapter, look for a book-shaped gap in the library stacks.

### How it is checked
* **261 automated tests** (simulation, combat, party, saves, quest and story flow, key door and thorn gate, the ending, the music notation, settings, and a balance check that fights the Stag with a simple bot). They run headless under Node.
* **A map checker** (`npx tsx tools/scripts/check-maps.ts`) walks every map the way a player could and reports anything buried in a wall or unreachable.
* **Real browser runs** in headless Chromium: `tools/scripts/chapter1-tour.mjs` plays real combat through the real build and screenshots it; `offline-check.mjs` proves the game reloads with the network cut; `menu-tour.mjs` renders every music track offline and reports its loudness. All finish with zero console errors.

### What is not built
See [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md). In short: the other regions and four of the six heroes, gamepad support, key remapping, a CRT shader, and any human playtest or tuning by ear and by feel.

## Make it yours

The dedication, optional "For" and "From" lines and the credits are all in **`src/content/gift.ts`**. Edit the text and rebuild. It ships with a neutral placeholder; no names or personal details are in the game.

## Play it offline

The production build is a PWA: after one visit it caches itself and loads with no connection. Saves live in the browser (localStorage), separate from that cache.

```bash
npm run build && npm run preview     # then "install" it from the browser menu
npm run build:single                 # one self-contained dist-single/index.html (no PWA bits)
```

## Save data

The game autosaves when you arrive somewhere new and after each conversation, to browser storage (one slot is used in the interface, the format supports three). If a save is damaged the game restores the previous one and tells you. If the browser will not store anything (some private modes) you are told on the title screen. **Options, Copy save to clipboard** gives you the save as plain text. Importing it back is implemented and tested in `src/save/store.ts`, but there is no import screen yet.

## Single-file build

`npm run build:single` writes `dist-single/index.html`, one self-contained file (about 210 kB) that runs offline, including straight from a folder.

## Licence

Game code: MIT. Third-party notices are listed in `THIRD_PARTY_NOTICES.md` when included.
