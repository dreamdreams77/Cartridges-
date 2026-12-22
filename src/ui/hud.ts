import { SCREEN_H, SCREEN_W } from '../core/types';
import { HEROES } from '../combat/heroes';
import { METER_MAX, type Combat } from '../combat/combat';
import { MAX_LEVEL, XP_FOR_LEVEL, type Party } from '../combat/party';
import type { Assets } from '../render/assets';
import type { Drawable, Gfx } from '../render/gfx';
import type { Toast } from '../world/world';
import { BUTTONS, type Device } from './device';

const INK = '#15101f';

/** A bar with an ink frame: filled part, empty part. */
function bar(g: Gfx, x: number, y: number, w: number, h: number, frac: number, fill: string, empty: string, hi?: string): void {
  g.rect(x - 1, y - 1, w + 2, h + 2, INK);
  g.rect(x, y, w, h, empty);
  const fw = Math.round(w * Math.max(0, Math.min(1, frac)));
  if (fw > 0) {
    g.rect(x, y, fw, h, fill);
    if (hi && h > 2) g.rect(x, y, fw, 1, hi);
  }
}

/** Crop of the head from a standing sprite, used as a portrait. */
function portrait(g: Gfx, sprite: Drawable, x: number, y: number, dim: boolean): void {
  g.rect(x - 1, y - 1, 18, 17, INK);
  g.rect(x, y, 16, 15, dim ? '#241a35' : '#3a2d52');
  g.blitRegion(sprite, 0, 1, 16, 14, x, y);
  if (dim) g.overlayRect(x, y, 16, 15, '#15101f', 0.45);
}

export interface HudState {
  party: Party;
  combat: Combat;
  /** Sprite lookup for portraits. */
  idle: (hero: 'rook' | 'morrow') => Drawable;
  toasts: Toast[];
  tick: number;
  /** The on-screen buttons are up, so keep clear of them. */
  touch?: boolean;
  /** What the player is holding, for the button letters. */
  device?: Device;
}

export function drawHud(g: Gfx, assets: Assets, s: HudState): void {
  const { party, combat, tick } = s;
  const buttons = BUTTONS[s.device ?? 'keys'];
  const hero = party.active;
  const def = HEROES[hero];
  const st = party.stats(hero);
  const hp = party.hp(hero);

  // ------------------------------------------------------------- hero panel
  // Four rows, none touching: name and level, health bar, health number, team meter.
  const px = 5;
  const py = 5;
  g.panel(px - 3, py - 3, 108, 42, '#241a35');
  portrait(g, s.idle(hero), px, py, false);
  g.text(def.name, px + 21, py - 1, '#ffd45c');
  const lv = `LV ${party.level}`;
  g.text(lv, px + 100 - g.font.width(lv), py - 1, '#cfc4de');
  const frac = hp / st.maxHp;
  bar(g, px + 21, py + 9, 78, 6, frac, frac > 0.35 ? '#e0524d' : '#ff7ab8', '#58467a', '#ff9a8a');
  // experience: a thin line right under the health bar
  const nextXp = XP_FOR_LEVEL[Math.min(MAX_LEVEL, party.level + 1)] ?? 0;
  const baseXp = XP_FOR_LEVEL[party.level] ?? 0;
  const xpFrac = party.level >= MAX_LEVEL ? 1 : (party.xp - baseXp) / Math.max(1, nextXp - baseXp);
  g.rect(px + 21, py + 17, 78, 1, '#3a2d52');
  g.rect(px + 21, py + 17, Math.round(78 * Math.max(0, Math.min(1, xpFrac))), 1, '#5fd4d0');
  const hpText = `${Math.ceil(hp)}/${st.maxHp}`;
  g.text(hpText, px + 21, py + 19, '#f4eef8');

  // the other hero, small, with a swap hint
  const other = party.available.find((h) => h !== hero);
  if (other) {
    const ox = px + 1;
    const oy = py + 44;
    portrait(g, s.idle(other), ox, oy, true);
    const ofrac = party.hp(other) / party.stats(other).maxHp;
    bar(g, ox + 20, oy + 6, 24, 3, ofrac, '#a8303e', '#3a2d52');
    g.text(party.hp(other) <= 0 ? 'Down' : buttons.swap, ox + 20, oy + 10, '#8a78a8');
  }

  // ------------------------------------------------------------- team meter
  const my = py + 30;
  const full = combat.meter >= METER_MAX;
  const mf = combat.meter / METER_MAX;
  const pulse = full && (tick >> 3) % 2 === 0;
  const label = full ? 'READY' : 'TEAM';
  g.text(label, px + 21, my - 2, full ? '#ffd45c' : '#8a78a8');
  const mbx = px + 21 + g.font.width('READY') + 4;
  bar(g, mbx, my, px + 99 - mbx, 4, mf, pulse ? '#fff0a8' : '#ffd45c', '#3a2d52', '#fff0a8');

  // ------------------------------------------------------------- chip slots
  drawChips(g, assets, party, combat, tick, Boolean(s.touch), buttons.chip);

  // ------------------------------------------------------------- boss bar
  const boss = combat.enemies.find((e) => e.def.boss && !e.dead);
  if (boss && (boss.state !== 'intro' || boss.t > 20)) drawBossBar(g, boss.def.name, boss.hp / boss.maxHp, boss.phase, tick);

  // ------------------------------------------------------------- toasts
  drawToasts(g, s.toasts);
}

function drawChips(g: Gfx, assets: Assets, party: Party, combat: Combat, tick: number, touch: boolean, chipButton: string): void {
  const slots = ['world', 'combat', 'utility'] as const;
  const hints = ['', chipButton, ''];
  // On a phone the swap and menu buttons sit over the top-right corner, so the chips move beside the hero panel.
  const x0 = touch ? 116 : SCREEN_W - 5 - 3 * 17;
  slots.forEach((slot, i) => {
    const x = x0 + i * 17;
    const y = 5;
    const id = party.chips[slot];
    g.rect(x - 1, y - 1, 17, 17, INK);
    g.rect(x, y, 15, 15, '#3a2d52');
    g.rect(x + 1, y + 1, 13, 13, '#241a35');
    if (!id) {
      g.text('-', x + 6, y + 3, '#58467a');
      return;
    }
    const icon = assets.itemIcon(id);
    let alpha = 1;
    if (slot === 'combat' && id === 'overclock') {
      const f = combat.fight;
      if (f.chipCd > 0 && f.chipOn === 0) alpha = 0.35;
      if (f.chipOn > 0) {
        const t = f.chipOn / 360;
        bar(g, x, y + 17, 15, 2, t, '#ffd45c', '#58467a');
        if ((tick >> 2) % 2 === 0) g.rect(x, y, 15, 1, '#ffd45c');
      } else if (f.chipCd > 0) {
        bar(g, x, y + 17, 15, 2, 1 - f.chipCd / 1500, '#5fd4d0', '#58467a');
      }
    }
    if (slot === 'utility' && id === 'second_save' && combat.fight.secondSaveUsed) alpha = 0.35;
    g.blit(icon, x + 3, y + 3, false, alpha);
    const hint = hints[i];
    if (hint && alpha === 1) g.text(hint, x + 11, y + 9, '#ffd45c');
  });
}

function drawBossBar(g: Gfx, name: string, frac: number, phase: number, tick: number): void {
  const w = 190;
  const x = Math.round((SCREEN_W - w) / 2);
  const y = SCREEN_H - 20;
  g.panel(x - 4, y - 12, w + 8, 24, '#241a35', '#e0524d');
  g.textCentered(name, SCREEN_W / 2, y - 9, '#f4eef8');
  bar(g, x, y + 2, w, 5, frac, '#e0524d', '#58467a', '#ff9a8a');
  // phase ticks at the two thresholds
  for (const t of [0.33, 0.66]) g.rect(x + Math.round(w * t), y + 1, 1, 7, INK);
  if (phase >= 2 && (tick >> 4) % 2 === 0) g.rect(x + w + 1, y + 2, 2, 5, '#ffd45c');
}

function drawToasts(g: Gfx, toasts: Toast[]): void {
  const total = 200;
  const baseY = 38;
  toasts.forEach((t, i) => {
    const slide = t.t < 10 ? t.t / 10 : t.t > total - 20 ? (total - t.t) / 20 : 1;
    const w = g.font.width(t.text) + 12;
    const x = Math.round(SCREEN_W / 2 - w / 2);
    const y = baseY + i * 15;
    const ctx = g.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = Math.max(0, Math.min(1, slide));
    g.panel(x, y - Math.round((1 - slide) * 6), w, 13, '#241a35', '#8a78a8');
    g.text(t.text, x + 6, y + 2 - Math.round((1 - slide) * 6), '#f4eef8');
    ctx.globalAlpha = prev;
  });
}

/** Big centred line for level ups and boss moments. */
export function drawCallout(g: Gfx, text: string, sub: string | undefined, t: number, total: number, color = '#ffd45c'): void {
  const k = t < 12 ? t / 12 : t > total - 18 ? (total - t) / 18 : 1;
  if (k <= 0) return;
  const y = 66;
  g.overlay('#15101f', 0.35 * k);
  const ctx = g.ctx;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, k);
  g.textScaledCentered(text, SCREEN_W / 2, y - Math.round((1 - k) * 8), 2, color);
  if (sub) g.textCentered(sub, SCREEN_W / 2, y + 26, '#f4eef8');
  ctx.globalAlpha = prev;
}
