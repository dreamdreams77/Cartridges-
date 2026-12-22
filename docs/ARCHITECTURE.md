# Architecture

Plain Canvas 2D, TypeScript (strict), Vite, Vitest. No runtime dependencies and no game engine: the simulation has to run headless under Node for tests, and stay separate from rendering.

## The rule that shapes everything

**Simulation never touches the DOM, canvas, audio or `Math.random`.** It takes an `InputFrame` plus a seeded `Rng` and mutates plain data. Presentation (scenes, renderer, UI, audio) reads that data and listens to events. This is what makes combat tunable, saves reliable and replays testable.

```
keyboard / touch / gamepad
        |  press / release / stick
   InputManager --snapshot()--> InputFrame (plain data, replayable)
        |
   FixedStep (60 Hz)  --> Scene.update(game, frame)  --> simulation (src/world, src/combat, src/rpg)
        |                                                    | events
   requestAnimationFrame --> Scene.render(game, gfx) <--------+
        |
   Gfx (320x180 back buffer) --> Screen.present() --> 320x180 canvas, enlarged by the browser
```

## Modules

| Folder | Responsibility | DOM allowed |
| --- | --- | --- |
| `src/core` | types, seeded RNG, event bus, fixed-step loop | no |
| `src/input` | actions, bindings, input manager, stick maths, keyboard and touch adapters | adapters only |
| `src/world` | tile maps, collision, camera, interactions, NPCs, transitions | no |
| `src/combat` | frame-based attacks, hit resolution, status effects and combos, enemy AI, the boss, party and progression | no |
| `src/audio` | synthesized music (notation as data), sound effect table, Web Audio engine | engine only |
| `src/content` | typed data: maps, NPCs, dialogue, enemies, items, quests | no |
| `src/save` | versioned slots, migration, backup, export/import | storage adapter only |
| `src/render` | screen scaler, Gfx, font, pixel image handling | yes |
| `src/art` | authored pixel data: palette, sprites, tiles, font glyphs | no (data) |
| `src/ui` | dialogue box, HUD, first-play hints, button wording for each device | yes |
| `src/scenes` | boot, title, world, pause menu, ending: glue between input, simulation and rendering | yes |
| `tests` | unit tests, run in Node | n/a |
| `tools` | screenshot tours, map checker, art previews, icon and link preview generators | n/a |

## Data first

Maps, NPCs, dialogue, items, enemies, abilities, quests and chips are typed data in `src/content`. A validator test checks cross references (every transition target exists and lands on a walkable tile, every dialogue id exists, every sprite is declared, every map is reachable from its spawn).

## Art pipeline

Sprites and tiles are rows of characters in `src/art/*`, parsed by `render/pixels.ts` against the master legend, uploaded once to offscreen canvases, then blitted. Tests check sizes and palette usage. Art supplied as PNG (hand drawn, commissioned, or converted with Image-to-Pixel) can be dropped into the same atlas.

## Saving

Versioned JSON, three slots, checksum, write to a temp key then commit, previous save kept as backup, migrations by version number, plus export and import to a file so a cleared browser cannot erase a playthrough.

## Resolution and scaling

320x180 back buffer. `computeLayout` picks a whole-number scale when it wastes under 12 percent of the window, otherwise fills. The visible canvas is also 320x180 and CSS enlarges it with `image-rendering: pixelated`, which the graphics hardware does for next to nothing; drawing the enlarged picture ourselves halved the frame rate on a slow processor. Touch controls are a DOM overlay, so they get real multi-touch and large hit targets.

## Sound

Music and effects are generated with Web Audio: oscillators, shaped noise and a feedback echo. Tracks are looping patterns in a small text notation (`src/audio/music.ts`), effects are short lists of tones (`src/audio/sfx.ts`). Nothing in the simulation calls the audio engine; scenes translate combat events into sounds. The engine does nothing until the first key press or tap, because browsers require that.

## Combat

Frame-based and deterministic. A fight is a state machine per hero (idle, attack steps, dodge, guard, hurt), enemies are small state machines with telegraphed attacks, and everything advances once per 60 Hz tick from an `InputFrame` and the seeded `Rng`. The Forgotten Stag has three phases keyed on remaining health. Tests cover the combo timings, i-frames, parry window, status combos, party rules and the boss phases.

## Map checking

`tools/mapcheck.ts` loads every map into a real `World`, opens every door, flood-fills the walkable area on a 4 px grid from the first spawn, and reports any spawn, enemy, chest, lamp, pickup, sign, exit or trigger that is inside something solid or cannot be reached, plus references to missing dialogue, props, maps and people. A test runs it on every build.

## Third-party code

No third-party code or art ships in the game, and the game has no runtime dependencies. Three MIT-licensed projects by the repository's author (webgl-crt-shader, pixel-vfx-codex, Image-to-Pixel) were studied as possible tools; none is integrated yet. See `THIRD_PARTY_NOTICES.md`.

## Developer tooling

* **Recording and replay** (`src/dev/replay.ts`). A `Recording` is a save snapshot plus one packed `InputFrame` per step. `simulate()` plays one headless; `stateHash()` fingerprints everything that can differ (positions, enemies, flags, party, RNG state, dialogue). Two runs of the same recording must give the same hash, and `tests/dev.test.ts` enforces that. The game feeds a recording back through `Game.playFrames`, into an `ephemeral` `WorldScene` that never writes to the save slot.
* **Console** (`src/dev/console.ts`, exposed as `window.cz`). Works through the world's normal public methods (`give`, `load`, `unlockHero`, flags). The one exception is `god`, a debug flag on `Combat` that is never saved.
* **Touch** (`src/input/touchmodel.ts`, `src/input/touch.ts`). `TouchModel` is a pure state machine (taps, drags, walking to a tapped thing, menu scrolling) with no DOM; it drives the same `InputManager` as the keyboard and pad, and asks the world what a tap means through the small `TouchWorld` interface that `WorldScene` implements. `touch.ts` is the DOM side: pointer events, the buttons (placed by the pure `placeButtons`) and the optional joystick. A touch frame carries an optional `assist` flag that the simulation reads for aim assist; keyboard and pad frames never have it. See `docs/MOBILE_CONTROLS.md`.
* **Gamepad** (`src/input/gamepad.ts`). `readPad` is a pure mapping from a standard-layout pad to actions; `GamepadPoller` diffs it each step and calls the same `InputManager.press/release/setStick` that the keyboard and touch use, so nothing downstream knows which device you are using.
* **Smooth motion** (`src/core/loop.ts`, `src/render/motion.ts`). The simulation steps 60 times a second whatever the screen does. `FixedStep` snaps wobbly frame times to whole steps, and `between` says how far a picture is from the previous step to the latest; `Motion` draws moving things that far along without touching the simulation. `PixelAxis` rounds the camera so that the hero does not flicker by a pixel. Fight artwork is built a little per picture ahead of time (`Assets.prepare`), never in the middle of a swing.
* **CRT filter** (`src/render/crt.ts`). A second canvas, exactly over the game canvas, that draws the 320x180 back buffer through a fragment shader. It owns its failure handling and reports `active`; `Game` falls back to scanlines when it is not.
* **Build info** (`src/dev/build.ts`, injected by `vite.config.ts`). Commit, date and size facts come from the build itself.
