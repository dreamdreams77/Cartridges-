import { DIR_VEC, TILE, dirFromVec, rectsOverlap, type Dir, type Rect } from '../core/types';
import { EventBus } from '../core/events';
import type { Rng } from '../core/rng';
import { isPressed, type InputFrame } from '../input/actions';
import { Camera } from './camera';
import { feetRect, moveEntity, type Mover } from './collision';
import { DialogueRunner } from './dialogue';
import type { WorldSave } from '../save/store';
import { Combat, type CombatHost, type Enemy } from '../combat/combat';

/** With touch assist on, an enemy this close makes A attack instead of talk. */
export const ASSIST_TALK_RADIUS = 72;
import { ENEMIES } from '../combat/enemies';
import { HEROES } from '../combat/heroes';
import { Party } from '../combat/party';
import { QUESTS, QUEST_ORDER, questState, type QuestState } from '../content/quests';
import { ITEMS } from '../content/items';
import { TileMap } from './tilemap';
import type { ChestDef, DialogueChoice, DialogueDef, DoorDef, Grant, InteractDef, LampDef, MapDef, NpcDef, PickupDef, PropDef, WorldContent } from './types';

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
  /** Leaves once this flag is set. */
  unless?: string;
  home: { x: number; y: number };
  /** How far they stroll from home, in pixels. */
  wander: number;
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
  /** For things that change with the story: which prop to show right now. */
  dyn?: () => string;
}

export interface Toast {
  text: string;
  t: number;
}

export interface GroundItem {
  id: string;
  x: number;
  y: number;
  item: string;
  needs?: string;
}

export interface WorldEvents {
  mapLoaded: { map: string };
  dialogueStart: { id: string };
  dialogueEnd: { id: string };
  event: { id: string };
}

export type WorldState = 'play' | 'dialogue' | 'fadeOut' | 'fadeIn';

type Target = { kind: 'npc'; npc: Npc } | { kind: 'interact'; def: InteractDef; rect: Rect } | { kind: 'chest'; def: ChestDef; rect: Rect } | { kind: 'lamp'; def: LampDef; rect: Rect };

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
 * The whole simulation of a walkable, fightable world: the player and party,
 * NPCs, props, collision, combat, conversations, quests and map changes. It has
 * no DOM, canvas or audio, so it runs under Node in tests exactly as it does in
 * the browser.
 */
export class World implements CombatHost {
  readonly events = new EventBus<WorldEvents>();
  readonly flags = new Set<string>();
  readonly counters: Record<string, number> = {};
  readonly camera = new Camera();
  party = new Party();
  readonly combat: Combat;

  mapDef!: MapDef;
  tiles!: TileMap;
  player!: Player;
  npcs: Npc[] = [];
  props: PlacedProp[] = [];
  solids: Rect[] = [];
  doors: DoorDef[] = [];
  groundItems: GroundItem[] = [];
  toasts: Toast[] = [];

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
  /** Where you wake after a defeat. */
  checkpoint: { map: string; spawn: string } = { map: 'continue_town', spawn: 'arrival' };
  /** True while the party is down and the world is fading to the checkpoint. */
  defeated = false;

  private pending: { map: string; spawn: string } | null = null;
  /** The one-time scene playing now. It counts as seen when it ends, so a save made halfway through plays it again. */
  private onceFlag: string | null = null;
  private fadeT = 0;
  private rewind = false;
  private dynProps: PlacedProp[] = [];

  constructor(
    readonly content: WorldContent,
    readonly rng: Rng,
  ) {
    this.combat = new Combat(this, this.party);
    this.combat.events.on('event', (e) => {
      if (e.type === 'gameOver') this.onGameOver();
      // Level ups from fighting get a banner in the scene; quest rewards toast below.
      else if (e.type === 'pickup' && e.item !== 'heart') this.toast(`Got ${ITEMS[e.item]?.name ?? e.item}`);
      else if (e.type === 'combo') this.toast(e.name);
    });
  }

  get safe(): boolean {
    return !!this.mapDef?.safe;
  }

  /** Swap in a different party (loading a save). Keeps combat pointed at it. */
  setParty(p: Party): void {
    this.party = p;
    (this.combat as { party: Party }).party = p;
  }

  start(map: string, spawn: string): void {
    this.load(map, spawn);
  }

  toast(text: string): void {
    this.toasts.push({ text, t: 0 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  load(mapId: string, spawnId: string): void {
    const def = this.content.maps[mapId];
    if (!def) throw new Error(`Unknown map "${mapId}"`);
    const spawn = def.spawns.find((s) => s.id === spawnId);
    if (!spawn) throw new Error(`Map "${mapId}" has no spawn "${spawnId}"`);
    this.mapDef = def;
    this.tiles = new TileMap(def, this.content.tiles, this.content.groundChars, this.content.objectChars);

    this.props = [];
    this.dynProps = [];
    this.solids = [];
    const addProp = (key: string, x: number, y: number, solidAlways: boolean, dyn?: () => string): PlacedProp => {
      const pd = this.content.props[key];
      if (!pd) throw new Error(`Map "${mapId}" uses unknown prop "${key}"`);
      const placed: PlacedProp = { key, def: pd, x, y, sortY: y + pd.h, dyn };
      this.props.push(placed);
      if (dyn) this.dynProps.push(placed);
      if (solidAlways) for (const r of pd.solid ?? []) this.solids.push({ x: x + r.x, y: y + r.y, w: r.w, h: r.h });
      return placed;
    };
    for (const p of def.props) {
      const sw = p.swap;
      addProp(p.prop, p.x, p.y, true, sw ? () => (this.flags.has(sw.flag) ? sw.prop : p.prop) : undefined);
    }
    for (const c of def.chests ?? []) {
      addProp('chest', c.x, c.y, true, () => (this.flags.has(`chest.${c.id}`) ? 'chestOpen' : 'chest'));
    }
    for (const l of def.lamps ?? []) addProp('saveLamp', l.x, l.y, true);
    this.doors = def.doors ?? [];
    for (const d of this.doors) addProp(d.closed, d.x, d.y, false, () => (this.flags.has(d.openFlag) ? d.open : d.closed));
    for (const b of def.blocks ?? []) this.solids.push(b);
    this.syncDynamicProps();

    this.groundItems = (def.pickups ?? []).filter((p: PickupDef) => !this.flags.has(`got.${p.id}`)).map((p: PickupDef) => ({ id: p.id, x: p.x, y: p.y, item: p.item, needs: p.needs }));

    this.npcs = [];
    for (const n of def.npcs ?? []) {
      const nd = this.content.npcs[n.npc];
      if (!nd) throw new Error(`Map "${mapId}" uses unknown npc "${n.npc}"`);
      if (n.unless && this.flags.has(n.unless)) continue;
      if (n.if && !n.if.every((f) => this.flags.has(f))) continue;
      if (n.away?.every((f) => this.flags.has(f))) continue;
      this.npcs.push({
        id: n.npc,
        unless: n.unless,
        def: nd,
        x: n.x,
        y: n.y,
        home: { x: n.x, y: n.y },
        wander: n.still ? 0 : (nd.wander ?? 0),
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
    this.onceFlag = null;
    this.prompt = null;
    if (def.safe) this.party.healAll();
    if (def.safe || spawn.checkpoint) this.checkpoint = { map: mapId, spawn: spawnId };
    this.combat.reset(def.enemies ?? []);
    if (this.rewind) {
      this.rewind = false;
      this.defeated = false;
      this.combat.revive();
      this.toast('You come to, safe and a little embarrassed.');
    }
    this.refreshQuests();
    this.camera.snap(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
    this.banner = 150;
    this.events.emit('mapLoaded', { map: mapId });
  }

  private syncDynamicProps(): void {
    for (const p of this.dynProps) {
      const key = (p.dyn as () => string)();
      if (key !== p.key) {
        p.key = key;
        p.def = this.content.props[key] as PropDef;
      }
    }
  }

  // -------------------------------------------------------------- collision

  private doorSolid(r: Rect): boolean {
    for (const d of this.doors) {
      if (this.flags.has(d.openFlag)) continue;
      if (rectsOverlap(r, { x: d.x + d.solid.x, y: d.y + d.solid.y, w: d.solid.w, h: d.solid.h })) return true;
    }
    return false;
  }

  private solidAt(r: Rect): boolean {
    if (this.tiles.rectBlocked(r)) return true;
    for (const s of this.solids) if (rectsOverlap(r, s)) return true;
    return this.doorSolid(r);
  }

  /** Solid for creatures that fight: walls, props and shut doors, not people. */
  blocked(feet: Rect): boolean {
    return this.solidAt(feet);
  }

  /** People are solid, except one you are already standing in: that must never hold you both in place. */
  private blockedForPlayer = (r: Rect): boolean => {
    if (this.solidAt(r)) return true;
    const me = feetRect(this.player.x, this.player.y);
    for (const n of this.npcs) {
      const feet = feetRect(n.x, n.y);
      if (rectsOverlap(r, feet) && !rectsOverlap(me, feet)) return true;
    }
    return false;
  };

  private blockedForNpc(self: Npc): (r: Rect) => boolean {
    return (r) => {
      if (this.solidAt(r)) return true;
      const you = feetRect(this.player.x, this.player.y);
      if (rectsOverlap(r, you) && !rectsOverlap(feetRect(self.x, self.y), you)) return true;
      for (const n of this.npcs) if (n !== self && rectsOverlap(r, feetRect(n.x, n.y))) return true;
      return false;
    };
  }

  /** True if a character's feet could stand here. Used by tools and tests. */
  walkableAt(x: number, y: number): boolean {
    return !this.solidAt(feetRect(x, y));
  }

  walkPlayer(mx: number, my: number, speedMul: number): void {
    const p = this.player;
    if (mx === 0 && my === 0) {
      p.moving = false;
      p.walkT = WALK_FRAME_TICKS - 1;
      return;
    }
    const bx = p.x;
    const by = p.y;
    moveEntity(p, mx * WALK_SPEED * speedMul, my * WALK_SPEED * speedMul, this.blockedForPlayer);
    p.facing = dirFromVec(mx, my, p.facing);
    p.moving = Math.abs(p.x - bx) + Math.abs(p.y - by) > 0.01;
    if (p.moving) p.walkT++;
    else p.walkT = WALK_FRAME_TICKS - 1;
  }

  shovePlayer(dx: number, dy: number): void {
    moveEntity(this.player, dx, dy, this.blockedForPlayer, 2);
  }

  // ----------------------------------------------------------------- update

  update(input: InputFrame): void {
    this.tick++;
    this.playTicks++;
    if (this.banner > 0) this.banner--;
    for (const t of this.toasts) t.t++;
    this.toasts = this.toasts.filter((t) => t.t < 200);

    switch (this.state) {
      case 'fadeOut':
        this.fadeT++;
        this.fade = Math.min(1, this.fadeT / FADE_TICKS);
        if (this.fadeT >= FADE_TICKS && this.pending) {
          const p = this.pending;
          this.pending = null;
          // Before load, because load announces the arrival and whoever saves on that must not see
          // a map change still in flight.
          this.state = 'fadeIn';
          this.fadeT = 0;
          this.load(p.map, p.spawn);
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
        this.updatePlay(input);
        break;
    }
    this.camera.follow(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
  }

  private updatePlay(input: InputFrame): void {
    // Talking wins over attacking, so the A button on a phone does the sensible thing.
    // With touch assist on, A prefers attacking when an enemy is close, so one button can do both jobs.
    const preferAttack = !!input.assist && isPressed(input, 'attack') && this.hostileWithin(ASSIST_TALK_RADIUS);
    const talked = this.combat.fight.state === 'free' && !preferAttack && this.updateInteraction(input);
    if (!talked) this.combat.update(input);
    if (this.state !== 'play') return;
    this.updateNpcs();
    this.checkExits(input);
    this.checkTriggers();
    this.collectItems();
    if (this.tick % 15 === 0) this.refreshQuests();
    this.syncDynamicProps();
  }

  /** True if a live, visible enemy is within `r` pixels of the player. */
  hostileWithin(r: number): boolean {
    return this.combat.enemies.some((e) => !e.dead && !e.hidden && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= r);
  }

  /** What pressing confirm would start right now, or null. Read-only; the touch layer uses it to know when it has arrived. */
  currentTarget(): { kind: 'npc' | 'interact' | 'chest' | 'lamp'; id: string } | null {
    const t = this.findTarget();
    if (!t) return null;
    switch (t.kind) {
      case 'npc':
        return { kind: 'npc', id: t.npc.id };
      case 'interact':
        return { kind: 'interact', id: t.def.id };
      case 'chest':
        return { kind: 'chest', id: t.def.id };
      case 'lamp':
        return { kind: 'lamp', id: t.def.id };
    }
  }

  /** How this room looks and sounds now that something has changed it, or null while nothing has. */
  get mood(): NonNullable<MapDef['after']> | null {
    const a = this.mapDef.after;
    return a && this.flags.has(a.flag) ? a : null;
  }

  /** Everything on this map that confirm can open, as rectangles. The touch layer uses it to pick what a tap means. */
  interactRects(): Array<{ kind: 'interact' | 'chest' | 'lamp'; id: string; rect: Rect }> {
    const out: Array<{ kind: 'interact' | 'chest' | 'lamp'; id: string; rect: Rect }> = [];
    for (const i of this.mapDef.interacts ?? []) out.push({ kind: 'interact', id: i.id, rect: i.rect });
    for (const c of this.mapDef.chests ?? []) out.push({ kind: 'chest', id: c.id, rect: this.chestRect(c) });
    for (const l of this.mapDef.lamps ?? []) out.push({ kind: 'lamp', id: l.id, rect: { x: l.x - 2, y: l.y + 14, w: 20, h: 20 } });
    return out;
  }

  private onGameOver(): void {
    if (this.defeated) return;
    this.defeated = true;
    this.rewind = true;
    this.beginTransition(this.checkpoint.map, this.checkpoint.spawn);
  }

  private updateNpcs(): void {
    for (const n of this.npcs) {
      if (this.talkingTo === n) {
        n.moving = false;
        continue;
      }
      const wander = n.wander;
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

  private chestRect(c: { x: number; y: number }): Rect {
    return { x: c.x - 4, y: c.y - 2, w: 24, h: 24 };
  }

  private findTarget(): Target | null {
    const probe = probeRect(this.player);
    let best: { d: number; t: Target } | null = null;
    const consider = (d: number, t: Target): void => {
      if (!best || d < best.d) best = { d, t };
    };
    const px = this.player.x;
    const py = this.player.y;
    for (const n of this.npcs) {
      if (rectsOverlap(probe, npcBody(n))) consider(Math.hypot(n.x - px, n.y - py), { kind: 'npc', npc: n });
    }
    for (const i of this.mapDef.interacts ?? []) {
      if (rectsOverlap(probe, i.rect)) consider(Math.hypot(i.rect.x + i.rect.w / 2 - px, i.rect.y + i.rect.h / 2 - py), { kind: 'interact', def: i, rect: i.rect });
    }
    for (const c of this.mapDef.chests ?? []) {
      const r = this.chestRect(c);
      if (rectsOverlap(probe, r)) consider(Math.hypot(r.x + r.w / 2 - px, r.y + r.h / 2 - py), { kind: 'chest', def: c, rect: r });
    }
    for (const l of this.mapDef.lamps ?? []) {
      const r = { x: l.x - 2, y: l.y + 14, w: 20, h: 20 };
      if (rectsOverlap(probe, r)) consider(Math.hypot(r.x + r.w / 2 - px, r.y + r.h / 2 - py), { kind: 'lamp', def: l, rect: r });
    }
    return (best as { t: Target } | null)?.t ?? null;
  }

  /** Returns true if a conversation started this tick. */
  private updateInteraction(input: InputFrame): boolean {
    const t = this.findTarget();
    if (!t) {
      this.prompt = null;
      return false;
    }
    if (t.kind === 'npc') this.prompt = { x: t.npc.x, y: t.npc.y - 26 };
    else this.prompt = { x: t.rect.x + t.rect.w / 2, y: t.rect.y - 4 };
    if (!isPressed(input, 'confirm')) return false;

    this.refreshQuests();
    switch (t.kind) {
      case 'npc': {
        const n = t.npc;
        n.facing = dirFromVec(this.player.x - n.x, this.player.y - n.y, n.facing);
        n.moving = false;
        const id = this.pickChoice(n.def.dialogues);
        if (!id) return false;
        this.startDialogue(id, n);
        return true;
      }
      case 'interact': {
        if (t.def.goto && (!t.def.gotoNeeds || this.flags.has(t.def.gotoNeeds))) {
          this.beginTransition(t.def.goto.map, t.def.goto.spawn);
          return true;
        }
        const id = t.def.choices ? this.pickChoice(t.def.choices) : t.def.dialogue;
        if (!id) return false;
        this.startDialogue(id, null);
        return true;
      }
      case 'chest': {
        const c = t.def;
        if (this.flags.has(`chest.${c.id}`)) {
          this.startDialogueDef({ id: `chest.${c.id}.empty`, lines: [{ text: 'Empty now. It still smells faintly of old paper.' }] }, null);
        } else {
          this.startDialogueDef({ id: `chest.${c.id}`, lines: [{ text: c.text }], onEnd: { setFlag: [`chest.${c.id}`], give: c.give } }, null);
        }
        return true;
      }
      case 'lamp': {
        this.startDialogueDef(
          {
            id: `lamp.${t.def.id}`,
            lines: [{ text: 'A save lamp. Its flame does not flicker. It listens.' }, { text: 'You feel rested. If things go badly, you will wake here.' }],
            onEnd: { heal: true },
          },
          null,
        );
        this.checkpoint = { map: this.mapDef.id, spawn: t.def.spawn };
        return true;
      }
    }
  }

  private pickChoice(choices: readonly DialogueChoice[]): string | null {
    for (const c of choices) {
      if (c.if && !this.flags.has(c.if)) continue;
      if (c.not && this.flags.has(c.not)) continue;
      return c.id;
    }
    return null;
  }

  startDialogue(id: string, npc: Npc | null): void {
    const def = this.content.dialogues[id];
    if (!def) throw new Error(`Unknown dialogue "${id}"`);
    this.startDialogueDef(def, npc);
  }

  startDialogueDef(def: DialogueDef, npc: Npc | null): void {
    this.dialogue = new DialogueRunner(def, this.textSpeed);
    this.talkingTo = npc;
    this.state = 'dialogue';
    this.prompt = null;
    this.onceFlag = null;
    this.combat.forgetPresses();
    this.events.emit('dialogueStart', { id: def.id });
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
    if (this.onceFlag) this.flags.add(this.onceFlag);
    this.onceFlag = null;
    // Apply the consequences before announcing the end, so anything that saves
    // on dialogueEnd sees the new flags and any map change already under way.
    const end = def.onEnd;
    if (end) {
      for (const f of end.setFlag ?? []) this.flags.add(f);
      for (const g of end.give ?? []) this.give(g);
      for (const g of end.take ?? []) this.party.take(g.item, g.n ?? 1);
      for (const q of end.startQuest ?? []) this.startQuest(q);
      for (const q of end.completeQuest ?? []) this.completeQuest(q);
      for (const id of end.unlock ?? []) this.unlockHero(id);
      if (end.heal) {
        this.party.healAll();
        this.toast('Health restored');
      }
      if (end.goto) this.beginTransition(end.goto.map, end.goto.spawn);
    }
    this.npcs = this.npcs.filter((n) => !n.unless || !this.flags.has(n.unless));
    this.refreshQuests();
    this.events.emit('dialogueEnd', { id: def.id });
    if (end?.event) this.events.emit('event', { id: end.event });
  }

  // --------------------------------------------------------- items and quests

  /** New gear goes on if it beats what the hero has on. Charms go to whoever has none. */
  private autoEquip(item: string): void {
    const def = ITEMS[item];
    if (!def) return;
    if (def.kind === 'weapon' && def.hero) {
      const cur = ITEMS[this.party.gear[def.hero].weapon];
      if (!cur || (def.atk ?? 0) > (cur.atk ?? 0)) {
        this.party.equip(def.hero, item);
        this.toast(`${HEROES[def.hero].name} equips ${def.name}`);
      }
    } else if (def.kind === 'charm') {
      const who = this.party.available.find((h) => !this.party.gear[h].charm);
      if (who) {
        this.party.equip(who, item);
        this.toast(`${HEROES[who].name} wears ${def.name}`);
      }
    }
  }

  unlockHero(id: string): void {
    const h = this.party.heroes[id as 'rook' | 'morrow'];
    if (!h || h.unlocked) return;
    h.unlocked = true;
    h.hp = this.party.stats(id as 'rook' | 'morrow').maxHp;
    this.toast(`${HEROES[id as 'rook' | 'morrow'].name} joins the party`);
  }

  give(g: Grant): void {
    const n = g.n ?? 1;
    this.party.give(g.item, n);
    const def = ITEMS[g.item];
    if (def) this.toast(n > 1 ? `Got ${def.name} x${n}` : `Got ${def.name}`);
    // Chips are worth using right away if the slot is empty.
    if (def?.kind === 'chip' && def.slot && !this.party.chips[def.slot]) this.party.equipChip(g.item);
    this.autoEquip(g.item);
    this.events.emit('event', { id: `got.${g.item}` });
  }

  startQuest(id: string): void {
    const q = QUESTS[id];
    if (!q || this.flags.has(`q.${id}.started`)) return;
    this.flags.add(`q.${id}.started`);
    for (const b of q.baseline ?? []) {
      const [src, dst] = b.split(':') as [string, string];
      this.counters[dst] = this.counters[src] ?? 0;
    }
    this.toast(`New quest: ${q.name}`);
    this.events.emit('event', { id: `quest.start.${id}` });
  }

  completeQuest(id: string): void {
    const q = QUESTS[id];
    if (!q || this.flags.has(`q.${id}.done`)) return;
    for (const t of q.take ?? []) this.party.take(t.item, t.n ?? 1);
    for (const g of q.reward) this.give(g);
    for (const lv of this.party.addXp(q.xp)) this.toast(`Level ${lv}! Everyone feels a little braver.`);
    this.flags.add(`q.${id}.done`);
    this.flags.delete(`q.${id}.ready`);
    this.toast(`Quest complete: ${q.name}`);
    this.events.emit('event', { id: `quest.done.${id}` });
  }

  /** Quest progress is derived from the pack and counters. Keep the flags dialogue reads in step. */
  refreshQuests(): void {
    const view = { flags: this.flags, counters: this.counters, count: (i: string) => this.party.count(i) };
    // What you are carrying, as flags, so doors and conversations can ask "do you have the key?"
    for (const item of Object.keys(ITEMS)) {
      if (this.party.count(item) > 0) this.flags.add(`has.${item}`);
      else this.flags.delete(`has.${item}`);
    }
    for (const id of QUEST_ORDER) {
      const st = questState(view, id);
      if (st === 'ready') this.flags.add(`q.${id}.ready`);
      else this.flags.delete(`q.${id}.ready`);
    }
  }

  questLog(): Array<{ id: string; name: string; state: QuestState; summary: string; progress: string }> {
    const view = { flags: this.flags, counters: this.counters, count: (i: string) => this.party.count(i) };
    return QUEST_ORDER.map((id) => {
      const q = QUESTS[id] as (typeof QUESTS)[string];
      return { id, name: q.name, state: questState(view, id), summary: q.summary, progress: q.progress(view) };
    }).filter((q) => q.state !== 'unknown');
  }

  private collectItems(): void {
    const p = this.player;
    for (const g of this.groundItems) {
      if (this.flags.has(`got.${g.id}`)) continue;
      if (g.needs && !this.flags.has(g.needs)) continue;
      if (Math.hypot(g.x - p.x, g.y - (p.y - 6)) < 12) {
        this.flags.add(`got.${g.id}`);
        this.give({ item: g.item });
        this.refreshQuests();
      }
    }
  }

  private checkTriggers(): void {
    const feet = feetRect(this.player.x, this.player.y);
    for (const t of this.mapDef.triggers ?? []) {
      if (this.flags.has(t.once)) continue;
      if (t.needs && !this.flags.has(t.needs)) continue;
      if (rectsOverlap(feet, t.rect)) {
        this.startDialogue(t.dialogue, null);
        this.onceFlag = t.once;
        return;
      }
    }
  }

  // ------------------------------------------------------------ transitions

  beginTransition(map: string, spawn: string): void {
    if (this.state === 'fadeOut' || this.state === 'fadeIn') return;
    this.pending = { map, spawn };
    this.state = 'fadeOut';
    this.fadeT = 0;
    this.prompt = null;
  }

  private checkExits(input: InputFrame): void {
    const feet = feetRect(this.player.x, this.player.y);
    for (const e of this.mapDef.exits ?? []) {
      if (e.needs && !this.flags.has(e.needs)) continue;
      if (e.push) {
        const v = DIR_VEC[e.push];
        if (this.player.facing !== e.push || input.move.x * v.x + input.move.y * v.y <= 0) continue;
      }
      if (rectsOverlap(feet, e.rect)) {
        this.beginTransition(e.to, e.spawn);
        return;
      }
    }
  }

  /** Everything about the world worth keeping in a save. On the way out of a map, you are saved as already arrived. */
  snapshot(): WorldSave {
    const to = this.pending;
    const at = (to && this.content.maps[to.map]?.spawns.find((s) => s.id === to.spawn)) || this.player;
    return {
      map: to?.map ?? this.mapDef.id,
      x: Math.round(at.x * 100) / 100,
      y: Math.round(at.y * 100) / 100,
      facing: at.facing,
      flags: [...this.flags].filter((f) => !f.endsWith('.ready') && !f.startsWith('has.')).sort(),
      rng: this.rng.getState(),
      counters: { ...this.counters },
      party: this.party.toSave(),
      checkpoint: { ...this.checkpoint },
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
    for (const k of Object.keys(this.counters)) delete this.counters[k];
    Object.assign(this.counters, s.counters ?? {});
    this.setParty(Party.fromSave(s.party));
    // Older saves marked a one-time drop as taken when it fell. If it never reached the pack, offer it again.
    for (const e of Object.values(ENEMIES)) for (const d of e.drops ?? []) if (d.once && !this.party.has(d.item)) this.flags.delete(`drop.${d.once}`);
    if (s.checkpoint && this.content.maps[s.checkpoint.map]?.spawns.some((sp) => sp.id === s.checkpoint?.spawn)) this.checkpoint = { ...s.checkpoint };
    this.load(map, spawn.id);
    if (def && this.walkableAt(s.x, s.y)) {
      this.player.x = s.x;
      this.player.y = s.y;
      this.player.facing = s.facing;
      this.camera.snap(this.player.x, this.player.y - 8, this.tiles.pxW, this.tiles.pxH);
      this.makeRoom();
    }
    this.rng.setState(s.rng);
    this.playTicks = playTicks;
    this.banner = 0;
  }

  /** Loading puts people back where they started, which may be where you saved. They step aside. */
  private makeRoom(): void {
    const you = feetRect(this.player.x, this.player.y);
    for (const n of this.npcs) {
      if (!rectsOverlap(feetRect(n.x, n.y), you)) continue;
      const free = ([[16, 0], [-16, 0], [0, 12], [0, -12]] as const).find(([dx, dy]) => {
        const at = feetRect(this.player.x + dx, this.player.y + dy);
        return !this.solidAt(at) && !this.npcs.some((o) => o !== n && rectsOverlap(at, feetRect(o.x, o.y)));
      });
      if (!free) continue;
      n.x = this.player.x + free[0];
      n.y = this.player.y + free[1];
    }
  }

  /** Props and entities in draw order (back to front). Presentation helper, pure. */
  drawOrder(): DrawItem[] {
    const list: DrawItem[] = [];
    for (const p of this.props) if (p.def.layer !== 'floor') list.push({ kind: 'prop', prop: p, y: p.sortY });
    for (const n of this.npcs) list.push({ kind: 'npc', npc: n, y: n.y });
    for (const e of this.combat.enemies) if (!e.hidden) list.push({ kind: 'enemy', enemy: e, y: e.y });
    list.push({ kind: 'player', y: this.player.y });
    // Stable sort, ties keep insertion order (props before characters).
    return list.map((v, i) => ({ v, i })).sort((a, b) => a.v.y - b.v.y || a.i - b.i).map((o) => o.v);
  }
}

export type DrawItem =
  | { kind: 'prop'; prop: PlacedProp; y: number }
  | { kind: 'npc'; npc: Npc; y: number }
  | { kind: 'enemy'; enemy: Enemy; y: number }
  | { kind: 'player'; y: number };

export { TILE };
