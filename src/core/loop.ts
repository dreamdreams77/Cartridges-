import { SIM_HZ } from './types';

/**
 * Fixed-timestep accumulator. Feed it real elapsed time and it runs the
 * simulation step zero or more times. Rendering happens once per frame
 * regardless, so the simulation stays identical on 60 Hz, 120 Hz or a slow
 * phone. It is plain logic with no timers, so tests drive it by hand.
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

  /** Advance by `dt` seconds. Returns how many simulation steps ran. */
  advance(dt: number): number {
    if (!(dt > 0)) return 0;
    this.acc += Math.min(dt, 0.25);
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
