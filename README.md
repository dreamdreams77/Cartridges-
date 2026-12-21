# CARTRIDGE ZERO
### The Lost Game That Never Existed

An unlabelled cartridge turns up in the abandoned office of a vanished game studio. The world inside remembers being played, but parts of its history, people and places have been erased, and someone removed its ending on purpose.

A retro-inspired real-time action RPG for the browser: desktop keyboard, phone and tablet touch, fully offline once loaded.

> **Status: work in progress.** See [Status](#status) for what is real today. Nothing here is claimed as finished until it runs.

## Run it

Requires Node 20+.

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

Keyboard bindings are stored as an override table and will be remappable in the settings screen.

## Status

**Part 1 (foundation and a playable prototype) is done.** The rest of the game is not built yet.

You can play today: a title screen with Continue and New Game, the studio where the story starts, Continue Town with three people to talk to, a north gate, and the first stretch of the Green Memory forest. Walking, talking, reading signs, map changes with fades, and autosave all work, on keyboard and on touch.

Working and tested (140 tests):
* Fixed 60 Hz simulation, deterministic seeded RNG, event bus
* Action-mapped input: keyboard, floating-stick touch overlay (A, B and menu for now), per-step input frames
* 320x180 crisp pixel renderer with automatic integer scaling
* Hand-authored art: 13 tiles, 5 characters with 4 directions and a walk cycle, 23 props, a bitmap font
* World simulation: pixel-accurate collision with corner slipping, wandering NPCs, flag-driven conversations, map transitions
* Every map is checked by tests: grids are well formed, spawns are walkable, exits, signs and people are reachable, and the player cannot leave the map
* Saves: three slots, checksum, write-verify-then-replace, automatic backup and recovery, export and import (not exposed in the UI yet)

Not built yet: combat, the party, Game Changer chips, quests, the dungeon and boss, the other regions, audio, options, accessibility settings and the gift screens. See `docs/ARCHITECTURE.md` and `docs/ART_BIBLE.md`.

## Save data

The game autosaves when you arrive somewhere new and after each conversation, to browser storage (one slot is used so far, the format supports three). If a save is damaged the game restores the previous one and tells you. If the browser will not store anything (some private modes) you are told on the title screen. Export and import are implemented in `src/save/store.ts` and tested, with a settings screen to follow.

## Single-file build

`npm run build:single` writes `dist-single/index.html`, one self-contained file (about 80 kB) that runs offline, including straight from a folder.

## Licence

Game code: MIT. Third-party notices are listed in `THIRD_PARTY_NOTICES.md` when included.
