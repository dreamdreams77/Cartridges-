import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/input/manager';
import { isHeld, isPressed, isReleased, makeFrame } from '../src/input/actions';
import { stickVector } from '../src/input/stick';
import { DEFAULT_KEY_BINDINGS, loadBindings } from '../src/input/bindings';

describe('InputManager', () => {
  it('reports a press for exactly one step', () => {
    const m = new InputManager();
    m.press('confirm');
    const a = m.snapshot();
    expect(isPressed(a, 'confirm')).toBe(true);
    expect(isHeld(a, 'confirm')).toBe(true);
    const b = m.snapshot();
    expect(isPressed(b, 'confirm')).toBe(false);
    expect(isHeld(b, 'confirm')).toBe(true);
    m.release('confirm');
    const c = m.snapshot();
    expect(isReleased(c, 'confirm')).toBe(true);
    expect(isHeld(c, 'confirm')).toBe(false);
  });

  it('does not lose a tap that is released before the next step', () => {
    const m = new InputManager();
    m.press('attack');
    m.release('attack');
    const f = m.snapshot();
    expect(isPressed(f, 'attack')).toBe(true);
    expect(isHeld(f, 'attack')).toBe(false);
  });

  it('normalises keyboard diagonals so they are not faster', () => {
    const m = new InputManager();
    m.press('up');
    m.press('right');
    const f = m.snapshot();
    expect(Math.hypot(f.move.x, f.move.y)).toBeCloseTo(1, 6);
    expect(f.move.x).toBeGreaterThan(0);
    expect(f.move.y).toBeLessThan(0);
  });

  it('cancels opposite keys', () => {
    const m = new InputManager();
    m.press('left');
    m.press('right');
    expect(m.snapshot().move).toEqual({ x: 0, y: 0 });
  });

  it('prefers analog stick input and clamps it to the unit circle', () => {
    const m = new InputManager();
    m.setStick(3, 4);
    const f = m.snapshot();
    expect(Math.hypot(f.move.x, f.move.y)).toBeCloseTo(1, 6);
    m.setStick(0, 0);
    expect(m.snapshot().move).toEqual({ x: 0, y: 0 });
  });

  it('releaseAll clears held actions and the stick (tab blur)', () => {
    const m = new InputManager();
    m.press('guard');
    m.setStick(1, 0);
    m.releaseAll();
    const f = m.snapshot();
    expect(f.held).toBe(0);
    expect(f.move).toEqual({ x: 0, y: 0 });
  });
});

describe('makeFrame', () => {
  it('derives movement from held directions', () => {
    expect(makeFrame({ held: ['left'] }).move).toEqual({ x: -1, y: 0 });
    expect(makeFrame({ pressed: ['confirm'] }).held).not.toBe(0);
  });
});

describe('stickVector', () => {
  it('is zero inside the deadzone and for degenerate input', () => {
    expect(stickVector(2, 2, 46)).toEqual({ x: 0, y: 0 });
    expect(stickVector(0, 0, 46)).toEqual({ x: 0, y: 0 });
    expect(stickVector(10, 10, 0)).toEqual({ x: 0, y: 0 });
  });

  it('ramps smoothly to full at the rim and never exceeds 1', () => {
    const half = stickVector(30, 0, 46);
    expect(half.x).toBeGreaterThan(0);
    expect(half.x).toBeLessThan(1);
    const rim = stickVector(46, 0, 46);
    expect(rim.x).toBeCloseTo(1, 6);
    const beyond = stickVector(500, 0, 46);
    expect(beyond.x).toBeCloseTo(1, 6);
  });

  it('keeps direction', () => {
    const v = stickVector(-40, 40, 46);
    expect(v.x).toBeLessThan(0);
    expect(v.y).toBeGreaterThan(0);
    expect(Math.abs(v.x)).toBeCloseTo(Math.abs(v.y), 6);
  });
});

describe('key bindings', () => {
  it('defaults map every movement key', () => {
    expect(DEFAULT_KEY_BINDINGS.ArrowUp).toBe('up');
    expect(DEFAULT_KEY_BINDINGS.KeyA).toBe('left');
  });

  it('loads overrides from storage and survives corrupt data', () => {
    const good = loadBindings({ getItem: () => JSON.stringify({ KeyF: 'attack' }) });
    expect(good.KeyF).toBe('attack');
    expect(good.ArrowUp).toBe('up');
    const bad = loadBindings({ getItem: () => '{not json' });
    expect(bad).toEqual(DEFAULT_KEY_BINDINGS);
    expect(loadBindings(undefined)).toEqual(DEFAULT_KEY_BINDINGS);
  });
});

describe('stick as direction buttons', () => {
  it('a pushed stick presses a direction once, like a key', () => {
    const m = new InputManager();
    m.setStick(0, 0.9);
    const a = m.snapshot();
    expect(isPressed(a, 'down')).toBe(true);
    expect(a.move.y).toBeCloseTo(0.9);
    const b = m.snapshot();
    expect(isPressed(b, 'down')).toBe(false);
    expect(isHeld(b, 'down')).toBe(true);
    m.setStick(0.2, 0.2);
    expect(isHeld(m.snapshot(), 'down')).toBe(false);
  });
});
