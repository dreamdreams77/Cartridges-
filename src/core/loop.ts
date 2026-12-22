import { SIM_HZ } from './types';

/** How far a frame time may sit from a round number of steps and still be taken for it, in seconds. */
const NEAR = 0.001;
/** Where between the last two steps to draw when there is one step per frame: at the newest, near enough. */
const NEWEST = 0.98;

/**
 * Fixed-timestep accumulator. Feed it real elapsed time and it runs the
 * simulation step zero or more times. Rendering happens once per frame
 * regardless, so the simulation stays identical on 60 Hz, 120 Hz or a slow
 * phone. It is plain logic with no timers, so tests drive it by hand.
 *
 * Steps and frames never line up exactly, so `between` says how far the
 * current moment is from the previous step to the latest one, for drawing
 * things part of the way. Without it a 90 Hz screen stands still every third
 * frame.
 */
export class FixedStep {
  private acc = 0;
  readonly interval: number;

  constructor(
    private readonly stepFn: () => void,
    hz: number = SIM_HZ,
    /** Cap per frame. If we fall further behind than this we drop time instead of spiralling. */
    private readonly maxStepsPerFrame = 5,
  ) {
    this.interval = 1 / hz;
  }

  /** 0: draw where things were one step ago. 1: draw where they are now. */
  get between(): number {
    return Math.min(1, this.acc / this.interval);
  }

  /**
   * Browser clocks wobble, and some only count whole milliseconds, so a steady 60 Hz screen reports
   * 16, 17, 17. Taken literally that runs no step in one frame and two in the next. Snap frame times
   * that are clearly meant to be a whole number of steps, or half a step (120 Hz).
   */
  private steady(dt: number): number {
    if (Math.abs(dt - this.interval / 2) < NEAR) return this.interval / 2;
    const steps = Math.round(dt / this.interval);
    if (steps < 1 || Math.abs(dt - steps * this.interval) >= NEAR) return dt;
    // Whole steps leave the remainder alone, so ease it to where drawing adds no delay.
    this.acc += (NEWEST * this.interval - this.acc) * 0.1;
    return steps * this.interval;
  }

  /** Advance by `dt` seconds. Returns how many simulation steps ran. */
  advance(dt: number): number {
    if (!(dt > 0)) return 0;
    const time = this.steady(dt); // first, because it adjusts the remainder itself
    this.acc += Math.min(time, 0.25);
    let steps = 0;
    while (this.acc >= this.interval - 1e-9 && steps < this.maxStepsPerFrame) {
      this.stepFn();
      this.acc -= this.interval;
      steps++;
    }
    if (steps >= this.maxStepsPerFrame) this.acc = 0;
    if (this.acc < 0) this.acc = 0;
    return steps;
  }

  /** Forget accumulated time, for example after the tab was hidden. */
  reset(): void {
    this.acc = 0;
  }
}
