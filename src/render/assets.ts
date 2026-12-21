import { PROP_ART, SHADOWS, SHADOW_LEGEND } from '../art/props';
import { TILE_ART } from '../art/tiles';
import { buildCharacter } from '../art/characters';
import { MASTER } from '../art/legend';
import { LOOKS, type LookId } from '../content/looks';
import { TILE, type Dir } from '../core/types';
import type { PropDef, TileDef, WorldContent } from '../world/types';
import type { TileMap } from '../world/tilemap';
import { composeEdges, hasEdges, type EdgeSources } from './autotile';
import { toDrawable, type Drawable } from './gfx';
import { blank, hexToRgba, parsePixels, swapColors, type PixelImage } from './pixels';

export interface AnimatedDrawable {
  frames: Drawable[];
  /** Ticks per frame, 0 for still images. */
  speed: number;
}

export interface CharacterSprites {
  idle: Record<Dir, Drawable>;
  walk: Record<Dir, Drawable[]>;
}

/**
 * Everything drawable, built once from the authored art: tiles, props,
 * characters, shadows and light pools. Lives in the render layer because it
 * uploads to canvases.
 */
export class Assets {
  private tileImages = new Map<string, PixelImage[]>();
  private props = new Map<string, AnimatedDrawable>();
  private characters = new Map<LookId, CharacterSprites>();
  private shadows = new Map<string, Drawable>();
  private lights = new Map<string, Drawable>();

  constructor(private readonly content: WorldContent) {}

  // ------------------------------------------------------------------ tiles

  tileFrames(def: TileDef): PixelImage[] {
    let f = this.tileImages.get(def.id);
    if (!f) {
      const art = TILE_ART[def.art];
      if (!art) throw new Error(`No tile art "${def.art}"`);
      f = art.frames.map((rows) => parsePixels(rows, MASTER, `tile-${def.art}`));
      this.tileImages.set(def.id, f);
    }
    return f;
  }

  tileSpeed(def: TileDef): number {
    return TILE_ART[def.art]?.speed ?? 0;
  }

  isAnimatedTile(def: TileDef): boolean {
    return (TILE_ART[def.art]?.frames.length ?? 1) > 1;
  }

  /**
   * Bake a map's static ground and wall layers into one image. Animated tiles
   * (the void) are left transparent here and drawn every frame by the scene.
   */
  bakeGround(map: TileMap): Drawable {
    const W = map.pxW;
    const H = map.pxH;
    const canvasImg = blank(W, H);
    const place = (img: PixelImage, tx: number, ty: number): void => {
      // Fast path: write straight into the destination buffer.
      const data = canvasImg.data;
      for (let y = 0; y < TILE; y++) {
        const si = y * TILE * 4;
        const di = ((ty * TILE + y) * W + tx * TILE) * 4;
        for (let i = 0; i < TILE * 4; i++) data[di + i] = img.data[si + i] as number;
      }
    };
    const edgeSet = (tx: number, ty: number, def: TileDef): EdgeSources => {
      const src: EdgeSources = {};
      const consider = (key: keyof EdgeSources, nx: number, ny: number): void => {
        const nid = map.groundId(nx, ny);
        if (!nid || nid === def.id) return;
        const nd = map.def(nid);
        if (nd.edges || nd.solid) return;
        src[key] = this.tileFrames(nd)[0] as PixelImage;
      };
      consider('n', tx, ty - 1);
      consider('s', tx, ty + 1);
      consider('w', tx - 1, ty);
      consider('e', tx + 1, ty);
      consider('nw', tx - 1, ty - 1);
      consider('ne', tx + 1, ty - 1);
      consider('sw', tx - 1, ty + 1);
      consider('se', tx + 1, ty + 1);
      return src;
    };
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        const gid = map.groundId(tx, ty) as string;
        const gd = map.def(gid);
        if (!this.isAnimatedTile(gd)) {
          let img = this.tileFrames(gd)[0] as PixelImage;
          if (gd.edges) {
            const src = edgeSet(tx, ty, gd);
            if (hasEdges(src)) img = composeEdges(img, src);
          }
          place(img, tx, ty);
        }
        const oid = map.objectId(tx, ty);
        if (oid) {
          const od = map.def(oid);
          if (!this.isAnimatedTile(od)) place(this.tileFrames(od)[0] as PixelImage, tx, ty);
        }
      }
    }
    return toDrawable(canvasImg);
  }

  tileDrawable(def: TileDef): AnimatedDrawable {
    const key = `tile:${def.id}`;
    let a = this.props.get(key);
    if (!a) {
      a = { frames: this.tileFrames(def).map(toDrawable), speed: this.tileSpeed(def) };
      this.props.set(key, a);
    }
    return a;
  }

  // ------------------------------------------------------------------ props

  prop(key: string): AnimatedDrawable {
    let a = this.props.get(key);
    if (!a) {
      const def = this.content.props[key] as PropDef | undefined;
      if (!def) throw new Error(`Unknown prop "${key}"`);
      const art = PROP_ART[def.art];
      if (!art) throw new Error(`No prop art "${def.art}"`);
      a = {
        frames: art.frames.map((rows) => {
          let img = parsePixels(rows, MASTER, `prop-${key}`);
          if (def.swap) img = swapColors(img, def.swap);
          return toDrawable(img);
        }),
        speed: art.speed ?? 0,
      };
      this.props.set(key, a);
    }
    return a;
  }

  // ------------------------------------------------------------- characters

  character(look: LookId): CharacterSprites {
    let c = this.characters.get(look);
    if (!c) {
      const frames = buildCharacter(LOOKS[look]);
      const dirs: Dir[] = ['up', 'down', 'left', 'right'];
      const idle = {} as Record<Dir, Drawable>;
      const walk = {} as Record<Dir, Drawable[]>;
      for (const d of dirs) {
        idle[d] = toDrawable(frames.idle[d]);
        walk[d] = frames.walk[d].map(toDrawable);
      }
      c = { idle, walk };
      this.characters.set(look, c);
    }
    return c;
  }

  // ---------------------------------------------------------------- shadows

  shadow(size: string): Drawable {
    let d = this.shadows.get(size);
    if (!d) {
      const rows = SHADOWS[size];
      if (!rows) throw new Error(`Unknown shadow "${size}"`);
      d = toDrawable(parsePixels(rows, SHADOW_LEGEND, `shadow-${size}`));
      this.shadows.set(size, d);
    }
    return d;
  }

  // ----------------------------------------------------------------- lights

  /**
   * A dithered pool of light: three bands blended with an ordered pattern, so
   * it looks like pixel art rather than a smooth gradient.
   */
  light(radius: number, color: string): Drawable {
    const key = `${radius}:${color}`;
    let d = this.lights.get(key);
    if (!d) {
      d = toDrawable(makeLight(radius, color));
      this.lights.set(key, d);
    }
    return d;
  }
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function makeLight(radius: number, color: string): PixelImage {
  const size = radius * 2;
  const img = blank(size, size);
  const [r, g, b] = hexToRgba(color);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius + 0.5;
      const dy = (y - radius + 0.5) * 1.15; // slightly squashed pools read as light on the ground
      const t = 1 - Math.hypot(dx, dy) / radius;
      if (t <= 0) continue;
      // Quantise to bands with an ordered-dither edge.
      const level = t * 3;
      const band = Math.floor(level);
      const frac = level - band;
      const threshold = ((BAYER4[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16;
      const bands = band + (frac > threshold ? 1 : 0);
      if (bands <= 0) continue;
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = Math.min(3, bands) * 15;
    }
  }
  return img;
}

