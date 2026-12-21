import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/input/manager';
import { isHeld, isPressed, isReleased, makeFrame } from '../src/input/actions';
import { stickVector } from '../src/input/stick';
import { GamepadPoller, readPad, type PadState } from '../src/input/gamepad';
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

describe('gamepad', () => {
  const buttons = (down: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));

  it('maps face buttons the way the touch buttons work', () => {
    const r = readPad({ buttons: buttons([0]), axes: [0, 0] });
    expect([...r.held].sort()).toEqual(['attack', 'confirm']);
    expect([...readPad({ buttons: buttons([1]), axes: [0, 0] }).held].sort()).toEqual(['cancel', 'dodge']);
    expect([...readPad({ buttons: buttons([2, 3, 9]), axes: [0, 0] }).held].sort()).toEqual(['chip', 'guard', 'menu']);
  });

  it('either trigger is the special, and the bumpers swap heroes', () => {
    expect([...readPad({ buttons: buttons([6]), axes: [] }).held]).toEqual(['special']);
    expect([...readPad({ buttons: buttons([7]), axes: [] }).held]).toEqual(['special']);
    expect([...readPad({ buttons: buttons([4, 5]), axes: [] }).held].sort()).toEqual(['next', 'prev']);
  });

  it('the d-pad gives directions and an analog trigger counts once pressed far enough', () => {
    expect([...readPad({ buttons: buttons([12, 15]), axes: [] }).held].sort()).toEqual(['right', 'up']);
    const half = Array.from({ length: 17 }, () => ({ pressed: false, value: 0.3 }));
    expect(readPad({ buttons: half, axes: [] }).held.size).toBe(0);
    half[7] = { pressed: false, value: 0.9 };
    expect(readPad({ buttons: half, axes: [] }).held.has('special')).toBe(true);
  });

  it('ignores stick drift inside the dead zone and passes a firm push through', () => {
    expect(readPad({ buttons: [], axes: [0.1, -0.12] }).stick).toEqual({ x: 0, y: 0 });
    const s = readPad({ buttons: [], axes: [1, 0] }).stick;
    expect(s.x).toBeCloseTo(1, 5);
    expect(s.y).toBeCloseTo(0, 5);
  });

  it('survives junk: NaN axes, missing buttons, unknown button numbers', () => {
    const r = readPad({ buttons: [{ pressed: true }, ...Array.from({ length: 30 }, () => ({ pressed: true }))], axes: [Number.NaN, undefined as unknown as number] });
    expect(r.stick).toEqual({ x: 0, y: 0 });
    expect(r.held.size).toBeGreaterThan(0);
  });

  it('the poller presses once, holds, releases, and leaves a touch stick alone', () => {
    const input = new InputManager();
    let pad: PadState | null = { buttons: buttons([0]), axes: [0, 0] };
    const poller = new GamepadPoller(input, () => [pad]);
    poller.poll();
    let f = input.snapshot();
    expect(isPressed(f, 'attack')).toBe(true);
    poller.poll();
    f = input.snapshot();
    expect(isPressed(f, 'attack')).toBe(false);
    expect(isHeld(f, 'attack')).toBe(true);
    pad = { buttons: buttons([]), axes: [0, 0] };
    poller.poll();
    f = input.snapshot();
    expect(isHeld(f, 'attack')).toBe(false);
    // A touch stick set elsewhere is not cancelled by an idle pad.
    input.setStick(1, 0);
    poller.poll();
    expect(input.snapshot().move.x).toBe(1);
    // Unplugging releases everything.
    pad = { buttons: buttons([1]), axes: [0, 0] };
    poller.poll();
    pad = null;
    poller.poll();
    expect(isHeld(input.snapshot(), 'dodge')).toBe(false);
    expect(poller.connected).toBe(false);
  });
});
