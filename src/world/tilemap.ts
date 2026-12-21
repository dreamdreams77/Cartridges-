import { TILE, type Rect } from '../core/types';
import type { MapDef, TileDef } from './types';

/** Stable pseudo-random value in [0,1) from tile coordinates, so terrain variety never changes between runs. */
export function tileHash(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Special ground characters that pick a random-looking but fixed variant:
 *   ','  grass   (plain, plain, flowers)
 *   ';'  forest moss
 *   ':'  library flagstone (plain, plain, cracked)
 */
function resolveVariant(ch: string, x: number, y: number, seed: number): string {
  const r = tileHash(x, y, seed);
  if (ch === ',') return r < 0.5 ? 'grassA' : r < 0.9 ? 'grassB' : 'grassFlowers';
  if (ch === ';') return r < 0.55 ? 'moss' : 'mossB';
  if (ch === ':') return r < 0.78 ? 'flagstone' : 'flagstoneB';
  return ch;
}

export class TileMap {
  readonly w: number;
  readonly h: number;
  readonly pxW: number;
  readonly pxH: number;
  /** Tile id per cell. */
  private ground: string[];
  private objects: Array<string | null>;

  constructor(
    def: MapDef,
    private readonly tiles: Readonly<Record<string, TileDef>>,
    groundChars: Readonly<Record<string, string>>,
    objectChars: Readonly<Record<string, string>>,
  ) {
    this.w = def.w;
    this.h = def.h;
    this.pxW = def.w * TILE;
    this.pxH = def.h * TILE;
    const seed = hashString(def.id);
    this.ground = new Array<string>(def.w * def.h);
    this.objects = new Array<string | null>(def.w * def.h).fill(null);
    for (let y = 0; y < def.h; y++) {
      const row = def.ground[y] as string;
      const orow = def.objects?.[y];
      for (let x = 0; x < def.w; x++) {
        const ch = resolveVariant(row[x] as string, x, y, seed);
        // Variant characters already resolve to tile ids; others go through the char table.
        const id = this.tiles[ch] ? ch : (groundChars[ch] as string);
        this.ground[y * def.w + x] = id;
        if (orow) {
          const oc = orow[x] as string;
          if (oc !== '.') this.objects[y * def.w + x] = objectChars[oc] ?? null;
        }
      }
    }
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  groundId(tx: number, ty: number): string | undefined {
    return this.inBounds(tx, ty) ? this.ground[ty * this.w + tx] : undefined;
  }

  objectId(tx: number, ty: number): string | null {
    return this.inBounds(tx, ty) ? (this.objects[ty * this.w + tx] ?? null) : null;
  }

  def(id: string): TileDef {
    return this.tiles[id] as TileDef;
  }

  /** Outside the map counts as solid, so nothing can walk off the edge. */
  isSolid(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return true;
    const gid = this.ground[ty * this.w + tx] as string;
    if (this.tiles[gid]?.solid) return true;
    const oid = this.objects[ty * this.w + tx];
    return oid ? Boolean(this.tiles[oid]?.solid) : false;
  }

  rectBlocked(r: Rect): boolean {
    const x0 = Math.floor(r.x / TILE);
    const x1 = Math.floor((r.x + r.w - 1e-6) / TILE);
    const y0 = Math.floor(r.y / TILE);
    const y1 = Math.floor((r.y + r.h - 1e-6) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.isSolid(tx, ty)) return true;
    return false;
  }
}
