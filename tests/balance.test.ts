import { describe, expect, it } from 'vitest';
import { fightStag } from '../tools/balance';

const seeds = [1000, 1037, 1074, 1111, 1148, 1185];

describe('the Forgotten Stag, fought by a simple bot', () => {
  it('is a real fight: a button-mashing level 3 party needs well over twenty seconds', () => {
    const runs = seeds.map((s) => fightStag(3, false, s));
    const avg = runs.reduce((a, r) => a + r.ticks, 0) / runs.length / 60;
    expect(avg).toBeGreaterThan(20);
  });

  it('can be beaten: the same bot wins at level 3 within the time limit', () => {
    const runs = seeds.map((s) => fightStag(3, false, s));
    expect(runs.filter((r) => r.won).length).toBeGreaterThanOrEqual(4);
  });

  it('hurts: it does not leave a non-dodging bot untouched', () => {
    const runs = seeds.map((s) => fightStag(3, false, s));
    const avg = runs.reduce((a, r) => a + r.damage, 0) / runs.length;
    expect(avg).toBeGreaterThan(40);
  });

  it.each([2, 3])('rewards dodging: a level %i bot that dodges windups takes less damage than one that never does', (level) => {
    // Single fights vary a lot, so this needs many of them to say anything.
    const many = Array.from({ length: 100 }, (_, i) => 1000 + i * 37);
    const damage = (dodges: boolean): number => many.reduce((a, s) => a + fightStag(level, dodges, s).damage, 0);
    expect(damage(true)).toBeLessThan(damage(false));
  }, 30_000);
});
