# Third-party notices

## In the game
Nothing. The game ships no third-party code, fonts, images or sounds, and has no runtime dependencies. All pixel art, music and sound effects are original and generated or authored in this repository.

## Development tools (not shipped)
Vite, Vitest, TypeScript and tsx (MIT / Apache-2.0), and Playwright for screenshot checks. They are listed in `package.json` or provided by the environment and are used only to build and test.

## Studied, not used
The repository owner's forks of `webgl-crt-shader` (by Matt Sephton, MIT), `pixel-vfx-codex` and `Image-to-Pixel` were read as references for a CRT filter, baked effects and an art import tool.

The optional CRT display (`src/render/crt.ts`) was written from scratch for this game's 320x180 picture. It uses well-known techniques (barrel distortion, per-row scanlines, a phosphor mask, a small bloom, a vignette), and reading the `webgl-crt-shader` project shaped which effects were worth including, but no code is copied from it. Credit where it is due: if you want the original, tweakable shader, it is at github.com/gingerbeardman/webgl-crt-shader. Nothing from `pixel-vfx-codex` or `Image-to-Pixel` is in this repository. If any code is added later, its notice goes here.

## Reference images
The mood board supplied with the brief was used only for mood and colour direction. No characters, names, logos or sprites from it appear in the game.
