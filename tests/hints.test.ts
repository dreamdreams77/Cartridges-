import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { SCREEN_H, SCREEN_W } from '../src/core/types';
import { Rng } from '../src/core/rng';
import { FIRST_MAP, WORLD_CONTENT } from '../src/content';
import { ITEMS } from '../src/content/items';
import { emptyFrame, makeFrame, type Action, type InputFrame } from '../src/input/actions';
import { DEFAULT_KEY_BINDINGS } from '../src/input/bindings';
import { PAD_BUTTONS } from '../src/input/gamepad';
import { BUTTONS as TOUCH_BUTTONS, placeButtons } from '../src/input/touch';
import { Font } from '../src/render/font';
import { BUTTONS, lineFor, pressTo, revealFor, type Device } from '../src/ui/device';
import { TEXT_ROWS, TEXT_W } from '../src/ui/dialogue_box';
import { BUTTONS_LEFT, FIGHT_HINT_TICKS, HINT_DELAY, Hints, hintBox, hintLines, plain, type HintId, type HintView } from '../src/ui/hints';
import { World } from '../src/world/world';

const DEVICES: Device[] = ['keys', 'touch', 'pad'];
const IDS: HintId[] = ['walk', 'look', 'fight'];
const font = new Font();
const width = (s: string): number => font.width(s);

const view = (o: Partial<HintView> = {}): HintView => ({ playing: true, opening: true, beginner: true, enemyNear: false, x: 100, y: 100, screenY: 100, ...o });
const run = (h: Hints, n: number, v: HintView): void => {
  for (let i = 0; i < n; i++) h.update(v);
};

describe('first-play hints', () => {
  it('lets the room settle, then shows how to walk', () => {
    const h = new Hints();
    run(h, HINT_DELAY, view());
    expect(h.current).toBeNull();
    h.update(view());
    expect(h.current).toBe('walk');
  });

  it('moves on to looking at things once you have walked, and stops once you have looked', () => {
    const h = new Hints();
    run(h, HINT_DELAY + 1, view());
    for (let i = 0; i < 30; i++) h.update(view({ x: 100 + i }));
    expect(h.current).toBe('look');
    h.onTalk();
    h.update(view({ x: 130 }));
    expect(h.current).toBeNull();
  });

  it('does not mistake a map change for walking', () => {
    const h = new Hints();
    run(h, HINT_DELAY + 1, view());
    h.update(view({ x: 400, y: 20 }));
    expect(h.current).toBe('walk');
  });

  it('teaches fighting when a creature is near, until a hit lands', () => {
    const h = new Hints();
    const v = view({ opening: false });
    run(h, 60, v);
    expect(h.current).toBeNull();
    h.update({ ...v, enemyNear: true });
    expect(h.current).toBe('fight');
    h.onStrike();
    h.update({ ...v, enemyNear: true });
    expect(h.current).toBeNull();
  });

  it('gives up on the fight hint eventually, and never shows it to a seasoned hero', () => {
    const v = view({ opening: false, enemyNear: true });
    const h = new Hints();
    run(h, FIGHT_HINT_TICKS + 2, v);
    expect(h.current).toBeNull();
    const old = new Hints();
    run(old, 10, { ...v, beginner: false });
    expect(old.current).toBeNull();
  });

  it('says nothing during conversations and map changes', () => {
    const h = new Hints();
    run(h, HINT_DELAY + 1, view());
    h.update(view({ playing: false }));
    expect(h.current).toBeNull();
  });

  it('moves to the top when the hero stands low, without flickering at the boundary', () => {
    const h = new Hints();
    h.update(view({ screenY: 150 }));
    expect(h.atTop).toBe(true);
    h.update(view({ screenY: 130 }));
    expect(h.atTop).toBe(true);
    h.update(view({ screenY: 100 }));
    expect(h.atTop).toBe(false);
    h.update(view({ screenY: 130 }));
    expect(h.atTop).toBe(false);
  });

  it('really does start with the opening room, driven by the real world', () => {
    const w = new World(WORLD_CONTENT, new Rng(1));
    w.start(FIRST_MAP.map, FIRST_MAP.spawn);
    const h = new Hints();
    w.events.on('dialogueStart', () => h.onTalk());
    const seen: string[] = [];
    const step = (input: InputFrame): void => {
      w.update(input);
      h.update(view({ playing: w.state === 'play', opening: !w.flags.has('entered_cartridge'), x: w.player.x, y: w.player.y, screenY: w.player.y - w.camera.y }));
      if (h.current && seen[seen.length - 1] !== h.current) seen.push(h.current);
    };
    for (let i = 0; i < 120; i++) step(emptyFrame());
    for (let i = 0; i < 40; i++) step(makeFrame({ held: ['up'], move: { x: 0, y: -1 } }));
    expect(seen).toEqual(['walk', 'look']);
    step(makeFrame({ pressed: ['confirm'] }));
    expect(w.state).toBe('dialogue');
    expect(h.current).toBeNull();
  });
});

describe('hint panel', () => {
  it('always fits on screen', () => {
    for (const id of IDS) {
      for (const device of DEVICES) {
        for (const joystick of [false, true]) {
          const lines = hintLines(id, device, joystick);
          for (const atTop of [false, true]) {
            for (const hud of [false, true]) {
              const overButtons = device === 'touch';
              const b = hintBox(width, lines, font.lineHeight, { overButtons, atTop, hud });
              const name = `${id} ${device} ${joystick} ${atTop} ${hud}`;
              expect(b.x, name).toBeGreaterThanOrEqual(4);
              expect(b.x + b.w, name).toBeLessThanOrEqual(overButtons ? BUTTONS_LEFT : SCREEN_W - 4);
              expect(b.y, name).toBeGreaterThanOrEqual(4);
              expect(b.y + b.h, name).toBeLessThanOrEqual(SCREEN_H - 4);
            }
          }
        }
      }
    }
  });

  // Landscape sizes in CSS pixels. The last number is a notch on each side, for the phones that have one.
  const SCREENS: Array<[string, number, number, number]> = [
    ['Pixel 7', 915, 412, 0], ['Pixel 7, notch', 915, 412, 47], ['Galaxy S8', 740, 360, 0], ['tall Android, notch', 800, 360, 47],
    ['iPhone 14', 844, 390, 0], ['iPhone 14, notch', 844, 390, 47], ['iPhone SE', 667, 375, 0], ['small Android', 569, 320, 0],
    ['big phone, notch', 932, 430, 47], ['tablet', 1024, 768, 0], ['big tablet', 1366, 1024, 0],
  ];
  for (const [name, w, h, notch] of SCREENS) {
    it(`is clear of every touch button on a ${name} (${w}x${h})`, () => {
      const k = Math.min(w / SCREEN_W, h / SCREEN_H);
      const c = { x: (w - SCREEN_W * k) / 2, y: (h - SCREEN_H * k) / 2, w: SCREEN_W * k, h: SCREEN_H * k };
      const placed = placeButtons(w, h, { top: 0, right: notch, bottom: notch ? 21 : 0, left: notch }, c);
      for (const id of IDS) {
        const lines = hintLines(id, 'touch');
        for (const atTop of [false, true]) {
          const b = hintBox(width, lines, font.lineHeight, { overButtons: true, atTop, hud: id === 'fight' });
          // The opening room (walk, look) shows only the basic buttons; places with creatures show them all.
          const layout = id === 'fight' ? 'full' : 'basic';
          const shown = TOUCH_BUTTONS.filter((q) => q.layouts.includes(layout)).map((q) => q.cls);
          expect(shown.length).toBe(id === 'fight' ? 8 : 3);
          for (const p of placed.filter((q) => shown.includes(q.cls))) {
            const hit = p.x < c.x + (b.x + b.w) * k && p.x + p.w > c.x + b.x * k && p.y < c.y + (b.y + b.h) * k && p.y + p.h > c.y + b.y * k;
            expect(hit, `${id} ${atTop ? 'top' : 'bottom'} vs ${p.cls}`).toBe(false);
          }
        }
      }
    });
  }

  it('pairs its gold markers', () => {
    for (const id of IDS) for (const d of DEVICES) for (const l of hintLines(id, d)) expect(l.split('*').length % 2, l).toBe(1);
  });
});

/** Words that only make sense on a keyboard. */
const KEYBOARD = /arrow keys|WASD|\bShift\b|\bEnter\b|\b(?:Press|press|Hold|hold|with) (?:Q|R|J|K|L|I|E|Z)\b|\bQ or R\b/;

describe('button wording', () => {
  const lines = Object.values(WORLD_CONTENT.dialogues).flatMap((d) => d.lines.map((l) => ({ id: d.id, l })));

  it('never tells a touch or gamepad player to press a key', () => {
    let named = 0;
    for (const { id, l } of lines) {
      if (KEYBOARD.test(l.text)) named++;
      for (const d of ['touch', 'pad'] as const) expect(lineFor(l, d), `${id} (${d})`).not.toMatch(KEYBOARD);
    }
    expect(named).toBeGreaterThanOrEqual(7); // the test is looking at something
    for (const it of Object.values(ITEMS)) {
      expect(it.blurbTouch ?? it.blurb, it.id).not.toMatch(KEYBOARD);
      expect(it.blurbPad ?? it.blurb, it.id).not.toMatch(KEYBOARD);
    }
    for (const id of IDS) for (const d of ['touch', 'pad'] as const) for (const l of hintLines(id, d)) expect(plain(l)).not.toMatch(KEYBOARD);
  });

  it('every version of every line fits in the dialogue box, in characters the font has', () => {
    for (const { id, l } of lines) {
      for (const d of DEVICES) {
        const text = lineFor(l, d);
        expect(font.wrap(text, TEXT_W).length, `${id} (${d}): ${text}`).toBeLessThanOrEqual(TEXT_ROWS);
        for (const ch of text) expect(font.has(ch), `${id} (${d}): "${ch}"`).toBe(true);
        expect(text, id).not.toMatch(/\u2014| - |--/);
      }
    }
  });

  it('names buttons that really do what the text says', () => {
    const touch = (label: string): readonly Action[] => TOUCH_BUTTONS.find((b) => b.label === label)?.actions ?? [];
    expect(touch('A')).toEqual(['confirm', 'attack']);
    expect(touch('B')).toContain('dodge');
    expect(touch('G')).toContain('guard');
    expect(touch('S')).toContain('special');
    expect(touch(BUTTONS.touch.chip)).toContain('chip');
    expect(touch('<')).toContain('prev');
    expect(touch('>')).toContain('next');
    // Standard gamepad: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 and 7 the triggers.
    expect(PAD_BUTTONS[0]).toEqual(['confirm', 'attack']);
    expect(PAD_BUTTONS[1]).toContain('dodge');
    expect(PAD_BUTTONS[2]).toContain('guard');
    expect(PAD_BUTTONS[3]).toContain('chip');
    expect([PAD_BUTTONS[4], PAD_BUTTONS[5]]).toEqual([['prev'], ['next']]);
    expect([PAD_BUTTONS[6], PAD_BUTTONS[7]]).toEqual([['special'], ['special']]);
    const keys: Array<[string, Action]> = [['KeyZ', 'confirm'], ['Enter', 'confirm'], ['KeyJ', 'attack'], ['KeyK', 'dodge'], ['ShiftLeft', 'dodge'], ['KeyL', 'guard'], ['KeyI', 'special'], ['KeyE', 'chip'], ['KeyQ', 'prev'], ['KeyR', 'next'], ['KeyX', 'cancel']];
    for (const [code, action] of keys) expect(DEFAULT_KEY_BINDINGS[code], code).toBe(action);
  });

  it('reveals each version from nothing to complete, alongside the keyboard text', () => {
    const l = { text: 'abcdefghij', touch: 'abcde', pad: 'abcdefghijklmnopqrst' };
    for (const d of DEVICES) {
      expect(revealFor(l, d, 0)).toBe(0);
      expect(revealFor(l, d, 10)).toBe(lineFor(l, d).length);
      for (let i = 1; i <= 10; i++) expect(revealFor(l, d, i)).toBeGreaterThanOrEqual(revealFor(l, d, i - 1));
    }
    expect(revealFor(l, 'keys', 7)).toBe(7);
  });

  it('says how to leave the ending', () => {
    expect(DEVICES.map((d) => pressTo(d, 'keep exploring'))).toEqual(['Press Z to keep exploring', 'Tap to keep exploring', 'Press A to keep exploring']);
  });
});

describe('link preview', () => {
  const html = readFileSync('index.html', 'utf8');
  const og = (p: string): string => new RegExp(`property="og:${p}" content="([^"]*)"`).exec(html)?.[1] ?? '';

  it('points at a picture that exists and is the size it claims', () => {
    const image = og('image');
    expect(image).toBe(`${og('url')}preview.png`);
    expect(image).toMatch(/^https:\/\//);
    expect(existsSync('public/preview.png')).toBe(true);
    const png = readFileSync('public/preview.png');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(og('image:width')), Number(og('image:height'))]);
    expect(png.length).toBeLessThan(300_000);
  });
});
