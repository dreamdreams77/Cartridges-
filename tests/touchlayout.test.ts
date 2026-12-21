import { describe, expect, it } from 'vitest';
import { placeButtons, unitFor, type Insets, type Placed } from '../src/input/touch';

/** The picture is 16:9, fitted to the window and centred, like Screen does. */
function canvasFor(w: number, h: number) {
  const scale = Math.min(w / 320, h / 180);
  const cw = Math.floor(320 * scale);
  const ch = Math.floor(180 * scale);
  return { x: Math.round((w - cw) / 2), y: Math.round((h - ch) / 2), w: cw, h: ch };
}

const PHONES: Array<[string, number, number]> = [
  ['Pixel 7', 412, 915],
  ['Galaxy S8', 360, 740],
  ['iPhone 14', 390, 844],
  ['iPhone SE', 375, 667],
  ['small Android', 320, 569],
  ['tall Android', 360, 800],
  ['big phone', 430, 932],
];
const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const NOTCHED = (portrait: boolean): Insets => (portrait ? { top: 47, right: 0, bottom: 34, left: 0 } : { top: 0, right: 47, bottom: 21, left: 47 });

const overlaps = (a: Placed, b: Placed): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('touch button layout', () => {
  it('the unit stays between 46 and 66 CSS pixels', () => {
    expect(unitFor(320, 569)).toBe(46);
    expect(unitFor(412, 915)).toBeGreaterThanOrEqual(46);
    expect(unitFor(1024, 1366)).toBe(66);
  });

  for (const [name, pw, ph] of PHONES) {
    for (const landscape of [false, true]) {
      const w = landscape ? ph : pw;
      const h = landscape ? pw : ph;
      for (const safe of [NONE, NOTCHED(!landscape)]) {
        const label = `${name} ${landscape ? 'landscape' : 'portrait'}${safe === NONE ? '' : ' with notch'} (${w}x${h})`;
        it(`${label}: eight buttons, all on screen, all at least 44px, none overlapping`, () => {
          const placed = placeButtons(w, h, safe, canvasFor(w, h));
          expect(placed.map((p) => p.cls).sort()).toEqual(['tc-a', 'tc-b', 'tc-c', 'tc-g', 'tc-menu', 'tc-next', 'tc-prev', 'tc-s']);
          for (const p of placed) {
            expect(p.w, `${p.cls} width`).toBeGreaterThanOrEqual(44);
            expect(p.h, `${p.cls} height`).toBeGreaterThanOrEqual(44);
            expect(p.x, `${p.cls} left`).toBeGreaterThanOrEqual(safe.left);
            expect(p.y, `${p.cls} top`).toBeGreaterThanOrEqual(safe.top);
            expect(p.x + p.w, `${p.cls} right`).toBeLessThanOrEqual(w - safe.right);
            expect(p.y + p.h, `${p.cls} bottom`).toBeLessThanOrEqual(h - safe.bottom);
          }
          for (let i = 0; i < placed.length; i++)
            for (let j = i + 1; j < placed.length; j++) expect(overlaps(placed[i] as Placed, placed[j] as Placed), `${placed[i]?.cls} vs ${placed[j]?.cls}`).toBe(false);
        });
      }
    }
  }

  it('A is the biggest button and sits in the bottom-right corner, where the right thumb rests', () => {
    const placed = placeButtons(915, 412, NONE, canvasFor(915, 412));
    const a = placed.find((p) => p.cls === 'tc-a') as Placed;
    for (const p of placed) if (p !== a) expect(p.w).toBeLessThan(a.w);
    expect(a.x + a.w).toBeGreaterThan(915 - 40);
    expect(a.y + a.h).toBeGreaterThan(412 - 40);
  });

  it('the other thumb buttons are within a thumb reach of A (under 3.5 units)', () => {
    const w = 915;
    const h = 412;
    const placed = placeButtons(w, h, NONE, canvasFor(w, h));
    const u = unitFor(w, h);
    const a = placed.find((p) => p.cls === 'tc-a') as Placed;
    const mid = (p: Placed) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
    for (const cls of ['tc-b', 'tc-g', 'tc-s', 'tc-c']) {
      const p = placed.find((q) => q.cls === cls) as Placed;
      expect(Math.hypot(mid(p).x - mid(a).x, mid(p).y - mid(a).y), cls).toBeLessThan(u * 3.5);
    }
  });

  it('in landscape the picture is covered by buttons only a little, on every phone', () => {
    for (const [name, pw, ph] of PHONES) {
      const w = ph;
      const h = pw;
      if (w / h < 1.5) continue;
      const c = canvasFor(w, h);
      let covered = 0;
      for (const p of placeButtons(w, h, NONE, c)) {
        const ox = Math.max(0, Math.min(p.x + p.w, c.x + c.w) - Math.max(p.x, c.x));
        const oy = Math.max(0, Math.min(p.y + p.h, c.y + c.h) - Math.max(p.y, c.y));
        covered += ox * oy;
      }
      expect(covered / (c.w * c.h), name).toBeLessThan(0.16);
    }
  });

  it('in portrait nothing covers the picture', () => {
    for (const [name, w, h] of PHONES) {
      const c = canvasFor(w, h);
      for (const p of placeButtons(w, h, NONE, c)) {
        const hit = p.x < c.x + c.w && c.x < p.x + p.w && p.y < c.y + c.h && c.y < p.y + p.h;
        expect(hit, `${name} ${p.cls}`).toBe(false);
      }
    }
  });
});
