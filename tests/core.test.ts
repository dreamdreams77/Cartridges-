import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { FixedStep } from '../src/core/loop';
import { EventBus } from '../src/core/events';
import { dirFromVec, rectsOverlap } from '../src/core/types';

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('differs between seeds and stays in [0,1)', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    expect(a.next()).not.toBe(b.next());
    const r = new Rng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('can save and restore its state', () => {
    const a = new Rng(7);
    a.next();
    a.next();
    const saved = a.getState();
    const expected = [a.next(), a.next(), a.next()];
    const b = new Rng(0);
    b.setState(saved);
    expect([b.next(), b.next(), b.next()]).toEqual(expected);
  });

  it('int stays in range and pick returns members', () => {
    const r = new Rng(5);
    for (let i = 0; i < 500; i++) expect(r.int(6)).toBeLessThan(6);
    expect(['a', 'b', 'c']).toContain(r.pick(['a', 'b', 'c']));
    expect(() => r.pick([])).toThrow();
  });
});

describe('FixedStep', () => {
  it('runs one step per interval regardless of frame size', () => {
    let n = 0;
    const f = new FixedStep(() => n++, 60);
    expect(f.advance(1 / 60)).toBe(1);
    expect(f.advance(3 / 60)).toBe(3);
    expect(n).toBe(4);
  });

  it('accumulates fractions across frames', () => {
    let n = 0;
    const f = new FixedStep(() => n++, 60);
    // 120 Hz display: two frames per simulation step
    for (let i = 0; i < 240; i++) f.advance(1 / 120);
    expect(n).toBe(120);
  });

  it('caps catch-up after a long stall instead of spiralling', () => {
    let n = 0;
    const f = new FixedStep(() => n++, 60, 5);
    expect(f.advance(10)).toBe(5);
    // and the backlog is dropped, not carried forward
    expect(f.advance(0.001)).toBe(0);
  });

  it('ignores zero, negative and NaN time', () => {
    let n = 0;
    const f = new FixedStep(() => n++, 60);
    f.advance(0);
    f.advance(-1);
    f.advance(NaN);
    expect(n).toBe(0);
  });
});

describe('EventBus', () => {
  it('delivers typed payloads and supports unsubscribe', () => {
    const bus = new EventBus<{ hit: { dmg: number } }>();
    const seen: number[] = [];
    const off = bus.on('hit', (p) => seen.push(p.dmg));
    bus.emit('hit', { dmg: 3 });
    off();
    bus.emit('hit', { dmg: 9 });
    expect(seen).toEqual([3]);
  });
});

describe('geometry helpers', () => {
  it('rectsOverlap treats touching edges as not overlapping', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
  });

  it('dirFromVec picks the dominant axis and keeps facing on pure diagonals', () => {
    expect(dirFromVec(0, 0, 'left')).toBe('left');
    expect(dirFromVec(1, 0.2, 'down')).toBe('right');
    expect(dirFromVec(-0.1, -1, 'down')).toBe('up');
    const k = Math.SQRT1_2;
    expect(dirFromVec(k, k, 'down')).toBe('down');
    expect(dirFromVec(k, k, 'right')).toBe('right');
    expect(dirFromVec(k, k, 'up')).toBe('down');
  });
});
