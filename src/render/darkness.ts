import { SCREEN_H, SCREEN_W } from '../core/types';
import { blank, type PixelImage } from './pixels';
import { toDrawable, type Drawable, type Gfx } from './gfx';

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A round window cut out of the dark, with a dithered edge so it stays pixel art. */
function makeHole(r: number): PixelImage {
  const s = r * 2 + 2;
  const img = blank(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - r - 0.5, (y - r - 0.5) * 1.15);
      const t = 1 - d / r;
      if (t <= 0) continue;
      // fully clear in the middle, a dithered band at the rim
      const edge = Math.min(1, t / 0.38);
      const threshold = ((BAYER4[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16;
      if (edge > threshold) img.data[(y * s + x) * 4 + 3] = 255;
    }
  }
  return img;
}

/**
 * Darkness over a room: a dark wash with soft-edged windows cut out around
 * the hero and any light source. Drawn to a scratch canvas, then laid over the scene.
 */
export class Darkness {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private holes = new Map<number, Drawable>();

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SCREEN_W;
    this.canvas.height = SCREEN_H;
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  private hole(r: number): Drawable {
    let d = this.holes.get(r);
    if (!d) {
      d = toDrawable(makeHole(r));
      this.holes.set(r, d);
    }
    return d;
  }

  /** `windows` are screen-space centres and radii. */
  draw(g: Gfx, windows: Array<{ x: number; y: number; r: number }>, strength = 0.93): void {
    const c = this.ctx;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, SCREEN_W, SCREEN_H);
    c.fillStyle = '#0c0816';
    c.fillRect(0, 0, SCREEN_W, SCREEN_H);
    c.globalCompositeOperation = 'destination-out';
    for (const w of windows) {
      const h = this.hole(Math.round(w.r));
      c.drawImage(h.canvas, Math.round(w.x - h.w / 2), Math.round(w.y - h.h / 2));
    }
    c.globalCompositeOperation = 'source-over';
    const ctx = g.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = strength;
    ctx.drawImage(this.canvas, 0, 0);
    ctx.globalAlpha = prev;
  }
}
