import { SCREEN_H, SCREEN_W } from '../core/types';
import type { Font } from './font';
import type { PixelImage } from './pixels';

/** Something that can be drawn: a canvas holding one image. */
export interface Drawable {
  readonly canvas: CanvasImageSource;
  readonly w: number;
  readonly h: number;
}

/** Upload a PixelImage to a canvas once, so drawing it later is one drawImage. */
export function toDrawable(img: PixelImage): Drawable {
  const canvas = document.createElement('canvas');
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const id = ctx.createImageData(img.w, img.h);
  id.data.set(img.data);
  ctx.putImageData(id, 0, 0);
  return { canvas, w: img.w, h: img.h };
}

/** Thin drawing helper over the 320x180 back buffer. All coordinates are whole pixels. */
export class Gfx {
  camX = 0;
  camY = 0;

  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly font: Font,
  ) {}

  clear(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }

  setCamera(x: number, y: number): void {
    this.camX = Math.round(x);
    this.camY = Math.round(y);
  }

  /** Filled rectangle in screen space. */
  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  /** Filled rectangle in world space (camera applied). */
  wrect(x: number, y: number, w: number, h: number, color: string): void {
    this.rect(x - this.camX, y - this.camY, w, h, color);
  }

  /** Draw an image at screen position. */
  blit(d: Drawable, x: number, y: number, flipX = false, alpha = 1): void {
    const ctx = this.ctx;
    x = Math.round(x);
    y = Math.round(y);
    const prev = ctx.globalAlpha;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    if (flipX) {
      ctx.save();
      ctx.translate(x + d.w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(d.canvas, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(d.canvas, x, y);
    }
    if (alpha !== 1) ctx.globalAlpha = prev;
  }

  /** Draw an image at world position (camera applied). */
  wblit(d: Drawable, x: number, y: number, flipX = false, alpha = 1): void {
    this.blit(d, x - this.camX, y - this.camY, flipX, alpha);
  }

  /** Draw part of an image, for tile atlases. */
  blitRegion(d: Drawable, sx: number, sy: number, sw: number, sh: number, x: number, y: number): void {
    this.ctx.drawImage(d.canvas, sx, sy, sw, sh, Math.round(x), Math.round(y), sw, sh);
  }

  text(str: string, x: number, y: number, color = '#f4eef8', shadow: string | undefined = '#15101f'): void {
    this.font.draw(this.ctx, str, x, y, color, shadow);
  }

  textCentered(str: string, cx: number, y: number, color = '#f4eef8', shadow: string | undefined = '#15101f'): void {
    this.text(str, cx - this.font.width(str) / 2, y, color, shadow);
  }

  private scratch?: HTMLCanvasElement;

  /**
   * Text blown up by a whole number with a 1px (pre-scale) outline, for titles.
   * Drawn small and scaled with nearest neighbour, so the pixels stay chunky.
   */
  textScaled(str: string, x: number, y: number, scale: number, color = '#f4eef8', outline = '#15101f'): void {
    const w = this.font.width(str) + 2;
    const h = this.font.height + 2;
    let c = this.scratch;
    if (!c) c = this.scratch = document.createElement('canvas');
    if (c.width < w || c.height < h) {
      c.width = Math.max(c.width, w);
      c.height = Math.max(c.height, h);
    }
    const sctx = c.getContext('2d') as CanvasRenderingContext2D;
    sctx.clearRect(0, 0, c.width, c.height);
    for (const [ox, oy] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]] as const) {
      this.font.draw(sctx, str, ox, oy, outline);
    }
    this.font.draw(sctx, str, 1, 1, color);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(c, 0, 0, w, h, Math.round(x), Math.round(y), w * scale, h * scale);
  }

  textScaledCentered(str: string, cx: number, y: number, scale: number, color?: string, outline?: string): void {
    const w = (this.font.width(str) + 2) * scale;
    this.textScaled(str, cx - w / 2, y, scale, color, outline);
  }

  /** Draw a 9-patch style frame: 1px ink border, 1px highlight, panel fill. */
  panel(x: number, y: number, w: number, h: number, fill = '#241a35', border = '#f4eef8'): void {
    this.rect(x + 1, y, w - 2, h, '#15101f');
    this.rect(x, y + 1, w, h - 2, '#15101f');
    this.rect(x + 1, y + 1, w - 2, h - 2, border);
    this.rect(x + 2, y + 2, w - 4, h - 4, fill);
    this.rect(x + 2, y + 2, w - 4, 1, '#3a2d52');
  }

  /** Colour wash over a rectangle in screen space. */
  overlayRect(x: number, y: number, w: number, h: number, color: string, alpha: number): void {
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
    ctx.globalAlpha = prev;
  }

  /** Full-screen colour wash for fades and flashes. */
  overlay(color: string, alpha: number): void {
    if (alpha <= 0) return;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.globalAlpha = prev;
  }
}
