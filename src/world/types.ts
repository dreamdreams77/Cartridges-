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
}

export interface SpawnDef {
  id: string;
  /** Feet position in pixels. */
  x: number;
  y: number;
  facing: Dir;
}

export interface ExitDef {
  id: string;
  rect: Rect;
  to: string;
  spawn: string;
}

export interface InteractDef {
  id: string;
  rect: Rect;
  dialogue: string;
}

export interface NpcPlacement {
  npc: string;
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
  text: string;
}

export interface DialogueDef {
  id: string;
  lines: DialogueLine[];
  onEnd?: {
    setFlag?: string[];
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
