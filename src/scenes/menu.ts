import { SCREEN_H, SCREEN_W } from '../core/types';
import { HEROES } from '../combat/heroes';
import type { HeroId } from '../combat/party';
import { ITEMS, type ItemDef } from '../content/items';
import { isPressed, type InputFrame } from '../input/actions';
import { formatPlayTime } from '../save/store';
import type { Drawable, Gfx } from '../render/gfx';
import type { World } from '../world/world';
import type { Game } from '../game';
import type { Scene } from './scene';
import { TitleScene } from './title';

const TABS = ['PARTY', 'CHIPS', 'QUESTS', 'OPTIONS'] as const;
type Tab = (typeof TABS)[number];

const PX = 14;
const PY = 10;
const PW = SCREEN_W - 28;
const PH = SCREEN_H - 20;

const SPEEDS = ['slow', 'normal', 'fast'] as const;

interface Row {
  label: string;
  value?: string;
  blurb?: string;
  /** Called on confirm; `dir` is -1 or 1 when the player pressed left or right. */
  act?: (dir: number) => void;
  dim?: boolean;
}

/**
 * The pause menu: who is in the party and what they carry, the three chip
 * slots, the quest log, and options. Nothing in the world moves while it is
 * open, because the scene stack only updates the top scene.
 */
export class PauseMenu implements Scene {
  readonly transparent = true;
  private tab = 0;
  private cursor = 0;
  private t = 0;
  private notice = '';
  private noticeT = 0;
  private confirmQuit = false;

  constructor(
    private readonly world: World,
    private readonly portrait: (hero: HeroId) => Drawable,
  ) {}

  enter(game: Game): void {
    game.touch.setLayout('full');
    game.audio.sfx('confirm');
  }

  private say(text: string): void {
    this.notice = text;
    this.noticeT = 150;
  }

  // ---------------------------------------------------------------- content

  private cycle<T>(list: T[], current: T, dir: number): T {
    const i = list.indexOf(current);
    return list[(i + dir + list.length * 4) % list.length] as T;
  }

  private gearRows(game: Game): Row[] {
    const party = this.world.party;
    const rows: Row[] = [];
    for (const id of party.available) {
      const h = HEROES[id];
      const owned = (kind: ItemDef['kind'], hero?: HeroId): string[] =>
        Object.keys(party.inventory).filter((k) => party.count(k) > 0 && ITEMS[k]?.kind === kind && (!hero || !ITEMS[k]?.hero || ITEMS[k]?.hero === hero));
      const weapons = owned('weapon', id);
      const charms = ['', ...owned('charm')];
      const g = party.gear[id];
      rows.push({
        label: `${h.name}  Weapon`,
        value: ITEMS[g.weapon]?.name ?? '-',
        blurb: ITEMS[g.weapon]?.blurb,
        act: (dir) => {
          if (weapons.length < 2) return this.say('Nothing else to swap to yet.');
          party.equip(id, this.cycle(weapons, g.weapon, dir || 1));
          game.audio.sfx('swap');
        },
      });
      rows.push({
        label: `${h.name}  Charm`,
        value: g.charm ? ITEMS[g.charm]?.name : 'None',
        blurb: g.charm ? ITEMS[g.charm]?.blurb : 'Charms add a little health, attack or defence.',
        act: (dir) => {
          if (charms.length < 2) return this.say('No charms yet. Quests hand them out.');
          const next = this.cycle(charms, g.charm ?? '', dir || 1);
          if (next) party.equip(id, next);
          else party.unequipCharm(id);
          game.audio.sfx('swap');
        },
      });
    }
    return rows;
  }

  private chipRows(game: Game): Row[] {
    const party = this.world.party;
    const names = { world: 'World', combat: 'Combat', utility: 'Utility' } as const;
    return (['world', 'combat', 'utility'] as const).map((slot) => {
      const owned = Object.keys(party.inventory).filter((k) => party.count(k) > 0 && ITEMS[k]?.kind === 'chip' && ITEMS[k]?.slot === slot);
      const cur = party.chips[slot];
      return {
        label: `${names[slot]} slot`,
        value: cur ? ITEMS[cur]?.name : owned.length ? 'Empty' : 'No chip yet',
        blurb: cur ? ITEMS[cur]?.blurb : 'Game Changer chips change the rules of the world. Find them in chests and as quest rewards.',
        dim: !cur && owned.length === 0,
        act: (dir) => {
          if (owned.length === 0) return this.say('You have no chip for this slot yet.');
          const opts = ['', ...owned];
          const next = this.cycle(opts, cur ?? '', dir || 1);
          party.equipChip(next || null, slot);
          game.audio.sfx('chip');
        },
      } satisfies Row;
    });
  }

  private questRows(): Row[] {
    const log = this.world.questLog();
    if (log.length === 0) return [{ label: 'No quests yet. People in town may have favours to ask.', dim: true }];
    const tag = { active: 'ACTIVE', ready: 'READY', done: 'DONE', unknown: '' } as const;
    return log.map((q) => ({ label: q.name, value: tag[q.state], blurb: q.state === 'done' ? 'Finished. Thank you.' : `${q.summary}\n${q.progress}`, dim: q.state === 'done' }));
  }

  private optionRows(game: Game): Row[] {
    const s = game.settings;
    const pct = (v: number): string => `${Math.round(v * 10) * 10}%`;
    const adjust = (get: () => number, set: (v: number) => void, dir: number): void => {
      set(Math.min(1, Math.max(0, Math.round((get() + (dir || 1) * 0.1) * 10) / 10)));
      game.applySettings();
      game.audio.sfx('move');
    };
    return [
      { label: 'Music', value: pct(s.music), act: (d) => adjust(() => s.music, (v) => (s.music = v), d) },
      { label: 'Sound effects', value: pct(s.sfx), act: (d) => adjust(() => s.sfx, (v) => (s.sfx = v), d) },
      {
        label: 'Mute everything',
        value: game.audio.muted ? 'ON' : 'off',
        act: () => {
          game.audio.toggleMute();
        },
      },
      {
        label: 'Text speed',
        value: s.textSpeed,
        act: (d) => {
          s.textSpeed = this.cycle([...SPEEDS], s.textSpeed, d || 1);
          game.applySettings();
        },
      },
      {
        label: 'Calm mode',
        value: s.calm ? 'ON' : 'off',
        blurb: 'No screen shake and no full-screen flashes.',
        act: () => {
          s.calm = !s.calm;
          game.applySettings();
        },
      },
      {
        label: 'Scanlines',
        value: s.scanlines ? 'ON' : 'off',
        blurb: 'A faint CRT look over the picture.',
        act: () => {
          s.scanlines = !s.scanlines;
          game.applySettings();
        },
      },
      {
        label: 'Copy save to clipboard',
        blurb: 'Plain text you can keep in a file, as a backup.',
        act: () => {
          const text = game.saves.exportSlot(0);
          if (!text) return this.say('There is nothing saved yet.');
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => this.say('Save copied.'), () => this.say('The browser would not allow that.'));
          else this.say('This browser cannot copy.');
        },
      },
      {
        label: this.confirmQuit ? 'Really quit to title? Press again' : 'Quit to title',
        blurb: 'Your progress is saved automatically as you play.',
        act: () => {
          if (!this.confirmQuit) {
            this.confirmQuit = true;
            return;
          }
          game.scenes.replace(new TitleScene());
        },
      },
    ];
  }

  private rows(game: Game): Row[] {
    switch (TABS[this.tab] as Tab) {
      case 'PARTY':
        return this.gearRows(game);
      case 'CHIPS':
        return this.chipRows(game);
      case 'QUESTS':
        return this.questRows();
      default:
        return this.optionRows(game);
    }
  }

  // ----------------------------------------------------------------- update

  update(game: Game, input: InputFrame): void {
    this.t++;
    if (this.noticeT > 0) this.noticeT--;
    if (isPressed(input, 'cancel') || isPressed(input, 'menu')) {
      game.audio.sfx('cancel');
      game.scenes.pop();
      return;
    }
    const tabOnly = TABS[this.tab] !== 'OPTIONS';
    const move = (d: number): void => {
      this.tab = (this.tab + d + TABS.length) % TABS.length;
      this.cursor = 0;
      this.confirmQuit = false;
      game.audio.sfx('move');
    };
    if (isPressed(input, 'next') || (tabOnly && isPressed(input, 'right') && TABS[this.tab] === 'QUESTS')) move(1);
    if (isPressed(input, 'prev') || (tabOnly && isPressed(input, 'left') && TABS[this.tab] === 'QUESTS')) move(-1);

    const rows = this.rows(game);
    this.cursor = Math.min(this.cursor, Math.max(0, rows.length - 1));
    if (isPressed(input, 'down')) {
      this.cursor = (this.cursor + 1) % rows.length;
      this.confirmQuit = false;
      game.audio.sfx('move');
    }
    if (isPressed(input, 'up')) {
      this.cursor = (this.cursor + rows.length - 1) % rows.length;
      this.confirmQuit = false;
      game.audio.sfx('move');
    }
    const row = rows[this.cursor];
    if (row?.act) {
      if (isPressed(input, 'confirm')) row.act(0);
      else if (isPressed(input, 'right')) row.act(1);
      else if (isPressed(input, 'left')) row.act(-1);
    }
  }

  // ----------------------------------------------------------------- render

  render(game: Game, g: Gfx): void {
    g.overlayRect(0, 0, SCREEN_W, SCREEN_H, '#0c0814', 0.72);
    g.panel(PX, PY, PW, PH, '#241a35');

    // tabs
    let x = PX + 10;
    TABS.forEach((name, i) => {
      const sel = i === this.tab;
      g.text(name, x, PY + 6, sel ? '#ffd45c' : '#8a78a8');
      if (sel) g.rect(x, PY + 15, g.font.width(name), 1, '#ffd45c');
      x += g.font.width(name) + 16;
    });
    g.text('Q', PX + PW - 30, PY + 6, '#58467a');
    g.text('R', PX + PW - 14, PY + 6, '#58467a');
    g.rect(PX + 6, PY + 19, PW - 12, 1, '#3a2d52');

    const rows = this.rows(game);
    const sel = rows[this.cursor];
    const top = PY + 25;
    const rh = 12;
    const tab = TABS[this.tab] as Tab;

    // The party tab shows both heroes' numbers above the gear rows.
    let listTop = top;
    if (tab === 'PARTY') {
      const party = this.world.party;
      party.available.forEach((id, i) => {
        const cx = PX + 12 + i * 140;
        const st = party.stats(id);
        g.rect(cx - 1, top - 1, 18, 17, '#15101f');
        g.rect(cx, top, 16, 15, '#3a2d52');
        g.blitRegion(this.portrait(id), 0, 1, 16, 14, cx, top);
        g.text(HEROES[id].name, cx + 22, top - 1, '#ffd45c');
        g.text(`HP ${party.hp(id)}/${st.maxHp}`, cx + 22, top + 8, '#f4eef8');
        g.text(`ATK ${Math.round(st.atk * 10) / 10}  DEF ${st.def}`, cx + 22, top + 17, '#cfc4de');
      });
      g.text(`Level ${party.level}   XP ${party.xp}`, PX + 12, top + 28, '#5fd4d0');
      g.text(formatPlayTime(this.world.playTicks), PX + PW - 12 - g.font.width(formatPlayTime(this.world.playTicks)), top + 28, '#8a78a8');
      listTop = top + 42;
    }

    const maxRows = Math.floor((PY + PH - 48 - listTop) / rh);
    const first = Math.max(0, Math.min(this.cursor - Math.floor(maxRows / 2), rows.length - maxRows));
    rows.slice(first, first + maxRows).forEach((r, k) => {
      const i = first + k;
      const y = listTop + k * rh;
      const on = i === this.cursor;
      const col = r.dim ? '#58467a' : on ? '#f4eef8' : '#cfc4de';
      if (on) {
        g.rect(PX + 8, y - 2, PW - 16, rh - 1, '#3a2d52');
        if ((this.t >> 4) % 2 === 0) g.text('\u25B6', PX + 10, y, '#ffd45c');
      }
      const label = g.font.width(r.label) > PW - 120 ? r.label.slice(0, 28) : r.label;
      g.text(label, PX + 22, y, col);
      if (r.value) g.text(r.value, PX + PW - 14 - g.font.width(r.value), y, r.value === 'READY' ? '#ffd45c' : r.value === 'ACTIVE' ? '#5fd4d0' : on ? '#ffd45c' : '#8a78a8');
    });

    // description of whatever is selected
    const by = PY + PH - 44;
    g.rect(PX + 6, by - 3, PW - 12, 1, '#3a2d52');
    if (sel?.blurb) {
      const lines = sel.blurb.split('\n').flatMap((l) => g.font.wrap(l, PW - 24));
      lines.slice(0, 3).forEach((l, i) => g.text(l, PX + 12, by + i * 10, '#cfc4de'));
    }
    if (this.noticeT > 0) g.textCentered(this.notice, SCREEN_W / 2, PY + PH - 12, '#ffd45c');
    else g.text(tab === 'OPTIONS' ? 'Left/Right change   Z select   X close' : 'Z change   Q/R tabs   X close', PX + 12, PY + PH - 12, '#58467a');
  }
}
