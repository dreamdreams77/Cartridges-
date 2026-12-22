import type { Combat, Enemy, Fx, Hazard, Pickup, Projectile } from '../combat/combat';
import type { CreatureId } from '../art/enemies';
import type { Dir } from '../core/types';
import type { Assets } from './assets';
import type { Drawable, Gfx } from './gfx';
import type { Motion } from './motion';

/**
 * Draws fights: creatures, their warnings, shots, effects and pickups. It only
 * reads Combat state. Nothing here changes the simulation, so a fight looks
 * the same on every machine and in every replay.
 */

interface Placement {
  pose: string;
  mirror: boolean;
  /** Extra offset in pixels, for hops and shakes. */
  dx?: number;
  dy?: number;
  alpha?: number;
}

/** Which authored pose to show, from the creature's state. Poses face left; `mirror` turns them. */
function choosePose(e: Enemy, tick: number): Placement {
  const right = e.facing === 'right';
  const shake = e.state.endsWith('windup') || e.state === 'aim' ? (tick % 4 < 2 ? -1 : 1) * (e.t > 8 ? 1 : 0) : 0;
  switch (e.def.id as CreatureId) {
    case 'mossling': {
      if (e.state === 'windup') return { pose: 'windup', mirror: right, dx: shake };
      if (e.state === 'leap') {
        const lift = Math.sin(Math.min(1, e.t / 16) * Math.PI) * 9;
        return { pose: 'leap', mirror: right, dy: -lift };
      }
      const bob = Math.floor((tick + e.id * 7) / 22) % 2;
      return { pose: bob ? 'idle1' : 'idle0', mirror: right };
    }
    case 'seedspitter': {
      if (e.state === 'aim') return { pose: 'aim', mirror: false, dx: shake };
      if (e.state === 'recover') return { pose: 'recover', mirror: false };
      const sway = Math.floor((tick + e.id * 11) / 26) % 2;
      return { pose: sway ? 'idle1' : 'idle0', mirror: false };
    }
    case 'bramble_guard': {
      if (e.state === 'windup') return { pose: 'windup', mirror: false, dx: shake };
      if (e.state === 'slam' || e.state === 'recover') return { pose: 'slam', mirror: false };
      const step = e.state === 'walk' ? Math.floor(tick / 14) % 2 : 0;
      const ab = step ? 'B' : 'A';
      const f: Dir = e.facing;
      if (f === 'down') return { pose: `front${ab}`, mirror: false };
      if (f === 'up') return { pose: `back${ab}`, mirror: false };
      return { pose: `side${ab}`, mirror: right };
    }
    case 'forgotten_stag': {
      switch (e.state) {
        case 'intro':
          return { pose: 'stalkA', mirror: right, alpha: Math.min(1, e.t / 70) };
        case 'charge_windup':
        case 'sweep_windup':
          return { pose: 'windup', mirror: right, dx: shake };
        case 'charge':
          return { pose: 'charge', mirror: right };
        case 'dazed':
          return { pose: 'dazed', mirror: right };
        case 'sweep':
          return { pose: 'sweep', mirror: right };
        case 'spike_windup':
        case 'phase':
          return { pose: 'rear', mirror: right };
        case 'blink_out':
          return { pose: 'stalkA', mirror: right, alpha: Math.max(0, 1 - e.t / 14) };
        case 'blink_in':
          return { pose: 'stalkA', mirror: right, alpha: Math.min(1, e.t / 8) };
        case 'dying':
          return { pose: 'dazed', mirror: right, alpha: 1 - Math.min(1, e.t / 130) * 0.9 };
        default: {
          const step = Math.floor(tick / 12) % 2;
          return { pose: step && e.state === 'stalk' ? 'stalkB' : 'stalkA', mirror: right };
        }
      }
    }
  }
  return { pose: 'idle0', mirror: false };
}

const SHADOW_FOR: Record<string, string> = { mossling: 's', seedspitter: 's', bramble_guard: 'm', forgotten_stag: 'xl' };
/** How many empty rows sit under the feet in each creature's art. */
const FOOT_PAD: Record<string, number> = { mossling: 1, seedspitter: 1, bramble_guard: 2, forgotten_stag: 0 };

export class CombatView {
  constructor(
    private readonly assets: Assets,
    private readonly motion: Motion,
  ) {}

  /** Warnings and ground effects: drawn before anything with height, so creatures stand on them. */
  drawGround(g: Gfx, c: Combat, tick: number): void {
    for (const h of c.hazards) this.drawHazardGround(g, h, tick);
    for (const f of c.fx) {
      if (f.kind === 'ring') this.drawRing(g, f);
      else if (f.kind === 'flame') this.drawFlameRing(g, f, tick);
    }
    for (const k of c.pickups) g.wblit(this.assets.shadow('s'), k.x - 8, k.y - 3, false, 0.8);
    for (const e of c.enemies) {
      if (e.hidden) continue;
      const shadow = this.assets.shadow(SHADOW_FOR[e.def.id] ?? 's');
      const a = e.state === 'blink_out' ? Math.max(0, 1 - e.t / 14) : e.state === 'blink_in' ? Math.min(1, e.t / 8) : e.state === 'dying' ? 1 - Math.min(1, e.t / 130) : 1;
      const at = this.motion.at(e);
      g.wblit(shadow, at.x - shadow.w / 2, at.y - shadow.h / 2 - 1, false, a);
    }
  }

  drawEnemy(g: Gfx, e: Enemy, tick: number): void {
    if (e.hidden) return;
    const id = e.def.id;
    const pl = choosePose(e, tick);
    const flash = e.flash > 0 && e.flash % 2 === 0;
    const d = this.assets.pose(id as CreatureId, pl.pose, pl.mirror, flash);
    const alpha = pl.alpha ?? 1;
    // The ground shadow (drawn earlier) stays put while a mossling hops, which sells the hop.
    const at = this.motion.at(e);
    const x = at.x - d.w / 2 + (pl.dx ?? 0);
    const y = at.y - d.h + (FOOT_PAD[id] ?? 0) + (pl.dy ?? 0);
    // Dying creatures dissolve in horizontal strips instead of fading, so it reads as "removed".
    if (e.state === 'dying') this.drawDissolve(g, d, x, y, e.t);
    else g.wblit(d, x, y, false, alpha);
    this.drawStatus(g, e, tick, at.x, y, d);
  }

  private drawDissolve(g: Gfx, d: Drawable, x: number, y: number, t: number): void {
    const keep = Math.max(0, 1 - t / 130);
    for (let row = 0; row < d.h; row += 2) {
      const gone = ((row * 37 + t * 3) % 100) / 100 > keep + 0.1;
      if (gone) continue;
      g.ctx.drawImage(d.canvas, 0, row, d.w, 2, Math.round(x - g.camX + (row % 4 === 0 ? 0 : t % 6 < 3 ? 1 : -1)), Math.round(y - g.camY + row), d.w, 2);
    }
  }

  private drawStatus(g: Gfx, e: Enemy, tick: number, cx: number, y: number, d: Drawable): void {
    const top = y - 4;
    // A warning mark when something is about to happen
    const warn = e.state.endsWith('windup') || e.state === 'aim';
    if (warn && e.t < 22 && !e.def.boss) {
      const bob = e.t < 6 ? 6 - e.t : 0;
      g.text('!', cx - 1, top - 8 - bob, '#e0524d');
    }
    if (e.status.burn > 0) g.wblit(this.assets.fxFrame('flame', Math.floor(tick / 5) % 2), cx - 4, top - 4);
    if (e.status.shock > 0 && tick % 8 < 5) g.wblit(this.assets.fxFrame('bolt', Math.floor(tick / 4) % 2), cx + 4 + ((tick >> 2) % 3), top + 2, false, 0.9);
    if (e.status.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = tick * 0.12 + (i * Math.PI * 2) / 3;
        g.wblit(this.assets.daze(), cx + Math.cos(a) * 9 - 2, top - 2 + Math.sin(a) * 3);
      }
    }
    if (e.dazed && e.def.boss) {
      for (let i = 0; i < 3; i++) {
        const a = tick * 0.1 + (i * Math.PI * 2) / 3;
        g.wblit(this.assets.daze(), cx + Math.cos(a) * 14 - 2 - 12, y + 18 + Math.sin(a) * 3);
      }
    }
    // Health, once something has been hurt. Bosses get theirs in the HUD.
    if (!e.def.boss && e.hp < e.maxHp && e.state !== 'dying') {
      const w = Math.max(10, Math.min(18, Math.round(e.def.hurt.w)));
      const bx = Math.round(cx - w / 2);
      const by = Math.round(y + d.h + 1 - (FOOT_PAD[e.def.id] ?? 0));
      g.wrect(bx - 1, by - 1, w + 2, 4, '#15101f');
      g.wrect(bx, by, w, 2, '#6b1f35');
      g.wrect(bx, by, Math.max(1, Math.round((w * e.hp) / e.maxHp)), 2, e.hp / e.maxHp > 0.35 ? '#7bd36a' : '#e0524d');
    }
  }

  drawPickups(g: Gfx, pickups: Pickup[], tick: number): void {
    for (const k of pickups) {
      const bob = Math.sin((tick + k.x) / 9) * 1.6;
      const fade = k.t < 12 ? k.t / 12 : 1;
      const icon = k.kind === 'heart' ? this.assets.icon('heart') : this.assets.itemIcon(k.item ?? '');
      // a quiet glow so items read as something to take
      if (k.kind === 'item') g.wblit(this.assets.light(10, '#ffd45c'), k.x - 10, k.y - 18, false, 0.8);
      g.wblit(icon, k.x - icon.w / 2, k.y - 12 - bob - icon.h / 2, false, fade);
    }
  }

  drawProjectiles(g: Gfx, list: Projectile[], tick: number): void {
    for (const p of list) {
      const d = this.assets.fxFrame(p.art === 'bolt' ? 'bolt' : 'seed', Math.floor((tick + p.t) / 3) % 2);
      const at = this.motion.at(p);
      g.wblit(d, at.x - d.w / 2, at.y - d.h / 2);
    }
  }

  /** Effects on top of everything: slashes, sparks, numbers. */
  drawFx(g: Gfx, c: Combat): void {
    for (const f of c.fx) {
      if (f.kind === 'ring' || f.kind === 'flame') continue;
      this.drawFxOne(g, f);
    }
    for (const h of c.hazards) this.drawHazardAir(g, h);
  }

  private fade(f: Fx): number {
    const left = f.life - f.t;
    return left < 6 ? Math.max(0.1, left / 6) : 1;
  }

  private drawFxOne(g: Gfx, fx: Fx): void {
    const f = { ...fx, ...this.motion.at(fx) };
    const k = f.t / f.life;
    switch (f.kind) {
      case 'slash': {
        const d = this.assets.slash(f.step ?? 0, f.dir ?? 'right');
        const a = 1 - k * 0.65;
        let x = f.x;
        let y = f.y;
        switch (f.dir) {
          case 'left':
            x = f.x - 3 - d.w;
            y = f.y - d.h / 2;
            break;
          case 'down':
            x = f.x - d.w / 2;
            y = f.y + 3;
            break;
          case 'up':
            x = f.x - d.w / 2;
            y = f.y - 3 - d.h;
            break;
          default:
            x = f.x + 3;
            y = f.y - d.h / 2;
        }
        // The arc slides outward a little as it fades, which gives it motion.
        const slide = Math.round(k * 3);
        if (f.dir === 'left') x -= slide;
        else if (f.dir === 'down') y += slide;
        else if (f.dir === 'up') y -= slide;
        else x += slide;
        g.wblit(d, x, y, false, a);
        break;
      }
      case 'spark': {
        const d = this.assets.fxFrame('spark', Math.floor(k * 3));
        g.wblit(d, f.x - d.w / 2, f.y - d.h / 2, false, this.fade(f));
        break;
      }
      case 'block': {
        const d = this.assets.fxFrame('block', Math.floor(k * 2));
        g.wblit(d, f.x - d.w / 2, f.y - d.h / 2, false, this.fade(f));
        break;
      }
      case 'overload': {
        const d = this.assets.fxFrame('burst', Math.floor(k * 3));
        g.wblit(d, f.x - d.w / 2, f.y - d.h / 2, false, this.fade(f));
        break;
      }
      case 'puff': {
        const d = this.assets.fxFrame('puff', Math.floor(k * 3));
        g.wblit(d, f.x - d.w / 2, f.y - d.h / 2 - k * 4, false, (1 - k) * 0.9);
        break;
      }
      case 'star': {
        const d = this.assets.fxFrame('star', 1);
        g.wblit(d, f.x - d.w / 2, f.y - d.h / 2 - 3, false, 1 - k);
        break;
      }
      case 'glint': {
        g.wrect(f.x, f.y - k * 6, 1, 1, f.color ?? '#ffd45c');
        break;
      }
      case 'num': {
        const text = f.text ?? '';
        const w = g.font.width(text);
        const ctx = g.ctx;
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = f.life - f.t < 8 ? (f.life - f.t) / 8 : 1;
        g.text(text, f.x - g.camX - w / 2, f.y - g.camY, f.color ?? '#f4eef8');
        ctx.globalAlpha = prev;
        break;
      }
      default:
        break;
    }
  }

  private drawRing(g: Gfx, f: Fx): void {
    const k = f.t / f.life;
    const r = Math.max(3, Math.round((f.r ?? 20) * (0.35 + 0.65 * Math.sqrt(k))));
    const d = this.assets.ring(r, '#f4eef8');
    g.wblit(d, f.x - r - 1, f.y - r - 1 + 8, false, (1 - k) * 0.9);
  }

  private drawFlameRing(g: Gfx, f: Fx, tick: number): void {
    const k = f.t / f.life;
    const R = (f.r ?? 40) * (1 - (1 - k) * (1 - k));
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 1.6;
      const fl = this.assets.fxFrame('flame', (i + (tick >> 2)) % 2);
      g.wblit(fl, f.x + Math.cos(a) * R - 4, f.y + 6 + Math.sin(a) * R * 0.8 - 10, false, 1 - k * k);
    }
    // a hot core on the ground
    const d = this.assets.ring(Math.max(3, Math.round(R * 0.6)), '#f2913d');
    const r = Math.max(3, Math.round(R * 0.6));
    g.wblit(d, f.x - r - 1, f.y + 6 - r - 1, false, 1 - k);
  }

  private drawHazardGround(g: Gfx, h: Hazard, tick: number): void {
    if (h.done) return;
    const left = h.delay - h.t;
    // The warning pulses faster as it nears.
    const phase = Math.floor(tick / (left < 12 ? 2 : 5)) % 2;
    const d = this.assets.disc(h.r, h.owner === 'enemy' ? '#e0524d' : '#5fd4d0', phase);
    g.wblit(d, h.x - h.r, h.y - h.r * 0.8);
  }

  /** What rises out of, or falls onto, the warning. */
  private drawHazardAir(g: Gfx, h: Hazard): void {
    if (h.kind === 'spike') {
      if (h.t < h.delay) return;
      const t = h.t - h.delay;
      const frame = t < 3 ? 0 : t < 6 ? 1 : t < 16 ? 2 : t < 20 ? 1 : 0;
      const d = this.assets.fxFrame('spike', frame);
      g.wblit(d, h.x - d.w / 2, h.y - 21);
    } else if (h.t < h.delay) {
      const left = h.delay - h.t;
      const drop = Math.min(70, left * 4);
      const d = this.assets.fxFrame('star', Math.floor(h.t / 3) % 2);
      g.wblit(d, h.x - d.w / 2, h.y - 6 - drop);
    }
  }
}

