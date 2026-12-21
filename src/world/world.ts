import { DIR_VEC, TILE, dirFromVec, rectsOverlap, type Dir, type Rect } from '../core/types';
import { EventBus } from '../core/events';
import type { Rng } from '../core/rng';
import { isPressed, type InputFrame } from '../input/actions';
import { Camera } from './camera';
import { feetRect, moveEntity, type Mover } from './collision';
import { DialogueRunner } from './dialogue';
import type { WorldSave } from '../save/store';
import { TileMap } from './tilemap';
import type { DialogueDef, InteractDef, MapDef, NpcDef, PropDef, WorldContent } from './types';

export const WALK_SPEED = 1.25;
export const NPC_SPEED = 0.5;
export const FADE_TICKS = 16;
/** Ticks per walk animation frame. */
export const WALK_FRAME_TICKS = 8;

export interface Walker extends Mover {
  facing: Dir;
  moving: boolean;
  walkT: number;
}

export interface Player extends Walker {}

export interface Npc extends Walker {
  id: string;
  def: NpcDef;
  home: { x: number; y: number };
  timer: number;
  moveTicks: number;
  vx: number;
  vy: number;
}

export interface PlacedProp {
  key: string;
  def: PropDef;
  x: number;
  y: number;
  /** Depth sort key: the bottom edge of the prop. */
  sortY: number;
}

export interface WorldEvents {
  mapLoaded: { map: string };
  dialogueStart: { id: string };
  dialogueEnd: { id: string };
  event: { id: string };
}

export type WorldState = 'play' | 'dialogue' | 'fadeOut' | 'fadeIn';

export function walkFrame(w: Walker): number {
  return Math.floor(w.walkT / WALK_FRAME_TICKS) % 4;
}

/** The little box in front of someone's feet that looks for things to talk to or read. */
export function probeRect(p: { x: number; y: number; facing: Dir }): Rect {
  const v = DIR_VEC[p.facing];
  return { x: p.x + v.x * 11 - 7, y: p.y - 6 + v.y * 11 - 7, w: 14, h: 14 };
}

export function npcBody(n: Walker): Rect {
  return { x: n.x - 7, y: n.y - 22, w: 14, h: 22 };
}

/**
 * The whole simulation of a walkable world: player, NPCs, props, collision,
 * conversations and map changes. It has no DOM, canvas or audio, so it runs
 * under Node in tests exactly as it does in the browser.
 */
export class World {
  readonly events = new EventBus<WorldEvents>();
  readonly flags = new Set<string>();
  readonly camera = new Camera();

  mapDef!: MapDef;
  tiles!: TileMap;
  player!: Player;
  npcs: Npc[] = [];
  props: PlacedProp[] = [];
  solids: Rect[] = [];

  state: WorldState = 'play';
  dialogue: DialogueRunner | null = null;
  talkingTo: Npc | null = null;
  /** Where to show the "you can talk to this" marker, in world pixels. */
  prompt: { x: number; y: number } | null = null;
  tick = 0;
  /** Simulation steps spent actually playing, for the save slot. */
  playTicks = 0;
  /** 0..1 black overlay used for map transitions. */
  fade = 0;
  /** Map name banner timer, counts down after entering a map. */
  banner = 0;
  textSpeed = 0.8;

  private pending: { map: string; spawn: string } | null = null;
  private fadeT = 0;

  constructor(
    readonly content: WorldContent,
    readonly rng: Rng,
  ) {}

  start(map: string, spawn: string): void {
    this.load(map, spawn);
  }

  load(mapId: string, spawnId: string): void {
    const def = this.content.maps[mapId];
    if (!def) throw new Error(`Unknown map "${mapId}"`);
    const spawn = def.spawns.find((s) => s.id === spawnId);
    if (!spawn) throw new Error(`Map "${mapId}" has no spawn "${spawnId}"`);
    this.mapDef = def;
    this.tiles = new TileMap(def, this.content.tiles, this.content.groundChars, this.content.objectChars);

    this.props = [];
    this.solids = [];
    for (const p of def.props) {
      const pd = this.content.props[p.prop];
      if (!pd) throw new Error(`Map "${mapId}" uses unknown prop "${p.prop}"`);
      this.props.push({ key: p.prop, def: pd, x: p.x, y: p.y, sortY: p.y + pd.h });
      for (const r of pd.solid ?? []) this.solids.push({ x: p.x + r.x, y: p.y + r.y, w: r.w, h: r.h });
    }

    for (const b of def.blocks ?? []) this.solids.push(b);

    this.npcs = [];
    for (const n of def.npcs ?? []) {
      const nd = this.content.npcs[n.npc];
      if (!nd) throw new Error(`Map "${mapId}" uses unknown npc "${n.npc}"`);
      this.npcs.push({
        id: n.npc,
        def: nd,
        x: n.x,
        y: n.y,
        home: { x: n.x, y: n.y },
        facing: n.facing ?? 'down',
        moving: false,
        walkT: WALK_FRAME_TICKS - 1,
        timer: this.rng.int(90) + 30,
        moveTicks: 0,
        vx: 0,
        vy: 0,
      });
    }

    this.player = { x: spawn.x, y: spawn.y, facing: spawn.facing, moving: false, walkT: WALK_FRAME_TICKS - 1 };
    this.dialogue = null;
    this.talkingTo = null;
    this.prompt = null;
    this.camera.snap(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
    this.banner = 150;
    this.events.emit('mapLoaded', { map: mapId });
  }

  // -------------------------------------------------------------- collision

  private solidAt(r: Rect): boolean {
    if (this.tiles.rectBlocked(r)) return true;
    for (const s of this.solids) if (rectsOverlap(r, s)) return true;
    return false;
  }

  private blockedForPlayer = (r: Rect): boolean => {
    if (this.solidAt(r)) return true;
    for (const n of this.npcs) if (rectsOverlap(r, feetRect(n.x, n.y))) return true;
    return false;
  };

  private blockedForNpc(self: Npc): (r: Rect) => boolean {
    return (r) => {
      if (this.solidAt(r)) return true;
      if (rectsOverlap(r, feetRect(this.player.x, this.player.y))) return true;
      for (const n of this.npcs) if (n !== self && rectsOverlap(r, feetRect(n.x, n.y))) return true;
      return false;
    };
  }

  /** True if a character's feet could stand here. Used by tools and tests. */
  walkableAt(x: number, y: number): boolean {
    return !this.solidAt(feetRect(x, y));
  }

  // ----------------------------------------------------------------- update

  update(input: InputFrame): void {
    this.tick++;
    this.playTicks++;
    if (this.banner > 0) this.banner--;

    switch (this.state) {
      case 'fadeOut':
        this.fadeT++;
        this.fade = Math.min(1, this.fadeT / FADE_TICKS);
        if (this.fadeT >= FADE_TICKS && this.pending) {
          const p = this.pending;
          this.pending = null;
          this.load(p.map, p.spawn);
          this.state = 'fadeIn';
          this.fadeT = 0;
        }
        break;
      case 'fadeIn':
        this.fadeT++;
        this.fade = Math.max(0, 1 - this.fadeT / FADE_TICKS);
        if (this.fadeT >= FADE_TICKS) {
          this.state = 'play';
          this.fade = 0;
        }
        this.updateNpcs();
        break;
      case 'dialogue':
        this.updateDialogue(input);
        this.updateNpcs();
        break;
      case 'play':
        this.updatePlayer(input);
        this.updateNpcs();
        this.checkExits();
        if (this.state === 'play') this.updateInteraction(input);
        break;
    }
    this.camera.follow(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
  }

  private updatePlayer(input: InputFrame): void {
    const p = this.player;
    const { x: mx, y: my } = input.move;
    if (mx === 0 && my === 0) {
      p.moving = false;
      p.walkT = WALK_FRAME_TICKS - 1;
      return;
    }
    const bx = p.x;
    const by = p.y;
    moveEntity(p, mx * WALK_SPEED, my * WALK_SPEED, this.blockedForPlayer);
    p.facing = dirFromVec(mx, my, p.facing);
    p.moving = Math.abs(p.x - bx) + Math.abs(p.y - by) > 0.01;
    if (p.moving) p.walkT++;
    else p.walkT = WALK_FRAME_TICKS - 1;
  }

  private updateNpcs(): void {
    for (const n of this.npcs) {
      if (this.talkingTo === n) {
        n.moving = false;
        continue;
      }
      const wander = n.def.wander ?? 0;
      if (wander <= 0) continue;

      if (n.moveTicks > 0) {
        const bx = n.x;
        const by = n.y;
        const hit = moveEntity(n, n.vx, n.vy, this.blockedForNpc(n), 0);
        n.moving = Math.abs(n.x - bx) + Math.abs(n.y - by) > 0.01;
        if (n.moving) n.walkT++;
        n.moveTicks--;
        if (hit.hitX || hit.hitY || n.moveTicks <= 0) {
          n.moveTicks = 0;
          n.moving = false;
          n.walkT = WALK_FRAME_TICKS - 1;
          n.timer = 50 + this.rng.int(120);
        }
        continue;
      }

      n.moving = false;
      if (--n.timer > 0) continue;
      // Pick a direction, biased back toward home when far from it.
      const dxh = n.home.x - n.x;
      const dyh = n.home.y - n.y;
      const dist = Math.hypot(dxh, dyh);
      let dir: Dir;
      if (dist > wander) dir = dirFromVec(dxh, dyh, n.facing);
      else dir = this.rng.pick(['up', 'down', 'left', 'right'] as const);
      if (this.rng.chance(0.3) && dist <= wander) {
        n.facing = dir;
        n.timer = 40 + this.rng.int(100);
        continue;
      }
      const v = DIR_VEC[dir];
      n.facing = dir;
      n.vx = v.x * NPC_SPEED;
      n.vy = v.y * NPC_SPEED;
      n.moveTicks = 16 + this.rng.int(40);
    }
  }

  // ------------------------------------------------------------ interaction

  private findTarget(): { kind: 'npc'; npc: Npc } | { kind: 'interact'; def: InteractDef } | null {
    const probe = probeRect(this.player);
    let best: { d: number; t: { kind: 'npc'; npc: Npc } | { kind: 'interact'; def: InteractDef } } | null = null;
    const consider = (d: number, t: NonNullable<typeof best>['t']): void => {
      if (!best || d < best.d) best = { d, t };
    };
    for (const n of this.npcs) {
      if (rectsOverlap(probe, npcBody(n))) consider(Math.hypot(n.x - this.player.x, n.y - this.player.y), { kind: 'npc', npc: n });
    }
    for (const i of this.mapDef.interacts ?? []) {
      if (rectsOverlap(probe, i.rect)) {
        const cx = i.rect.x + i.rect.w / 2;
        const cy = i.rect.y + i.rect.h / 2;
        consider(Math.hypot(cx - this.player.x, cy - this.player.y), { kind: 'interact', def: i });
      }
    }
    const found = best as { d: number; t: { kind: 'npc'; npc: Npc } | { kind: 'interact'; def: InteractDef } } | null;
    return found ? found.t : null;
  }

  private updateInteraction(input: InputFrame): void {
    const t = this.findTarget();
    if (!t) {
      this.prompt = null;
      return;
    }
    if (t.kind === 'npc') this.prompt = { x: t.npc.x, y: t.npc.y - 26 };
    else this.prompt = { x: t.def.rect.x + t.def.rect.w / 2, y: t.def.rect.y - 4 };
    if (!isPressed(input, 'confirm')) return;

    if (t.kind === 'npc') {
      const n = t.npc;
      n.facing = dirFromVec(this.player.x - n.x, this.player.y - n.y, n.facing);
      n.moving = false;
      const id = this.pickDialogue(n.def);
      if (id) this.startDialogue(id, n);
    } else {
      this.startDialogue(t.def.dialogue, null);
    }
  }

  private pickDialogue(def: NpcDef): string | null {
    for (const c of def.dialogues) {
      if (c.if && !this.flags.has(c.if)) continue;
      if (c.not && this.flags.has(c.not)) continue;
      return c.id;
    }
    return null;
  }

  startDialogue(id: string, npc: Npc | null): void {
    const def = this.content.dialogues[id];
    if (!def) throw new Error(`Unknown dialogue "${id}"`);
    this.dialogue = new DialogueRunner(def, this.textSpeed);
    this.talkingTo = npc;
    this.state = 'dialogue';
    this.prompt = null;
    this.events.emit('dialogueStart', { id });
  }

  private updateDialogue(input: InputFrame): void {
    const d = this.dialogue;
    if (!d) {
      this.state = 'play';
      return;
    }
    d.update(isPressed(input, 'confirm'));
    if (d.isClosed) this.endDialogue(d.def);
  }

  private endDialogue(def: DialogueDef): void {
    this.dialogue = null;
    this.talkingTo = null;
    this.state = 'play';
    // Apply the consequences before announcing the end, so anything that saves
    // on dialogueEnd sees the new flags and any map change already under way.
    const end = def.onEnd;
    if (end) {
      for (const f of end.setFlag ?? []) this.flags.add(f);
      if (end.goto) this.beginTransition(end.goto.map, end.goto.spawn);
    }
    this.events.emit('dialogueEnd', { id: def.id });
    if (end?.event) this.events.emit('event', { id: end.event });
  }

  // ------------------------------------------------------------ transitions

  beginTransition(map: string, spawn: string): void {
    if (this.state === 'fadeOut' || this.state === 'fadeIn') return;
    this.pending = { map, spawn };
    this.state = 'fadeOut';
    this.fadeT = 0;
    this.prompt = null;
  }

  private checkExits(): void {
    const feet = feetRect(this.player.x, this.player.y);
    for (const e of this.mapDef.exits ?? []) {
      if (rectsOverlap(feet, e.rect)) {
        this.beginTransition(e.to, e.spawn);
        return;
      }
    }
  }

  /** Everything about the world worth keeping in a save. */
  snapshot(): WorldSave {
    return {
      map: this.mapDef.id,
      x: Math.round(this.player.x * 100) / 100,
      y: Math.round(this.player.y * 100) / 100,
      facing: this.player.facing,
      flags: [...this.flags].sort(),
      rng: this.rng.getState(),
    };
  }

  /**
   * Put the world back as saved. If the saved spot is no longer walkable (the
   * map changed in an update), fall back to the map's first spawn instead of
   * trapping the player inside a wall.
   */
  restore(s: WorldSave, playTicks = 0): void {
    const def = this.content.maps[s.map];
    const map = def ? s.map : 'continue_town';
    const spawn = (this.content.maps[map] as MapDef).spawns[0] as MapDef['spawns'][number];
    this.flags.clear();
    for (const f of s.flags) this.flags.add(f);
    this.load(map, spawn.id);
    if (def && this.walkableAt(s.x, s.y)) {
      this.player.x = s.x;
      this.player.y = s.y;
      this.player.facing = s.facing;
      this.camera.snap(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
    }
    this.rng.setState(s.rng);
    this.playTicks = playTicks;
    this.banner = 0;
  }

  /** Props and entities in draw order (back to front). Presentation helper, pure. */
  drawOrder(): Array<{ kind: 'prop'; prop: PlacedProp; y: number } | { kind: 'npc'; npc: Npc; y: number } | { kind: 'player'; y: number }> {
    const list: Array<{ kind: 'prop'; prop: PlacedProp; y: number } | { kind: 'npc'; npc: Npc; y: number } | { kind: 'player'; y: number }> = [];
    for (const p of this.props) if (p.def.layer !== 'floor') list.push({ kind: 'prop', prop: p, y: p.sortY });
    for (const n of this.npcs) list.push({ kind: 'npc', npc: n, y: n.y });
    list.push({ kind: 'player', y: this.player.y });
    // Stable sort, ties keep insertion order (props before characters).
    return list.map((v, i) => ({ v, i })).sort((a, b) => a.v.y - b.v.y || a.i - b.i).map((o) => o.v);
  }
}

export { TILE };
