import { SCREEN_H, SCREEN_W, clamp } from '../core/types';

/** Smooth follow camera that never shows beyond the map, and centres maps smaller than the screen. */
export class Camera {
  x = 0;
  y = 0;

  private target(v: number, view: number, mapSize: number): number {
    if (mapSize <= view) return -(view - mapSize) / 2;
    return clamp(v - view / 2, 0, mapSize - view);
  }

  /** Jump straight to the target, used right after loading a map. */
  snap(px: number, py: number, mapW: number, mapH: number): void {
    this.x = this.target(px, SCREEN_W, mapW);
    this.y = this.target(py, SCREEN_H, mapH);
  }

  follow(px: number, py: number, mapW: number, mapH: number): void {
    const tx = this.target(px, SCREEN_W, mapW);
    const ty = this.target(py, SCREEN_H, mapH);
    this.x += (tx - this.x) * 0.2;
    this.y += (ty - this.y) * 0.2;
    if (Math.abs(tx - this.x) < 0.25) this.x = tx;
    if (Math.abs(ty - this.y) < 0.25) this.y = ty;
  }
}
