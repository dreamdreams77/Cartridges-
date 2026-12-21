/**
 * Tiny authoring canvas for pixel props. Furniture, windows and masonry are
 * made of rectangles and single pixels placed on purpose; `rows()` bakes the
 * result to the same character rows every other sprite uses. This is a
 * drawing aid at author time, not a runtime generator: the output is static.
 */
export class PCanvas {
  private g: string[][];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.g = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  }

  px(x: number, y: number, c: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) (this.g[y] as string[])[x] = c;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: string): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
    return this;
  }

  /** 1px outline of a rectangle. */
  box(x: number, y: number, w: number, h: number, c: string): this {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
    return this;
  }

  /** Outlined, filled rectangle with an optional top-left highlight and bottom-right shade. */
  slab(x: number, y: number, w: number, h: number, fill: string, ink: string, light?: string, shade?: string): this {
    this.rect(x, y, w, h, ink);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
    if (light) {
      this.rect(x + 1, y + 1, w - 2, 1, light);
      this.rect(x + 1, y + 1, 1, h - 2, light);
    }
    if (shade) {
      this.rect(x + 1, y + h - 2, w - 2, 1, shade);
      this.rect(x + w - 2, y + 1, 1, h - 2, shade);
    }
    return this;
  }

  /** Stamp literal pixel rows at (x, y). '.' is transparent and does not overwrite. */
  blit(x: number, y: number, rows: readonly string[]): this {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) {
        const c = r[i] as string;
        if (c !== '.') this.px(x + i, y + j, c);
      }
    });
    return this;
  }

  /** Filled ellipse, used for soft contact shadows. */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
    }
    return this;
  }

  rows(): string[] {
    return this.g.map((r) => r.join(''));
  }
}
