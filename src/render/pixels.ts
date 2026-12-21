/**
 * Pixel-art data model. Art in this game is authored as rows of characters,
 * one character per pixel, mapped to colours by a legend. That keeps every
 * pixel deliberate and diff-able, and lets tests check sizes and palettes.
 * This file is pure data handling with no DOM, so it runs in Node.
 */

export interface PixelImage {
  readonly w: number;
  readonly h: number;
  /** RGBA, row-major. */
  readonly data: Uint8ClampedArray;
}

export type Legend = Readonly<Record<string, string>>;

export function hexToRgba(hex: string): [number, number, number, number] {
  let h = hex.startsWith('#') ? hex.slice(1) : hex;
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (h.length !== 6 && h.length !== 8) throw new Error(`Bad colour "${hex}"`);
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) throw new Error(`Bad colour "${hex}"`);
  if (h.length === 8) return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  return [(n >>> 16) & 255, (n >>> 8) & 255, n & 255, 255];
}

/**
 * Turn rows of characters into an image. `.` and space are transparent.
 * Throws with the sprite name, row and column on any ragged row or unknown
 * character, so mistakes in hand-authored art are found immediately.
 */
export function parsePixels(rows: readonly string[], legend: Legend, name = 'image'): PixelImage {
  if (rows.length === 0) throw new Error(`${name}: no rows`);
  const w = (rows[0] as string).length;
  const h = rows.length;
  const data = new Uint8ClampedArray(w * h * 4);
  const cache = new Map<string, [number, number, number, number]>();
  for (let y = 0; y < h; y++) {
    const row = rows[y] as string;
    if (row.length !== w) throw new Error(`${name}: row ${y} has width ${row.length}, expected ${w}`);
    for (let x = 0; x < w; x++) {
      const ch = row[x] as string;
      if (ch === '.' || ch === ' ') continue;
      let rgba = cache.get(ch);
      if (!rgba) {
        const hex = legend[ch];
        if (hex === undefined) throw new Error(`${name}: unknown pixel "${ch}" at row ${y}, col ${x}`);
        rgba = hexToRgba(hex);
        cache.set(ch, rgba);
      }
      const i = (y * w + x) * 4;
      data[i] = rgba[0];
      data[i + 1] = rgba[1];
      data[i + 2] = rgba[2];
      data[i + 3] = rgba[3];
    }
  }
  return { w, h, data };
}

export function blank(w: number, h: number): PixelImage {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

export function flipH(img: PixelImage): PixelImage {
  const out = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const s = (y * img.w + x) * 4;
      const d = (y * img.w + (img.w - 1 - x)) * 4;
      out[d] = img.data[s] as number;
      out[d + 1] = img.data[s + 1] as number;
      out[d + 2] = img.data[s + 2] as number;
      out[d + 3] = img.data[s + 3] as number;
    }
  }
  return { w: img.w, h: img.h, data: out };
}

/** Draw `over` onto a copy of `base` at (ox, oy). Opaque pixels of `over` win. */
export function overlay(base: PixelImage, over: PixelImage, ox = 0, oy = 0): PixelImage {
  const out = new Uint8ClampedArray(base.data);
  for (let y = 0; y < over.h; y++) {
    const ty = y + oy;
    if (ty < 0 || ty >= base.h) continue;
    for (let x = 0; x < over.w; x++) {
      const tx = x + ox;
      if (tx < 0 || tx >= base.w) continue;
      const s = (y * over.w + x) * 4;
      if ((over.data[s + 3] as number) === 0) continue;
      const d = (ty * base.w + tx) * 4;
      out[d] = over.data[s] as number;
      out[d + 1] = over.data[s + 1] as number;
      out[d + 2] = over.data[s + 2] as number;
      out[d + 3] = over.data[s + 3] as number;
    }
  }
  return { w: base.w, h: base.h, data: out };
}

/** Stack images vertically. All must be the same width. */
export function stackV(...parts: PixelImage[]): PixelImage {
  const w = (parts[0] as PixelImage).w;
  let h = 0;
  for (const p of parts) {
    if (p.w !== w) throw new Error(`stackV: width mismatch ${p.w} vs ${w}`);
    h += p.h;
  }
  const out = blank(w, h);
  let y = 0;
  let res: PixelImage = out;
  for (const p of parts) {
    res = overlay(res, p, 0, y);
    y += p.h;
  }
  return res;
}

/** Replace colours: map of "#rrggbb" -> "#rrggbb". Used for palette-swapped NPCs. */
export function swapColors(img: PixelImage, map: Readonly<Record<string, string>>): PixelImage {
  const pairs = Object.entries(map).map(([a, b]) => [hexToRgba(a), hexToRgba(b)] as const);
  const out = new Uint8ClampedArray(img.data);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    for (const [from, to] of pairs) {
      if (out[i] === from[0] && out[i + 1] === from[1] && out[i + 2] === from[2]) {
        out[i] = to[0];
        out[i + 1] = to[1];
        out[i + 2] = to[2];
        break;
      }
    }
  }
  return { w: img.w, h: img.h, data: out };
}

/** Distinct opaque colours used, as #rrggbb strings. */
export function colorsUsed(img: PixelImage): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < img.data.length; i += 4) {
    if ((img.data[i + 3] as number) === 0) continue;
    set.add('#' + [img.data[i], img.data[i + 1], img.data[i + 2]].map((v) => (v as number).toString(16).padStart(2, '0')).join(''));
  }
  return set;
}

export function flipV(img: PixelImage): PixelImage {
  const out = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < img.h; y++) {
    const s = y * img.w * 4;
    const d = (img.h - 1 - y) * img.w * 4;
    out.set(img.data.subarray(s, s + img.w * 4), d);
  }
  return { w: img.w, h: img.h, data: out };
}

/** Swap x and y (reflect over the diagonal). Turns a top edge into a left edge. */
export function transpose(img: PixelImage): PixelImage {
  const out = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const s = (y * img.w + x) * 4;
      const d = (x * img.h + y) * 4;
      for (let k = 0; k < 4; k++) out[d + k] = img.data[s + k] as number;
    }
  }
  return { w: img.h, h: img.w, data: out };
}

/**
 * Move the pixels in columns [x0, x1] by (dx, dy). Everything else stays put.
 * Used to turn an authored standing pose into walking poses.
 */
export function shiftColumns(img: PixelImage, x0: number, x1: number, dx: number, dy: number): PixelImage {
  const out = new Uint8ClampedArray(img.data);
  // clear the region
  for (let y = 0; y < img.h; y++) for (let x = x0; x <= x1; x++) out.fill(0, (y * img.w + x) * 4, (y * img.w + x) * 4 + 4);
  for (let y = 0; y < img.h; y++) {
    for (let x = x0; x <= x1; x++) {
      const s = (y * img.w + x) * 4;
      if ((img.data[s + 3] as number) === 0) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= img.w || ty >= img.h) continue;
      const d = (ty * img.w + tx) * 4;
      for (let k = 0; k < 4; k++) out[d + k] = img.data[s + k] as number;
    }
  }
  return { w: img.w, h: img.h, data: out };
}

/** Alpha mask: which pixels are opaque. */
export function isOpaque(img: PixelImage, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < img.w && y < img.h && (img.data[(y * img.w + x) * 4 + 3] as number) > 0;
}

/**
 * Run-length row builder for big flat sprites. Tokens are separated by spaces:
 *   "k1 R44 k1"       one k, forty four R, one k
 *   "=RrRr"           literal characters
 *   ".8"              eight transparent pixels
 * Throws if the row is not exactly `width` wide, so miscounts surface at once.
 */
export function rl(spec: string, width: number): string {
  let out = '';
  for (const tok of spec.trim().split(/\s+/)) {
    if (tok.startsWith('=')) out += tok.slice(1);
    else {
      const ch = tok[0] as string;
      const n = parseInt(tok.slice(1), 10);
      if (!Number.isFinite(n) || n < 0) throw new Error(`rl: bad token "${tok}" in "${spec}"`);
      out += ch.repeat(n);
    }
  }
  if (out.length !== width) throw new Error(`rl: row is ${out.length} wide, expected ${width}: "${spec}"`);
  return out;
}

/** Centre each row in `width` using transparent padding. Row lengths must have the same parity as width. */
export function ctr(width: number, rows: readonly string[]): string[] {
  return rows.map((r, i) => {
    const gap = width - r.length;
    if (gap < 0 || gap % 2 !== 0) throw new Error(`ctr: row ${i} "${r}" (${r.length}) cannot centre in ${width}`);
    const pad = '.'.repeat(gap / 2);
    return pad + r + pad;
  });
}

/** Every opaque pixel painted one colour: the white flash when something is hit. */
export function silhouette(img: PixelImage, color: string): PixelImage {
  const [r, g, b] = hexToRgba(color);
  const out = new Uint8ClampedArray(img.data);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
  }
  return { w: img.w, h: img.h, data: out };
}
