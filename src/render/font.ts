import { FONT_HEIGHT, FONT_LINE_HEIGHT, GLYPHS, SPACE_WIDTH } from '../art/font';
import { hexToRgba } from './pixels';

interface Glyph {
  w: number;
  /** Ink pixels as [x, y] pairs. */
  px: ReadonlyArray<readonly [number, number]>;
}

/** Fold typographic characters onto the ones the font has. */
export function normalizeText(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\t/g, '  ');
}

export function parseGlyph(spec: string, name = '?'): Glyph {
  let offset = 0;
  let body = spec;
  const m = /^(\d+):/.exec(spec);
  if (m) {
    offset = parseInt(m[1] as string, 10);
    body = spec.slice(m[0].length);
  }
  const rows = body.split('/');
  const w = (rows[0] as string).length;
  if (offset + rows.length > FONT_HEIGHT) throw new Error(`Glyph "${name}" is taller than ${FONT_HEIGHT} rows`);
  const px: Array<readonly [number, number]> = [];
  rows.forEach((row, ry) => {
    if (row.length !== w) throw new Error(`Glyph "${name}" row ${ry} has width ${row.length}, expected ${w}`);
    for (let x = 0; x < w; x++) {
      const c = row[x];
      if (c === '#') px.push([x, ry + offset] as const);
      else if (c !== '.') throw new Error(`Glyph "${name}" has bad character "${c}"`);
    }
  });
  return { w, px };
}

export class Font {
  readonly lineHeight = FONT_LINE_HEIGHT;
  readonly height = FONT_HEIGHT;
  private glyphs = new Map<string, Glyph>();
  private atlases = new Map<string, { canvas: CanvasImageSource; offsets: Map<string, number> }>();
  private warned = new Set<string>();

  constructor(spec: Readonly<Record<string, string>> = GLYPHS) {
    for (const [ch, s] of Object.entries(spec)) this.glyphs.set(ch, parseGlyph(s, ch));
  }

  has(ch: string): boolean {
    return ch === ' ' || this.glyphs.has(ch);
  }

  private glyphFor(ch: string): Glyph | undefined {
    const g = this.glyphs.get(ch);
    if (g) return g;
    if (!this.warned.has(ch)) {
      this.warned.add(ch);
      console.warn(`Font has no glyph for ${JSON.stringify(ch)}`);
    }
    return this.glyphs.get('?');
  }

  /** Advance width of a character including the 1px gap. */
  advance(ch: string): number {
    if (ch === ' ') return SPACE_WIDTH;
    const g = this.glyphFor(ch);
    return g ? g.w + 1 : 0;
  }

  /** Pixel width of a single line of text (no trailing gap). */
  width(text: string): number {
    let w = 0;
    for (const ch of normalizeText(text)) w += this.advance(ch);
    return Math.max(0, w - 1);
  }

  /** Greedy word wrap. Honours explicit newlines. */
  wrap(text: string, maxWidth: number): string[] {
    const out: string[] = [];
    for (const para of normalizeText(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line === '' ? word : `${line} ${word}`;
        if (line !== '' && this.width(test) > maxWidth) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out;
  }

  /** Build the letters in this colour now, rather than the first time something is written in it. */
  prepare(color: string): void {
    this.atlas(color);
  }

  /** Lazily build a glyph strip tinted to one colour. Browser only. */
  private atlas(color: string): { canvas: CanvasImageSource; offsets: Map<string, number> } {
    let a = this.atlases.get(color);
    if (a) return a;
    const entries = [...this.glyphs.entries()];
    const total = entries.reduce((s, [, g]) => s + g.w, 0);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, total);
    canvas.height = FONT_HEIGHT;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const img = ctx.createImageData(canvas.width, canvas.height);
    const [r, g, b] = hexToRgba(color);
    const offsets = new Map<string, number>();
    let x0 = 0;
    for (const [ch, gl] of entries) {
      offsets.set(ch, x0);
      for (const [px, py] of gl.px) {
        const i = (py * canvas.width + x0 + px) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
      x0 += gl.w;
    }
    ctx.putImageData(img, 0, 0);
    a = { canvas, offsets };
    this.atlases.set(color, a);
    return a;
  }

  /** Draw text with its top-left at (x, y). Coordinates are rounded to whole pixels. */
  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, shadow?: string): void {
    x = Math.round(x);
    y = Math.round(y);
    if (shadow) this.draw(ctx, text, x + 1, y + 1, shadow);
    const atlas = this.atlas(color);
    let cx = x;
    for (const ch of normalizeText(text)) {
      if (ch === '\n') continue;
      if (ch === ' ') {
        cx += SPACE_WIDTH;
        continue;
      }
      const g = this.glyphFor(ch);
      if (!g) continue;
      const key = this.glyphs.has(ch) ? ch : '?';
      const off = atlas.offsets.get(key) as number;
      ctx.drawImage(atlas.canvas, off, 0, g.w, FONT_HEIGHT, cx, y, g.w, FONT_HEIGHT);
      cx += g.w + 1;
    }
  }
}
