import { SCREEN_H, SCREEN_W, TILE } from '../core/types';
import { Rng } from '../core/rng';
import { WORLD_CONTENT, FIRST_MAP } from '../content';
import type { InputFrame } from '../input/actions';
import type { SaveData } from '../save/store';
import { SAVE_VERSION } from '../save/store';
import { Assets, type AnimatedDrawable } from '../render/assets';
import type { Drawable, Gfx } from '../render/gfx';
import { drawBanner, drawDialogueBox, drawPrompt } from '../ui/dialogue_box';
import { World, walkFrame, type Npc, type PlacedProp } from '../world/world';
import type { Game } from '../game';
import type { Scene } from './scene';

const frameOf = (a: AnimatedDrawable, tick: number): Drawable => a.frames[a.speed > 0 ? Math.floor(tick / a.speed) % a.frames.length : 0] as Drawable;

/** The walkable world: draws the map, props and people, and runs the World simulation. */
export class WorldScene implements Scene {
  readonly world: World;
  private readonly assets = new Assets(WORLD_CONTENT);
  private ground: Drawable | null = null;
  private groundMap = '';
  private animatedTiles: Array<{ x: number; y: number; art: AnimatedDrawable }> = [];

  private game: Game | null = null;
  /** Shown briefly when a save could not be written. */
  private saveWarning = 0;

  constructor(opts: { seed?: number; start?: { map: string; spawn: string }; save?: SaveData } = {}) {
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
    this.world.events.on('dialogueEnd', () => this.save());
    this.save();
  }

  /** Write the current state to the save slot. Skipped while a map change is in flight. */
  save(): void {
    const g = this.game;
    if (!g || this.world.state === 'fadeOut') return;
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

  update(_game: Game, input: InputFrame): void {
    this.world.update(input);
    if (this.saveWarning > 0) this.saveWarning--;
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

    g.clear('#15101f');
    g.setCamera(w.camera.x, w.camera.y);
    g.wblit(this.ground as Drawable, 0, 0);
    for (const t of this.animatedTiles) g.wblit(frameOf(t.art, tick), t.x * TILE, t.y * TILE);

    // Floor decoration, then every shadow, so nothing's shadow ever covers a body.
    for (const p of w.props) if (p.def.layer === 'floor') this.drawProp(g, p, tick);
    for (const p of w.props) {
      if (p.def.shadow && p.def.layer !== 'floor') g.wblit(this.assets.shadow(p.def.shadow), p.x + (p.def.shadowAt?.x ?? 0), p.y + (p.def.shadowAt?.y ?? 0));
    }
    for (const n of w.npcs) g.wblit(this.assets.shadow('s'), n.x - 8, n.y - 4);
    g.wblit(this.assets.shadow('s'), w.player.x - 8, w.player.y - 4);

    // Everything with height, back to front.
    for (const item of w.drawOrder()) {
      if (item.kind === 'prop') this.drawProp(g, item.prop, tick);
      else if (item.kind === 'npc') this.drawNpc(g, item.npc);
      else this.drawPlayer(g);
    }

    this.drawAtmosphere(g, tick);

    if (w.prompt) {
      drawPrompt(g, w.prompt.x - g.camX, w.prompt.y - g.camY, tick);
    }
    if (w.state === 'dialogue' && w.dialogue) drawDialogueBox(g, w.dialogue, tick);
    if (w.banner > 0 && w.state !== 'dialogue') drawBanner(g, w.mapDef.name, w.banner);
    if (this.saveWarning > 0) g.text('Could not save. Check storage.', 6, 6, '#e8a83a');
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

  private drawPlayer(g: Gfx): void {
    const w = this.world;
    const s = this.assets.character(w.mapDef.look);
    const p = w.player;
    const d = p.moving ? (s.walk[p.facing][walkFrame(p)] as Drawable) : s.idle[p.facing];
    g.wblit(d, p.x - 8, p.y - 24);
  }

  /** Colour wash for mood, then pools of light on top of it. */
  private drawAtmosphere(g: Gfx, tick: number): void {
    const w = this.world;
    const tint = w.mapDef.tint;
    if (tint) g.overlay(tint.color, tint.alpha);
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
