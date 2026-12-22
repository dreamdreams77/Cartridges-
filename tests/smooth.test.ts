import { describe, expect, it } from 'vitest';
import { heldWeapon } from '../src/art/weapons';
import { HEROES, type MeleeStep } from '../src/combat/heroes';
import { FixedStep } from '../src/core/loop';
import { Rng } from '../src/core/rng';
import { WORLD_CONTENT } from '../src/content';
import { makeFrame } from '../src/input/actions';
import { Motion, PixelAxis } from '../src/render/motion';
import { castHold, swingHold } from '../src/render/swing';
import { Camera } from '../src/world/camera';
import { World } from '../src/world/world';

/** Feed the loop the times a screen reports. Returns steps per picture, and where a steady walk is drawn in each. */
function watch(at: (i: number) => number, pictures = 600): { steps: number[]; drawn: number[] } {
  let x = 0;
  let was = 0;
  const loop = new FixedStep(() => {
    was = x;
    x += 1.25;
  });
  const steps: number[] = [];
  const drawn: number[] = [];
  for (let i = 1; i <= pictures; i++) {
    steps.push(loop.advance((at(i) - at(i - 1)) / 1000));
    drawn.push(was + (x - was) * loop.between);
  }
  return { steps, drawn };
}

describe('pictures and simulation steps', () => {
  const wobble = new Rng(3);
  const clocks: Array<[string, (i: number) => number]> = [
    ['exact', (i) => (i * 1000) / 60],
    ['counting whole milliseconds, like Safari', (i) => Math.round((i * 1000) / 60)],
    ['with a little wobble', (i) => (i * 1000) / 60 + wobble.range(-0.4, 0.4)],
    ['at 59.94 Hz', (i) => (i * 1000) / 59.94],
  ];
  it.each(clocks)('a 60 Hz screen gets exactly one step per picture, its clock %s', (_name, at) => {
    expect(new Set(watch(at).steps)).toEqual(new Set([1]));
  });

  it.each([75, 90, 120, 144, 240])('on a %i Hz screen a steady walk is drawn moving in every picture, by the same amount', (hz) => {
    const { drawn } = watch((i) => (i * 1000) / hz);
    const moved = drawn.slice(121).map((v, i) => v - (drawn[120 + i] as number));
    const even = (1.25 * 60) / hz;
    for (const m of moved) expect(Math.abs(m - even)).toBeLessThan(0.01);
  });

  it('a screen with one step per picture shows the newest step, not the one before', () => {
    const loop = new FixedStep(() => {});
    for (let i = 0; i < 90; i++) loop.advance(1 / 60);
    expect(loop.between).toBeGreaterThan(0.95);
  });

  it('a dropped picture is caught up in the next', () => {
    const loop = new FixedStep(() => {});
    loop.advance(1 / 60);
    expect(loop.advance(2 / 60)).toBe(2);
  });
});

describe('drawing between steps', () => {
  it('places things part of the way, and leaves the real position alone', () => {
    const m = new Motion();
    const o = { x: 10, y: 20 };
    m.remember(1, [o]);
    o.x = 12;
    m.begin(1, 0.5);
    expect(m.at(o)).toEqual({ x: 11, y: 20 });
    expect(o).toEqual({ x: 12, y: 20 });
  });

  it('does not slide things that jumped, or things that just appeared', () => {
    const m = new Motion();
    const o = { x: 10, y: 20 };
    m.remember(1, [o]);
    o.x = 90;
    m.begin(1, 0.5);
    expect(m.at(o)).toEqual({ x: 90, y: 20 });
    expect(m.at({ x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
  });

  it('holds still while a menu is open over the world', () => {
    const m = new Motion();
    const o = { x: 10, y: 20 };
    m.remember(1, [o]);
    o.x = 12;
    for (const between of [0.1, 0.9, 0.4]) {
      m.begin(2, between);
      expect(m.at(o)).toEqual({ x: 12, y: 20 });
    }
  });
});

describe('the camera in whole pixels', () => {
  /** Walk right, stop, walk left on a wide map with the real camera, and collect what is drawn. */
  function walk(speed: number, place: (hero: number, cam: number) => number): { hero: number[]; ground: number[]; off: number } {
    const camera = new Camera();
    let x = 900;
    camera.snap(x, 90, 2000, 180);
    const hero: number[] = [];
    const ground: number[] = [];
    let off = 0;
    for (let i = 0; i < 260; i++) {
      x += i < 130 ? speed : i < 160 ? 0 : -speed;
      camera.follow(x, 90, 2000, 180);
      const cam = place(x, camera.x);
      off = Math.max(off, Math.abs(cam - camera.x));
      hero.push(Math.round(x) - cam);
      ground.push(cam);
    }
    return { hero, ground, off };
  }
  /** Times something changed direction within a few pictures. */
  const twitches = (v: number[]): number => {
    let n = 0;
    for (let i = 1; i < v.length; i++) {
      const d = Math.sign((v[i] as number) - (v[i - 1] as number));
      for (let j = i - 1; d && j > Math.max(0, i - 6); j--) {
        const e = Math.sign((v[j] as number) - (v[j - 1] as number));
        if (!e) continue;
        if (e !== d) n++;
        break;
      }
    }
    return n;
  };

  it('does not shake the hero back and forth, which rounding everything separately does', () => {
    let plain = 0;
    // Malachi, Morrow, each of them diagonally, and Morrow walking while shooting.
    for (const speed of [1.25, 1.35, 1.25 * Math.SQRT1_2, 1.35 * Math.SQRT1_2, 0.675]) {
      plain += twitches(walk(speed, (_h, cam) => Math.round(cam)).hero);
      const axis = new PixelAxis();
      const steady = walk(speed, (h, cam) => axis.place(h, cam));
      expect(twitches(steady.hero), `hero at ${speed}`).toBeLessThanOrEqual(2);
      expect(twitches(steady.ground), `ground at ${speed}`).toBeLessThanOrEqual(1);
      expect(steady.off).toBeLessThan(1);
    }
    expect(plain).toBeGreaterThan(100);
  });

  it('follows a jump at once', () => {
    const axis = new PixelAxis();
    axis.place(100, 20);
    expect(axis.place(700, 540)).toBe(540);
  });
});

describe('the freeze on a hit', () => {
  /** The longest freeze and the strongest shake while a hero attacks something next to them. */
  function fight(hero: 'rook' | 'morrow'): { freeze: number; shake: number; hits: number } {
    const w = new World(WORLD_CONTENT, new Rng(4));
    w.unlockHero('morrow');
    w.start('forest_edge', 'from_town');
    for (let i = 0; i < 60; i++) w.update(makeFrame({}));
    w.party.active = hero;
    w.player.facing = 'right';
    w.combat.enemies.length = 0;
    const e = w.combat.spawnEnemy('mossling', w.player.x + 16, w.player.y);
    e.def = { ...e.def, update() {} };
    e.hp = e.maxHp = 9999;
    const out = { freeze: 0, shake: 0, hits: 0 };
    w.combat.events.on('event', (ev) => {
      if (ev.type === 'hitEnemy') out.hits++;
    });
    let run = 0;
    for (let i = 0; i < 26; i++) {
      run = w.combat.hitstop > 0 ? run + 1 : 0;
      w.update(makeFrame({ pressed: i === 0 ? ['attack'] : [], held: ['attack'] }));
      out.freeze = Math.max(out.freeze, run);
      out.shake = Math.max(out.shake, w.combat.shake);
    }
    return out;
  }

  it('is short for an ordinary swing, and does not shake the screen', () => {
    const r = fight('rook');
    expect(r.hits).toBeGreaterThan(0);
    expect(r.freeze).toBe(2);
    expect(r.shake).toBe(0);
  });

  it('never happens for shots, which land while you are running', () => {
    const r = fight('morrow');
    expect(r.hits).toBeGreaterThan(0);
    expect(r.freeze).toBe(0);
    expect(r.shake).toBe(0);
  });
});

describe('swinging a weapon', () => {
  const steps = HEROES.rook.melee as MeleeStep[];

  it('has the blade raised before the hit is live and out in front while it is', () => {
    steps.forEach((ms, step) => {
      expect(swingHold(step, ms.startup - 1, ms, 'right').lean).toBe(-1);
      for (let t = ms.startup; t < ms.startup + ms.active; t++) {
        const h = swingHold(step, t, ms, 'right');
        expect(h.x).toBeGreaterThan(3);
        expect([7, 0, 1]).toContain(h.octant);
        expect(h.lean).toBe(1);
      }
    });
  });

  it('points the way the hero faces', () => {
    const ms = steps[0] as MeleeStep;
    const last = ms.startup + ms.active - 1;
    expect((['right', 'down', 'left', 'up'] as const).map((d) => swingHold(0, last, ms, d).octant)).toEqual([0, 2, 4, 6]);
  });

  it('points a wand along the shot', () => {
    expect([[1, 0], [0.7, 0.7], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => castHold(0, 5, { x: x as number, y: y as number }, 'right').octant)).toEqual([0, 1, 2, 4, 6]);
  });

  it('keeps the hand on the grip in all eight directions', () => {
    for (const id of ['blade', 'ember_blade', 'wand'] as const) {
      for (let o = 0; o < 8; o++) {
        const { img, grip } = heldWeapon(id, o);
        expect(img.data[(grip.y * img.w + grip.x) * 4 + 3], `${id} ${o}`).toBe(255);
        // The far end of the weapon lies the way it points.
        const a = (o * Math.PI) / 4;
        const tip = { x: img.w / 2 - grip.x, y: img.h / 2 - grip.y };
        expect(tip.x * Math.cos(a) + tip.y * Math.sin(a), `${id} ${o}`).toBeGreaterThan(2);
      }
    }
  });
});
