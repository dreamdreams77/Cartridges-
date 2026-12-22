import { writeFileSync } from 'node:fs';
import { cartridge, drawNight } from '../../src/art/title';
import { GLYPHS } from '../../src/art/font';
import { MASTER } from '../../src/art/legend';
import { Font, parseGlyph } from '../../src/render/font';
import { hexToRgba, parsePixels, type PixelImage } from '../../src/render/pixels';
import { encodePng } from '../png';

/**
 * The picture shown when someone shares a link to the game: the title screen, recomposed at
 * 240 x 126 and blown up five times to the usual 1200 x 630. Made only of the game's own art.
 *   npx tsx tools/scripts/make-preview.ts
 */
const W = 240;
const H = 126;
const SCALE = 5;

const small = new Uint8ClampedArray(W * H * 4);
const rect = (x: number, y: number, w: number, h: number, color: string): void => {
  const c = hexToRgba(color);
  for (let py = Math.max(0, y); py < Math.min(H, y + h); py++) {
    for (let px = Math.max(0, x); px < Math.min(W, x + w); px++) small.set(c, (py * W + px) * 4);
  }
};

const font = new Font();
/** Text at a whole-number size, with a one pixel outline that scales with it. */
function text(str: string, y: number, scale: number, color: string): void {
  let x = Math.round((W - font.width(str) * scale) / 2);
  const glyphs = [...str].map((ch) => {
    const at = x;
    x += font.advance(ch) * scale;
    return { at, px: ch === ' ' ? [] : parseGlyph(GLYPHS[ch] as string, ch).px };
  });
  for (const outline of [true, false]) {
    for (const g of glyphs) {
      for (const [gx, gy] of g.px) {
        const o = outline ? scale : 0;
        rect(g.at + gx * scale - o, y + gy * scale - o, scale + o * 2, scale + o * 2, outline ? '#15101f' : color);
      }
    }
  }
}

rect(0, 0, W, H, '#15101f');
drawNight(rect, W, H, 0);
const cart = parsePixels(cartridge(), MASTER, 'cartridge');
const cx = Math.round((W - cart.w) / 2);
for (let y = 0; y < cart.h; y++) {
  for (let x = 0; x < cart.w; x++) {
    const si = (y * cart.w + x) * 4;
    if ((cart.data[si + 3] as number) >= 128) small.set(cart.data.subarray(si, si + 4), ((y + 7) * W + cx + x) * 4);
  }
}
text('CARTRIDGE ZERO', 54, 2, '#ffd45c');
text('The Lost Game That Never Existed', 78, 1, '#f4eef8');

const data = new Uint8ClampedArray(W * SCALE * H * SCALE * 4);
for (let y = 0; y < H * SCALE; y++) {
  for (let x = 0; x < W * SCALE; x++) {
    const si = (Math.floor(y / SCALE) * W + Math.floor(x / SCALE)) * 4;
    data.set(small.subarray(si, si + 4), (y * W * SCALE + x) * 4);
  }
}
writeFileSync('public/preview.png', encodePng({ w: W * SCALE, h: H * SCALE, data } as PixelImage));
console.log('public/preview.png written');
