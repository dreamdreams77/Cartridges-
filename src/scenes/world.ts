import { SCREEN_H, SCREEN_W, TILE } from '../core/types';
import { Rng } from '../core/rng';
import { WORLD_CONTENT, FIRST_MAP } from '../content';
import { isPressed, type InputFrame } from '../input/actions';
import type { SaveData } from '../save/store';
import { SAVE_VERSION } from '../save/store';
import { PARRY_WINDOW } from '../combat/combat';
import type { CombatEvent } from '../combat/types';
import { Assets, type AnimatedDrawable } from '../render/assets';
import { CombatView } from '../render/combat_view';
import { Darkness } from '../render/darkness';
import type { Drawable, Gfx } from '../render/gfx';
import { drawBanner, drawDialogueBox, drawPrompt } from '../ui/dialogue_box';
import { drawCallout, drawHud } from '../ui/hud';
import { World, walkFrame, type Npc, type PlacedProp } from '../world/world';
import type { Game } from '../game';
import type { Scene } from './scene';
import { EndingScene } from './ending';
import { PauseMenu } from './menu';
import { MAP_MUSIC } from '../audio/music';
import { TEXT_SPEED } from '../core/settings';

const frameOf = (a: AnimatedDrawable, tick: number): Drawable => a.frames[a.speed > 0 ? Math.floor(tick / a.speed) % a.frames.length : 0] as Drawable;

interface Callout {
  text: string;
  sub?: string;
  color: string;
  t: number;
  total: number;
}

/** The walkable, fightable world: draws the map, props, people and fights, and runs the World simulation. */
export class WorldScene implements Scene {
  readonly world: World;
  private readonly assets = new Assets(WORLD_CONTENT);
  private readonly view = new CombatView(this.assets);
  private readonly dark = new Darkness();
  private ground: Drawable | null = null;
  private groundMap = '';
  private animatedTiles: Array<{ x: number; y: number; art: AnimatedDrawable }> = [];

  private game: Game | null = null;
  /** Shown briefly when a save could not be written. */
  private saveWarning = 0;
  private callout: Callout | null = null;
  private touchLayout = '';
  /** Recent positions, for the dodge afterimage. Presentation only. */
  private trail: Array<{ x: number; y: number; facing: string }> = [];

  /** True for replays and demos: never writes to the player's save slot. */
  private readonly ephemeral: boolean;

  constructor(opts: { seed?: number; start?: { map: string; spawn: string }; save?: SaveData; ephemeral?: boolean } = {}) {
    this.ephemeral = opts.ephemeral ?? false;
    this.world = new World(WORLD_CONTENT, new Rng(opts.seed ?? 20261225));
    if (opts.save) this.world.restore(opts.save.world, opts.save.playTicks);
    else {
      const start = opts.start ?? FIRST_MAP;
      this.world.start(start.map, start.spawn);
    }
  }

  enter(game: Game): void {
    this.game = game;
    // Autosave whenever the story moves: arriving somewhere new, or finishing a conversation.
    this.world.events.on('mapLoaded', () => this.save());
    this.world.events.on('dialogueEnd', (d) => {
      this.save();
      if (d.id === 'keydoor_unlock') game.audio.sfx('unlock');
      else if (d.id.startsWith('lamp.')) game.audio.sfx('save');
      else if (d.id === 'morrow_first') game.audio.sfx('join');
      else if (d.id === 'fountain_turnin') game.audio.sfx('fountain');
    });
    this.world.combat.events.on('event', (e) => this.onCombat(e));
    this.world.events.on('event', (e) => {
      this.onWorldEvent(e.id);
      if (e.id === 'chapter1_end') game.scenes.push(new EndingScene());
      else if (e.id === 'show_credits') game.scenes.push(new EndingScene({ replay: true }));
    });
    this.save();
  }

  /** Map the fight's events onto sound. Presentation only. */
  private sound(e: CombatEvent): void {
    const a = this.game?.audio;
    if (!a) return;
    switch (e.type) {
      case 'swing': a.sfx(e.step >= 2 ? 'swing3' : e.step === 1 ? 'swing2' : 'swing1'); break;
      case 'shoot': a.sfx('shoot'); break;
      case 'hitEnemy': a.sfx(e.blocked ? 'blocked' : e.crit ? 'crit' : 'hit'); break;
      case 'hitPlayer': a.sfx('hurt'); break;
      case 'parry': a.sfx('parry'); break;
      case 'dodge': a.sfx('dodge'); break;
      case 'special': a.sfx('special'); break;
      case 'combo': a.sfx('combo'); break;
      case 'kill': a.sfx(e.boss ? 'bossDefeated' : 'kill'); break;
      case 'pickup': a.sfx('pickup'); break;
      case 'heal': a.sfx('heal'); break;
      case 'levelUp': a.sfx('levelUp'); break;
      case 'swap': a.sfx('swap'); break;
      case 'heroDown': a.sfx('heroDown'); break;
      case 'gameOver': a.sfx('gameOver'); break;
      case 'bossPhase': a.sfx('bossPhase'); break;
      case 'telegraph': a.sfx('telegraph'); break;
      case 'chip': a.sfx('chip'); break;
      case 'secondSave': a.sfx('secondSave'); break;
      default: break;
    }
  }

  /** Which music fits right now: the boss's own theme while it is alive and awake, otherwise the map's. */
  private musicNow(): { id: string | null; tempo: number } {
    const boss = this.world.combat.enemies.find((e) => e.def.boss && !e.dead && e.state !== 'intro');
    if (boss) return { id: 'stag', tempo: boss.phase >= 3 ? 1.14 : boss.phase === 2 ? 1.06 : 1 };
    return { id: MAP_MUSIC[this.world.mapDef.id] ?? null, tempo: 1 };
  }

  private onWorldEvent(id: string): void {
    const a = this.game?.audio;
    if (!a) return;
    if (id.startsWith('got.')) a.sfx('item');
    else if (id.startsWith('quest.')) a.sfx('quest');
  }

  private onCombat(e: CombatEvent): void {
    this.sound(e);
    const say = (text: string, sub: string | undefined, color: string, total = 110): void => {
      this.callout = { text, sub, color, t: 0, total };
    };
    switch (e.type) {
      case 'levelUp':
        say('LEVEL UP', `Level ${e.level}. Everyone feels a little braver.`, '#ffd45c', 100);
        break;
      case 'bossPhase':
        say(e.phase === 2 ? 'REMEMBERING' : 'ALMOST REMEMBERED', e.phase === 2 ? 'The forest is trying to recall something.' : 'It knows its own name now. Or nearly.', '#ff7ab8', 120);
        break;
      case 'bossDefeated':
        say('REMEMBERED', 'The Forgotten Stag is forgotten no more.', '#5fd4d0', 200);
        break;
      case 'gameOver':
        say('KNOCKED OUT', 'The cartridge rewinds a little.', '#e0524d', 150);
        break;
      default:
        break;
    }
  }

  /** Write the current state to the save slot. Skipped while a map change is in flight. */
  save(): void {
    const g = this.game;
    if (!g || this.ephemeral || this.world.state === 'fadeOut') return;
    const data: SaveData = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      playTicks: this.world.playTicks,
      world: this.world.snapshot(),
    };
    const r = g.saves.write(0, data);
    if (!r.ok) {
      console.warn(`Save failed: ${r.error}`);
      this.saveWarning = 240;
    }
  }

  update(game: Game, input: InputFrame): void {
    this.world.textSpeed = TEXT_SPEED[game.settings.textSpeed];
    const before = this.world.dialogue ? `${this.world.dialogue.index}:${Math.floor(this.world.dialogue.visible.length / 3)}` : '';
    const mapBefore = this.world.mapDef.id;
    if (isPressed(input, 'menu') && this.world.state === 'play' && this.world.mapDef.look !== 'finder') {
      game.scenes.push(new PauseMenu(this.world, (h) => this.assets.character(h).idle.down));
      return;
    }
    this.world.update(input);
    if (this.world.dialogue && !this.world.dialogue.isClosed) {
      const now = `${this.world.dialogue.index}:${Math.floor(this.world.dialogue.visible.length / 3)}`;
      if (now !== before && this.world.dialogue.visible.length > 0) game.audio.sfx('blip');
    }
    if (this.world.mapDef.id !== mapBefore) game.audio.sfx('door');
    const m = this.musicNow();
    game.audio.music(m.id, m.tempo);
    if (this.saveWarning > 0) this.saveWarning--;
    if (this.callout && ++this.callout.t >= this.callout.total) this.callout = null;
    // Fighting buttons only while there is fighting to do; conversations get the quiet layout.
    const layout = this.world.state === 'dialogue' || this.world.mapDef.look === 'finder' ? 'basic' : 'full';
    if (layout !== this.touchLayout) {
      this.touchLayout = layout;
      game.touch.setLayout(layout);
    }
    const f = this.world.combat.fight;
    const p = this.world.player;
    if (f.state === 'dodge') {
      this.trail.push({ x: p.x, y: p.y, facing: p.facing });
      if (this.trail.length > 4) this.trail.shift();
    } else if (this.trail.length) this.trail.shift();
  }

  private bake(): void {
    const w = this.world;
    this.ground = this.assets.bakeGround(w.tiles);
    this.groundMap = w.mapDef.id;
    this.animatedTiles = [];
    for (let y = 0; y < w.tiles.h; y++) {
      for (let x = 0; x < w.tiles.w; x++) {
        for (const id of [w.tiles.groundId(x, y), w.tiles.objectId(x, y)]) {
          if (!id) continue;
          const def = w.tiles.def(id);
          if (this.assets.isAnimatedTile(def)) this.animatedTiles.push({ x, y, art: this.assets.tileDrawable(def) });
        }
      }
    }
  }

  render(_game: Game, g: Gfx): void {
    const w = this.world;
    if (!this.ground || this.groundMap !== w.mapDef.id) this.bake();
    const tick = w.tick;
    const c = w.combat;

    g.clear('#15101f');
    const sh = this.game?.settings.calm ? 0 : c.shake;
    const ox = sh > 0.4 ? Math.round(Math.sin(tick * 2.3) * sh * 0.8) : 0;
    const oy = sh > 0.4 ? Math.round(Math.cos(tick * 3.1) * sh * 0.8) : 0;
    g.setCamera(w.camera.x + ox, w.camera.y + oy);
    g.wblit(this.ground as Drawable, 0, 0);
    for (const t of this.animatedTiles) g.wblit(frameOf(t.art, tick), t.x * TILE, t.y * TILE);

    // Floor decoration, then every shadow, so nothing's shadow ever covers a body.
    for (const p of w.props) if (p.def.layer === 'floor') this.drawProp(g, p, tick);
    for (const p of w.props) {
      if (p.def.shadow && p.def.layer !== 'floor') g.wblit(this.assets.shadow(p.def.shadow), p.x + (p.def.shadowAt?.x ?? 0), p.y + (p.def.shadowAt?.y ?? 0));
    }
    for (const n of w.npcs) g.wblit(this.assets.shadow('s'), n.x - 8, n.y - 4);
    g.wblit(this.assets.shadow('s'), w.player.x - 8, w.player.y - 4);
    this.view.drawGround(g, c, tick);
    this.drawGroundItems(g, tick);
    this.drawTrail(g);

    // Everything with height, back to front.
    for (const item of w.drawOrder()) {
      if (item.kind === 'prop') this.drawProp(g, item.prop, tick);
      else if (item.kind === 'npc') this.drawNpc(g, item.npc);
      else if (item.kind === 'enemy') this.view.drawEnemy(g, item.enemy, tick);
      else this.drawPlayer(g, tick);
    }
    this.view.drawPickups(g, c.pickups, tick);
    this.view.drawProjectiles(g, c.projectiles, tick);
    this.view.drawFx(g, c);

    this.drawAtmosphere(g, tick);

    if (w.prompt) drawPrompt(g, w.prompt.x - g.camX, w.prompt.y - g.camY, tick);
    if (w.mapDef.look !== 'finder') {
      drawHud(g, this.assets, {
        party: w.party,
        combat: c,
        idle: (h) => this.assets.character(h).idle.down,
        toasts: w.toasts,
        tick,
        touch: this.game?.touch.visible ?? false,
      });
    }
    if (this.callout) drawCallout(g, this.callout.text, this.callout.sub, this.callout.t, this.callout.total, this.callout.color);
    if (w.state === 'dialogue' && w.dialogue) drawDialogueBox(g, w.dialogue, tick);
    if (w.banner > 0 && w.state !== 'dialogue') drawBanner(g, w.mapDef.name, w.banner);
    if (this.saveWarning > 0) g.text('Could not save. Check storage.', 6, SCREEN_H - 12, '#e8a83a');
    // A flash when the hero is hurt, so it cannot be missed
    if (!this.game?.settings.calm && c.fight.state === 'hurt' && c.fight.t < 5) g.overlay('#e0524d', 0.22 - c.fight.t * 0.04);
    g.overlay('#15101f', w.fade);
  }

  private drawProp(g: Gfx, p: PlacedProp, tick: number): void {
    g.wblit(frameOf(this.assets.prop(p.key), tick), p.x, p.y);
  }

  private drawNpc(g: Gfx, n: Npc): void {
    const s = this.assets.character(n.def.look);
    const d = n.moving ? (s.walk[n.facing][walkFrame(n)] as Drawable) : s.idle[n.facing];
    g.wblit(d, n.x - 8, n.y - 24);
  }

  private heroLook(): 'finder' | 'rook' | 'morrow' {
    const w = this.world;
    return w.mapDef.look === 'finder' ? 'finder' : w.party.active;
  }

  private drawGroundItems(g: Gfx, tick: number): void {
    const w = this.world;
    for (const it of w.groundItems) {
      if (it.needs && !w.flags.has(it.needs)) continue;
      if (w.flags.has(`got.${it.id}`)) continue;
      const icon = this.assets.itemIcon(it.item);
      const bob = Math.sin((tick + it.x) / 10) * 1.6;
      g.wblit(this.assets.shadow('s'), it.x - 8, it.y - 3, false, 0.8);
      g.wblit(this.assets.light(12, '#ffd45c'), it.x - 12, it.y - 22, false, 0.9);
      g.wblit(icon, it.x - icon.w / 2, it.y - 12 - bob - icon.h / 2);
    }
  }

  private drawTrail(g: Gfx): void {
    if (this.trail.length < 2) return;
    const look = this.heroLook();
    const s = this.assets.character(look);
    this.trail.slice(0, -1).forEach((t, i) => {
      const d = s.idle[t.facing as 'up' | 'down' | 'left' | 'right'];
      g.wblit(d, t.x - 8, t.y - 24, false, 0.12 + i * 0.1);
    });
  }

  private drawPlayer(g: Gfx, tick: number): void {
    const w = this.world;
    const f = w.combat.fight;
    const s = this.assets.character(this.heroLook());
    const p = w.player;
    let d = p.moving ? (s.walk[p.facing][walkFrame(p)] as Drawable) : s.idle[p.facing];
    let alpha = 1;
    let dx = 0;
    let dy = 0;
    switch (f.state) {
      case 'dodge':
        alpha = 0.55;
        d = s.walk[p.facing][1] as Drawable;
        break;
      case 'hurt':
        dx = f.t < 6 ? (tick % 2 ? 1 : -1) : 0;
        alpha = (tick >> 1) % 2 ? 0.45 : 1;
        break;
      case 'down':
        alpha = Math.max(0.15, 1 - f.t / 50);
        dy = Math.min(3, f.t / 8);
        break;
      case 'attack':
      case 'special':
        // A tiny crouch on the wind-up sells the swing.
        if (f.t < 4) dy = 1;
        break;
      default:
        // invulnerable after a hit: flicker
        if (f.invuln > 0 && f.invuln < 50 && (tick >> 2) % 2) alpha = 0.5;
    }
    const guard = f.state === 'guard';
    if (guard && p.facing === 'up') this.drawGuard(g, p, f.guardT);
    g.wblit(d, p.x - 8 + dx, p.y - 24 + dy, false, alpha);
    if (guard && p.facing !== 'up') this.drawGuard(g, p, f.guardT);
    if (f.chipOn > 0 && (tick >> 2) % 2 === 0) g.wblit(this.assets.fxFrame('puff', 0), p.x - 4, p.y - 6, false, 0.5);
  }

  private drawGuard(g: Gfx, p: { x: number; y: number; facing: string }, t: number): void {
    const d = this.assets.fxFrame('guard', t <= PARRY_WINDOW ? 1 : 0);
    switch (p.facing) {
      case 'left':
        g.wblit(d, p.x - 15, p.y - 19);
        break;
      case 'right':
        g.wblit(d, p.x + 5, p.y - 19);
        break;
      case 'up':
        g.wblit(d, p.x - 5, p.y - 25);
        break;
      default:
        g.wblit(d, p.x - 5, p.y - 14);
    }
  }

  /** Colour wash for mood, darkness where the room is dark, then pools of light. */
  private drawAtmosphere(g: Gfx, tick: number): void {
    const w = this.world;
    const tint = w.mapDef.tint;
    if (tint) g.overlay(tint.color, tint.alpha);

    if (w.mapDef.dark) {
      const lit = w.party.hasChip('lantern_patch');
      const windows = [{ x: w.player.x - g.camX, y: w.player.y - 10 - g.camY, r: lit ? 92 : 44 }];
      for (const p of w.props) {
        const l = p.def.light;
        if (l) windows.push({ x: p.x + l.x - g.camX, y: p.y + l.y - g.camY, r: Math.round(l.r * 0.9) });
      }
      this.dark.draw(g, windows, lit ? 0.82 : 0.9);
    }

    for (const p of w.props) {
      const l = p.def.light;
      if (!l) continue;
      const sx = p.x + l.x - g.camX;
      const sy = p.y + l.y - g.camY;
      if (sx < -l.r || sy < -l.r || sx > SCREEN_W + l.r || sy > SCREEN_H + l.r) continue;
      // A very slight flicker keeps lamps and screens alive.
      const flicker = (tick >> 2) % 29 === 0 ? 0.8 : 1;
      g.blit(this.assets.light(l.r, l.color), sx - l.r, sy - l.r, false, flicker);
    }
  }
}
