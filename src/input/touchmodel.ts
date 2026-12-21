import type { Action } from './actions';

/**
 * The touch control model: a state machine with no DOM, no canvas and no clock, so it can be
 * unit tested in Node. The browser layer (touch.ts) turns pointer events into the calls below,
 * and `update()` runs once per simulation step.
 *
 * What a finger means depends on what the game is doing right now:
 *   play    drag anywhere = steer; quick tap = go to / talk to / attack what was tapped
 *   talk    any tap = confirm (advance the text)
 *   other   menus, title, ending: vertical drag = up/down presses (a scroll), quick tap = the scene's own tap handler
 */

export type TouchContext = 'play' | 'talk' | 'other';

export type GoalKind = 'npc' | 'interact' | 'chest' | 'lamp' | 'enemy' | 'ground';

/** Something a tap asked the hero to go and do. */
export interface Goal {
  kind: GoalKind;
  id: string;
  /** World pixels where it was when tapped. `locate` gives where it is now. */
  x: number;
  y: number;
}

/** What the model needs to know about the game. World pixels unless it says game pixels. */
export interface TouchWorld {
  context(): TouchContext;
  /** The hero's feet, or null if there is no world. */
  hero(): { x: number; y: number } | null;
  /** Game pixels (the 320x180 screen) to world pixels. */
  toWorld(gx: number, gy: number): { x: number; y: number };
  /** What a tap at this world point means, or null for nothing worth going to. */
  pickAt(wx: number, wy: number): Goal | null;
  /** Where the goal is now. Null means it is gone (an enemy was defeated, a person left). */
  locate(goal: Goal): { x: number; y: number } | null;
  /** True once the action can start from here: in talking reach, or in attack range. */
  ready(goal: Goal): boolean;
}

/** What the model drives. InputManager satisfies this. */
export interface TouchSink {
  setStick(x: number, y: number): void;
  pulse(a: Action): void;
}

export interface TouchModelConfig {
  /** 'drag' steers from anywhere. 'stick' leaves steering to the old fixed zone. */
  steer: () => 'drag' | 'stick';
  /** Convert client (CSS) pixels to game pixels. */
  toGame: (cx: number, cy: number) => { x: number; y: number };
  /** A quick tap while a menu or title screen is up. */
  onTap: (gx: number, gy: number) => void;
}

/** Finger movement before a touch counts as a drag instead of a tap, in CSS pixels. */
export const DRAG_PX = 10;
/** Dead zone and full-speed radius of drag steering, in CSS pixels. */
export const DEAD_PX = 6;
export const RADIUS_PX = 44;
/** A touch shorter than this, in simulation steps, can still be a tap. */
export const TAP_TICKS = 20;
/** Give up walking to a goal after this many steps, or this many without getting closer. */
export const GOAL_TICKS = 360;
export const STUCK_TICKS = 30;
/** In menus, dragging a finger this far (CSS pixels) is one press of up or down. */
export const SCROLL_PX = 26;

type Role = 'pending' | 'steer' | 'scroll' | 'ignored';

interface Pointer {
  id: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** Drifting anchor for steering. */
  ax: number;
  ay: number;
  ticks: number;
  role: Role;
}

export interface SteerMark {
  /** Where the drag is anchored and where the finger is, in CSS pixels. Null when not steering. */
  anchor: { x: number; y: number };
  finger: { x: number; y: number };
}

export class TouchModel {
  private readonly ptrs = new Map<number, Pointer>();
  private goal: Goal | null = null;
  private goalTicks = 0;
  private bestDist = Infinity;
  private stuck = 0;
  /** True while we have written a non-zero stick and so must write zero when we stop. */
  private owning = false;
  /** Set when an attack tap steered the stick for one frame: clear it next step. */
  private releaseNext = false;

  constructor(
    private readonly cfg: TouchModelConfig,
    private readonly sink: TouchSink,
    private readonly world: () => TouchWorld | null,
  ) {}

  // ------------------------------------------------------------------ state

  get steering(): boolean {
    return this.steerPointer() !== undefined;
  }

  get activeGoal(): Goal | null {
    return this.goal;
  }

  get pointerCount(): number {
    return this.ptrs.size;
  }

  /** For drawing the drag marker. */
  mark(): SteerMark | null {
    const p = this.steerPointer();
    return p ? { anchor: { x: p.ax, y: p.ay }, finger: { x: p.x, y: p.y } } : null;
  }

  private context(): TouchContext {
    return this.world()?.context() ?? 'other';
  }

  private steerPointer(): Pointer | undefined {
    for (const p of this.ptrs.values()) if (p.role === 'steer') return p;
    return undefined;
  }

  /** Does the fixed-zone stick own steering right now? Then this model stays out of it. */
  private legacyStick(): boolean {
    return this.cfg.steer() === 'stick' && this.context() === 'play';
  }

  // ----------------------------------------------------------------- events

  down(id: number, cx: number, cy: number): void {
    this.ptrs.delete(id);
    const ctx = this.context();
    const p: Pointer = { id, x0: cx, y0: cy, x: cx, y: cy, ax: cx, ay: cy, ticks: 0, role: 'pending' };
    this.ptrs.set(id, p);
    if (ctx === 'talk') {
      // Any tap advances the conversation. The finger is then spent.
      this.sink.pulse('confirm');
      p.role = 'ignored';
    } else if (this.legacyStick()) {
      p.role = 'ignored';
    }
  }

  move(id: number, cx: number, cy: number): void {
    const p = this.ptrs.get(id);
    if (!p) return;
    p.x = cx;
    p.y = cy;
    if (p.role === 'pending' && Math.hypot(cx - p.x0, cy - p.y0) >= DRAG_PX) {
      if (this.context() === 'other') {
        p.role = 'scroll';
        p.ay = cy;
      } else if (!this.steerPointer()) {
        p.role = 'steer';
        p.ax = p.x0;
        p.ay = p.y0;
        this.goal = null; // taking the wheel cancels any walk
      }
    }
    if (p.role === 'steer') this.drift(p);
    else if (p.role === 'scroll') this.scrollBy(p);
  }

  /** Menus: every SCROLL_PX of vertical travel is one press. Dragging up moves down the list, like scrolling a page. */
  private scrollBy(p: Pointer): void {
    for (let i = 0; i < 4; i++) {
      const dy = p.y - p.ay;
      if (dy <= -SCROLL_PX) {
        this.sink.pulse('down');
        p.ay -= SCROLL_PX;
      } else if (dy >= SCROLL_PX) {
        this.sink.pulse('up');
        p.ay += SCROLL_PX;
      } else break;
    }
  }

  up(id: number): void {
    const p = this.ptrs.get(id);
    if (!p) return;
    this.ptrs.delete(id);
    if (p.role === 'steer') {
      this.stopOwning();
    } else if (p.role === 'pending' && p.ticks <= TAP_TICKS && Math.hypot(p.x - p.x0, p.y - p.y0) < DRAG_PX) {
      this.tap(p.x, p.y);
    }
  }

  /** The system took the touch away. Never a tap. */
  cancel(id: number): void {
    const p = this.ptrs.get(id);
    if (!p) return;
    this.ptrs.delete(id);
    if (p.role === 'steer') this.stopOwning();
  }

  /** Blur, hidden page, scene change: forget every finger. */
  cancelAll(): void {
    this.ptrs.clear();
    this.goal = null;
    this.stopOwning();
  }

  /** A button was pressed: the player is doing something by hand, so stop auto-walking. */
  buttonPressed(): void {
    this.goal = null;
    if (!this.steerPointer()) this.stopOwning();
  }

  // ----------------------------------------------------------------- update

  /** Once per simulation step, before the input snapshot. */
  update(): void {
    for (const p of this.ptrs.values()) p.ticks++;
    const ctx = this.context();

    if (ctx !== 'play') {
      // A conversation or a menu opened under a dragging finger: let go of the wheel until it lifts.
      for (const p of this.ptrs.values()) if (p.role === 'steer') p.role = 'ignored';
      this.goal = null;
      this.stopOwning();
      return;
    }

    if (this.legacyStick()) {
      this.goal = null;
      return;
    }

    if (this.releaseNext) {
      this.releaseNext = false;
      if (!this.steerPointer() && !this.goal) this.stopOwning();
    }

    const s = this.steerPointer();
    if (s) {
      this.drive(this.steerVector(s));
      return;
    }
    if (ctx === 'play' && this.goal) this.walkGoal();
  }

  // ---------------------------------------------------------------- steering

  /** Move the anchor so the finger is never more than RADIUS_PX from it: reversing never needs a long drag. */
  private drift(p: Pointer): void {
    const dx = p.x - p.ax;
    const dy = p.y - p.ay;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS_PX) {
      const k = (len - RADIUS_PX) / len;
      p.ax += dx * k;
      p.ay += dy * k;
    }
  }

  private steerVector(p: Pointer): { x: number; y: number } {
    const dx = p.x - p.ax;
    const dy = p.y - p.ay;
    const len = Math.hypot(dx, dy);
    if (len <= DEAD_PX) return { x: 0, y: 0 };
    const mag = Math.min(1, (len - DEAD_PX) / (RADIUS_PX - DEAD_PX));
    return { x: (dx / len) * mag, y: (dy / len) * mag };
  }

  private drive(v: { x: number; y: number }): void {
    this.sink.setStick(v.x, v.y);
    this.owning = v.x !== 0 || v.y !== 0;
  }

  private stopOwning(): void {
    if (this.owning) this.sink.setStick(0, 0);
    this.owning = false;
  }

  // -------------------------------------------------------------------- taps

  private tap(cx: number, cy: number): void {
    const g = this.cfg.toGame(cx, cy);
    const ctx = this.context();
    if (ctx === 'other') {
      this.cfg.onTap(g.x, g.y);
      return;
    }
    if (ctx !== 'play' || this.cfg.steer() === 'stick') return;
    const w = this.world();
    if (!w) return;
    const at = w.toWorld(g.x, g.y);
    const goal = w.pickAt(at.x, at.y);
    if (!goal) return;
    this.goal = goal;
    this.goalTicks = 0;
    this.bestDist = Infinity;
    this.stuck = 0;
    // If the second finger tapped while the first steers, act now if we can; walking waits for the wheel.
    if (!this.steerPointer()) this.walkGoal();
    else this.tryAct();
  }

  private tryAct(): void {
    const w = this.world();
    const goal = this.goal;
    if (!w || !goal) return;
    if (w.ready(goal)) this.act(w, goal);
  }

  private walkGoal(): void {
    const w = this.world();
    const goal = this.goal;
    const hero = w?.hero();
    if (!w || !goal || !hero) {
      this.endGoal();
      return;
    }
    const loc = w.locate(goal);
    if (!loc) {
      this.endGoal();
      return;
    }
    if (w.ready(goal)) {
      this.act(w, goal);
      return;
    }
    const dx = loc.x - hero.x;
    const dy = loc.y - hero.y;
    const d = Math.hypot(dx, dy);
    if (goal.kind === 'ground' && d <= 3) {
      this.endGoal();
      return;
    }
    // Give up if we are not getting anywhere (a wall in the way) or it is taking too long.
    if (d < this.bestDist - 0.25) {
      this.bestDist = d;
      this.stuck = 0;
    } else this.stuck++;
    if (++this.goalTicks > GOAL_TICKS || this.stuck > STUCK_TICKS || d === 0) {
      this.endGoal();
      return;
    }
    this.drive({ x: dx / d, y: dy / d });
  }

  private act(w: TouchWorld, goal: Goal): void {
    if (goal.kind === 'ground') {
      this.endGoal();
      return;
    }
    if (goal.kind === 'enemy') {
      const hero = w.hero();
      const loc = w.locate(goal);
      if (hero && loc) {
        const dx = loc.x - hero.x;
        const dy = loc.y - hero.y;
        const d = Math.hypot(dx, dy) || 1;
        // Aim the swing or shot at it for this one step, then let go of the stick.
        this.sink.setStick(dx / d, dy / d);
        this.owning = true;
        this.releaseNext = true;
      }
      this.sink.pulse('attack');
      this.goal = null;
      return;
    }
    // People, signs, chests and lamps: confirm only, so it can never turn into a swing.
    this.sink.pulse('confirm');
    this.endGoal();
  }

  private endGoal(): void {
    this.goal = null;
    if (!this.steerPointer()) this.stopOwning();
  }
}
