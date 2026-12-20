# Cartridge Zero: Art Bible

The target is a late-SNES / early-PS1 action RPG that feels rediscovered: handcrafted pixel art, warm lighting against cool shadows, readable silhouettes. Reference moods came from the project moodboard (studio room at dusk, night clockwork castle, teal sunken ruins, neon-and-moss monolith). Only mood and palette are borrowed. No characters, names or logos from other works are used.

## Hard rules

1. **Every pixel is placed on purpose.** Sprites and tiles are authored as rows of characters in `src/art/`, mapped through the master palette. No `fillRect` shapes or runtime-generated textures stand in for final art.
2. **One palette.** Everything draws from `src/art/legend.ts`. A sprite may add a few colours of its own, never a competing ramp.
3. **Hue-shifted ramps.** Shadows lean violet/blue, highlights lean warm yellow. Never darken by mixing in black.
4. **One native pixel density.** 320x180 internal resolution, 16px tiles, no scaled sprites, no rotated sprites, no sub-pixel positions at draw time.
5. **Silhouette first.** Each hero must be identifiable as a solid black shape at 1x.
6. **Outlines.** 1px ink (`k`) outer outline on characters and props. Terrain tiles are outline-free so they tile cleanly.
7. **Light from the upper left.** Highlights top-left, shadows bottom-right, cast shadows fall down-right.

## Grid and sizes

| Thing | Size |
| --- | --- |
| Tile | 16x16 |
| Hero / NPC | 16x24, feet box 10x6 at the bottom centre |
| Small enemy | 16x16 to 24x24 |
| Large enemy | 32x32 |
| Boss | 48x48 to 96x96 |
| Portrait | 48x48 (dialogue), 24x24 (HUD) |
| Item / chip icon | 12x12 |
| UI font | CZ Pixel, 9px cell, drawn in `src/art/font.ts` |

## Layers (back to front)

ground, objects (solid props and walls), entities (y-sorted by feet), above (tree canopies, roof overhangs, anything the player can walk behind), lighting, weather, UI.

## Palette families

The master legend is grouped into ramps: violet neutrals (`k K d m l w W`), skin (`s S z`), red, orange/yellow, green (`g G h H`), teal/blue (`t T b B n`), pink (`p P u`), wood (`e E f F`) and stone (`a A c C`).

Each region leans on a subset, which gives it identity without breaking the shared look:

| Place | Dominant ramps | Mood |
| --- | --- | --- |
| Studio office (prologue) | violet, pink, teal CRT glow | dusk, cluttered, warm lamp vs cold screen |
| Continue Town | wood, stone, yellow lamps, violet sky | small, half erased, growing warmer as it is restored |
| Green Memory | greens, teal shade, gold shafts of light | overgrown, gentle, a little sad |
| Ironheart | navy, stone, amber windows | night, clockwork, glowing gears |
| Moonfall | violet, pale blue, white | vertical, airy |
| Sunken Signal | teal, blue, pink magic | underwater, signal lights |
| Midnight Fair | pink, yellow, violet | beautiful and unsettling |
| The Last Continue | neon pink/teal over moss and ruin | everything stitched together |

## Erased things

Parts of the world the cartridge has forgotten render as **void tiles**: a flat dark violet with a faint scrolling scanline and a missing-texture checker at the edges. They are the visual language for "removed". Restoring a place swaps void tiles for real ones.

## Animation

* Walk: 4 directions, 4 frame cycle (stand, step, stand, step mirrored) at 8 ticks per frame.
* Idle: breathing bob every 40 ticks, blinking on timers.
* Attacks: telegraph, active, recovery frames defined in data, with hit-stop of 2 to 6 ticks on contact.
* Water, foliage, lamps: 2 to 4 frame loops, 20 to 30 ticks per frame, offset per tile so they do not pulse in unison.
* Screen shake is whole pixels only and always respects the accessibility setting.

## Effects

Combat and spell effects favour hard colour tiers (white core, main colour, dark edge) and break up instead of fading. Large set pieces (ultimates, boss moves) are baked to transparent sprite sheets with the Pixel VFX Codex tooling (MIT) and then recoloured to this palette.

## Optional display filter

A CRT filter (scanlines, soft bloom, slight curvature) is offered as a setting. It is off by default and never required to read the game.

## Accessibility

* Text is never smaller than the 9px font at 1x and a text-size setting scales dialogue.
* Important state is never colour-only: shapes, icons and text also change.
* A high-contrast setting thickens outlines and brightens HUD frames.
* Screen shake, flashes and animation speed are adjustable.
