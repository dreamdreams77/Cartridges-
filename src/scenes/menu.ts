import { SCREEN_H, SCREEN_W, type Rect } from '../core/types';
import { HEROES } from '../combat/heroes';
import type { HeroId } from '../combat/party';
import { ITEMS, type ItemDef } from '../content/items';
import { isPressed, type InputFrame } from '../input/actions';
import { DISPLAY_MODES } from '../core/settings';
import { decode, formatPlayTime, type SaveData } from '../save/store';
import type { Drawable, Gfx } from '../render/gfx';
import type { World } from '../world/world';
import type { Game } from '../game';
import type { Scene } from './scene';
import { TitleScene } from './title';
import { WorldScene } from './world';
import { BUTTONS, pick, type Device } from '../ui/device';

const TABS = ['PARTY', 'CHIPS', 'QUESTS', 'OPTIONS'] as const;
type Tab = (typeof TABS)[number];

const PX = 14;
const PY = 10;
const PW = SCREEN_W - 28;
const PH = SCREEN_H - 20;

const SPEEDS = ['slow', 'normal', 'fast'] as const;

/** An item's description, naming the right button for what the player is holding. */
function blurbFor(id: string, device: Device): string | undefined {
  const it = ITEMS[id];
  return it && pick(device, it.blurb, it.blurbTouch, it.blurbPad);
}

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
  private scrollTop = 0;
  private pendingImport: SaveData | null = null;
  /** Where things were drawn last frame, so a finger can find them. Game pixels. */
  private hit: { panel: Rect; tabs: Array<{ i: number; x: number; w: number }>; rows: Array<{ i: number; y: number; h: number }> } = {
    panel: { x: PX, y: PY, w: PW, h: PH },
    tabs: [],
    rows: [],
  };

  constructor(
    private readonly world: World,
    private readonly portrait: (hero: HeroId) => Drawable,
  ) {}

  enter(game: Game): void {
    game.touch.setLayout('menu');
    game.audio.sfx('confirm');
  }

  exit(game: Game): void {
    game.touch.setLayout('full');
  }

  /**
   * A finger tap. Tapping outside the panel closes it; a tab opens that tab; a row selects it,
   * and tapping the selected row changes it (the left third goes backward, the rest forward).
   */
  onTap(game: Game, x: number, y: number): void {
    const h = this.hit;
    if (x < h.panel.x || x > h.panel.x + h.panel.w || y < h.panel.y || y > h.panel.y + h.panel.h) {
      game.audio.sfx('cancel');
      game.scenes.pop();
      return;
    }
    const tab = h.tabs.find((t) => y < PY + 21 && x >= t.x - 6 && x < t.x + t.w + 6);
    if (tab) {
      if (tab.i !== this.tab) {
        this.tab = tab.i;
        this.cursor = 0;
        this.resetConfirms();
        game.audio.sfx('move');
      }
      return;
    }
    const row = h.rows.find((r) => y >= r.y - 2 && y < r.y + r.h - 2);
    if (!row) return;
    const rows = this.rows(game);
    if (row.i !== this.cursor) {
      this.cursor = row.i;
      this.resetConfirms();
      game.audio.sfx('move');
      return;
    }
    const act = rows[row.i]?.act;
    if (act) act(x < PX + PW / 3 ? -1 : 1);
  }

  private resetConfirms(): void {
    this.confirmQuit = false;
    this.pendingImport = null;
  }

  /** Read a save pasted from the clipboard. Asks twice, because loading replaces what is in the slot. */
  private importFromClipboard(game: Game): void {
    if (this.pendingImport) {
      const r = game.saves.write(0, this.pendingImport);
      if (!r.ok) return this.say(r.error);
      const data = this.pendingImport;
      this.pendingImport = null;
      game.audio.sfx('confirm');
      game.scenes.replace(new WorldScene({ save: data }));
      return;
    }
    if (!navigator.clipboard?.readText) return this.say('This browser cannot paste. Try Chrome or Edge.');
    navigator.clipboard.readText().then(
      (text) => {
        const d = decode(text.trim());
        if (!d.ok) {
          const why = { unreadable: 'The clipboard does not hold a Cartridge Zero save.', checksum: 'That save is damaged.', newer: 'That save is from a newer version.', invalid: 'That save is incomplete.' }[d.reason];
          return this.say(why);
        }
        this.pendingImport = d.data;
        this.say(`Found a save: ${formatPlayTime(d.data.playTicks)} played. Press again to load it.`);
      },
      () => this.say('The browser would not let me read the clipboard.'),
    );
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
        blurb: blurbFor(g.weapon, game.device),
        act: (dir) => {
          if (weapons.length < 2) return this.say('Nothing else to swap to yet.');
          party.equip(id, this.cycle(weapons, g.weapon, dir || 1));
          game.audio.sfx('swap');
        },
      });
      rows.push({
        label: `${h.name}  Charm`,
        value: g.charm ? ITEMS[g.charm]?.name : 'None',
        blurb: g.charm ? blurbFor(g.charm, game.device) : 'Charms add a little health, attack or defence.',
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
        blurb: cur ? blurbFor(cur, game.device) : 'Game Changer chips change the rules of the world. Find them in chests and as quest rewards.',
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
    const touchRows: Row[] = game.touch.visible
      ? [
          {
            label: 'Touch steering',
            value: s.touchSteer === 'drag' ? 'drag anywhere' : 'joystick',
            blurb: 'Drag anywhere to walk. Tap a person, a sign or an enemy to go to it. Joystick brings back the fixed stick on the left.',
            act: () => {
              s.touchSteer = s.touchSteer === 'drag' ? 'stick' : 'drag';
              game.applySettings();
              game.touch.cancelAll();
            },
          },
          {
            label: 'Aim assist',
            value: s.aimAssist ? 'ON' : 'off',
            blurb: 'Attacks turn toward a nearby enemy, and A fights instead of talking when one is close. It never changes damage.',
            act: () => {
              s.aimAssist = !s.aimAssist;
              game.applySettings();
            },
          },
        ]
      : [];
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
        label: 'Display',
        value: s.display === 'crt' && !game.crt.supported ? 'crt (unavailable)' : s.display,
        blurb: 'clean: crisp pixels. scanlines: a faint line pass. crt: curve, glow and phosphor (needs WebGL).',
        act: (d) => {
          s.display = this.cycle([...DISPLAY_MODES], s.display, d || 1);
          game.applySettings();
        },
      },
      ...touchRows,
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
        label: this.pendingImport ? 'Press again to load it' : 'Load save from clipboard',
        blurb: 'Paste a copied save here. It replaces the one in the slot.',
        act: () => this.importFromClipboard(game),
      },
      {
        label: 'Controller',
        value: game.pad.connected ? 'connected' : 'press a button',
        blurb: 'A confirms and attacks, B cancels and dodges, X guards, Y chip, bumpers swap heroes, triggers special.',
        dim: !game.pad.connected,
      },
      {
        label: this.confirmQuit ? 'Press again to quit' : 'Quit to title',
        blurb: 'Your progress is saved automatically as you play.',
        act: () => {
          if (!this.confirmQuit) {
            this.confirmQuit = true;
            return;
          }
          game.scenes.find(WorldScene)?.save();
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
      this.resetConfirms();
      game.audio.sfx('move');
    };
    if (isPressed(input, 'next') || (tabOnly && isPressed(input, 'right') && TABS[this.tab] === 'QUESTS')) move(1);
    if (isPressed(input, 'prev') || (tabOnly && isPressed(input, 'left') && TABS[this.tab] === 'QUESTS')) move(-1);

    const rows = this.rows(game);
    this.cursor = Math.min(this.cursor, Math.max(0, rows.length - 1));
    if (isPressed(input, 'down')) {
      this.cursor = (this.cursor + 1) % rows.length;
      this.resetConfirms();
      game.audio.sfx('move');
    }
    if (isPressed(input, 'up')) {
      this.cursor = (this.cursor + rows.length - 1) % rows.length;
      this.resetConfirms();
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
    const device = game.device;
    this.hit.tabs = [];
    this.hit.rows = [];
    let x = PX + 10;
    TABS.forEach((name, i) => {
      const sel = i === this.tab;
      const w = g.font.width(name);
      g.text(name, x, PY + 6, sel ? '#ffd45c' : '#8a78a8');
      if (sel) g.rect(x, PY + 15, w, 1, '#ffd45c');
      this.hit.tabs.push({ i, x, w });
      x += w + 16;
    });
    if (device !== 'touch') {
      const [prev, next] = BUTTONS[device].swap.split('/') as [string, string];
      const nx = PX + PW - 9 - g.font.width(next);
      g.text(next, nx, PY + 6, '#58467a');
      g.text(prev, nx - 10 - g.font.width(prev), PY + 6, '#58467a');
    }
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
    // A steady window: it only moves when the cursor leaves it, so tapping a row never makes the list jump under your finger.
    let first = Math.min(this.scrollTop, Math.max(0, rows.length - maxRows));
    if (this.cursor < first) first = this.cursor;
    else if (this.cursor >= first + maxRows) first = this.cursor - maxRows + 1;
    this.scrollTop = first;
    rows.slice(first, first + maxRows).forEach((r, k) => {
      const i = first + k;
      const y = listTop + k * rh;
      this.hit.rows.push({ i, y, h: rh });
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

    // little arrows when there is more list above or below
    const ax = PX + PW - 11;
    if (first > 0) {
      g.rect(ax + 2, listTop - 6, 1, 1, '#ffd45c');
      g.rect(ax + 1, listTop - 5, 3, 1, '#ffd45c');
      g.rect(ax, listTop - 4, 5, 1, '#ffd45c');
    }
    if (first + maxRows < rows.length) {
      const by = listTop + maxRows * rh - 3;
      g.rect(ax, by, 5, 1, '#ffd45c');
      g.rect(ax + 1, by + 1, 3, 1, '#ffd45c');
      g.rect(ax + 2, by + 2, 1, 1, '#ffd45c');
    }

    // description of whatever is selected
    const by = PY + PH - 44;
    g.rect(PX + 6, by - 3, PW - 12, 1, '#3a2d52');
    if (sel?.blurb) {
      const lines = sel.blurb.split('\n').flatMap((l) => g.font.wrap(l, PW - 24));
      lines.slice(0, 3).forEach((l, i) => g.text(l, PX + 12, by + i * 10, '#cfc4de'));
    }
    if (this.noticeT > 0) g.textCentered(this.notice, SCREEN_W / 2, PY + PH - 12, '#ffd45c');
    else g.text(tab === 'OPTIONS' ? BUTTONS[device].optionsFooter : BUTTONS[device].menuFooter, PX + 12, PY + PH - 12, '#58467a');
  }
}
