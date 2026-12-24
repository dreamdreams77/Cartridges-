import type { Dir, Rect } from '../core/types';
import type { LookId } from '../content/looks';

/** A big sprite that stands in the world and is y-sorted against characters. */
export interface PropDef {
  /** Key into PROP_ART. */
  art: string;
  /** Pixel size, must match the art (checked by tests). */
  w: number;
  h: number;
  /** Solid footprint rectangles, relative to the prop's top-left. */
  solid?: Rect[];
  /** 'floor' props draw under everything (rugs, flowers). Default 'sorted'. */
  layer?: 'floor' | 'sorted';
  shadow?: 's' | 'm' | 'l' | 'xl';
  /** Shadow top-left relative to the prop. */
  shadowAt?: { x: number; y: number };
  /** Recolour on load, for example a darker forest tree. */
  swap?: Record<string, string>;
  /** Draws a warm light pool around this point (relative), used by lamps and screens. */
  light?: { x: number; y: number; r: number; color: string };
}

export interface PropPlacement {
  prop: string;
  /** Top-left in pixels. */
  x: number;
  y: number;
  /** Becomes this other prop once the flag is set (a house restored, a fountain flowing). */
  swap?: { flag: string; prop: string };
}

export interface SpawnDef {
  id: string;
  /** Coming here remembers it as the place to wake after a defeat. */
  checkpoint?: boolean;
  /** Feet position in pixels. */
  x: number;
  y: number;
  facing: Dir;
}

export interface ExitDef {
  id: string;
  rect: Rect;
  /** Only open once this flag is set. */
  needs?: string;
  /** Only while walking this way, so brushing past a front door does not take you inside. */
  push?: Dir;
  to: string;
  spawn: string;
}

export interface InteractDef {
  id: string;
  rect: Rect;
  /** Plain text to read. Use `choices` when the words depend on what has happened. */
  dialogue?: string;
  choices?: DialogueChoice[];
  /** A door: pressing confirm goes through it instead of saying something. */
  goto?: { map: string; spawn: string };
  /** The door only opens once this flag is set. Until then you get the words instead. */
  gotoNeeds?: string;
}

/** Something you can be given: an item, or several. */
export interface Grant {
  item: string;
  n?: number;
}

export interface EnemySpawn {
  type: string;
  x: number;
  y: number;
  /** Stable name for one-off creatures; defeating one is remembered. */
  uid?: string;
  /** Part of an encounter room; clearing the room is remembered. */
  room?: string;
}

export interface DoorDef {
  id: string;
  /** Top-left in pixels. */
  x: number;
  y: number;
  /** Prop art when shut and when open. */
  closed: string;
  open: string;
  /** Solid footprint relative to the top-left, while shut. */
  solid: Rect;
  /** The flag that opens it. */
  openFlag: string;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  give: Grant[];
  /** What the note says when you open it. */
  text: string;
}

export interface LampDef {
  id: string;
  x: number;
  y: number;
  /** The spawn you wake at after a defeat. */
  spawn: string;
}

export interface PickupDef {
  id: string;
  x: number;
  y: number;
  item: string;
  /** Only present once this flag is set. */
  needs?: string;
}

export interface TriggerDef {
  id: string;
  rect: Rect;
  dialogue: string;
  /** Runs once, remembered by this flag. */
  once: string;
  /** Only fires if this flag is set. */
  needs?: string;
}

export interface NpcPlacement {
  npc: string;
  /** Not there once this flag is set (someone who has left, or joined you). */
  unless?: string;
  /** Only there if every one of these flags was set when you arrived. */
  if?: string[];
  /** Gone if every one of these flags was set when you arrived: they are somewhere else now. */
  away?: string[];
  /** Stays put here, even if they usually wander. */
  still?: boolean;
  /** Feet position in pixels. */
  x: number;
  y: number;
  facing?: Dir;
}

export interface MapDef {
  id: string;
  name: string;
  /** Size in tiles. */
  w: number;
  h: number;
  /** One string per row. See content/tiles.ts for the characters. */
  ground: string[];
  /** Optional solid tile layer, walls and the like. '.' is empty. */
  objects?: string[];
  props: PropPlacement[];
  /** No fighting here, and the party heals on arrival. */
  safe?: boolean;
  /** Dark room: you only see around yourself unless you carry the Lantern Patch. */
  dark?: boolean;
  enemies?: EnemySpawn[];
  doors?: DoorDef[];
  chests?: ChestDef[];
  lamps?: LampDef[];
  pickups?: PickupDef[];
  triggers?: TriggerDef[];
  /** Invisible solid rectangles in pixels, for map edges and anything the tile layer can't express. */
  blocks?: Rect[];
  npcs?: NpcPlacement[];
  spawns: SpawnDef[];
  exits?: ExitDef[];
  interacts?: InteractDef[];
  /** How the player is dressed on this map. */
  look: LookId;
  /** Atmosphere colour wash over the whole map. */
  tint?: { color: string; alpha: number };
  /** Once this flag is set, the room has a different mood. */
  after?: { flag: string; tint: { color: string; alpha: number }; music: string };
}

export interface DialogueChoice {
  id: string;
  /** Only when this flag is set. */
  if?: string;
  /** Only when this flag is NOT set. */
  not?: string;
}

export interface NpcDef {
  id: string;
  name: string;
  look: LookId;
  /** Wander radius in pixels around the spawn point. 0 stands still. */
  wander?: number;
  /** First matching entry wins. */
  dialogues: DialogueChoice[];
}

export interface DialogueLine {
  speaker?: string;
  /** What is said. When it names a key, this is the keyboard wording. */
  text: string;
  /** The same line for someone playing by touch, only where it names a button. */
  touch?: string;
  /** The same line for someone holding a gamepad. */
  pad?: string;
}

export interface DialogueDef {
  id: string;
  lines: DialogueLine[];
  onEnd?: {
    setFlag?: string[];
    give?: Grant[];
    take?: Grant[];
    startQuest?: string[];
    completeQuest?: string[];
    /** Heroes who join the party. */
    unlock?: string[];
    /** Heal everyone and remember this place as where to wake after a defeat. */
    heal?: boolean;
    goto?: { map: string; spawn: string };
    event?: string;
  };
}

export interface TileDef {
  id: string;
  /** Key into TILE_ART. */
  art: string;
  solid?: boolean;
  /** Path-like tiles: neighbouring ground creeps in at the borders. */
  edges?: boolean;
}

export interface WorldContent {
  maps: Readonly<Record<string, MapDef>>;
  props: Readonly<Record<string, PropDef>>;
  npcs: Readonly<Record<string, NpcDef>>;
  dialogues: Readonly<Record<string, DialogueDef>>;
  tiles: Readonly<Record<string, TileDef>>;
  groundChars: Readonly<Record<string, string>>;
  objectChars: Readonly<Record<string, string>>;
}
