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

/**
 * Mirror a row of left-half pixels into a full row. `shade` recolours the
 * mirrored half, so the light seems to come from the upper left.
 */
export function sym(half: string, shade: Readonly<Record<string, string>> = {}): string {
  const right = [...half].reverse().map((c) => shade[c] ?? c);
  return half + right.join('');
}

/** Mirror a list of half-rows. */
export function symRows(halves: readonly string[], shade: Readonly<Record<string, string>> = {}): string[] {
  return halves.map((h) => sym(h, shade));
}

/**
 * Add a 1px ink outline around every opaque pixel that has none yet. Used on
 * larger creatures drawn from shapes, so the outline follows the silhouette
 * exactly. Output is static author-time art, like the rest of PCanvas.
 */
export function outline(rows: readonly string[], ink = 'k'): string[] {
  const h = rows.length;
  const w = (rows[0] as string).length;
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (rows[y] as string)[x] !== '.';
  return rows.map((r, y) =>
    [...r]
      .map((c, x) => {
        if (c !== '.') return c;
        return solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1) ? ink : '.';
      })
      .join(''),
  );
}

/** Check a sprite is a clean rectangle of the stated size. Throws with the row, so miscounts are found fast. */
export function grid(name: string, w: number, rows: readonly string[], h = rows.length): string[] {
  if (rows.length !== h) throw new Error(`${name}: ${rows.length} rows, expected ${h}`);
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`${name}: row ${i} is ${r.length} wide, expected ${w}: "${r}"`);
  });
  return [...rows];
}
