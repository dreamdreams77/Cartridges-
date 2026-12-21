import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { TILE_ART, EDGE_MASK_N, EDGE_MASK_NUB } from '../src/art/tiles';
import { MASTER } from '../src/art/legend';
import { buildCharacter } from '../src/art/characters';
import { PROP_ART, SHADOWS, SHADOW_LEGEND } from '../src/art/props';
import { LOOKS } from '../src/content/looks';
import { colorsUsed, parsePixels, type PixelImage } from '../src/render/pixels';
import { contactSheet, encodePng } from '../tools/png';

const PREVIEW = process.env.ART_PREVIEW === '1';

function save(name: string, img: PixelImage, scale: number): void {
  mkdirSync('shots', { recursive: true });
  writeFileSync(`shots/${name}.png`, encodePng(img, scale));
}

describe('tile art', () => {
  for (const [id, art] of Object.entries(TILE_ART)) {
    it(`${id} is 16x16 on every frame and uses only master colours`, () => {
      expect(art.frames.length).toBeGreaterThan(0);
      for (const f of art.frames) {
        const img = parsePixels(f, MASTER, id);
        expect(img.w).toBe(16);
        expect(img.h).toBe(16);
        // terrain must be fully opaque so tiles never show holes
        expect(colorsUsed(img).size).toBeGreaterThan(1);
        for (let i = 3; i < img.data.length; i += 4) expect(img.data[i]).toBe(255);
      }
    });
  }

  it('edge masks are 16x16 and use only # and .', () => {
    for (const m of [EDGE_MASK_N, EDGE_MASK_NUB]) {
      expect(m).toHaveLength(16);
      for (const r of m) expect(r).toMatch(/^[#.]{16}$/);
    }
  });

  it('animated tiles declare a speed', () => {
    for (const [id, art] of Object.entries(TILE_ART)) if (art.frames.length > 1) expect(art.speed, id).toBeGreaterThan(0);
  });

  if (PREVIEW) {
    it('writes a tile preview', () => {
      const imgs = Object.values(TILE_ART).flatMap((a) => a.frames.map((f) => parsePixels(f, MASTER)));
      save('art-tiles', contactSheet(imgs, 8), 6);
    });
  }
});

describe('character art', () => {
  for (const [id, look] of Object.entries(LOOKS)) {
    it(`${id} builds 4 directions of 16x24 frames with a 4 frame walk`, () => {
      const c = buildCharacter(look);
      for (const dir of ['down', 'up', 'left', 'right'] as const) {
        const idle = c.idle[dir];
        expect([idle.w, idle.h]).toEqual([16, 24]);
        expect(c.walk[dir]).toHaveLength(4);
        for (const f of c.walk[dir]) expect([f.w, f.h]).toEqual([16, 24]);
        // outline is present and the figure is not empty
        expect(colorsUsed(idle).has('#15101f')).toBe(true);
      }
    });

    it(`${id} walk frames differ from standing (legs actually move)`, () => {
      const c = buildCharacter(look);
      for (const dir of ['down', 'left'] as const) {
        const [stand, a, , b] = c.walk[dir] as [PixelImage, PixelImage, PixelImage, PixelImage];
        expect(Buffer.from(a.data).equals(Buffer.from(stand.data))).toBe(false);
        expect(Buffer.from(b.data).equals(Buffer.from(a.data))).toBe(false);
      }
    });
  }

  it('characters are distinguishable from each other', () => {
    const seen = new Set<string>();
    for (const look of Object.values(LOOKS)) seen.add(Buffer.from(buildCharacter(look).idle.down.data).toString('base64'));
    expect(seen.size).toBe(Object.keys(LOOKS).length);
  });

  if (PREVIEW) {
    it('writes a character preview', () => {
      const imgs: PixelImage[] = [];
      for (const look of Object.values(LOOKS)) {
        const c = buildCharacter(look);
        for (const dir of ['down', 'up', 'left', 'right'] as const) imgs.push(...c.walk[dir]);
      }
      save('art-characters', contactSheet(imgs, 16), 5);
    });
  }
});

describe('prop art', () => {
  for (const [id, art] of Object.entries(PROP_ART)) {
    it(`${id}: frames share one size and parse against the master palette`, () => {
      expect(art.frames.length).toBeGreaterThan(0);
      const imgs = art.frames.map((f) => parsePixels(f, MASTER, id));
      for (const i of imgs) {
        expect([i.w, i.h]).toEqual([imgs[0]?.w, imgs[0]?.h]);
        expect(i.w % 8).toBe(0);
        expect(colorsUsed(i).size).toBeGreaterThan(2);
      }
      if (art.frames.length > 1) expect(art.speed, id).toBeGreaterThan(0);
    });
  }

  it('shadows parse and are semi transparent', () => {
    for (const [id, rows] of Object.entries(SHADOWS)) {
      const img = parsePixels(rows, SHADOW_LEGEND, `shadow-${id}`);
      expect(img.data.some((v, i) => i % 4 === 3 && v > 0 && v < 255)).toBe(true);
    }
  });

  if (PREVIEW) {
    it('writes a prop preview', () => {
      const imgs = Object.values(PROP_ART).flatMap((a) => a.frames.map((f) => parsePixels(f, MASTER)));
      save('art-props', contactSheet(imgs, 6, 3), 4);
    });
  }
});
