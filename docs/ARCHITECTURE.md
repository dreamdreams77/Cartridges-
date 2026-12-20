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
   Gfx (320x180 back buffer) --> Screen.present() --> integer-scaled canvas
```

## Modules

| Folder | Responsibility | DOM allowed |
| --- | --- | --- |
| `src/core` | types, seeded RNG, event bus, fixed-step loop | no |
| `src/input` | actions, bindings, input manager, stick maths, keyboard and touch adapters | adapters only |
| `src/world` | tile maps, collision, camera, interactions, NPCs, transitions | no |
| `src/combat` | frame-data attacks, hit resolution, status effects, enemy AI, bosses (Part 2) | no |
| `src/rpg` | stats, party, equipment, items, crafting, quests, chips (Part 2 and 3) | no |
| `src/content` | typed data: maps, NPCs, dialogue, enemies, items, quests | no |
| `src/save` | versioned slots, migration, backup, export/import | storage adapter only |
| `src/render` | screen scaler, Gfx, font, pixel image handling | yes |
| `src/art` | authored pixel data: palette, sprites, tiles, font glyphs | no (data) |
| `src/ui` | dialogue box, HUD, menus | yes |
| `src/scenes` | boot, title, world, menus: glue between input, simulation and rendering | yes |
| `tests` | unit tests, run in Node | n/a |
| `tools` | screenshot and validation scripts | n/a |

## Data first

Maps, NPCs, dialogue, items, enemies, abilities, quests and chips are typed data in `src/content`. A validator test checks cross references (every transition target exists and lands on a walkable tile, every dialogue id exists, every sprite is declared, every map is reachable from its spawn).

## Art pipeline

Sprites and tiles are rows of characters in `src/art/*`, parsed by `render/pixels.ts` against the master legend, uploaded once to offscreen canvases, then blitted. Tests check sizes and palette usage. Art supplied as PNG (hand drawn, commissioned, or converted with Image-to-Pixel) can be dropped into the same atlas.

## Saving

Versioned JSON, three slots, checksum, write to a temp key then commit, previous save kept as backup, migrations by version number, plus export and import to a file so a cleared browser cannot erase a playthrough.

## Resolution and scaling

320x180 back buffer. `computeLayout` picks a whole-number scale when it wastes under 12 percent of the window, otherwise fills. Output uses `imageSmoothingEnabled = false`. Touch controls are a DOM overlay, so they get real multi-touch and large hit targets.

## Third-party code

Three MIT-licensed projects owned by the repository's author are used as tools: webgl-crt-shader (optional CRT display filter), pixel-vfx-codex (baked effect sprite sheets) and Image-to-Pixel (palette and dither tooling). Their notices live in `THIRD_PARTY_NOTICES.md` once code or output from them ships.
