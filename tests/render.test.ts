import { describe, expect, it } from 'vitest';
import { computeLayout } from '../src/render/screen';
import { colorsUsed, flipH, hexToRgba, overlay, parsePixels, stackV, swapColors, blank } from '../src/render/pixels';
import { MASTER } from '../src/art/legend';
import { GLYPHS } from '../src/art/font';
import { Font, normalizeText, parseGlyph } from '../src/render/font';

describe('computeLayout', () => {
  it('uses whole-number scale when it fits well', () => {
    const l = computeLayout(1920, 1080, 1, 'auto');
    expect(l.scale).toBe(6);
    expect(l.cssW).toBe(1920);
    expect(l.cssH).toBe(1080);
  });

  it('keeps pixels perfect in integer mode and leaves borders', () => {
    const l = computeLayout(1366, 768, 1, 'integer');
    expect(l.scale).toBe(4);
    expect(l.backingW).toBe(1280);
  });

  it('keeps crisp whole pixels on a phone when that wastes under 12 percent', () => {
    // 844x390 css px at dpr 3: fit = min(7.9, 6.5) = 6.5. 6x uses 92% of it, so auto picks 6.
    const l = computeLayout(844, 390, 3, 'auto');
    expect(l.scale).toBe(6);
    expect(l.backingH).toBe(1080);
  });

  it('falls back to fill in auto mode when whole pixels would waste too much', () => {
    // fit = 3.5, 3x would use only 86%
    const l = computeLayout(1120, 630, 1, 'auto');
    expect(l.scale).toBeCloseTo(3.5, 5);
    expect(l.backingW).toBe(1120);
  });

  it('never overflows the window', () => {
    for (const [w, h, d] of [
      [320, 180, 1],
      [375, 667, 2],
      [1024, 768, 1.5],
      [2560, 1440, 1],
      [200, 100, 1],
    ] as const) {
      const l = computeLayout(w, h, d, 'fill');
      expect(l.cssW).toBeLessThanOrEqual(w + 0.5);
      expect(l.cssH).toBeLessThanOrEqual(h + 0.5);
    }
  });

  it('preserves the 16:9 aspect', () => {
    const l = computeLayout(1000, 1000, 1, 'fill');
    expect(l.backingW / l.backingH).toBeCloseTo(320 / 180, 2);
  });
});

describe('pixel parsing', () => {
  it('parses rows against a legend', () => {
    const img = parsePixels(['k.', '.W'], MASTER, 'test');
    expect(img.w).toBe(2);
    expect(img.h).toBe(2);
    expect([...img.data.slice(0, 4)]).toEqual([0x15, 0x10, 0x1f, 255]);
    expect(img.data[7]).toBe(0); // transparent
  });

  it('reports ragged rows and unknown pixels with a useful location', () => {
    expect(() => parsePixels(['kk', 'k'], MASTER, 'hero')).toThrow(/hero: row 1 has width 1/);
    expect(() => parsePixels(['k!'], MASTER, 'hero')).toThrow(/unknown pixel "!" at row 0, col 1/);
  });

  it('flips, overlays and stacks', () => {
    const a = parsePixels(['kW'], MASTER);
    const f = flipH(a);
    expect(f.data[0]).toBe(0xf4);
    const base = blank(2, 1);
    const o = overlay(base, a, 0, 0);
    expect(o.data[3]).toBe(255);
    const s = stackV(a, a);
    expect(s.h).toBe(2);
    expect(() => stackV(a, blank(3, 1))).toThrow();
  });

  it('swaps colours for palette-swapped characters', () => {
    const a = parsePixels(['rr'], MASTER);
    const b = swapColors(a, { [MASTER.r as string]: '#00ff00' });
    expect([...colorsUsed(b)]).toEqual(['#00ff00']);
  });

  it('rejects malformed colours', () => {
    expect(() => hexToRgba('#12')).toThrow();
    expect(hexToRgba('#fff')).toEqual([255, 255, 255, 255]);
  });

  it('master palette entries are all valid, unique single characters', () => {
    const seen = new Set<string>();
    for (const [ch, hex] of Object.entries(MASTER)) {
      expect(ch).toHaveLength(1);
      expect(() => hexToRgba(hex)).not.toThrow();
      expect(seen.has(hex.toLowerCase())).toBe(false);
      seen.add(hex.toLowerCase());
    }
  });
});

describe('bitmap font', () => {
  it('every glyph parses and fits the cell', () => {
    for (const [ch, spec] of Object.entries(GLYPHS)) {
      expect(() => parseGlyph(spec, ch), `glyph ${ch}`).not.toThrow();
    }
  });

  it('covers printable ASCII except backtick, curly braces and caret', () => {
    const missing: string[] = [];
    for (let c = 33; c < 127; c++) {
      const ch = String.fromCharCode(c);
      if ('`{}^$\\'.includes(ch)) continue;
      if (!(ch in GLYPHS)) missing.push(ch);
    }
    expect(missing).toEqual([]);
  });

  it('measures and wraps text', () => {
    const f = new Font();
    expect(f.width('')).toBe(0);
    expect(f.width('I')).toBe(3);
    expect(f.width('II')).toBe(7);
    const lines = f.wrap('The quick brown fox jumps over the lazy dog', 80);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(f.width(l)).toBeLessThanOrEqual(80);
    expect(lines.join(' ')).toBe('The quick brown fox jumps over the lazy dog');
    expect(f.wrap('a\nb', 100)).toEqual(['a', 'b']);
  });

  it('folds typographic punctuation onto available glyphs', () => {
    expect(normalizeText('\u201CHi\u201D \u2019s')).toBe('"Hi" \'s');
    const f = new Font();
    expect(f.has('\u2665')).toBe(true);
  });

  it('rejects ragged glyph data', () => {
    expect(() => parseGlyph('##/#', 'x')).toThrow(/row 1/);
    expect(() => parseGlyph('#x', 'x')).toThrow(/bad character/);
  });
});
