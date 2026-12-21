import { mkdirSync, writeFileSync } from 'node:fs';
import { cartridge } from '../../src/art/title';
import { MASTER } from '../../src/art/legend';
import { parsePixels, type PixelImage } from '../../src/render/pixels';
import { encodePng } from '../png';

/**
 * App icons from the game's own cartridge sprite, on the night-sky violet.
 *   npx tsx tools/scripts/make-icons.ts
 */
mkdirSync('public/icons', { recursive: true });
const cart = parsePixels(cartridge(), MASTER, 'cartridge');

function icon(size: number, pad: number): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4);
  const bg = [0x24, 0x1a, 0x35];
  for (let i = 0; i < size * size; i++) data.set([bg[0] as number, bg[1] as number, bg[2] as number, 255], i * 4);
  // a soft lighter vignette in the middle so the cartridge sits in a glow
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
      if (d < 0.7) {
        const k = Math.floor((0.7 - d) * 30);
        const o = (y * size + x) * 4;
        data[o] = Math.min(255, (data[o] as number) + k);
        data[o + 1] = Math.min(255, (data[o + 1] as number) + k);
        data[o + 2] = Math.min(255, (data[o + 2] as number) + k * 2);
      }
    }
  }
  const inner = size - pad * 2;
  const s = Math.max(1, Math.floor(inner / Math.max(cart.w, cart.h)));
  const ox = Math.floor((size - cart.w * s) / 2);
  const oy = Math.floor((size - cart.h * s) / 2);
  for (let y = 0; y < cart.h * s; y++) {
    for (let x = 0; x < cart.w * s; x++) {
      const si = (Math.floor(y / s) * cart.w + Math.floor(x / s)) * 4;
      if ((cart.data[si + 3] as number) < 128) continue;
      data.set(cart.data.subarray(si, si + 4), ((oy + y) * size + ox + x) * 4);
    }
  }
  return { w: size, h: size, data } as PixelImage;
}

writeFileSync('public/icons/icon-192.png', encodePng(icon(192, 28)));
writeFileSync('public/icons/icon-512.png', encodePng(icon(512, 70)));
// Maskable icons keep the picture inside the central 80% so any crop is safe.
writeFileSync('public/icons/icon-maskable-512.png', encodePng(icon(512, 110)));
writeFileSync('public/icons/apple-touch-icon.png', encodePng(icon(180, 26)));
console.log('icons written');
