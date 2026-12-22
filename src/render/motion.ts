interface Spot {
  x: number;
  y: number;
}

/** Further than this in one step is a jump (a blink, a new map), not a movement to draw in between. */
const JUMP = 12;

/**
 * Where moving things are drawn between two simulation steps. The simulation
 * moves everything 60 times a second; the screen shows pictures at moments of
 * its own. Presentation only: it remembers positions and never changes them.
 */
export class Motion {
  private was = new Map<object, Spot>();
  private frame = -1;
  private k = 1;

  /** Call just before a simulation step, with everything that might move in it. */
  remember(frame: number, ...groups: Array<Iterable<Spot>>): void {
    this.frame = frame;
    this.was.clear();
    for (const g of groups) for (const o of g) this.was.set(o, { x: o.x, y: o.y });
  }

  /** Call before drawing. If the last step did not move the world (a menu is open), everything is drawn where it is. */
  begin(frame: number, between: number): void {
    this.k = frame === this.frame ? between : 1;
  }

  at(o: Spot): Spot {
    const w = this.was.get(o);
    if (!w || this.k >= 1 || Math.abs(o.x - w.x) > JUMP || Math.abs(o.y - w.y) > JUMP) return o;
    return { x: w.x + (o.x - w.x) * this.k, y: w.y + (o.y - w.y) * this.k };
  }
}

/**
 * The camera in whole pixels. Rounding the camera and the hero separately makes
 * the hero flicker one pixel back and forth while both glide along, because the
 * two cross the half-pixel mark at different moments. So prefer the pixel that
 * keeps the hero still on screen, then the one that keeps the background still,
 * and only otherwise the nearest.
 */
export class PixelAxis {
  private hero = NaN;
  private cam = NaN;

  place(hero: number, cam: number): number {
    const h = Math.round(hero);
    const keepHero = this.cam + h - this.hero;
    this.hero = h;
    if (Math.abs(keepHero - cam) < 1) this.cam = keepHero;
    else if (!(Math.abs(this.cam - cam) < 1)) this.cam = Math.round(cam);
    return this.cam;
  }
}
