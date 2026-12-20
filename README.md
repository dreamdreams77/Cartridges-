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

Part 1 (foundation) is in progress.

Working and tested:
* Fixed 60 Hz simulation, deterministic seeded RNG, event bus
* Action-mapped input: keyboard, floating-stick touch overlay, per-step input frames
* 320x180 crisp pixel renderer with automatic integer scaling
* Hand-authored bitmap font and a parsed pixel-art pipeline

Not built yet: world maps, combat, party, chips, quests, saves, audio. See `docs/ARCHITECTURE.md` and `docs/ART_BIBLE.md`.

## Save data

Not implemented yet. Planned: three slots in browser storage with backup, plus export and import to a file.

## Licence

Game code: MIT. Third-party notices are listed in `THIRD_PARTY_NOTICES.md` when included.
