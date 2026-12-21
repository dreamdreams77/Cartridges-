import { SCREEN_H, SCREEN_W } from '../core/types';

/**
 * auto:    whole-number scale when that wastes little screen, otherwise fill
 * integer: always a whole-number scale (perfect pixels, may leave borders)
 * fill:    scale to fit the window, pixels may vary by one device pixel
 */
export type ScaleMode = 'auto' | 'integer' | 'fill';

export interface Layout {
  /** Device pixels per game pixel. */
  scale: number;
  /** Backing store size in device pixels. */
  backingW: number;
  backingH: number;
  /** Displayed size in CSS pixels. */
  cssW: number;
  cssH: number;
}

export function computeLayout(winW: number, winH: number, dpr: number, mode: ScaleMode = 'auto'): Layout {
  const availW = Math.max(1, winW * dpr);
  const availH = Math.max(1, winH * dpr);
  const fit = Math.min(availW / SCREEN_W, availH / SCREEN_H);
  let scale = fit;
  if (fit >= 1) {
    const whole = Math.floor(fit);
    if (mode === 'integer') scale = whole;
    else if (mode === 'auto' && whole / fit >= 0.88) scale = whole;
  }
  const backingW = Math.round(SCREEN_W * scale);
  const backingH = Math.round(SCREEN_H * scale);
  return { scale, backingW, backingH, cssW: backingW / dpr, cssH: backingH / dpr };
}

/**
 * Owns the visible canvas and the 320x180 back buffer. The game draws only
 * to the back buffer; `present` scales it up with no smoothing so pixels stay
 * crisp at any window size.
 */
export class Screen {
  readonly back: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private readonly out: CanvasRenderingContext2D;
  mode: ScaleMode = 'auto';
  layout: Layout;
  /** Called after every resize, so overlays can follow. */
  onResize: ((l: Layout) => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.back = document.createElement('canvas');
    this.back.width = SCREEN_W;
    this.back.height = SCREEN_H;
    this.ctx = this.back.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.ctx.imageSmoothingEnabled = false;
    this.out = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.layout = computeLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, this.mode);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 150));
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  setMode(mode: ScaleMode): void {
    this.mode = mode;
    this.resize();
  }

  resize(): void {
    const vv = window.visualViewport;
    const w = vv?.width ?? window.innerWidth;
    const h = vv?.height ?? window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    this.layout = computeLayout(w, h, dpr, this.mode);
    const { backingW, backingH, cssW, cssH } = this.layout;
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.out.imageSmoothingEnabled = false;
    this.onResize?.(this.layout);
  }

  /** Copy the back buffer to the screen. */
  present(): void {
    this.out.imageSmoothingEnabled = false;
    this.out.drawImage(this.back, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** Convert client (CSS) pixel coordinates to game pixels. */
  toGame(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * SCREEN_W, y: ((clientY - r.top) / r.height) * SCREEN_H };
  }
}
