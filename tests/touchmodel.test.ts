import { describe, expect, it } from 'vitest';
import type { Action } from '../src/input/actions';
import { DEAD_PX, DRAG_PX, GOAL_TICKS, RADIUS_PX, SCROLL_PX, STUCK_TICKS, TAP_TICKS, TouchModel, type Goal, type TouchContext, type TouchWorld } from '../src/input/touchmodel';

/** A hero, a few things to tap, and a sink that records what the model asks for. No DOM. */
function rig(context: TouchContext = 'play', steer: 'drag' | 'stick' = 'drag') {
  const st = {
    ctx: context,
    steer,
    hero: { x: 100, y: 100 },
    /** Where each named thing is. */
    at: new Map<string, { x: number; y: number }>(),
    /** What a tap resolves to, in order. */
    picks: [] as Array<{ hit: (x: number, y: number) => boolean; goal: Goal }>,
    readyDist: 10,
    /** When false the hero never moves, as if a wall were in the way. */
    walks: true,
  };
  const sink = {
    stick: { x: 0, y: 0 },
    pulses: [] as Action[],
    sets: 0,
    setStick(x: number, y: number) {
      this.stick = { x, y };
      this.sets++;
    },
    pulse(a: Action) {
      this.pulses.push(a);
    },
  };
  const taps: Array<{ x: number; y: number }> = [];
  const world: TouchWorld = {
    context: () => st.ctx,
    hero: () => st.hero,
    toWorld: (gx, gy) => ({ x: gx, y: gy }),
    pickAt: (x, y) => st.picks.find((p) => p.hit(x, y))?.goal ?? null,
    locate: (g) => (g.kind === 'ground' ? { x: g.x, y: g.y } : (st.at.get(g.id) ?? null)),
    ready(g) {
      const l = world.locate(g);
      return !!l && Math.hypot(l.x - st.hero.x, l.y - st.hero.y) <= st.readyDist;
    },
  };
  const model = new TouchModel({ steer: () => st.steer, toGame: (x, y) => ({ x, y }), onTap: (x, y) => taps.push({ x, y }) }, sink, () => world);
  /** Run n simulation steps; the hero walks the way the stick points, like the real world would. */
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) {
      model.update();
      if (st.walks) {
        st.hero.x += sink.stick.x * 1.2;
        st.hero.y += sink.stick.y * 1.2;
      }
    }
  };
  const goalNpc: Goal = { kind: 'npc', id: 'wren', x: 200, y: 100 };
  const goalEnemy: Goal = { kind: 'enemy', id: '7', x: 200, y: 100 };
  return { st, sink, taps, model, run, goalNpc, goalEnemy };
}

const tapAt = (m: TouchModel, x: number, y: number, id = 1): void => {
  m.down(id, x, y);
  m.up(id);
};

describe('TouchModel: tap or drag', () => {
  it('a quick tap that barely moves is a tap, not a drag', () => {
    const r = rig();
    r.st.at.set('wren', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalNpc });
    r.model.down(1, 300, 300);
    r.model.move(1, 303, 302);
    r.model.up(1);
    expect(r.model.activeGoal?.id).toBe('wren');
    expect(r.model.steering).toBe(false);
  });

  it('moving DRAG_PX or more turns the touch into steering and cancels any walk', () => {
    const r = rig();
    r.st.at.set('wren', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalNpc });
    tapAt(r.model, 10, 10);
    expect(r.model.activeGoal).not.toBeNull();
    r.model.down(2, 300, 300);
    r.model.move(2, 300 + DRAG_PX - 1, 300);
    expect(r.model.steering).toBe(false);
    r.model.move(2, 300 + DRAG_PX, 300);
    expect(r.model.steering).toBe(true);
    expect(r.model.activeGoal).toBeNull();
  });

  it('a touch held longer than TAP_TICKS is not a tap when it lifts', () => {
    const r = rig();
    r.st.picks.push({ hit: () => true, goal: { kind: 'ground', id: 'g', x: 150, y: 100 } });
    r.model.down(1, 300, 300);
    r.run(TAP_TICKS + 1);
    r.model.up(1);
    expect(r.model.activeGoal).toBeNull();
  });

  it('a tap on nothing does nothing', () => {
    const r = rig();
    tapAt(r.model, 300, 300);
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.pulses).toEqual([]);
  });
});

describe('TouchModel: drag steering', () => {
  it('has a dead zone, then ramps to full speed at RADIUS_PX', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 300 + DRAG_PX, 300); // becomes a steer
    r.run(1);
    // Anchor is at the start point; the finger is DRAG_PX away, past the dead zone.
    expect(r.sink.stick.x).toBeGreaterThan(0);
    expect(r.sink.stick.x).toBeLessThan(0.3);
    r.model.move(1, 300 + RADIUS_PX, 300);
    r.run(1);
    expect(r.sink.stick.x).toBeCloseTo(1, 5);
    expect(r.sink.stick.y).toBeCloseTo(0, 5);
  });

  it('a wobble inside the dead zone does not move the hero', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 300 + DRAG_PX, 300);
    r.model.move(1, 300 + DEAD_PX - 1, 300);
    r.run(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('the anchor follows the finger, so a short drag back turns around', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 300 + 12, 300);
    r.model.move(1, 300 + 200, 300); // a long way right: anchor drifts to 200-RADIUS
    r.run(1);
    expect(r.sink.stick.x).toBeCloseTo(1, 5);
    r.model.move(1, 300 + 200 - RADIUS_PX - 20, 300); // back only RADIUS+20 px: past the anchor
    r.run(1);
    expect(r.sink.stick.x).toBeLessThan(-0.3);
  });

  it('steers in any direction, including diagonals, at a magnitude of at most one', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 330, 330);
    r.model.move(1, 400, 400);
    r.run(1);
    expect(Math.hypot(r.sink.stick.x, r.sink.stick.y)).toBeLessThanOrEqual(1.0000001);
    expect(r.sink.stick.x).toBeGreaterThan(0.5);
    expect(r.sink.stick.y).toBeGreaterThan(0.5);
  });

  it('lifting the steering finger stops the hero', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    expect(r.sink.stick.x).toBeGreaterThan(0);
    r.model.up(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    expect(r.model.steering).toBe(false);
  });

  it('a system cancel stops the hero and is never a tap', () => {
    const r = rig();
    r.st.picks.push({ hit: () => true, goal: { kind: 'ground', id: 'g', x: 150, y: 100 } });
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    r.model.cancel(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    expect(r.model.activeGoal).toBeNull();
    // and a touch that was cancelled before it moved is not a tap either
    r.model.down(2, 10, 10);
    r.model.cancel(2);
    expect(r.model.activeGoal).toBeNull();
  });

  it('cancelAll forgets every finger and any walk (blur, hidden page)', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.model.down(2, 500, 500);
    r.run(1);
    r.model.cancelAll();
    expect(r.model.pointerCount).toBe(0);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('a second dragging finger does not take over or double the steering', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    const before = { ...r.sink.stick };
    r.model.down(2, 500, 500);
    r.model.move(2, 500, 600);
    r.run(1);
    expect(r.sink.stick).toEqual(before);
    r.model.up(2);
    r.run(1);
    expect(r.sink.stick).toEqual(before);
  });

  it('if the steering finger lifts while another is down, steering stops rather than jumping to it', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.model.down(2, 500, 500);
    r.model.move(2, 500, 560);
    r.model.up(1);
    r.run(2);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });
});

describe('TouchModel: walking to a tapped thing', () => {
  it('tapping a person walks to them and confirms once, never attacks', () => {
    const r = rig();
    r.st.at.set('wren', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalNpc });
    tapAt(r.model, 5, 5);
    r.run(200);
    expect(r.sink.pulses).toEqual(['confirm']);
    expect(r.sink.pulses).not.toContain('attack');
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    expect(r.st.hero.x).toBeGreaterThan(150);
  });

  it('tapping an enemy walks into range, aims at it for one step, attacks once, then lets go', () => {
    const r = rig();
    r.st.at.set('7', { x: 200, y: 160 });
    r.st.picks.push({ hit: () => true, goal: r.goalEnemy });
    tapAt(r.model, 5, 5);
    for (let i = 0; i < 300 && r.sink.pulses.length === 0; i++) r.run(1);
    expect(r.sink.pulses).toEqual(['attack']);
    // At the moment of the swing the stick points at the enemy.
    const dx = 200 - r.st.hero.x;
    const dy = 160 - r.st.hero.y;
    const d = Math.hypot(dx, dy);
    expect(r.sink.stick.x).toBeCloseTo(dx / d, 1);
    expect(r.sink.stick.y).toBeCloseTo(dy / d, 1);
    r.run(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    r.run(5);
    expect(r.sink.pulses).toEqual(['attack']);
  });

  it('gives up when it is not getting any closer (a wall in the way)', () => {
    const r = rig();
    r.st.at.set('wren', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalNpc });
    r.st.walks = false;
    tapAt(r.model, 5, 5);
    r.run(STUCK_TICKS + 5);
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    expect(r.sink.pulses).toEqual([]);
  });

  it('gives up after GOAL_TICKS even if it keeps creeping closer', () => {
    const r = rig();
    r.st.at.set('wren', { x: 100000, y: 100 });
    r.st.picks.push({ hit: () => true, goal: { ...r.goalNpc } });
    tapAt(r.model, 5, 5);
    r.run(GOAL_TICKS + 5);
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('drops the goal quietly if the thing is gone (a defeated enemy)', () => {
    const r = rig();
    r.st.at.set('7', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalEnemy });
    tapAt(r.model, 5, 5);
    r.run(5);
    r.st.at.delete('7');
    r.run(2);
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.pulses).toEqual([]);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('tapping open ground walks there and stops without pressing anything', () => {
    const r = rig();
    r.st.readyDist = 3; // on open ground "arrived" means standing on it
    r.st.picks.push({ hit: () => true, goal: { kind: 'ground', id: 'ground', x: 130, y: 100 } });
    tapAt(r.model, 130, 100);
    r.run(100);
    expect(r.model.activeGoal).toBeNull();
    expect(Math.abs(r.st.hero.x - 130)).toBeLessThan(3.5);
    expect(r.sink.pulses).toEqual([]);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('the player taking the wheel, or pressing a button, ends the walk', () => {
    const r = rig();
    r.st.at.set('wren', { x: 200, y: 100 });
    r.st.picks.push({ hit: () => true, goal: r.goalNpc });
    tapAt(r.model, 5, 5);
    r.run(5);
    expect(r.sink.stick.x).toBeGreaterThan(0);
    r.model.buttonPressed();
    expect(r.model.activeGoal).toBeNull();
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('a second finger tapping a target in reach acts at once while the first keeps steering', () => {
    const r = rig();
    r.st.at.set('7', { x: 104, y: 100 });
    r.st.picks.push({ hit: (x) => x > 400, goal: r.goalEnemy });
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    tapAt(r.model, 500, 200, 2);
    expect(r.sink.pulses).toEqual(['attack']);
    expect(r.model.steering).toBe(true);
  });

  it('a second finger tapping a target out of reach waits, then walks there once steering ends', () => {
    const r = rig();
    r.st.at.set('7', { x: 300, y: 100 });
    r.st.picks.push({ hit: (x) => x > 400, goal: r.goalEnemy });
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    tapAt(r.model, 500, 200, 2);
    expect(r.sink.pulses).toEqual([]);
    expect(r.model.activeGoal?.kind).toBe('enemy');
    r.model.up(1);
    r.run(400);
    expect(r.sink.pulses).toEqual(['attack']);
  });
});

describe('TouchModel: contexts', () => {
  it('during a conversation any tap is a confirm press, and nothing else', () => {
    const r = rig('talk');
    r.model.down(1, 50, 50);
    expect(r.sink.pulses).toEqual(['confirm']);
    r.model.up(1);
    expect(r.sink.pulses).toEqual(['confirm']);
    expect(r.model.activeGoal).toBeNull();
  });

  it('during a conversation a dragging finger never steers', () => {
    const r = rig('talk');
    r.model.down(1, 50, 50);
    r.model.move(1, 150, 50);
    r.run(2);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('a conversation opening under a steering finger lets go of the wheel until it lifts', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    expect(r.sink.stick.x).toBeGreaterThan(0);
    r.st.ctx = 'talk';
    r.run(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    r.st.ctx = 'play';
    r.run(2); // the dialogue ended; that same finger is still down but does not resume steering
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    r.model.up(1);
    expect(r.sink.pulses).toEqual([]);
  });

  it('in menus a tap goes to the scene with game coordinates', () => {
    const r = rig('other');
    tapAt(r.model, 123, 45);
    expect(r.taps).toEqual([{ x: 123, y: 45 }]);
  });

  it('in menus dragging never steers; every SCROLL_PX of vertical drag is one press', () => {
    const r = rig('other');
    r.model.down(1, 100, 300);
    // A finger moves in small steps; drag it up by 3 rows' worth plus the slop before it counts as a drag.
    let y = 300;
    for (let i = 0; i < 12; i++) r.model.move(1, 100, (y -= 8));
    r.run(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
    expect(r.sink.pulses.length).toBeGreaterThanOrEqual(2);
    expect(new Set(r.sink.pulses)).toEqual(new Set(['down']));
    // and back the other way is "up"
    for (let i = 0; i < 12; i++) r.model.move(1, 100, (y += 8));
    expect(r.sink.pulses.at(-1)).toBe('up');
    r.model.up(1);
    expect(r.taps).toEqual([]); // a drag is not a tap
  });

  it('a steering finger that is down when a menu opens stops steering', () => {
    const r = rig();
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(1);
    r.st.ctx = 'other';
    r.run(1);
    expect(r.sink.stick).toEqual({ x: 0, y: 0 });
  });

  it('with no world at all (the title screen) touches go to the scene', () => {
    const sink = { setStick() {}, pulse() {} };
    const taps: number[] = [];
    const m = new TouchModel({ steer: () => 'drag', toGame: (x, y) => ({ x, y }), onTap: (x) => taps.push(x) }, sink, () => null);
    tapAt(m, 7, 7);
    expect(taps).toEqual([7]);
  });
});

describe('TouchModel: the optional joystick', () => {
  it('in joystick mode the model stays out of the way while walking around', () => {
    const r = rig('play', 'stick');
    r.st.picks.push({ hit: () => true, goal: { kind: 'ground', id: 'g', x: 150, y: 100 } });
    r.model.down(1, 300, 300);
    r.model.move(1, 360, 300);
    r.run(2);
    expect(r.sink.sets).toBe(0);
    expect(r.model.steering).toBe(false);
    r.model.up(1);
    tapAt(r.model, 300, 300, 2);
    expect(r.model.activeGoal).toBeNull();
  });

  it('but conversations still advance on a tap in joystick mode', () => {
    const r = rig('talk', 'stick');
    r.model.down(1, 50, 50);
    expect(r.sink.pulses).toEqual(['confirm']);
  });
});
